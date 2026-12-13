/**
 * Klien browser untuk AI Edge Gateway (Single-Port Gateway di port 5000 / Cloudflare Tunnel).
 * Semua request API & mutasi Enrollment dikirim lewat Next.js proxy `/api/ai-edge/*`
 * agar `AI_EDGE_API_KEY` (`X-API-Key`) tetap aman di server, sementara foto Supabase
 * dan snapshot tetap tersedia 24/7 lewat `/api/evidence-snapshots` walau PC AI mati.
 */

export const AI_EDGE_URL = (
  process.env.NEXT_PUBLIC_AI_EDGE_URL ||
  process.env.NEXT_PUBLIC_AI_API_URL ||
  process.env.NEXT_PUBLIC_STREAM_SERVER_URL ||
  "http://127.0.0.1:5000"
).replace(/\/+$/, "");

export const AI_API_URL = AI_EDGE_URL;
export const AI_STREAM_URL = AI_EDGE_URL;

export type EvidenceType = "all" | "entry" | "stranger";

export interface StrangerAlert {
  timestamp: string;
  personnel_id: string;
  area_id?: string;
  status?: string;
  physical_state?: string;
  confidence_score?: number;
  event_type?: string;
  evidence_url?: string;
  enrolled_as?: string;
  enrolled_at?: string;
  has_face_crop?: boolean;
}

export interface StrangersResponse {
  ok: boolean;
  date: string;
  total: number;
  strangers: StrangerAlert[];
}

export interface EvidenceItem {
  filename: string;
  type: "entry" | "stranger" | string;
  url: string;
  size_kb?: number;
  modified_at?: string;
  enrolled_as?: string;
  enrolled_at?: string;
  has_face_crop?: boolean;
}

export interface PersonnelItem {
  personnel_id: string;
  dataset_photos: number;
  prototype_vectors: number;
  enrolled: boolean;
  is_system: boolean;
}

export interface PersonnelResponse {
  ok: boolean;
  personnel: PersonnelItem[];
}

export interface EnrollJob {
  active: boolean;
  personnel_id: string;
  target_samples: number;
  captured_count: number;
  status: "idle" | "capturing" | "training" | "completed" | "error" | string;
  message: string;
}

export interface EnrollStatusResponse {
  ok: boolean;
  job: EnrollJob;
  registered_personnel: string[];
}

export interface EnrollSkippedItem {
  url: string;
  reason: string;
}

export interface EnrollResponse {
  ok: boolean;
  personnel_id?: string;
  is_new_person?: boolean;
  enrolled_photos?: number;
  saved_crops?: number;
  skipped_photos?: number;
  added_vectors?: number;
  total_vectors?: number;
  enrolled_urls?: string[];
  skipped?: EnrollSkippedItem[];
  reloaded?: boolean;
  message: string;
}

export interface EvidenceResponse {
  ok: boolean;
  date: string;
  type: EvidenceType;
  total: number;
  items: EvidenceItem[];
}

const REQUEST_TIMEOUT_MS = 6000;

function proxyUrl(path: string): string {
  const clean = path.startsWith("/") ? path.slice(1) : path;
  return `/api/ai-edge/${clean}`;
}

async function aiFetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(proxyUrl(path), {
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`AI server HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchStrangers(date?: string, limit = 100): Promise<StrangersResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (date) params.set("date", date);

  const [edgeResult, dbResult] = await Promise.allSettled([
    aiFetchJson<Partial<StrangersResponse>>(`/api/strangers?${params.toString()}`),
    fetch(`/api/evidence-snapshots?type=stranger&${params.toString()}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).then(async (r) => {
      if (!r.ok) throw new Error(`DB HTTP ${r.status}`);
      return (await r.json()) as { ok: boolean; strangers?: StrangerAlert[] };
    }),
  ]);

  const edgeStrangers =
    edgeResult.status === "fulfilled" && Array.isArray(edgeResult.value?.strangers)
      ? edgeResult.value.strangers
      : [];
  const dbStrangers =
    dbResult.status === "fulfilled" && Array.isArray(dbResult.value?.strangers)
      ? dbResult.value.strangers
      : [];

  if (edgeResult.status === "rejected" && dbResult.status === "rejected") {
    throw edgeResult.reason;
  }

  const byKey = new Map<string, StrangerAlert>();
  for (const item of dbStrangers) {
    const key = item.evidence_url || `${item.timestamp}-${item.personnel_id}`;
    byKey.set(key, item);
  }
  for (const item of edgeStrangers) {
    const key = item.evidence_url || `${item.timestamp}-${item.personnel_id}`;
    const existing = byKey.get(key);
    byKey.set(key, existing ? { ...existing, ...item, enrolled_as: item.enrolled_as || existing.enrolled_as } : item);
  }

  const strangers = Array.from(byKey.values());
  return {
    ok: true,
    date:
      edgeResult.status === "fulfilled" && typeof edgeResult.value?.date === "string"
        ? edgeResult.value.date
        : date ?? "",
    total: strangers.length,
    strangers,
  };
}

