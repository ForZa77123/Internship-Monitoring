"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  History,
  Clock,
  Calendar,
  ScanFace,
  ChevronLeft,
  ChevronRight,
  Activity,
  Pause,
  LogIn,
  LogOut,
  Eye,
  ArrowLeft,
  ListFilter,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatProductiveTime, type DailyPresenceSummary } from "@/lib/utils";

interface PresenceLog {
  id: string;
  userId: string;
  status: "ACTIVE" | "IDLE" | "AWAY";
  timestamp: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface DailyResponse {
  data: DailyPresenceSummary[];
  stats: {
    totalDays: number;
    totalActiveMinutes: number;
    totalIdleMinutes: number;
    avgActiveMinutes: number;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

function StatusBadge({ status }: { status: PresenceLog["status"] }) {
  const map = {
    ACTIVE: { variant: "active" as const, label: "Aktif" },
    IDLE: { variant: "idle" as const, label: "Idle" },
    AWAY: { variant: "away" as const, label: "Tidak di Tempat" },
  };
  const { variant, label } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export default function PresenceHistoryPage() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  const [viewMode, setViewMode] = useState<"daily" | "raw">("daily");
  const [daysRange, setDaysRange] = useState<"7" | "30" | "all">("30");
  const [selectedDate, setSelectedDate] = useState(
    format(new Date(), "yyyy-MM-dd")
  );
  const [currentPage, setCurrentPage] = useState(1);

  const { data: dailyData, isLoading: isLoadingDaily } = useSWR<DailyResponse>(
    userId && viewMode === "daily"
      ? `/api/interns/${userId}/presence?mode=daily&days=${daysRange}`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const { data: rawData, isLoading: isLoadingRaw } = useSWR<{
    data: PresenceLog[];
    dailySummary?: DailyPresenceSummary | null;
    pagination?: PaginationMeta;
  }>(
    userId && viewMode === "raw"
      ? `/api/interns/${userId}/presence?date=${selectedDate}&page=${currentPage}&limit=20`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const dailySummaries = dailyData?.data ?? [];
  const stats = dailyData?.stats;

  const logs = rawData?.data ?? [];
  const pagination = rawData?.pagination;
  const rawDaySummary = rawData?.dailySummary;

  const handleInspectDay = (dateStr: string) => {
    setSelectedDate(dateStr);
    setCurrentPage(1);
    setViewMode("raw");
  };

  return (
    <div className="p-5 sm:p-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ScanFace className="w-4 h-4 text-primary" />
            <span className="text-[10px] text-primary uppercase tracking-widest font-semibold">
              Face Recognition
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            Riwayat Kehadiran Harian
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Rekap jam datang, jam keluar, durasi aktif, dan durasi idle dari deteksi kamera AI.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-secondary/70 p-1 rounded-lg self-start sm:self-auto">
          <Button
            variant={viewMode === "daily" ? "default" : "ghost"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setViewMode("daily")}
          >
            <Calendar className="w-3.5 h-3.5 mr-1.5" />
            Rekap Harian
          </Button>
          <Button
            variant={viewMode === "raw" ? "default" : "ghost"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setViewMode("raw");
              setCurrentPage(1);
            }}
          >
            <ListFilter className="w-3.5 h-3.5 mr-1.5" />
            Log Mentah
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-3 p-4 mb-6 bg-primary/[0.04] border border-primary/15 rounded-xl">
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
          <Clock className="w-4 h-4 text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Transparansi Data Kehadiran</p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            Ringkasan kehadiran di bawah ini dihitung otomatis dari kamera face recognition dan menjadi acuan supervisor saat memvalidasi logsheet aktivitas harian Anda.
          </p>
        </div>
      </div>

      {viewMode === "daily" ? (
        <div className="space-y-4">
          {/* Filter Rentang */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Rentang Rekap:
            </span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: "7", label: "7 Hari Terakhir" },
                  { key: "30", label: "30 Hari Terakhir" },
                  { key: "all", label: "Semua Riwayat" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.key}
                  variant={daysRange === opt.key ? "default" : "outline"}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setDaysRange(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl p-3.5 border border-border bg-card">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-muted-foreground">Hari Hadir</span>
                <Calendar className="w-3.5 h-3.5 text-primary" />
              </div>
              <p className="text-xl font-bold text-foreground">
                {stats?.totalDays ?? 0}{" "}
                <span className="text-xs font-normal text-muted-foreground">hari</span>
              </p>
            </div>
            <div className="rounded-xl p-3.5 border border-emerald-500/20 bg-emerald-500/[0.04]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Total Aktif
                </span>
                <Activity className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                {formatProductiveTime(stats?.totalActiveMinutes ?? 0)}
              </p>
            </div>
            <div className="rounded-xl p-3.5 border border-amber-500/20 bg-amber-500/[0.04]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Total Idle
                </span>
                <Pause className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-300">
                {formatProductiveTime(stats?.totalIdleMinutes ?? 0)}
              </p>
            </div>
            <div className="rounded-xl p-3.5 border border-border bg-card">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Rata-rata Aktif
                </span>
                <Clock className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <p className="text-xl font-bold text-foreground">
                {formatProductiveTime(stats?.avgActiveMinutes ?? 0)}
                <span className="text-xs font-normal text-muted-foreground"> /hari</span>
              </p>
            </div>
          </div>

          {/* Tabel Rekap Harian */}
          {isLoadingDaily ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-card border border-border/60 rounded shimmer-line"
                />
              ))}
            </div>
          ) : dailySummaries.length === 0 ? (
            <div className="text-center py-20 bg-card border border-border/60 rounded-xl">
              <History className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-foreground font-medium">Belum ada riwayat kehadiran</p>
              <p className="text-muted-foreground text-sm mt-1">
                Belum ada data deteksi kamera AI pada rentang waktu yang dipilih.
              </p>
            </div>
          ) : (
            <div className="bg-card border border-border/60 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Jam Datang</TableHead>
                      <TableHead>Jam Keluar</TableHead>
                      <TableHead>Durasi Aktif</TableHead>
                      <TableHead>Durasi Idle</TableHead>
                      <TableHead>Total Hadir</TableHead>
                      <TableHead className="text-right">Rincian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dailySummaries.map((day) => {
                      const dateObj = new Date(`${day.date}T00:00:00+07:00`);
                      return (
                        <TableRow key={day.date}>
                          <TableCell className="whitespace-nowrap">
                            <div className="font-medium text-sm text-foreground">
                              {format(dateObj, "d MMM yyyy", { locale: localeId })}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {format(dateObj, "EEEE", { locale: localeId })}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <LogIn className="w-3.5 h-3.5 text-emerald-500" />
                              {format(new Date(day.firstSeen), "HH:mm")}
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-sm whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <LogOut className="w-3.5 h-3.5 text-rose-500" />
                              {format(new Date(day.lastSeen), "HH:mm")}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                              {formatProductiveTime(day.activeMinutes)}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                              {formatProductiveTime(day.idleMinutes)}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-semibold text-sm">
                            {formatProductiveTime(day.totalPresenceMinutes)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs gap-1"
                              onClick={() => handleInspectDay(day.date)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-card border border-border/60 rounded-xl">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1"
                onClick={() => setViewMode("daily")}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke Rekap
              </Button>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <input
                  id="date-filter"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bg-secondary border border-border/50 rounded-lg px-3 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
            <span className="text-xs text-muted-foreground">
              {pagination ? `${pagination.total} log deteksi mentah` : `${logs.length} log`}
            </span>
          </div>

          {rawDaySummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg p-3 border border-border bg-card">
                <span className="text-[11px] text-muted-foreground block">Jam Datang</span>
                <span className="font-mono text-sm font-bold text-foreground">
                  {format(new Date(rawDaySummary.firstSeen), "HH:mm")} WIB
                </span>
              </div>
              <div className="rounded-lg p-3 border border-border bg-card">
                <span className="text-[11px] text-muted-foreground block">Jam Keluar</span>
                <span className="font-mono text-sm font-bold text-foreground">
                  {format(new Date(rawDaySummary.lastSeen), "HH:mm")} WIB
                </span>
              </div>
              <div className="rounded-lg p-3 border border-emerald-500/20 bg-emerald-500/[0.04]">
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300 block">
                  Durasi Aktif
                </span>
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {formatProductiveTime(rawDaySummary.activeMinutes)}
                </span>
              </div>
              <div className="rounded-lg p-3 border border-amber-500/20 bg-amber-500/[0.04]">
                <span className="text-[11px] text-amber-700 dark:text-amber-300 block">
                  Durasi Idle
                </span>
                <span className="text-sm font-bold text-amber-700 dark:text-amber-300">
                  {formatProductiveTime(rawDaySummary.idleMinutes)}
                </span>
              </div>
            </div>
          )}

          {isLoadingRaw ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-card border border-border/60 rounded shimmer-line"
                />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-20 bg-card border border-border/60 rounded-xl">
              <History className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-foreground font-medium">Tidak ada data deteksi</p>
              <p className="text-muted-foreground text-sm mt-1">
                Belum ada data untuk{" "}
                {format(new Date(selectedDate + "T00:00:00"), "d MMMM yyyy", {
                  locale: localeId,
                })}
              </p>
            </div>
          ) : (
            <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Waktu Deteksi (WIB)</TableHead>
                    <TableHead>Status AI</TableHead>
                    <TableHead className="text-right">Tanggal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-sm">
                        {format(new Date(log.timestamp), "HH:mm:ss")}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={log.status} />
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {format(new Date(log.timestamp), "d MMM yyyy", {
                          locale: localeId,
                        })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t border-border/50 text-xs text-muted-foreground">
                  <span>
                    Halaman <strong>{pagination.page}</strong> dari{" "}
                    <strong>{pagination.totalPages}</strong> (Total {pagination.total} deteksi)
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
      )}
    </div>
  );
}
