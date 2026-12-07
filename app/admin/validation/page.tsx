"use client";

import { useState } from "react";
import useSWR from "swr";
import { format, differenceInMinutes } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Scale,
  Info,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
    <div
      className={`border rounded-xl overflow-hidden transition-all ${
        hasFlaggedDiscrepancy && !localStatus
          ? "border-orange-500/30 bg-orange-500/[0.03]"
          : localStatus === "APPROVED"
          ? "border-emerald-500/25 bg-emerald-500/[0.03]"
          : localStatus === "REJECTED"
          ? "border-red-500/25 bg-red-500/[0.03]"
          : "border-border/60 bg-card"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="shrink-0 mt-0.5">
            {localStatus === "APPROVED" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            ) : localStatus === "REJECTED" ? (
              <XCircle className="w-5 h-5 text-red-500" />
            ) : hasFlaggedDiscrepancy ? (
              <AlertTriangle className="w-5 h-5 text-orange-500" />
            ) : (
              <FileText className="w-5 h-5 text-muted-foreground" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm text-foreground">
                {log.user.name}
              </span>
              {log.user.department && (
                <Badge variant="outline" className="text-[10px] py-0">
                  {log.user.department}
                </Badge>
              )}
              <span className="text-muted-foreground/50 text-xs">•</span>
              <span className="text-sm font-medium text-foreground truncate">
                {log.taskTitle}
              </span>
              {hasFlaggedDiscrepancy && !localStatus && (
                <Badge variant="flagged">Perlu Cek Ulang</Badge>
              )}
            </div>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {format(new Date(log.startTime), "d MMM yyyy, HH:mm", { locale: localeId })} –{" "}
                {format(new Date(log.endTime), "HH:mm", { locale: localeId })} WIB
              </span>
              <span>
                Klaim peserta:{" "}
                <strong className="text-foreground">{formatProductiveTime(activityMinutes)}</strong>
              </span>
              {discrepancy && (
                <span>
                  Deteksi AI:{" "}
                  <strong
                    className={
                      hasFlaggedDiscrepancy
                        ? "text-orange-500 dark:text-orange-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }
                  >
                    {formatProductiveTime(discrepancy.activePresenceMinutes)} aktif ({matchPercentage}%)
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          {localStatus ? (
            <Badge variant={localStatus === "APPROVED" ? "approved" : "rejected"}>
              {localStatus === "APPROVED" ? "Disetujui" : "Ditolak"}
            </Badge>
          ) : (
            <Badge variant="outline">Menunggu Validasi</Badge>
          )}
          <Button
            id={`expand-row-${log.id}`}
            variant={localStatus ? "outline" : "default"}
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="h-8 text-xs gap-1.5"
          >
            {localStatus ? "Detail" : expanded ? "Tutup" : "Tinjau & Validasi"}
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-border/50 p-4 space-y-4 bg-secondary/20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-border/50 bg-card p-4">
              <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Laporan Peserta (Logsheet)
              </h4>
              <div className="space-y-2.5">
                <div>
                  <span className="text-[11px] text-muted-foreground block">Judul Tugas</span>
                  <p className="text-sm font-medium text-foreground">{log.taskTitle}</p>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Deskripsi Pekerjaan</span>
                  <p className="text-sm text-foreground whitespace-pre-line">{log.description}</p>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground block">Durasi yang Dilaporkan</span>
                  <p className="text-sm font-bold text-foreground">{formatProductiveTime(activityMinutes)}</p>
                </div>
              </div>
            </div>

            <div className={`rounded-lg border p-4 ${hasFlaggedDiscrepancy ? "border-orange-500/25 bg-orange-500/[0.04]" : "border-emerald-500/25 bg-emerald-500/[0.04]"}`}>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Catatan Kamera AI (Kehadiran Aktif)
                </h4>
                <Badge variant={hasFlaggedDiscrepancy ? "flagged" : "active"} className="text-[10px]">
                  Kesesuaian {matchPercentage}%
                </Badge>
              </div>
              {discrepancy ? (
                <div className="space-y-2.5">
                  <div>
                    <span className="text-[11px] text-muted-foreground block">Durasi Aktif Terdeteksi Kamera</span>
                    <p className={`text-sm font-bold ${hasFlaggedDiscrepancy ? "text-orange-500 dark:text-orange-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                      {formatProductiveTime(discrepancy.activePresenceMinutes)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground block">Selisih terhadap Klaim Peserta</span>
                    <p className={`text-sm font-bold ${hasFlaggedDiscrepancy ? "text-orange-500 dark:text-orange-400" : "text-foreground"}`}>
                      {discrepancy.discrepancyMinutes > 0
                        ? `Klaim lebih panjang ${formatProductiveTime(discrepancy.discrepancyMinutes)}`
                        : "Sesuai dengan durasi aktif AI"}
                    </p>
                  </div>
                  {hasFlaggedDiscrepancy && (
                    <div className="mt-2 p-2.5 rounded-lg bg-orange-500/10 border border-orange-500/20">
                      <p className="text-xs text-orange-600 dark:text-orange-400 leading-relaxed">
                        Durasi aktif di kamera AI kurang dari 50% klaim peserta (
                        <strong>{formatProductiveTime(discrepancy.activePresenceMinutes)}</strong> dari{" "}
                        <strong>{formatProductiveTime(activityMinutes)}</strong>). Periksa kembali sebelum menyetujui.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tidak ada data deteksi kamera AI pada rentang waktu ini.
                </p>
              )}
            </div>
          </div>

          {!localStatus ? (
            <>
              <div>
                <label className="text-xs font-medium text-foreground block mb-1.5">
                  Catatan Supervisor / Admin <span className="text-muted-foreground font-normal">(opsional, wajib diisi bila meminta revisi)</span>
                </label>
                <textarea
                  id={`validation-note-${log.id}`}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Mohon sesuaikan jam pengerjaan atau lengkapi rincian tugas yang dikerjakan..."
                  className="w-full h-20 px-3 py-2 text-sm bg-card border border-border/50 rounded-lg text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 justify-end">
                <Button
                  id={`reject-btn-${log.id}`}
                  variant="danger"
                  size="sm"
                  disabled={isLoading}
                  onClick={() => handleValidate("REJECTED")}
                >
                  <XCircle className="w-4 h-4" />
                  Tolak (Minta Revisi)
                </Button>
                <Button
                  id={`approve-btn-${log.id}`}
                  variant="success"
                  size="sm"
                  disabled={isLoading}
                  onClick={() => handleValidate("APPROVED")}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Setujui Logsheet
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-border/50 bg-card p-3.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground block mb-1">
                Catatan Validasi:
              </span>
              {log.validationNote ? log.validationNote : "Tidak ada catatan tambahan dari supervisor."}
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
    <div className="p-5 sm:p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Scale className="w-4 h-4 text-primary" />
          <span className="text-[10px] text-primary uppercase tracking-widest font-semibold">
            Pemeriksaan Logsheet
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
          Validasi Logsheet Peserta
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Periksa laporan pekerjaan harian peserta magang, bandingkan dengan durasi aktif hasil deteksi kamera AI, lalu pilih Setujui atau Tolak.
        </p>
      </div>

      {/* Panduan Singkat untuk Pengguna Baru */}
      <div className="flex items-start gap-3 p-4 mb-6 rounded-xl bg-primary/[0.04] border border-primary/15">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <div className="text-xs text-muted-foreground leading-relaxed space-y-1">
          <p className="font-semibold text-foreground">Cara Melakukan Validasi:</p>
          <p>
            Klik tombol <strong className="text-foreground">Tinjau &amp; Validasi</strong> pada laporan yang berstatus <em>Menunggu Validasi</em> untuk melihat rincian tugas dan perbandingannya dengan durasi aktif kamera AI, lalu klik <strong className="text-foreground">Setujui Logsheet</strong> atau <strong className="text-foreground">Tolak (Minta Revisi)</strong>.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <Button
          variant={filterTab === "pending" ? "default" : "outline"}
          size="sm"
          onClick={() => handleTabChange("pending")}
        >
          Menunggu Validasi
        </Button>
        <Button
          variant={filterTab === "approved" ? "default" : "outline"}
          size="sm"
          onClick={() => handleTabChange("approved")}
        >
          Sudah Disetujui
        </Button>
        <Button
          variant={filterTab === "rejected" ? "default" : "outline"}
          size="sm"
          onClick={() => handleTabChange("rejected")}
        >
          Ditolak / Revisi
        </Button>
        <Button
          variant={filterTab === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => handleTabChange("all")}
        >
          Semua Laporan
        </Button>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 mb-6 p-3.5 bg-card border border-border/60 rounded-xl">
        <div className="flex items-center gap-2 text-xs">
          <AlertTriangle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
          <span className="text-muted-foreground">
            <strong className="text-foreground">Perlu Cek Ulang:</strong> Durasi aktif AI &lt; 50% klaim jam kerja
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="text-muted-foreground">
            <strong className="text-foreground">Disetujui:</strong> Laporan sesuai &amp; terverifikasi
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
          <span className="text-muted-foreground">
            <strong className="text-foreground">Ditolak:</strong> Dikembalikan ke peserta untuk direvisi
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
        <div className="text-center py-16 text-muted-foreground">
          Gagal memuat data. Coba refresh halaman.
        </div>
      )}

      {!isLoading && !error && (
        <div className="space-y-6">
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                Daftar Logsheet {pagination ? `(${pagination.total})` : `(${logs.length})`}
              </h2>
            </div>
            {logs.length === 0 ? (
              <div className="text-center py-12 bg-card border border-border/60 rounded-xl text-muted-foreground text-sm">
                Tidak ada logsheet pada kategori ini.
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
            <div className="flex items-center justify-between pt-4 border-t border-border/50 text-xs text-muted-foreground">
              <span>
                Halaman <strong>{pagination.page}</strong> dari{" "}
                <strong>{pagination.totalPages}</strong> (Total {pagination.total} data)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5"
                  disabled={currentPage >= pagination.totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
