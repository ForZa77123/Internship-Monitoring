import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWIBDayBounds } from "@/lib/utils";

function formatWibTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

/**
 * GET /api/evidence-snapshots?date=YYYY-MM-DD&type=all|entry|stranger&limit=100
 * Mengambil snapshot bukti & stranger dari Supabase DB (tetap tersedia 24/7 walau PC AI offline).
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date");
  const typeParam = (searchParams.get("type") || "all").toLowerCase();
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit")) || 100));

  const validDateStr =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : undefined;
  const { dayStart, dayEnd } = getWIBDayBounds(validDateStr);

  const eventFilter =
    typeParam === "stranger"
      ? { eventType: "STRANGER" }
      : typeParam === "entry"
        ? { eventType: "ENTRY" }
        : {};

  const rows = await prisma.evidenceSnapshot.findMany({
    where: {
      capturedAt: { gte: dayStart, lte: dayEnd },
      ...eventFilter,
    },
    orderBy: { capturedAt: "desc" },
    take: limit,
  });

  const strangers = rows
    .filter((r) => r.eventType === "STRANGER")
    .map((r) => ({
      timestamp: formatWibTimestamp(r.capturedAt),
      personnel_id: r.personnelId,
      area_id: r.areaId ?? undefined,
      status: r.status ?? undefined,
      physical_state: r.physicalState ?? undefined,
      confidence_score: r.confidenceScore ?? undefined,
      event_type: r.eventType,
      evidence_url: r.evidenceUrl,
      local_evidence_url: r.localEvidenceUrl ?? undefined,
      enrolled_as: r.enrolledAs ?? undefined,
      enrolled_at: r.enrolledAt ? formatWibTimestamp(r.enrolledAt) : undefined,
    }));

  const items = rows.map((r) => ({
    filename: r.evidenceUrl.split("/").pop() || r.id,
    type: r.eventType === "STRANGER" ? "stranger" : "entry",
    url: r.evidenceUrl,
    modified_at: formatWibTimestamp(r.capturedAt),
    enrolled_as: r.enrolledAs ?? undefined,
    enrolled_at: r.enrolledAt ? formatWibTimestamp(r.enrolledAt) : undefined,
  }));

  return NextResponse.json({ ok: true, strangers, items });
}

/**
 * PATCH /api/evidence-snapshots
 * Sinkronisasi status enrolled_as ke Supabase DB setelah Click-to-Enroll berhasil.
 */
export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: { personnel_id?: unknown; evidence_urls?: unknown };
  try {
    body = (await request.json()) as { personnel_id?: unknown; evidence_urls?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const personnelId = typeof body.personnel_id === "string" ? body.personnel_id.trim() : "";
  const urls = Array.isArray(body.evidence_urls)
    ? body.evidence_urls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
    : [];

  if (!personnelId || urls.length === 0) {
    return NextResponse.json({ ok: false, error: "Missing personnel_id or evidence_urls" }, { status: 400 });
  }

  const updated = await prisma.evidenceSnapshot.updateMany({
    where: {
      OR: [{ evidenceUrl: { in: urls } }, { localEvidenceUrl: { in: urls } }],
    },
    data: {
      enrolledAs: personnelId,
      enrolledAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true, updated: updated.count });
}
