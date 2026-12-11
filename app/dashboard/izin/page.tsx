"use client";

import { useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { CalendarOff, Loader2, Trash2, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaginationBar } from "@/components/ui/pagination-bar";

type LeaveType = "SICK" | "CAMPUS" | "PERSONAL";
type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "RECORDED";

interface LeaveRequestItem {
  id: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  reviewNote?: string | null;
  createdAt: string;
}

interface LeaveResponse {
  data: LeaveRequestItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

const TYPE_OPTIONS: { value: LeaveType; label: string }[] = [
  { value: "SICK", label: "Sakit" },
  { value: "CAMPUS", label: "Keperluan Kampus" },
  { value: "PERSONAL", label: "Keperluan Pribadi" },
];

const TYPE_LABEL: Record<LeaveType, string> = {
  SICK: "Sakit",
  CAMPUS: "Keperluan Kampus",
  PERSONAL: "Keperluan Pribadi",
};

const STATUS_META: Record<LeaveStatus, { label: string; dot: string; text: string }> = {
  RECORDED: {
    label: "Tercatat",
    dot: "bg-primary",
    text: "text-primary",
  },
  PENDING: {
    label: "Menunggu",
    dot: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
  },
  APPROVED: {
    label: "Disetujui",
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  REJECTED: {
    label: "Ditolak",
    dot: "bg-rose-500",
    text: "text-rose-600 dark:text-rose-400",
  },
};

function todayInputDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function InternLeavePage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, mutate } = useSWR<LeaveResponse>(
    `/api/leave-requests?page=${page}&limit=10`,
    fetcher,
    { revalidateOnFocus: false }
  );

  const [type, setType] = useState<LeaveType>("SICK");
  const [startDate, setStartDate] = useState(todayInputDate);
  const [endDate, setEndDate] = useState(todayInputDate);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const items = data?.data ?? [];
  const pagination = data?.pagination;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/leave-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, startDate, endDate, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengirim pengajuan izin.");
      } else {
        setSuccess(json.message || "Pengajuan izin tersimpan.");
        setReason("");
        setPage(1);
        mutate();
        setTimeout(() => setSuccess(""), 4000);
      }
    } catch {
      setError("Terjadi kesalahan jaringan. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/leave-requests?id=${id}`, { method: "DELETE" });
      if (res.ok) mutate();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-foreground tracking-tight">
          Izin Absensi
        </h1>
      </div>

      {success && (
        <div className="flex items-center gap-2 px-4 py-3 mb-5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}

      <div className="bg-card rounded-md p-6 mb-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
        <h2 className="text-sm font-semibold text-foreground mb-4">
          Formulir Pengajuan Izin
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-muted-foreground">
              Jenis izin
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setType(opt.value)}
                  className={`h-9 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    type === opt.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {type === "SICK" && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
                <Info className="w-3.5 h-3.5 text-primary shrink-0" />
                Izin sakit langsung tercatat otomatis tanpa perlu persetujuan admin.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="leave-start" className="block text-xs font-medium text-muted-foreground">
                Tanggal mulai
              </label>
              <Input
                id="leave-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                required
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="leave-end" className="block text-xs font-medium text-muted-foreground">
                Tanggal selesai
              </label>
              <Input
                id="leave-end"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="h-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="leave-reason" className="block text-xs font-medium text-muted-foreground">
              Keterangan / alasan
            </label>
            <textarea
              id="leave-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                type === "SICK"
                  ? "Contoh: Demam dan istirahat di rumah sesuai anjuran dokter"
                  : "Tuliskan alasan izin secara singkat dan jelas"
              }
              required
              minLength={5}
              rows={3}
              className="w-full px-3.5 py-2.5 text-sm bg-background border border-input rounded-md text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={isSubmitting} className="h-9 px-4 text-sm">
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  Mengirim...
                </>
              ) : type === "SICK" ? (
                "Catat Izin Sakit"
              ) : (
                "Kirim Pengajuan"
              )}
            </Button>
          </div>
        </form>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-foreground">Riwayat Izin</h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {pagination ? `${pagination.total} pengajuan` : `${items.length} pengajuan`}
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-20 bg-card rounded-md shimmer-line" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-card rounded-md py-14 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
            <CalendarOff className="w-7 h-7 text-muted-foreground mx-auto mb-2.5" strokeWidth={1.5} />
            <p className="text-sm font-medium text-foreground">Belum ada pengajuan izin</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const meta = STATUS_META[item.status] ?? STATUS_META.PENDING;
              const startStr = format(new Date(item.startDate), "d MMM yyyy", { locale: localeId });
              const endStr = format(new Date(item.endDate), "d MMM yyyy", { locale: localeId });
              const dateRange = startStr === endStr ? startStr : `${startStr} – ${endStr}`;

              return (
                <div
                  key={item.id}
                  className="bg-card rounded-md p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none flex items-start justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-sm font-medium text-foreground">
                        {TYPE_LABEL[item.type]}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 tabular-nums">{dateRange}</p>
                    <p className="text-sm text-foreground/90 mt-2 leading-relaxed">{item.reason}</p>
                    {item.reviewNote && (
                      <p className="text-xs text-muted-foreground mt-2 px-3 py-2 rounded bg-secondary/60">
                        <span className="font-medium text-foreground">Catatan admin:</span>{" "}
                        {item.reviewNote}
                      </p>
                    )}
                  </div>

                  {item.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => handleCancel(item.id)}
                      disabled={deletingId === item.id}
                      title="Batalkan pengajuan"
                      aria-label="Batalkan pengajuan"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-destructive hover:bg-secondary/70 transition-colors shrink-0 cursor-pointer"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {pagination && (
          <PaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            itemLabel="pengajuan"
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}
