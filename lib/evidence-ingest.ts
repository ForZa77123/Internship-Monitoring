import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeEvidenceUrl } from "@/lib/ai-identity";

export interface RawEvidencePayload {
  timestamp?: unknown;
  personnel_id?: unknown;
  area_id?: unknown;
  status?: unknown;
  physical_state?: unknown;
  confidence_score?: unknown;
  event_type?: unknown;
  evidence_url?: unknown;
  local_evidence_url?: unknown;
}

export function isAuthorizedAiWebhook(request: NextRequest): boolean {
  const apiSecret = request.headers.get("X-API-Secret")?.trim();
  const apiKey = request.headers.get("X-API-Key")?.trim();
  const expectedSecret = process.env.PRESENCE_API_SECRET?.trim();
  const expectedKey = process.env.AI_EDGE_API_KEY?.trim();

  if (expectedSecret && apiSecret === expectedSecret) return true;
  if (expectedKey && apiKey === expectedKey) return true;
  return false;
}

export function parseAiTimestamp(value: unknown): Date {
  if (typeof value !== "string" || !value.trim()) return new Date();
  const raw = value.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(raw)
    ? `${raw.replace(" ", "T")}+07:00`
    : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export async function saveEvidenceSnapshot(
  body: RawEvidencePayload,
  defaultEventType: "ENTRY" | "STRANGER"
) {
  const evidenceUrl = normalizeEvidenceUrl(body.evidence_url);
  if (!evidenceUrl) {
    return { saved: false, reason: "no_valid_evidence_url" as const };
  }

  const localEvidenceUrl = normalizeEvidenceUrl(body.local_evidence_url);
  const eventType =
    typeof body.event_type === "string" && body.event_type.trim()
      ? body.event_type.trim().toUpperCase()
      : defaultEventType;
  const personnelId =
    typeof body.personnel_id === "string" && body.personnel_id.trim()
      ? body.personnel_id.trim()
      : defaultEventType === "STRANGER"
        ? "Unknown"
        : "Unknown";
  const areaId =
    typeof body.area_id === "string" && body.area_id.trim() ? body.area_id.trim() : null;
  const status =
    typeof body.status === "string" && body.status.trim() ? body.status.trim() : null;
  const physicalState =
    typeof body.physical_state === "string" && body.physical_state.trim()
      ? body.physical_state.trim()
      : null;
  const confidenceScore =
    typeof body.confidence_score === "number" && Number.isFinite(body.confidence_score)
      ? body.confidence_score
      : null;
  const capturedAt = parseAiTimestamp(body.timestamp);

  const record = await prisma.evidenceSnapshot.upsert({
    where: { evidenceUrl },
    create: {
      eventType,
      personnelId,
      areaId,
      status,
      physicalState,
      confidenceScore,
      evidenceUrl,
      localEvidenceUrl,
      capturedAt,
    },
    update: {
      eventType,
      personnelId,
      areaId,
      status,
      physicalState,
      confidenceScore,
      localEvidenceUrl: localEvidenceUrl ?? undefined,
    },
  });

  return { saved: true, record };
}
