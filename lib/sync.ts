import { prisma } from "@/lib/prisma";
import { PresenceStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  cleanPersonnelName,
  isStrangerIdentity,
  normalizeEventType,
  type AiEventType,
} from "@/lib/ai-identity";

/**
 * Format log dari GET /api/logs (app_server.py, port 5000).
 * event_type & evidence_url bersifat opsional sesuai FRONTEND_API.md:
 * heartbeat rutin tidak membawa keduanya, snapshot ENTRY membawa evidence_url.
 */
interface RawAILog {
  timestamp?: string;
  personnel_id?: string;
  area_id?: string;
  status?: string;
  physical_state?: string;
  confidence_score?: number;
  event_type?: string;
  evidence_url?: string;
}

function mapStatus(state?: string, status?: string, eventType?: AiEventType | null): PresenceStatus {
  // EXIT / TIMEOUT menandakan sesi personel berakhir -> tidak di tempat
  if (eventType === "EXIT" || eventType === "TIMEOUT") return PresenceStatus.AWAY;
  if (status === "Out-of-Region") return PresenceStatus.AWAY;
  if (state === "Dynamic") return PresenceStatus.ACTIVE;
  if (state === "Static") return PresenceStatus.IDLE;
  return PresenceStatus.AWAY;
}

/** Terima array langsung, atau bentuk terbungkus { logs: [...] } bila kontrak berubah. */
function extractLogs(payload: unknown): RawAILog[] {
  if (Array.isArray(payload)) return payload as RawAILog[];
  if (payload && typeof payload === "object") {
    const maybe = (payload as { logs?: unknown }).logs;
    if (Array.isArray(maybe)) return maybe as RawAILog[];
  }
  return [];
}

export async function syncAILogs(): Promise<{
  inserted: number;
  skipped: number;
  strangersIgnored: number;
  total: number;
}> {
  const url = process.env.AI_LOGS_URL || "http://192.168.8.186:5000/api/logs";

  let rawLogs: RawAILog[] = [];
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { inserted: 0, skipped: 0, strangersIgnored: 0, total: 0 };
    rawLogs = extractLogs(await res.json());
  } catch {
    return { inserted: 0, skipped: 0, strangersIgnored: 0, total: 0 };
  }

  const users = await prisma.user.findMany({
    where: { role: "INTERN" },
    select: { id: true, name: true },
  });
  let inserted = 0;
  let skipped = 0;
  let strangersIgnored = 0;
  let defaultHashedPassword: string | null = null;

  for (const item of rawLogs) {
    if (!item || typeof item.personnel_id !== "string" || typeof item.timestamp !== "string") {
      skipped++;
      continue;
    }

    // Pengaman: orang asing tidak pernah dicocokkan / dibuatkan akun intern
    if (isStrangerIdentity(item.personnel_id, item.event_type)) {
      strangersIgnored++;
      continue;
    }

    const cleanName = cleanPersonnelName(item.personnel_id);
    if (!cleanName) {
      skipped++;
      continue;
    }

    const timestamp = new Date(item.timestamp);
    if (isNaN(timestamp.getTime())) {
      skipped++;
      continue;
    }

    const normalizedTarget = cleanName.toLowerCase();
    let user =
      users.find((u) => u.id === item.personnel_id) ||
      users.find((u) => u.name.trim().toLowerCase() === normalizedTarget) ||
      (normalizedTarget.length >= 3
        ? users.find((u) => u.name.toLowerCase().includes(normalizedTarget))
        : undefined);

    if (!user) {
      const email = `${normalizedTarget.replace(/\s+/g, ".")}@intern.com`;
      try {
        if (!defaultHashedPassword) {
          defaultHashedPassword = await bcrypt.hash("password123", 12);
        }
        user = await prisma.user.create({
          data: {
            name: cleanName,
            email,
            password: defaultHashedPassword,
            role: "INTERN",
          },
          select: { id: true, name: true },
        });
        users.push(user);
      } catch {
        skipped++;
        continue;
      }
    }

    const exists = await prisma.presenceLog.findFirst({
      where: { userId: user.id, timestamp },
      select: { id: true },
    });

    if (exists) {
      skipped++;
      continue;
    }

    await prisma.presenceLog.create({
      data: {
        userId: user.id,
        status: mapStatus(item.physical_state, item.status, normalizeEventType(item.event_type)),
        timestamp,
      },
    });
    inserted++;
  }

  return { inserted, skipped, strangersIgnored, total: rawLogs.length };
}