export async function fetchEvidenceList(
  date: string,
  type: EvidenceType = "all"
): Promise<EvidenceResponse> {
  const params = new URLSearchParams({ type });
  if (date) params.set("date", date);

  const [edgeResult, dbResult] = await Promise.allSettled([
    aiFetchJson<Partial<EvidenceResponse>>(`/api/evidence?${params.toString()}`),
    fetch(`/api/evidence-snapshots?${params.toString()}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).then(async (r) => {
      if (!r.ok) throw new Error(`DB HTTP ${r.status}`);
      return (await r.json()) as { ok: boolean; items?: EvidenceItem[] };
    }),
  ]);

  const edgeItems =
    edgeResult.status === "fulfilled" && Array.isArray(edgeResult.value?.items)
      ? edgeResult.value.items
      : [];
  const dbItems =
    dbResult.status === "fulfilled" && Array.isArray(dbResult.value?.items)
      ? dbResult.value.items
      : [];

  if (edgeResult.status === "rejected" && dbResult.status === "rejected") {
    throw edgeResult.reason;
  }

  const byUrl = new Map<string, EvidenceItem>();
  for (const item of dbItems) {
    byUrl.set(item.url || item.filename, item);
  }
  for (const item of edgeItems) {
    const key = item.url || item.filename;
    const existing = byUrl.get(key);
    byUrl.set(key, existing ? { ...existing, ...item, enrolled_as: item.enrolled_as || existing.enrolled_as } : item);
  }

  const items = Array.from(byUrl.values());
  return {
    ok: true,
    date:
      edgeResult.status === "fulfilled" && typeof edgeResult.value?.date === "string"
        ? edgeResult.value.date
        : date,
    type,
    total: items.length,
    items,
  };
}

/**
 * Resolve URL media: URL publik Supabase (https://...) langsung dipakai tanpa
 * ditempeli base URL lokal, sedangkan path relatif "/api/evidence/..." ditempel ke edgeBaseUrl.
 */
export function resolveMediaUrl(url?: string | null, edgeBaseUrl = AI_EDGE_URL): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes("..")) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = edgeBaseUrl.replace(/\/+$/, "");
  return `${base}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

export function evidenceImageSrc(relativeUrl?: string | null): string | null {
  const trimmed = normalizeEvidencePath(relativeUrl);
  if (!trimmed) return null;
  const resolved = resolveMediaUrl(trimmed, AI_EDGE_URL);
  return resolved || null;
}

export function normalizeEvidencePath(relativeUrl?: string | null): string | null {
  if (!relativeUrl || typeof relativeUrl !== "string") return null;
  const trimmed = relativeUrl.trim();
  if (!trimmed || trimmed.includes("..")) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/api/evidence/")) return trimmed;
  return null;
}

export async function fetchPersonnel(): Promise<PersonnelResponse> {
  const data = await aiFetchJson<Partial<PersonnelResponse>>("/api/personnel");
  return {
    ok: data?.ok !== false,
    personnel: Array.isArray(data?.personnel) ? data.personnel : [],
  };
}

export async function enrollFromStranger(payload: {
  personnel_id: string;
  evidence_urls: string[];
}): Promise<EnrollResponse> {
  const res = await fetch(proxyUrl("/api/enroll/from-stranger"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });
  const json = (await res.json()) as EnrollResponse;
  if (!res.ok || !json.ok) {
    throw new Error(json?.message || `Gagal mendaftarkan wajah (HTTP ${res.status})`);
  }

  // Sinkronkan badge enrolled_as di Supabase DB agar konsisten di semua device
  const enrolledUrls =
    Array.isArray(json.enrolled_urls) && json.enrolled_urls.length > 0
      ? json.enrolled_urls
      : payload.evidence_urls;
  fetch("/api/evidence-snapshots", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      personnel_id: json.personnel_id || payload.personnel_id,
      evidence_urls: enrolledUrls,
    }),
  }).catch(() => {});

  return json;
}

export async function enrollUploadPhotos(
  personnelId: string,
  files: File[]
): Promise<EnrollResponse> {
  const form = new FormData();
  form.append("personnel_id", personnelId);
  for (const file of files) {
    form.append("photos", file);
  }
  const res = await fetch(proxyUrl("/api/enroll/upload"), {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const json = (await res.json()) as EnrollResponse;
  if (!res.ok || !json.ok) {
    throw new Error(json?.message || `Gagal mengunggah foto (HTTP ${res.status})`);
  }
  return json;
}

export async function fetchEnrollStatus(signal?: AbortSignal): Promise<EnrollStatusResponse> {
  return aiFetchJson<EnrollStatusResponse>("/api/enroll_status", signal);
}

export async function startEnrollCapture(
  personnelId: string,
  numSamples: number
): Promise<{ ok: boolean; job?: EnrollJob; message?: string }> {
  const res = await fetch(proxyUrl("/api/enroll_capture"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ personnel_id: personnelId, num_samples: numSamples }),
    signal: AbortSignal.timeout(5_000),
  });
  const json = (await res.json()) as { ok: boolean; job?: EnrollJob; message?: string };
  if (!res.ok || !json.ok) {
    throw new Error(json?.message || `Gagal memulai auto-capture (HTTP ${res.status})`);
  }
  return json;
}

/** Tanggal lokal (WIB di perangkat admin) dalam format YYYY-MM-DD. */
export function todayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Pecah "2026-11-30 10:14:22" menjadi { date, time } tanpa bergantung zona waktu browser. */
export function splitAiTimestamp(value?: string | null): { date: string; time: string } {
  if (!value || typeof value !== "string") return { date: "—", time: "—" };
  const [datePart, timePart] = value.trim().replace("T", " ").split(" ");
  return {
    date: datePart || "—",
    time: timePart ? timePart.slice(0, 8) : "—",
  };
}

/** confidence_score 0..1 -> "41%". Nilai > 1 dianggap sudah dalam persen. */
export function formatConfidence(score?: number | null): string {
  if (typeof score !== "number" || !Number.isFinite(score)) return "—";
  const pct = score <= 1 ? score * 100 : score;
  return `${Math.round(Math.max(0, Math.min(100, pct)))}%`;
}
