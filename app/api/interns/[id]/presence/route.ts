import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getWIBDateString,
  getWIBDayBounds,
  summarizeDailyPresence,
} from "@/lib/utils";

/**
 * GET /api/interns/[id]/presence
 *
 * Returns presence logs or daily presence summaries for a specific intern.
 * - ADMIN can view any intern's history.
 * - INTERN can only view their own history.
 *
 * Query params:
 *   ?mode=daily&days=30|7|90|all  (returns aggregated daily attendance summary)
 *   ?date=YYYY-MM-DD              (returns raw detection logs for that day, optionally paginated)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // INTERNs can only view their own logs
  if (session.user.role === "INTERN" && session.user.id !== id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  // Verify the target intern exists
  const intern = await prisma.user.findFirst({
    where: { id, role: "INTERN" },
    select: { id: true, name: true, email: true, department: true },
  });

  if (!intern) {
    return NextResponse.json({ error: "Intern not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");

  // ─── Mode: Daily Summary (Rekap Harian) ─────────────────────────────────
  if (mode === "daily") {
    const daysParam = searchParams.get("days") ?? "30";
    let dateFilter: { gte?: Date } | undefined;

    if (daysParam !== "all") {
      const days = Math.min(Math.max(parseInt(daysParam, 10) || 30, 1), 365);
      const nowWib = new Date(Date.now() + 7 * 3600_000);
      nowWib.setUTCDate(nowWib.getUTCDate() - (days - 1));
      const startDateStr = nowWib.toISOString().slice(0, 10);
      const { dayStart } = getWIBDayBounds(startDateStr);
      dateFilter = { gte: dayStart };
    }

    const logs = await prisma.presenceLog.findMany({
      where: {
        userId: id,
        ...(dateFilter ? { timestamp: dateFilter } : {}),
      },
      select: {
        status: true,
        timestamp: true,
      },
      orderBy: { timestamp: "asc" },
    });

    const dailySummaries = summarizeDailyPresence(logs);
    const totalDays = dailySummaries.length;
    const totalActiveMinutes = dailySummaries.reduce(
      (sum, d) => sum + d.activeMinutes,
      0
    );
    const totalIdleMinutes = dailySummaries.reduce(
      (sum, d) => sum + d.idleMinutes,
      0
    );
    const avgActiveMinutes =
      totalDays > 0 ? Math.round(totalActiveMinutes / totalDays) : 0;

    return NextResponse.json({
      data: dailySummaries,
      stats: {
        totalDays,
        totalActiveMinutes,
        totalIdleMinutes,
        avgActiveMinutes,
      },
      intern,
    });
  }

  // ─── Mode: Raw Logs by Specific Date ────────────────────────────────────
  const dateParam = searchParams.get("date") ?? getWIBDateString();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  }

  const { dayStart, dayEnd } = getWIBDayBounds(dateParam);

  if (isNaN(dayStart.getTime())) {
    return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  }

  const pageParam = searchParams.get("page");
  const limitParam = searchParams.get("limit");

  const where = {
    userId: id,
    timestamp: {
      gte: dayStart,
      lte: dayEnd,
    },
  };

  if (pageParam) {
    const page = Math.max(parseInt(pageParam, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(limitParam || "20", 10) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const [logs, total, allDayLogs] = await Promise.all([
      prisma.presenceLog.findMany({
        where,
        orderBy: { timestamp: "desc" },
        skip,
        take: limit,
      }),
      prisma.presenceLog.count({ where }),
      prisma.presenceLog.findMany({
        where,
        select: { status: true, timestamp: true },
        orderBy: { timestamp: "asc" },
      }),
    ]);

    const dailySummary = summarizeDailyPresence(allDayLogs)[0] ?? null;

    return NextResponse.json({
      data: logs,
      dailySummary,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      intern,
    });
  }

  const logs = await prisma.presenceLog.findMany({
    where,
    orderBy: { timestamp: "asc" },
  });

  const dailySummary = summarizeDailyPresence(logs)[0] ?? null;

  return NextResponse.json({ data: logs, dailySummary, intern });
}
