/**
 * Klien browser untuk AI Log & Evidence API (app_server.py, port 5000).
 * Kontrak: D:\T A\ai\TA_AI_Bigbox-main\FRONTEND_API.md
 *
 * Server AI berjalan di jaringan lokal mitra, sehingga dari Vercel (atau saat
 * server mati) request bisa gagal. Semua fetcher memakai timeout pendek dan
 * melempar error agar komponen menampilkan status "Server AI Lokal Offline"
 * alih-alih crash.
 */

export const AI_API_URL = (
  process.env.NEXT_PUBLIC_AI_API_URL || "http://127.0.0.1:5000"
).replace(/\/+$/, "");

export const AI_STREAM_URL = (
  process.env.NEXT_PUBLIC_STREAM_SERVER_URL || "http://127.0.0.1:5001"
).replace(/\/+$/, "");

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

const REQUEST_TIMEOUT_MS = 5000;

async function aiFetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${AI_API_URL}${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`AI server HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchStrangers(date?: string, limit = 100): Promise<StrangersResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (date) params.set("date", date);
  const data = await aiFetchJson<Partial<StrangersResponse>>(`/api/strangers?${params.toString()}`);
  const strangers = Array.isArray(data?.strangers) ? data.strangers : [];
  return {
    ok: data?.ok !== false,
    date: typeof data?.date === "string" ? data.date : date ?? "",
    total: typeof data?.total === "number" ? data.total : strangers.length,
    strangers,
  };
}

export async function fetchEvidenceList(
  date: string,
  type: EvidenceType = "all"
): Promise<EvidenceResponse> {
  const params = new URLSearchParams({ type });
  if (date) params.set("date", date);
  const data = await aiFetchJson<Partial<EvidenceResponse>>(`/api/evidence?${params.toString()}`);
  const items = Array.isArray(data?.items) ? data.items : [];
  return {
    ok: data?.ok !== false,
    date: typeof data?.date === "string" ? data.date : date,
    type,
    total: typeof data?.total === "number" ? data.total : items.length,
    items,
  };
}

/**
 * URL absolut gambar bukti. Hanya path relatif "/api/evidence/..." yang diterima
 * agar respons AI tidak bisa menyisipkan URL eksternal sembarangan.
 */
export function evidenceImageSrc(relativeUrl?: string | null): string | null {
  const trimmed = normalizeEvidencePath(relativeUrl);
  if (!trimmed) return null;
  return `${AI_API_URL}${trimmed}`;
}

export function normalizeEvidencePath(relativeUrl?: string | null): string | null {
  if (!relativeUrl || typeof relativeUrl !== "string") return null;
  const trimmed = relativeUrl.trim();
  if (!trimmed.startsWith("/api/evidence/") || trimmed.includes("..")) return null;
  return trimmed;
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
  const res = await fetch(`${AI_API_URL}/api/enroll/from-stranger`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });
  const json = (await res.json()) as EnrollResponse;
  if (!res.ok || !json.ok) {
    throw new Error(json?.message || `Gagal mendaftarkan wajah (HTTP ${res.status})`);
  }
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
  const res = await fetch(`${AI_API_URL}/api/enroll/upload`, {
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
  const res = await fetch(`${AI_STREAM_URL}/api/enroll_status`, {
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(2_000),
  });
  if (!res.ok) throw new Error(`Stream server HTTP ${res.status}`);
  return (await res.json()) as EnrollStatusResponse;
}

export async function startEnrollCapture(
  personnelId: string,
  numSamples: number
): Promise<{ ok: boolean; job?: EnrollJob; message?: string }> {
  const res = await fetch(`${AI_STREAM_URL}/api/enroll_capture`, {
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
