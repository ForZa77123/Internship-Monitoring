"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { RefreshCw, ServerOff, ImageOff, UserPlus, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  AI_API_URL,
  evidenceImageSrc,
  fetchEvidenceList,
  normalizeEvidencePath,
  splitAiTimestamp,
  todayLocalDate,
  type EvidenceItem,
  type EvidenceResponse,
  type EvidenceType,
} from "@/lib/ai-client";
import {
  AiServerBadge,
  EvidencePreviewModal,
  EvidenceThumb,
  type EvidencePreview,
} from "@/components/admin/EvidencePreviewModal";
import { EnrollModal } from "@/components/admin/EnrollModal";
import { PaginationBar } from "@/components/ui/pagination-bar";

const TYPE_FILTERS: { value: EvidenceType; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "entry", label: "Masuk / Entry" },
  { value: "stranger", label: "Orang Asing / Stranger" },
];

/**
 * Ambil nama personel & jam dari nama file AI.
 * Entry   : "001_Roihan_090012_120.jpg"   -> { name: "Roihan", time: "09:00:12" }
 * Stranger: "stranger_101422_512.jpg"     -> { name: "Orang tak dikenal", time: "10:14:22" }
 */
function describeEvidence(item: EvidenceItem): { name: string; time: string; isStranger: boolean } {
  const isStranger = item.type === "stranger";
  const base = String(item.filename || "").replace(/\.[a-z0-9]+$/i, "");
  const match = base.match(/^(?:\d+_)?(.+?)_(\d{2})(\d{2})(\d{2})(?:_\d+)?$/);

  const fromModified = splitAiTimestamp(item.modified_at).time;
  const fromFilename = match ? `${match[2]}:${match[3]}:${match[4]}` : "—";
  const time = fromModified !== "—" ? fromModified : fromFilename;

  if (isStranger) return { name: "Orang tak dikenal", time, isStranger };
  const name = match ? match[1].replace(/_/g, " ").trim() : base || "Personel";
  return { name, time, isStranger };
}

function TypeBadge({ isStranger }: { isStranger: boolean }) {
  return isStranger ? (
    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900">
      Orang asing
    </span>
  ) : (
    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900">
      Masuk
    </span>
  );
}

const PAGE_SIZE = 20;

interface EvidenceGalleryProps {
  initialType?: EvidenceType;
}

