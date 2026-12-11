"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ShieldAlert, RefreshCw, Images, ServerOff, UserX } from "lucide-react";
import {
  AI_API_URL,
  evidenceImageSrc,
  fetchStrangers,
  formatConfidence,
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

const INITIAL_VISIBLE = 6;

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
  const src = evidenceImageSrc(item.evidence_url);
  const area = item.area_id || "Area tidak diketahui";
  const confidence = formatConfidence(item.confidence_score);

  return (
    <li className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/40 p-2.5">
      <EvidenceThumb
        src={src}
        alt={`Foto orang tak dikenal ${time}`}
        className="w-16 h-12 rounded-md shrink-0"
        onOpen={() =>
          src &&
          onPreview({
            src,
            title: `Orang tak dikenal · ${time}`,
            subtitle: `${date} · ${area} · Kemiripan ${confidence}`,
          })
        }
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-foreground truncate">Orang tak dikenal</p>
          <span className="text-xs font-mono tabular-nums text-foreground shrink-0">{time}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-1">
          <p className="text-xs text-muted-foreground truncate">{area}</p>
          <span
            className="text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900 shrink-0"
            title="Skor kemiripan wajah tertinggi terhadap personel terdaftar"
          >
            {confidence}
          </span>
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
  const [showAll, setShowAll] = useState(false);
  const [preview, setPreview] = useState<EvidencePreview | null>(null);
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
  const visible = showAll ? strangers : strangers.slice(0, INITIAL_VISIBLE);
  const online = !error && !!data;
  const total = data?.total ?? strangers.length;

  return (
    <div className="bg-card border border-border/60 rounded-xl p-4 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ShieldAlert
            className={`w-4 h-4 shrink-0 ${
              online && total > 0 ? "text-rose-500" : "text-muted-foreground"
            }`}
            strokeWidth={1.5}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-sm font-medium text-foreground">Peringatan orang tak dikenal</h2>
              {online && (
                <span
                  className={`text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded-md border ${
                    total > 0
                      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900"
                      : "bg-secondary text-muted-foreground border-border/60"
                  }`}
                >
                  {total} hari ini
                </span>
              )}
              <AiServerBadge online={online} checking={isLoading && !data && !error} />
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Wajah di area kerja yang tidak cocok dengan personel terdaftar · pembaruan tiap 10 detik
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/evidence?type=stranger"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border/70 bg-card hover:bg-secondary text-xs font-medium text-foreground transition-colors"
          >
            <Images className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
            Galeri bukti
          </Link>
          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            title="Muat ulang"
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-border/70 bg-card hover:bg-secondary text-foreground transition-colors disabled:opacity-50 cursor-pointer"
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
          <div className="flex items-start gap-3 rounded-lg border border-dashed border-border/80 bg-secondary/30 p-3.5">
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
          <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-secondary/30 p-3.5">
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
            {strangers.length > INITIAL_VISIBLE && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="mt-3 text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                {showAll ? "Tampilkan lebih sedikit" : `Tampilkan semua (${strangers.length})`}
              </button>
            )}
          </div>
        )}
      </div>

      <EvidencePreviewModal preview={preview} onClose={closePreview} />
    </div>
  );
}
