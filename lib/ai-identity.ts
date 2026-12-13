/**
 * Helper identitas dari modul AI Face Recognition.
 *
 * Kontrak API AI (FRONTEND_API.md) memisahkan peringatan orang asing ke
 * endpoint /api/stranger(s), tetapi web tetap memasang pengaman defensif:
 * personnel_id "Unknown" / "STRANGER" tidak boleh pernah dicocokkan atau
 * dibuatkan akun intern baru secara otomatis di tabel users.
 */

export const AI_EVENT_TYPES = ["ENTRY", "EXIT", "TIMEOUT"] as const;
export type AiEventType = (typeof AI_EVENT_TYPES)[number];

const STRANGER_IDENTIFIERS = new Set([
  "unknown",
  "stranger",
  "unidentified",
  "tidak dikenal",
  "orang asing",
]);

/** Ubah personnel_id AI (mis. "002_Felix_Ferdinandus") menjadi nama bersih ("Felix Ferdinandus"). */
export function cleanPersonnelName(personnelId: string): string {
  return personnelId.replace(/^\d+_/, "").replace(/_/g, " ").trim();
}

/**
 * True jika personnel_id merupakan identitas orang asing / tidak dikenal.
 * Cek dilakukan pada ID mentah maupun nama bersih (mis. "000_Unknown", "STRANGER_1").
 */
export function isStrangerIdentity(personnelId: unknown, eventType?: unknown): boolean {
  if (typeof eventType === "string" && eventType.trim().toUpperCase() === "STRANGER") {
    return true;
  }
  if (typeof personnelId !== "string") return false;

  const raw = personnelId.trim().toLowerCase();
  const clean = cleanPersonnelName(personnelId).toLowerCase();
  if (!raw || !clean) return false;

  return [raw, clean].some(
    (value) =>
      STRANGER_IDENTIFIERS.has(value) ||
      /^(unknown|stranger)(\s|_|-|\d|$)/.test(value)
  );
}

/** Normalisasi event_type opsional; nilai di luar kontrak diabaikan (bukan error). */
export function normalizeEventType(value: unknown): AiEventType | null {
  if (typeof value !== "string") return null;
  const upper = value.trim().toUpperCase();
  return (AI_EVENT_TYPES as readonly string[]).includes(upper) ? (upper as AiEventType) : null;
}

/** Terima evidence_url relatif ("/api/evidence/...") atau URL HTTPS publik (mis. Supabase Storage). */
export function normalizeEvidenceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("..")) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/api/evidence/")) return trimmed;
  return null;
}
