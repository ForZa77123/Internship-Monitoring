import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordUserLog } from "@/lib/user-log";
import { LeaveStatus, LeaveType } from "@prisma/client";

const VALID_TYPES = new Set<string>(Object.values(LeaveType));
const VALID_STATUSES = new Set<string>(Object.values(LeaveStatus));

const TYPE_LABEL: Record<LeaveType, string> = {
  SICK: "Sakit",
  CAMPUS: "Keperluan Kampus",
  PERSONAL: "Keperluan Pribadi",
};

function parseDateOnly(value: unknown, isEnd: boolean): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return null;
  }
  const d = new Date(`${value.trim()}T${isEnd ? "23:59:59.999" : "00:00:00"}+07:00`);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * GET /api/leave-requests
 * - INTERN: melihat riwayat pengajuan izin miliknya sendiri.
 * - ADMIN : melihat seluruh pengajuan izin peserta magang (bisa filter status).
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "10", 10), 1), 50);
  const skip = (page - 1) * limit;
  const statusParam = searchParams.get("status")?.toUpperCase();

  const where: Record<string, unknown> = {};
  if (session.user.role === "INTERN") {
    where.userId = session.user.id;
  } else if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (statusParam && statusParam !== "ALL" && VALID_STATUSES.has(statusParam)) {
    where.status = statusParam as LeaveStatus;
  }

  const [items, total] = await Promise.all([
    prisma.leaveRequest.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, department: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.leaveRequest.count({ where }),
  ]);

  return NextResponse.json({
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

/**
 * POST /api/leave-requests (INTERN only)
 * Aturan bisnis:
 * - Jenis SICK (Sakit) langsung berstatus RECORDED (tercatat otomatis tanpa perlu ACC/Tolak admin).
 * - Jenis CAMPUS / PERSONAL berstatus PENDING (menunggu persetujuan admin).
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "INTERN") {
    return NextResponse.json({ error: "Forbidden: Intern access required." }, { status: 403 });
  }

  let body: {
    type?: unknown;
    startDate?: unknown;
    endDate?: unknown;
    reason?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const typeStr = typeof body.type === "string" ? body.type.trim().toUpperCase() : "";
  if (!VALID_TYPES.has(typeStr)) {
    return NextResponse.json(
      { error: "Jenis izin tidak valid (pilih SICK, CAMPUS, atau PERSONAL)." },
      { status: 400 }
    );
  }
  const leaveType = typeStr as LeaveType;

  const startDate = parseDateOnly(body.startDate, false);
  const endDate = parseDateOnly(body.endDate ?? body.startDate, true);
  if (!startDate || !endDate) {
    return NextResponse.json({ error: "Format tanggal harus YYYY-MM-DD." }, { status: 400 });
  }
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 5) {
    return NextResponse.json(
      { error: "Keterangan/alasan izin minimal 5 karakter." },
      { status: 400 }
    );
  }

  const isSick = leaveType === LeaveType.SICK;
  const created = await prisma.leaveRequest.create({
    data: {
      userId: session.user.id,
      type: leaveType,
      startDate,
      endDate,
      reason,
      status: isSick ? LeaveStatus.RECORDED : LeaveStatus.PENDING,
    },
    include: {
      user: { select: { id: true, name: true, email: true, department: true } },
    },
  });

  await recordUserLog({
    userId: session.user.id,
    action: "CREATE_LEAVE_REQUEST",
    description: isSick
      ? `Melaporkan izin Sakit (${body.startDate} s.d. ${body.endDate ?? body.startDate}) — tercatat otomatis`
      : `Mengajukan izin ${TYPE_LABEL[leaveType]} (${body.startDate} s.d. ${body.endDate ?? body.startDate})`,
  });

  return NextResponse.json(
    {
      message: isSick
        ? "Izin sakit berhasil dicatat otomatis tanpa perlu persetujuan."
        : "Pengajuan izin berhasil dikirim dan menunggu persetujuan admin.",
      data: created,
    },
    { status: 201 }
  );
}

/**
 * DELETE /api/leave-requests?id=... (INTERN only)
 * Peserta hanya bisa membatalkan pengajuan miliknya yang masih PENDING.
 */
export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "INTERN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID pengajuan wajib disertakan." }, { status: 400 });
  }

  const existing = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!existing || existing.userId !== session.user.id) {
    return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
  }
  if (existing.status !== LeaveStatus.PENDING) {
    return NextResponse.json(
      { error: "Hanya pengajuan berstatus Menunggu yang dapat dibatalkan." },
      { status: 400 }
    );
  }

  await prisma.leaveRequest.delete({ where: { id } });
  return NextResponse.json({ message: "Pengajuan izin dibatalkan." });
}
