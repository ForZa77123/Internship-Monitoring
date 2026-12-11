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
    <div className="bg-card rounded-md p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-secondary flex items-center justify-center text-foreground font-medium text-sm shrink-0">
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

      <div className="grid grid-cols-2 gap-4 pt-3.5 border-t border-border/40">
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

  const stats = [
    { label: "Total peserta", value: total },
    { label: "Aktif", value: active },
    { label: "Idle", value: idle },
    { label: "Tidak di tempat", value: away },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-md p-5 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col justify-between gap-2.5"
        >
          <span className="text-xs font-medium text-muted-foreground">
            {stat.label}
          </span>
          <p className="text-3xl font-semibold text-foreground tabular-nums leading-none">
            {stat.value}
          </p>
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
    <div className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold text-foreground tracking-tight">
          Dashboard Monitoring
        </h1>

        <div className="flex items-center gap-2">
          {error && (
            <span className="text-xs text-rose-500 font-medium">Koneksi terputus</span>
          )}
          <button
            id="refresh-dashboard-btn"
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            title="Perbarui"
            aria-label="Perbarui"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none"
          >
            <RefreshCw
              className={`w-4 h-4 ${isValidating ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-24 bg-card rounded-md shimmer-line"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="bg-card rounded-md p-5 space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md shimmer-line" />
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
        <div className="rounded-md bg-card p-8 text-center">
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

          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-foreground">
              Status peserta
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {interns.length} peserta
            </span>
          </div>

          {interns.length === 0 ? (
            <div className="rounded-md bg-card p-12 text-center mb-6">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
              {interns.map((intern) => (
                <InternStatusCard key={intern.id} intern={intern} />
              ))}
            </div>
          )}

          <StrangerAlertPanel />
        </>
      )}
    </div>
  );
}
