import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateDiscrepancy,
  formatProductiveTime,
  summarizeDailyPresence,
} from "@/lib/utils";
import { recordUserLog } from "@/lib/user-log";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import ExcelJS from "exceljs";

function parseWIBDate(value: string | null, isEnd: boolean): Date | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T${isEnd ? "23:59:59.999" : "00:00:00"}+07:00`);
    return isNaN(d.getTime()) ? null : d;
  }
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  if (isEnd) date.setHours(23, 59, 59, 999);
  return date;
}

function statusPresenceLabel(status: string): string {
  return status === "ACTIVE" ? "Aktif" : status === "IDLE" ? "Idle" : "Tidak di Tempat";
}

async function buildXlsx(
  sheetName: string,
  title: string,
  dateFilter: Record<string, Date>,
  headers: string[],
  rows: (string | number)[][],
  filename: string
): Promise<NextResponse> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Monitoring Peserta Magang";
  const ws = wb.addWorksheet(sheetName);

  const periodText = `Periode: ${
    dateFilter.gte ? format(dateFilter.gte, "dd/MM/yyyy") : "Awal"
  } s/d ${dateFilter.lte ? format(dateFilter.lte, "dd/MM/yyyy") : "Sekarang"}`;

  ws.mergeCells(1, 1, 1, headers.length);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, headers.length);
  const metaCell = ws.getCell(2, 1);
  metaCell.value = `Tanggal Cetak: ${format(new Date(), "dd MMMM yyyy HH:mm", { locale: localeId })} WIB  |  ${periodText}`;
  metaCell.font = { italic: true, size: 10, color: { argb: "FF555555" } };
  metaCell.alignment = { horizontal: "center" };

  const headerRow = ws.getRow(4);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E75B6" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFB0B0B0" } },
      bottom: { style: "thin", color: { argb: "FFB0B0B0" } },
      left: { style: "thin", color: { argb: "FFB0B0B0" } },
      right: { style: "thin", color: { argb: "FFB0B0B0" } },
    };
  });
  headerRow.height = 22;

  rows.forEach((row, ri) => {
    const r = ws.getRow(5 + ri);
    row.forEach((val, ci) => {
      const cell = r.getCell(ci + 1);
      cell.value = val;
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD9D9D9" } },
        bottom: { style: "thin", color: { argb: "FFD9D9D9" } },
        left: { style: "thin", color: { argb: "FFD9D9D9" } },
        right: { style: "thin", color: { argb: "FFD9D9D9" } },
      };
      if (ri % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F7FB" } };
      }
    });
  });

  ws.columns.forEach((col, i) => {
    const header = headers[i] ?? "";
    let max = header.length;
    rows.slice(0, 200).forEach((row) => {
      const len = String(row[i] ?? "").length;
      if (len > max) max = len;
    });
    col.width = Math.min(Math.max(max + 4, 10), 50);
  });

  ws.views = [{ state: "frozen", ySplit: 4 }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: headers.length } };

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

/**
 * GET /api/export
 *
 * Generates an XLSX export of intern data.
 * - ADMIN: can filter any intern via internId.
 * - INTERN: forced to their own data (internId ignored).
 * Query params:
 *   - type: "presence" | "logsheet" | "summary"
 *   - internId: (optional) filter by specific intern
 *   - startDate: (optional) ISO date string
 *   - endDate: (optional) ISO date string
 *
 * Protected: ADMIN and INTERN only.
 */
export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "logsheet";
  let internId = searchParams.get("internId");

  if (session.user.role === "INTERN") {
    internId = session.user.id;
  } else if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const startDateStr = searchParams.get("startDate");
  const endDateStr = searchParams.get("endDate");

  if (!["presence", "logsheet"].includes(type)) {
    return NextResponse.json({ error: "Invalid export type." }, { status: 400 });
  }

  const startDate = parseWIBDate(startDateStr, false);
  const endDate = parseWIBDate(endDateStr, true);
  if ((startDateStr && !startDate) || (endDateStr && !endDate)) {
    return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  }

  const dateFilter: Record<string, Date> = {};
  if (startDate) dateFilter.gte = startDate;
  if (endDate) dateFilter.lte = endDate;

  try {
    const labelMap: Record<string, string> = {
      presence: "Laporan Rekap Kehadiran Harian (AI)",
      logsheet: "Laporan Logsheet Aktivitas",
    };
    await recordUserLog({
      userId: session.user.id,
      action: "EXPORT_REPORT",
      description: `Mengunduh file Excel: ${labelMap[type] ?? type}`,
    });

    if (type === "presence") {
      return await exportPresenceLogs(internId, dateFilter);
    }
    return await exportActivityLogs(internId, dateFilter);
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: "Gagal membuat laporan." },
      { status: 500 }
    );
  }
}

async function exportPresenceLogs(
  internId: string | null,
  dateFilter: Record<string, Date>
) {
  const where: Record<string, unknown> = {};
  if (internId) where.userId = internId;
  if (Object.keys(dateFilter).length > 0) where.timestamp = dateFilter;

  const logs = await prisma.presenceLog.findMany({
    where,
    include: { user: { select: { id: true, name: true, email: true, department: true } } },
    orderBy: { timestamp: "asc" },
  });

  // Kelompokkan per peserta lalu ringkas per hari (WIB) agar hasil Excel bersih & mudah dibaca
  const grouped = new Map<
    string,
    {
      name: string;
      email: string;
      department: string;
      logs: { status: "ACTIVE" | "IDLE" | "AWAY"; timestamp: Date }[];
    }
  >();

  for (const log of logs) {
    let bucket = grouped.get(log.userId);
    if (!bucket) {
      bucket = {
        name: log.user.name,
        email: log.user.email,
        department: log.user.department ?? "-",
        logs: [],
      };
      grouped.set(log.userId, bucket);
    }
    bucket.logs.push({ status: log.status, timestamp: log.timestamp });
  }

  interface FlatDailyRow {
    dateKey: string;
    name: string;
    email: string;
    department: string;
    firstSeen: string;
    lastSeen: string;
    activeMinutes: number;
    idleMinutes: number;
    totalPresenceMinutes: number;
    totalDetections: number;
  }

  const dailyRows: FlatDailyRow[] = [];
  for (const bucket of grouped.values()) {
    const summaries = summarizeDailyPresence(bucket.logs);
    for (const s of summaries) {
      dailyRows.push({
        dateKey: s.date,
        name: bucket.name,
        email: bucket.email,
        department: bucket.department,
        firstSeen: s.firstSeen,
        lastSeen: s.lastSeen,
        activeMinutes: s.activeMinutes,
        idleMinutes: s.idleMinutes,
        totalPresenceMinutes: s.totalPresenceMinutes,
        totalDetections: s.totalDetections,
      });
    }
  }

  // Urutkan tanggal terbaru lebih dulu, lalu nama peserta A-Z
  dailyRows.sort((a, b) => {
    const dateCmp = b.dateKey.localeCompare(a.dateKey);
    return dateCmp !== 0 ? dateCmp : a.name.localeCompare(b.name);
  });

  const headers = [
    "No",
    "Nama Peserta",
    "Email",
    "Divisi",
    "Tanggal",
    "Jam Datang (WIB)",
    "Jam Keluar (WIB)",
    "Durasi Aktif",
    "Durasi Idle",
    "Total Kehadiran",
    "Jumlah Deteksi",
  ];

  const rows: (string | number)[][] = dailyRows.map((row, i) => {
    const [yyyy, mm, dd] = row.dateKey.split("-");
    return [
      i + 1,
      row.name,
      row.email,
      row.department,
      `${dd}/${mm}/${yyyy}`,
      format(new Date(row.firstSeen), "HH:mm"),
      format(new Date(row.lastSeen), "HH:mm"),
      formatProductiveTime(row.activeMinutes),
      formatProductiveTime(row.idleMinutes),
      formatProductiveTime(row.totalPresenceMinutes),
      row.totalDetections,
    ];
  });

  return buildXlsx(
    "Rekap Kehadiran Harian",
    "SISTEM MONITORING PESERTA MAGANG — REKAP KEHADIRAN HARIAN (AI)",
    dateFilter,
    headers,
    rows,
    `laporan_kehadiran_harian_${format(new Date(), "yyyyMMdd_HHmm")}.xlsx`
  );
}

async function exportActivityLogs(
  internId: string | null,
  dateFilter: Record<string, Date>
) {
  const where: Record<string, unknown> = {};
  if (internId) where.userId = internId;
  if (Object.keys(dateFilter).length > 0) where.startTime = dateFilter;

  const logs = await prisma.activityLog.findMany({
    where,
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });

  // Ambil log kehadiran AI pada rentang waktu logsheet agar bisa hitung Durasi Aktif (AI) per kegiatan
  const presenceByUser = new Map<
    string,
    { id: string; userId: string; status: "ACTIVE" | "IDLE" | "AWAY"; timestamp: Date }[]
  >();

  if (logs.length > 0) {
    const userIds = Array.from(new Set(logs.map((l) => l.userId)));
    const minStart = new Date(
      Math.min(...logs.map((l) => new Date(l.startTime).getTime())) - 15 * 60_000
    );
    const maxEnd = new Date(
      Math.max(...logs.map((l) => new Date(l.endTime).getTime())) + 15 * 60_000
    );

    const presenceLogs = await prisma.presenceLog.findMany({
      where: {
        userId: { in: userIds },
        timestamp: { gte: minStart, lte: maxEnd },
      },
      select: { id: true, userId: true, status: true, timestamp: true },
      orderBy: { timestamp: "asc" },
    });

    for (const p of presenceLogs) {
      const list = presenceByUser.get(p.userId) ?? [];
      list.push(p);
      presenceByUser.set(p.userId, list);
    }
  }

  const headers = [
    "No",
    "Nama Peserta",
    "Email",
    "Judul Tugas",
    "Deskripsi",
    "Waktu Mulai (WIB)",
    "Waktu Selesai (WIB)",
    "Durasi Diklaim",
    "Durasi Aktif (AI)",
    "Status Validasi",
    "Catatan Admin",
  ];
  const rows: (string | number)[][] = logs.map((log, i) => {
    const start = new Date(log.startTime);
    const end = new Date(log.endTime);
    const durationMin = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
    const discrepancy = calculateDiscrepancy(
      start,
      end,
      presenceByUser.get(log.userId) ?? []
    );
    const status = log.validationStatus
      ? log.validationStatus === "APPROVED"
        ? "Disetujui"
        : "Ditolak"
      : "Menunggu";
    return [
      i + 1,
      log.user.name,
      log.user.email,
      log.taskTitle,
      log.description,
      format(start, "dd/MM/yyyy HH:mm"),
      format(end, "dd/MM/yyyy HH:mm"),
      formatProductiveTime(durationMin),
      formatProductiveTime(discrepancy.activePresenceMinutes),
      status,
      log.validationNote ?? "-",
    ];
  });

  return buildXlsx(
    "Logsheet",
    "SISTEM MONITORING PESERTA MAGANG — LAPORAN LOGSHEET AKTIVITAS",
    dateFilter,
    headers,
    rows,
    `laporan_logsheet_${format(new Date(), "yyyyMMdd_HHmm")}.xlsx`
  );
}
