"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  ShieldAlert,
  RefreshCw,
  Images,
  ServerOff,
  UserX,
  UserPlus,
  CheckCircle2,
} from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import {
  AI_API_URL,
  evidenceImageSrc,
  fetchStrangers,
  formatConfidence,
  normalizeEvidencePath,
  splitAiTimestamp,
  type StrangerAlert,
  type StrangersResponse,
} from "@/lib/ai-client";
import {
  AiServerBadge,
  EvidencePreviewModal,
  EvidenceThumb,
  type EvidencePreview,
} from "@/components/admin/EvidencePreviewModal";
import { EnrollModal } from "@/components/admin/EnrollModal";

const PAGE_SIZE = 10;

function sortNewestFirst(items: StrangerAlert[]): StrangerAlert[] {
  return [...items].sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
}

function StrangerRow({
  item,
  onPreview,
}: {
  item: StrangerAlert;
  onPreview: (preview: EvidencePreview) => void;
}) {
  const { date, time } = splitAiTimestamp(item.timestamp);
  const evidencePath = normalizeEvidencePath(item.evidence_url);
  const src = evidenceImageSrc(evidencePath);
  const area = item.area_id || "Area tidak diketahui";
  const confidence = formatConfidence(item.confidence_score);

  const openLightbox = () => {
    if (!src) return;
    onPreview({
      src,
      title: `Orang tak dikenal · ${time}`,
      subtitle: `${date} · ${area} · Kemiripan ${confidence}`,
      evidencePath: evidencePath ?? undefined,
      isStranger: true,
      enrolledAs: item.enrolled_as,
    });
  };

  return (
    <li className="flex items-center gap-3 rounded-md bg-secondary/50 p-2.5">
      <EvidenceThumb
        src={src}
        alt={`Foto orang tak dikenal ${time}`}
        className="w-16 h-12 rounded shrink-0 border-0"
        onOpen={openLightbox}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-foreground truncate">Orang tak dikenal</p>
          <span className="text-xs font-mono tabular-nums text-foreground shrink-0">{time}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-1">
          <p className="text-xs text-muted-foreground truncate">{area}</p>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="text-xs text-muted-foreground tabular-nums"
              title="Skor kemiripan wajah tertinggi terhadap personel terdaftar"
            >
              {confidence}
            </span>
            {item.enrolled_as ? (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-2.5 h-2.5" />
                Terdaftar: {item.enrolled_as}
              </span>
            ) : (
              src && (
                <button
                  type="button"
                  onClick={openLightbox}
                  className="inline-flex items-center gap-1 rounded bg-primary/10 hover:bg-primary/20 px-1.5 py-0.5 text-[10px] font-medium text-primary transition-colors cursor-pointer"
                >
                  <UserPlus className="w-2.5 h-2.5" />
                  + Daftarkan
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/**
 * Panel peringatan orang asing (Unknown / STRANGER) dari server AI lokal.
 * Polling GET {NEXT_PUBLIC_AI_API_URL}/api/strangers setiap 10 detik.
 */
export function StrangerAlertPanel() {
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<EvidencePreview | null>(null);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const closePreview = useCallback(() => setPreview(null), []);

  const { data, error, isLoading, isValidating, mutate } = useSWR<StrangersResponse>(
    "ai:strangers:today",
    () => fetchStrangers(),
    {
      refreshInterval: 10_000,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
      dedupingInterval: 5_000,
    }
  );

  const strangers = useMemo(() => sortNewestFirst(data?.strangers ?? []), [data]);
  const totalPages = Math.max(1, Math.ceil(strangers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visible = strangers.slice(startIndex, startIndex + PAGE_SIZE);
  const online = !error && !!data;
  const total = data?.total ?? strangers.length;

  return (
    <div className="bg-card rounded-md p-5 mb-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldAlert className="w-4 h-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h2 className="text-sm font-medium text-foreground">
              Peringatan orang tak dikenal
            </h2>
            {online && (
              <span className="text-xs text-muted-foreground tabular-nums">
                · {total} hari ini
              </span>
            )}
            {!online && (
              <AiServerBadge online={false} checking={isLoading && !data && !error} />
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEnrollOpen(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
            Enroll AI
          </button>
          <Link
            href="/admin/evidence?type=stranger"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-secondary/70 hover:bg-secondary text-xs font-medium text-foreground transition-colors"
          >
            <Images className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
            Galeri bukti
          </Link>
          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            title="Muat ulang"
            aria-label="Muat ulang"
            className="inline-flex items-center justify-center h-8 w-8 rounded-md bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-muted-foreground ${isValidating ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
          </button>
        </div>
      </div>

      <div className="mt-4">
        {error && (
          <div className="flex items-start gap-3 rounded-md bg-secondary/50 p-3.5">
            <ServerOff className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Server AI lokal tidak terjangkau</p>
              <p className="text-xs text-muted-foreground mt-0.5 break-words">
                Panel ini aktif saat <code className="font-mono">app_server.py</code> berjalan di{" "}
                <code className="font-mono">{AI_API_URL}</code> dan dapat diakses dari perangkat ini.
                Mencoba lagi otomatis setiap 10 detik.
              </p>
            </div>
          </div>
        )}

        {!error && isLoading && !data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-[70px] rounded-lg border border-border/60 shimmer-line" />
            ))}
          </div>
        )}

        {!error && data && strangers.length === 0 && (
          <div className="flex items-center gap-3 rounded-md bg-secondary/50 p-3.5">
            <UserX className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
            <p className="text-sm text-muted-foreground">
              Belum ada orang tak dikenal yang terdeteksi hari ini.
            </p>
          </div>
        )}

        {strangers.length > 0 && (
          <div className={error ? "mt-3 opacity-60" : ""}>
            {error && (
              <p className="text-xs text-muted-foreground mb-2">Data terakhir sebelum koneksi terputus:</p>
            )}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visible.map((item, idx) => (
                <StrangerRow
                  key={`${item.timestamp}-${item.evidence_url ?? idx}`}
                  item={item}
                  onPreview={setPreview}
                />
              ))}
            </ul>
            <PaginationBar
              page={currentPage}
              totalPages={totalPages}
              totalItems={strangers.length}
              itemLabel="peringatan"
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      <EvidencePreviewModal preview={preview} onClose={closePreview} />
      <EnrollModal open={enrollOpen} onClose={() => setEnrollOpen(false)} />
    </div>
  );
}
