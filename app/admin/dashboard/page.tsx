"use client";

import useSWR from "swr";
import { formatDistanceToNow } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Users, RefreshCw, WifiOff } from "lucide-react";
import { LiveCameraFeed } from "@/components/admin/LiveCameraFeed";
import { StrangerAlertPanel } from "@/components/admin/StrangerAlertPanel";
import { formatProductiveTime } from "@/lib/utils";

interface InternStatus {
  id: string;
  name: string;
  email: string;
  department?: string | null;
  currentStatus: "ACTIVE" | "IDLE" | "AWAY" | "UNKNOWN";
  lastSeen: string | null;
  productiveMinutesToday: number;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

const STATUS_META: Record<
  InternStatus["currentStatus"],
  { label: string; dotClass: string; textClass: string }
> = {
  ACTIVE: {
    label: "Aktif",
    dotClass: "bg-emerald-500",
    textClass: "text-emerald-600 dark:text-emerald-400",
  },
  IDLE: {
    label: "Idle",
    dotClass: "bg-amber-500",
    textClass: "text-amber-600 dark:text-amber-400",
  },
  AWAY: {
    label: "Tidak di Tempat",
    dotClass: "bg-rose-500",
    textClass: "text-rose-600 dark:text-rose-400",
  },
  UNKNOWN: {
    label: "Belum Terdeteksi",
    dotClass: "bg-muted-foreground/50",
    textClass: "text-muted-foreground",
  },
};

function InternStatusCard({ intern }: { intern: InternStatus }) {
  const statusMeta = STATUS_META[intern.currentStatus] ?? STATUS_META.UNKNOWN;

  return (
    <div className="bg-card border border-border/60 rounded-xl p-5 hover:border-border transition-colors flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground font-medium text-sm shrink-0">
            {intern.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-foreground text-sm truncate leading-snug">
              {intern.name}
            </p>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {intern.department ?? intern.email}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium shrink-0 ${statusMeta.textClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
          {statusMeta.label}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/50">
        <div>
          <p className="text-xs text-muted-foreground">Produktif hari ini</p>
          <p className="text-base font-medium text-foreground tabular-nums mt-1">
            {formatProductiveTime(intern.productiveMinutesToday)}
          </p>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">Terakhir terdeteksi</p>
          <p className="text-xs font-medium text-foreground mt-1.5 truncate">
            {intern.lastSeen
              ? formatDistanceToNow(new Date(intern.lastSeen), {
                  addSuffix: true,
                  locale: localeId,
                })
              : "—"}
          </p>
        </div>
      </div>
    </div>
  );
}

function SummaryStats({ interns }: { interns: InternStatus[] }) {
  const total = interns.length;
  const active = interns.filter((i) => i.currentStatus === "ACTIVE").length;
  const idle = interns.filter((i) => i.currentStatus === "IDLE").length;
  const away = interns.filter((i) => i.currentStatus === "AWAY").length;

  const activePct = total > 0 ? Math.round((active / total) * 100) : 0;

  const stats = [
    {
      label: "Total peserta",
      value: total,
      meta: "Terdaftar aktif",
      dotClass: "bg-blue-500",
      cardClass:
        "border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-100",
      mutedClass: "text-blue-700 dark:text-blue-300",
    },
    {
      label: "Aktif",
      value: active,
      meta: total > 0 ? `${activePct}% dari total` : "0% dari total",
      dotClass: "bg-emerald-500",
      cardClass:
        "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100",
      mutedClass: "text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Idle",
      value: idle,
      meta: "Di area tanpa aktivitas",
      dotClass: "bg-amber-500",
      cardClass:
        "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
      mutedClass: "text-amber-700 dark:text-amber-300",
    },
    {
      label: "Tidak di tempat",
      value: away,
      meta: "Di luar jangkauan kamera",
      dotClass: "bg-rose-500",
      cardClass:
        "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100",
      mutedClass: "text-rose-700 dark:text-rose-300",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`rounded-xl p-5 border flex flex-col justify-between gap-3 ${stat.cardClass}`}
        >
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full shrink-0 ${stat.dotClass}`} />
            <span className={`text-xs font-medium ${stat.mutedClass}`}>{stat.label}</span>
          </div>
          <div>
            <p className="text-3xl font-medium tabular-nums leading-none">
              {stat.value}
            </p>
            <p className={`text-xs mt-2 ${stat.mutedClass}`}>{stat.meta}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboardPage() {
  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate,
  } = useSWR<{ data: InternStatus[] }>("/api/interns", fetcher, {
    refreshInterval: 10_000,
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
  });

  const interns = data?.data ?? [];

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
            Dashboard Monitoring
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Status kehadiran peserta magang hari ini
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            {error ? (
              <>
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="text-rose-500 font-medium">Koneksi terputus</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="tabular-nums">Pembaruan tiap 10 detik</span>
              </>
            )}
          </div>
          <button
            id="refresh-dashboard-btn"
            onClick={() => mutate()}
            disabled={isValidating}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-border/70 bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-muted-foreground ${isValidating ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            Perbarui
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-28 bg-card border border-border/60 rounded-xl shimmer-line"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="bg-card border border-border/60 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg shimmer-line" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 shimmer-line rounded w-3/4" />
                    <div className="h-2.5 shimmer-line rounded w-1/2" />
                  </div>
                </div>
                <div className="h-10 shimmer-line rounded" />
              </div>
            ))}
          </div>
        </div>
      )}

      {error && !isLoading && (
        <div className="rounded-xl border border-rose-500/30 bg-card p-8 text-center">
          <div className="w-12 h-12 rounded-lg bg-rose-500/10 flex items-center justify-center mx-auto mb-3">
            <WifiOff className="w-5 h-5 text-rose-500" strokeWidth={1.5} />
          </div>
          <h3 className="text-base font-medium text-foreground mb-1">
            Gagal memuat data
          </h3>
          <p className="text-muted-foreground text-sm mb-4">
            Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.
          </p>
          <button
            onClick={() => mutate()}
            className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Coba lagi
          </button>
        </div>
      )}

      {!isLoading && !error && (
        <>
          <SummaryStats interns={interns} />

          <LiveCameraFeed />

          <StrangerAlertPanel />

          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-foreground">
              Status peserta
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {interns.length} peserta
            </span>
          </div>

          {interns.length === 0 ? (
            <div className="rounded-xl border border-border/60 bg-card p-12 text-center">
              <Users
                className="w-8 h-8 text-muted-foreground mx-auto mb-3"
                strokeWidth={1.5}
              />
              <h3 className="text-sm font-medium text-foreground mb-1">
                Belum ada peserta magang
              </h3>
              <p className="text-muted-foreground text-xs">
                Tambahkan peserta magang melalui menu Kelola Intern
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {interns.map((intern) => (
                <InternStatusCard key={intern.id} intern={intern} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