/** Galeri foto bukti deteksi harian dari GET {NEXT_PUBLIC_AI_API_URL}/api/evidence. */
export function EvidenceGallery({ initialType = "all" }: EvidenceGalleryProps) {
  const [date, setDate] = useState<string>(() => todayLocalDate());
  const [type, setType] = useState<EvidenceType>(initialType);
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<EvidencePreview | null>(null);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const closePreview = useCallback(() => setPreview(null), []);

  useEffect(() => {
    setPage(1);
  }, [date, type]);

  const isToday = date === todayLocalDate();

  const { data, error, isLoading, isValidating, mutate } = useSWR<EvidenceResponse>(
    date ? ["ai:evidence", date, type] : null,
    () => fetchEvidenceList(date, type),
    {
      refreshInterval: isToday ? 30_000 : 0,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
      keepPreviousData: true,
    }
  );

  const items = useMemo(
    () =>
      [...(data?.items ?? [])].sort((a, b) =>
        String(b.modified_at ?? b.filename).localeCompare(String(a.modified_at ?? a.filename))
      ),
    [data]
  );
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pagedItems = items.slice(startIndex, startIndex + PAGE_SIZE);
  const online = !error && !!data;

  return (
    <div className="space-y-4">
      <div className="bg-card rounded-md p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div>
              <label htmlFor="evidence-date" className="block text-xs font-medium text-muted-foreground mb-1.5">
                Tanggal
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="evidence-date"
                  type="date"
                  value={date}
                  max={todayLocalDate()}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-9 w-[170px]"
                />
                {!isToday && (
                  <button
                    type="button"
                    onClick={() => setDate(todayLocalDate())}
                    className="h-9 px-3 rounded-lg border border-border/70 bg-card hover:bg-secondary text-xs font-medium text-foreground transition-colors cursor-pointer"
                  >
                    Hari ini
                  </button>
                )}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-muted-foreground mb-1.5">Jenis bukti</span>
              <div
                role="radiogroup"
                aria-label="Filter jenis bukti"
                className="inline-flex flex-wrap items-center gap-1 bg-secondary/60 border border-border/60 p-1 rounded-lg"
              >
                {TYPE_FILTERS.map((filter) => {
                  const active = type === filter.value;
                  return (
                    <button
                      key={filter.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setType(filter.value)}
                      className={`h-7 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-card text-foreground border border-border/70 shadow-sm"
                          : "text-muted-foreground hover:text-foreground border border-transparent"
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <AiServerBadge online={online} checking={isLoading && !data && !error} />
            {online && (
              <span className="text-xs text-muted-foreground tabular-nums">{data?.total ?? items.length} foto</span>
            )}
            <button
              type="button"
              onClick={() => setEnrollOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Enroll AI
            </button>
            <button
              type="button"
              onClick={() => mutate()}
              disabled={isValidating}
              title="Perbarui"
              aria-label="Perbarui"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-secondary/70 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isValidating ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md bg-card p-8 text-center">
          <div className="w-11 h-11 rounded-lg bg-secondary flex items-center justify-center mx-auto mb-3">
            <ServerOff className="w-5 h-5 text-muted-foreground" strokeWidth={1.5} />
          </div>
          <h3 className="text-sm font-medium text-foreground">Server AI Lokal Offline</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto break-words">
            Galeri foto bukti dibaca langsung dari <code className="font-mono">{AI_API_URL}</code>. Jalankan{" "}
            <code className="font-mono">app_server.py</code> di jaringan yang sama dengan perangkat ini, lalu klik
            Perbarui.
          </p>
        </div>
      )}

      {!error && isLoading && !data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="rounded-xl border border-border/60 bg-card overflow-hidden">
              <div className="aspect-[4/3] shimmer-line" />
              <div className="p-3 space-y-2">
                <div className="h-3 shimmer-line rounded w-2/3" />
                <div className="h-2.5 shimmer-line rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!error && data && items.length === 0 && (
        <div className="rounded-xl border border-border/60 bg-card p-12 text-center">
          <ImageOff className="w-8 h-8 text-muted-foreground mx-auto mb-3" strokeWidth={1.5} />
          <h3 className="text-sm font-medium text-foreground mb-1">Belum ada foto bukti</h3>
          <p className="text-xs text-muted-foreground">
            Tidak ada snapshot {type === "entry" ? "masuk" : type === "stranger" ? "orang asing" : ""} pada tanggal{" "}
            {date}.
          </p>
        </div>
      )}

      {!error && items.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {pagedItems.map((item) => {
              const evidencePath = normalizeEvidencePath(item.url);
              const src = evidenceImageSrc(evidencePath);
              const info = describeEvidence(item);
              const openLightbox = () => {
                if (!src) return;
                setPreview({
                  src,
                  title: `${info.name} · ${info.time}`,
                  subtitle: `${item.filename} · ${date}${
                    typeof item.size_kb === "number" ? ` · ${item.size_kb.toFixed(1)} KB` : ""
                  }`,
                  evidencePath: evidencePath ?? undefined,
                  isStranger: info.isStranger,
                  enrolledAs: item.enrolled_as,
                });
              };
              return (
                <div
                  key={item.url || item.filename}
                  className="rounded-md bg-card overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none"
                >
                  <EvidenceThumb
                    src={src}
                    alt={`${info.name} ${info.time}`}
                    className="w-full aspect-[4/3] border-0"
                    onOpen={openLightbox}
                  />
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{info.name}</p>
                      <span className="text-xs font-mono tabular-nums text-foreground shrink-0">{info.time}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <p className="text-[11px] text-muted-foreground truncate" title={item.filename}>
                        {item.filename}
                      </p>
                      <TypeBadge isStranger={info.isStranger} />
                    </div>
                    {info.isStranger && (
                      <div className="mt-2 pt-2 border-t border-border/50">
                        {item.enrolled_as ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Terdaftar: {item.enrolled_as}
                          </span>
                        ) : (
                          src && (
                            <button
                              type="button"
                              onClick={openLightbox}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                            >
                              <UserPlus className="w-3 h-3" />
                              + Daftarkan ke Otak AI
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            totalItems={items.length}
            itemLabel="foto"
            onPageChange={(next) => {
              setPage(next);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </>
      )}

      <EvidencePreviewModal preview={preview} onClose={closePreview} />
      <EnrollModal open={enrollOpen} onClose={() => setEnrollOpen(false)} />
    </div>
  );
}
