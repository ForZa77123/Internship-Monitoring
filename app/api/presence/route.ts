import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PresenceStatus } from "@prisma/client";
import { checkRateLimit } from "@/lib/rate-limit";
import bcrypt from "bcryptjs";
import {
  cleanPersonnelName,
  isStrangerIdentity,
  normalizeEventType,
} from "@/lib/ai-identity";

/**
 * POST /api/presence
 *
 * Secure webhook endpoint for the external Python face-recognition AI module.
 * Authentication: X-API-Secret header must match PRESENCE_API_SECRET env var.
 *
 * Expected payload:
 * {
 *   "internId": string,                       // atau "personnel_id" (format log AI mentah)
 *   "status": "ACTIVE" | "IDLE" | "AWAY",     // atau "In-Region" / "Out-of-Region" + physical_state
 *   "timestamp": ISO datetime string,
 *   "event_type"?: "ENTRY" | "EXIT" | "TIMEOUT",   // opsional (FRONTEND_API.md)
 *   "evidence_url"?: "/api/evidence/..."          // opsional, tidak disimpan di DB web
 * }
 *
 * personnel_id "Unknown" / "STRANGER" diabaikan dan TIDAK pernah dibuatkan akun intern.
 */

interface PresencePayload {
  internId?: unknown;
  personnel_id?: unknown;
  status?: unknown;
  physical_state?: unknown;
  timestamp?: unknown;
  event_type?: unknown;
  evidence_url?: unknown;
}

/** Terima status enum web (ACTIVE/IDLE/AWAY) maupun status mentah AI (In-Region/Out-of-Region). */
function resolveStatus(body: PresencePayload): string | null {
  const eventType = normalizeEventType(body.event_type);
  if (eventType === "EXIT" || eventType === "TIMEOUT") return PresenceStatus.AWAY;

  if (typeof body.status !== "string") return null;
  const status = body.status.trim();
  if (status === "Out-of-Region") return PresenceStatus.AWAY;
  if (status === "In-Region") {
    return body.physical_state === "Dynamic" ? PresenceStatus.ACTIVE : PresenceStatus.IDLE;
  }
  return status.toUpperCase();
}
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  
  if (!checkRateLimit(`presence:${ip}`, 60, 60000)) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429 }
    );
  }

  const apiSecret = request.headers.get("X-API-Secret");

  if (!apiSecret || !process.env.PRESENCE_API_SECRET || apiSecret !== process.env.PRESENCE_API_SECRET) {
    return NextResponse.json(
      { error: "Unauthorized: Invalid or missing API secret." },
      { status: 401 }
    );
  }

  // ── Parse & validate request body ─────────────────────────────────────────
  let body: PresencePayload;

  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    body = parsed as PresencePayload;
  } catch {
    return NextResponse.json(
      { error: "Bad Request: Invalid JSON body." },
      { status: 400 }
    );
  }

  const rawId = typeof body.internId === "string" ? body.internId : body.personnel_id;
  const internId = typeof rawId === "string" ? rawId.trim() : "";
  const timestamp = typeof body.timestamp === "string" ? body.timestamp : "";

  // Pengaman: orang asing / tidak dikenal tidak pernah diproses sebagai intern
  if (isStrangerIdentity(internId, body.event_type)) {
    return NextResponse.json(
      {
        message: "Ignored: stranger/unknown identity is not recorded as intern presence.",
        ignored: true,
      },
      { status: 200 }
    );
  }

  const status = resolveStatus(body);

  // Validate required fields
  if (!internId || !status || !timestamp) {
    return NextResponse.json(
      { error: "Bad Request: internId, status, and timestamp are required." },
      { status: 400 }
    );
  }

  // Validate status enum
  const validStatuses: string[] = Object.values(PresenceStatus);
  if (!validStatuses.includes(status)) {
    return NextResponse.json(
      {
        error: `Bad Request: status must be one of ${validStatuses.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  const parsedTimestamp = new Date(timestamp);
  if (isNaN(parsedTimestamp.getTime())) {
    return NextResponse.json(
      { error: "Bad Request: timestamp must be a valid ISO date string." },
      { status: 400 }
    );
  }

  const now = Date.now();
  const timestampMs = parsedTimestamp.getTime();
  const fiveMinutesMs = 5 * 60 * 1000;
  
  if (timestampMs > now + fiveMinutesMs || timestampMs < now - 24 * 60 * 60 * 1000) {
    return NextResponse.json(
      { error: "Bad Request: timestamp must be within the last 24 hours and not in the future." },
      { status: 400 }
    );
  }

  // ── Verify intern exists (match exact ID OR AI personnel_id e.g. "002_Felix") ──
  let intern = await prisma.user.findFirst({
    where: { id: internId, role: "INTERN" },
  });

  if (!intern) {
    const cleanName = cleanPersonnelName(internId);
    const normalizedTarget = cleanName.toLowerCase();
    if (normalizedTarget.length >= 2) {
      const allInterns = await prisma.user.findMany({
        where: { role: "INTERN" },
        select: { id: true, name: true },
      });
      const matched =
        allInterns.find((u) => u.name.trim().toLowerCase() === normalizedTarget) ||
        (normalizedTarget.length >= 3
          ? allInterns.find((u) => u.name.toLowerCase().includes(normalizedTarget))
          : undefined);
      if (matched) {
        intern = await prisma.user.findUnique({ where: { id: matched.id } });
      } else {
        // Auto-create intern account (selaras dengan lib/sync.ts) agar data AI peserta baru tidak ditolak 404
        const email = `${normalizedTarget.replace(/\s+/g, ".")}@intern.com`;
        const hashedPassword = await bcrypt.hash("password123", 12);
        intern = await prisma.user.upsert({
          where: { email },
          update: {},
          create: {
            name: cleanName,
            email,
            password: hashedPassword,
            role: "INTERN",
          },
        });
      }
    }
  }

  if (!intern) {
    return NextResponse.json(
      { error: `Not Found: No intern found matching "${internId}".` },
      { status: 404 }
    );
  }

  // ── Create presence log (skip exact duplicate timestamp) ───────────────────
  const existing = await prisma.presenceLog.findFirst({
    where: { userId: intern.id, timestamp: parsedTimestamp },
    select: { id: true },
  });

  if (existing) {
    return NextResponse.json(
      { message: "Presence log already recorded.", data: existing },
      { status: 200 }
    );
  }

  const log = await prisma.presenceLog.create({
    data: {
      userId: intern.id,
      status: status as PresenceStatus,
      timestamp: parsedTimestamp,
    },
  });

  return NextResponse.json(
    {
      message: "Presence log recorded successfully.",
      data: log,
    },
    { status: 201 }
  );
}
