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
  if (!relativeUrl || typeof relativeUrl !== "string") return null;
  const trimmed = relativeUrl.trim();
  if (!trimmed.startsWith("/api/evidence/") || trimmed.includes("..")) return null;
  return `${AI_API_URL}${trimmed}`;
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
