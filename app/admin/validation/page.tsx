"use client";

import { useState } from "react";
import useSWR from "swr";
import { format, differenceInMinutes } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatProductiveTime, calculateDiscrepancy } from "@/lib/utils";

interface DiscrepancyResult {
  activityMinutes: number;
  activePresenceMinutes: number;
  discrepancyMinutes: number;
  hasFlaggedDiscrepancy: boolean;
}

interface ActivityLog {
  id: string;
  userId: string;
  taskTitle: string;
  description: string;
  startTime: string;
  endTime: string;
  isValidated: boolean;
  validationStatus: "APPROVED" | "REJECTED" | null;
  validationNote: string | null;
  validatedAt: string | null;
  discrepancy?: DiscrepancyResult;
  user: {
    id: string;
    name: string;
    email: string;
    department?: string | null;
  };
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

function ValidationRow({ log, onValidated }: { log: ActivityLog; onValidated: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [localStatus, setLocalStatus] = useState(log.validationStatus);

  const activityMinutes = differenceInMinutes(
    new Date(log.endTime),
    new Date(log.startTime)
  );

  const discrepancy =
    log.discrepancy ??
    calculateDiscrepancy(new Date(log.startTime), new Date(log.endTime), []);

  const hasFlaggedDiscrepancy = discrepancy.hasFlaggedDiscrepancy;
  const matchPercentage =
    activityMinutes > 0
      ? Math.min(100, Math.round((discrepancy.activePresenceMinutes / activityMinutes) * 100))
      : 0;

  const statusMeta =
    localStatus === "APPROVED"
      ? {
          label: "Disetujui",
          dotClass: "bg-emerald-500",
          textClass: "text-emerald-600 dark:text-emerald-400",
        }
      : localStatus === "REJECTED"
      ? {
          label: "Ditolak",
          dotClass: "bg-rose-500",
          textClass: "text-rose-600 dark:text-rose-400",
        }
      : hasFlaggedDiscrepancy
      ? {
          label: "Perlu cek ulang",
          dotClass: "bg-amber-500",
          textClass: "text-amber-600 dark:text-amber-400",
        }
      : {
          label: "Menunggu",
          dotClass: "bg-muted-foreground/50",
          textClass: "text-muted-foreground",
        };

  const handleValidate = async (action: "APPROVED" | "REJECTED") => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/activity-logs/${log.id}/validate`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });

      if (res.ok) {
        setLocalStatus(action);
        setExpanded(false);
        onValidated();
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="border border-border/60 rounded-xl bg-card overflow-hidden transition-colors hover:border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm text-foreground">
              {log.user.name}
            </span>
            {log.user.department && (
              <span className="text-xs text-muted-foreground">
                · {log.user.department}
              </span>
            )}
            <span className="text-border">·</span>
            <span className="text-sm text-foreground truncate">
              {log.taskTitle}
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs text-muted-foreground tabular-nums">
            <span>
              {format(new Date(log.startTime), "d MMM yyyy, HH:mm", { locale: localeId })}–
              {format(new Date(log.endTime), "HH:mm", { locale: localeId })} WIB
            </span>
            <span>
              Klaim{" "}
              <span className="text-foreground font-medium">
                {formatProductiveTime(activityMinutes)}
              </span>
            </span>
            <span>
              Aktif AI{" "}
              <span
                className={`font-medium ${
                  hasFlaggedDiscrepancy
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {formatProductiveTime(discrepancy.activePresenceMinutes)} ({matchPercentage}%)
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.textClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>

          <Button
            id={`expand-row-${log.id}`}
            variant={localStatus ? "outline" : "default"}
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="h-8 px-3 text-xs gap-1.5"
          >
            {localStatus ? "Detail" : expanded ? "Tutup" : "Tinjau & validasi"}
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-border/50 p-4 space-y-4 bg-secondary/20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
              <h4 className="text-xs font-medium text-muted-foreground">
                Laporan peserta (logsheet)
              </h4>
              <div className="space-y-2.5">
                <div>
                  <span className="text-xs text-muted-foreground block">Judul tugas</span>
                  <p className="text-sm font-medium text-foreground mt-0.5">{log.taskTitle}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Deskripsi pekerjaan</span>
                  <p className="text-sm text-foreground/90 whitespace-pre-line mt-0.5 leading-relaxed">
                    {log.description}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Durasi dilaporkan</span>
                  <p className="text-sm font-medium text-foreground tabular-nums mt-0.5">
                    {formatProductiveTime(activityMinutes)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-medium text-muted-foreground">
                  Catatan kamera AI
                </h4>
                <span
                  className={`text-xs font-medium tabular-nums ${
                    hasFlaggedDiscrepancy
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  Kesesuaian {matchPercentage}%
                </span>
              </div>
              <div className="space-y-2.5">
                <div>
                  <span className="text-xs text-muted-foreground block">
                    Durasi aktif terdeteksi kamera
                  </span>
                  <p
                    className={`text-sm font-medium tabular-nums mt-0.5 ${
                      hasFlaggedDiscrepancy
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {formatProductiveTime(discrepancy.activePresenceMinutes)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">
                    Selisih terhadap klaim peserta
                  </span>
                  <p className="text-sm font-medium text-foreground tabular-nums mt-0.5">
                    {discrepancy.discrepancyMinutes > 0
                      ? `Klaim lebih panjang ${formatProductiveTime(discrepancy.discrepancyMinutes)}`
                      : "Sesuai dengan durasi aktif AI"}
                  </p>
                </div>
                {hasFlaggedDiscrepancy && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 pt-2 border-t border-border/50 leading-relaxed">
                    Durasi aktif di kamera AI di bawah 50% klaim peserta (
                    {formatProductiveTime(discrepancy.activePresenceMinutes)} dari{" "}
                    {formatProductiveTime(activityMinutes)}). Periksa kembali sebelum menyetujui.
                  </p>
                )}
              </div>
            </div>
          </div>

          {!localStatus ? (
            <>
              <div>
                <label className="text-xs font-medium text-foreground block mb-1.5">
                  Catatan supervisor{" "}
                  <span className="text-muted-foreground font-normal">
                    (opsional, dianjurkan jika menolak)
                  </span>
                </label>
                <textarea
                  id={`validation-note-${log.id}`}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tulis catatan atau bagian yang perlu direvisi peserta"
                  className="w-full h-20 px-3 py-2 text-sm bg-card border border-border/60 rounded-lg text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
              </div>

              <div className="flex flex-wrap gap-2 justify-end">
                <Button
                  id={`reject-btn-${log.id}`}
                  variant="danger"
                  size="sm"
                  disabled={isLoading}
                  onClick={() => handleValidate("REJECTED")}
                >
                  <XCircle className="w-4 h-4" strokeWidth={1.5} />
                  Tolak (minta revisi)
                </Button>
                <Button
                  id={`approve-btn-${log.id}`}
                  variant="success"
                  size="sm"
                  disabled={isLoading}
                  onClick={() => handleValidate("APPROVED")}
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                  Setujui logsheet
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-border/60 bg-card p-3.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground block mb-1">
                Catatan validasi
              </span>
              {log.validationNote ? log.validationNote : "Tidak ada catatan tambahan."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ValidationPage() {
  const [filterTab, setFilterTab] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [currentPage, setCurrentPage] = useState(1);

  const queryParams = new URLSearchParams();
  queryParams.set("page", currentPage.toString());
  queryParams.set("limit", "15");
  if (filterTab !== "all") {
    queryParams.set("status", filterTab);
  }

  const { data, isLoading, error, mutate } = useSWR<{
    data: ActivityLog[];
    pagination?: PaginationMeta;
  }>(
    `/api/activity-logs?${queryParams.toString()}`,
    fetcher,
    { refreshInterval: 60_000, revalidateOnFocus: false }
  );

  const logs = data?.data ?? [];
  const pagination = data?.pagination;

  const handleTabChange = (tab: "all" | "pending" | "approved" | "rejected") => {
    setFilterTab(tab);
    setCurrentPage(1);
  };

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
          Validasi Logsheet
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Bandingkan laporan kerja harian peserta dengan durasi aktif kamera AI, lalu pilih setujui atau tolak
        </p>
      </div>

      {/* Filter & Status Legend dalam satu baris tenang */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-border/50">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "pending", label: "Menunggu validasi" },
              { key: "approved", label: "Disetujui" },
              { key: "rejected", label: "Ditolak" },
              { key: "all", label: "Semua" },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.key}
              variant={filterTab === tab.key ? "default" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() => handleTabChange(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Perlu cek ulang (&lt;50% aktif AI)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Disetujui
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Ditolak
          </span>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-card border border-border/60 rounded-xl shimmer-line" />
          ))}
        </div>
      )}

      {error && !isLoading && (
        <div className="text-center py-16 text-muted-foreground text-sm">
          Gagal memuat data. Coba muat ulang halaman.
        </div>
      )}

      {!isLoading && !error && (
        <div className="space-y-6">
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-medium text-foreground">
                Daftar logsheet
              </h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {pagination ? `${pagination.total} laporan` : `${logs.length} laporan`}
              </span>
            </div>
            {logs.length === 0 ? (
              <div className="text-center py-12 bg-card border border-border/60 rounded-xl text-muted-foreground text-sm">
                Tidak ada logsheet pada kategori ini
              </div>
            ) : (
              <div className="space-y-2.5">
                {logs.map((log) => (
                  <ValidationRow key={log.id} log={log} onValidated={() => mutate()} />
                ))}
              </div>
            )}
          </section>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-border/50 text-xs text-muted-foreground tabular-nums">
              <span>
                Halaman <strong className="text-foreground font-medium">{pagination.page}</strong> dari{" "}
                <strong className="text-foreground font-medium">{pagination.totalPages}</strong> ({pagination.total} data)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5 mr-1" strokeWidth={1.5} />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  disabled={currentPage >= pagination.totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5 ml-1" strokeWidth={1.5} />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
