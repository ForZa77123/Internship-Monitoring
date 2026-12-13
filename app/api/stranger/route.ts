import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isAuthorizedAiWebhook,
  saveEvidenceSnapshot,
  type RawEvidencePayload,
} from "@/lib/evidence-ingest";

/**
 * POST /api/stranger
 * Menerima peringatan subjek tak dikenal (STRANGER) dengan evidence_url Supabase.
 */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  if (!checkRateLimit(`ai-stranger:${ip}`, 120, 60000)) {
    return NextResponse.json({ ok: false, error: "Too many requests." }, { status: 429 });
  }

  if (!isAuthorizedAiWebhook(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  let body: RawEvidencePayload;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid JSON");
    }
    body = parsed as RawEvidencePayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const result = await saveEvidenceSnapshot(body, "STRANGER");
  return NextResponse.json({ ok: true, saved: result.saved });
}
