"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  History,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ListFilter,
} from "lucide-react";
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

const STATUS_META: Record<
  PresenceLog["status"],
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
    label: "Tidak di tempat",
    dotClass: "bg-rose-500",
    textClass: "text-rose-600 dark:text-rose-400",
  },
};

function StatusDotLabel({ status }: { status: PresenceLog["status"] }) {
  const meta = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.textClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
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
    <div className="p-6 sm:p-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
            Riwayat Kehadiran Harian
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Ringkasan otomatis dari kamera face recognition yang menjadi acuan validasi logsheet Anda
          </p>
        </div>

        <div className="flex items-center gap-1 bg-secondary/60 border border-border/60 p-1 rounded-lg self-start sm:self-auto">
          <Button
            variant={viewMode === "daily" ? "default" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setViewMode("daily")}
          >
            <Calendar className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.5} />
            Rekap harian
          </Button>
          <Button
            variant={viewMode === "raw" ? "default" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => {
              setViewMode("raw");
              setCurrentPage(1);
            }}
          >
            <ListFilter className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.5} />
            Log mentah
          </Button>
        </div>
      </div>

      {viewMode === "daily" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Rentang rekap</span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: "7", label: "7 hari" },
                  { key: "30", label: "30 hari" },
                  { key: "all", label: "Semua" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.key}
                  variant={daysRange === opt.key ? "default" : "outline"}
                  size="sm"
                  className="h-8 px-3 text-xs"
                  onClick={() => setDaysRange(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl p-4 border border-border/60 bg-card">
              <span className="text-xs text-muted-foreground block">Hari hadir</span>
              <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                {stats?.totalDays ?? 0}
                <span className="text-xs font-normal text-muted-foreground ml-1">hari</span>
              </p>
            </div>
            <div className="rounded-xl p-4 border border-border/60 bg-card">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Total aktif
              </span>
              <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                {formatProductiveTime(stats?.totalActiveMinutes ?? 0)}
              </p>
            </div>
            <div className="rounded-xl p-4 border border-border/60 bg-card">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Total idle
              </span>
              <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                {formatProductiveTime(stats?.totalIdleMinutes ?? 0)}
              </p>
            </div>
            <div className="rounded-xl p-4 border border-border/60 bg-card">
              <span className="text-xs text-muted-foreground block">Rata-rata aktif</span>
              <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                {formatProductiveTime(stats?.avgActiveMinutes ?? 0)}
                <span className="text-xs font-normal text-muted-foreground ml-1">/hari</span>
              </p>
            </div>
          </div>

          {isLoadingDaily ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-card border border-border/60 rounded-lg shimmer-line"
                />
              ))}
            </div>
          ) : dailySummaries.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border/60 rounded-xl">
              <History className="w-8 h-8 text-muted-foreground mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-foreground text-sm font-medium">Belum ada riwayat kehadiran</p>
              <p className="text-muted-foreground text-xs mt-1">
                Belum ada data deteksi kamera AI pada rentang waktu yang dipilih
              </p>
            </div>
          ) : (
            <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Datang</TableHead>
                      <TableHead>Keluar</TableHead>
                      <TableHead className="text-right">Aktif</TableHead>
                      <TableHead className="text-right">Idle</TableHead>
                      <TableHead className="text-right">Total hadir</TableHead>
                      <TableHead className="text-right">Rincian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dailySummaries.map((day) => {
                      const dateObj = new Date(`${day.date}T00:00:00+07:00`);
                      return (
                        <TableRow key={day.date} className="hover:bg-secondary/30">
                          <TableCell className="whitespace-nowrap">
                            <div className="font-medium text-sm text-foreground">
                              {format(dateObj, "d MMM yyyy", { locale: localeId })}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {format(dateObj, "EEEE", { locale: localeId })}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm tabular-nums whitespace-nowrap">
                            {format(new Date(day.firstSeen), "HH:mm")}
                          </TableCell>
                          <TableCell className="font-mono text-sm tabular-nums whitespace-nowrap">
                            {format(new Date(day.lastSeen), "HH:mm")}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm tabular-nums whitespace-nowrap text-emerald-600 dark:text-emerald-400 font-medium">
                            {formatProductiveTime(day.activeMinutes)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm tabular-nums whitespace-nowrap text-amber-600 dark:text-amber-400">
                            {formatProductiveTime(day.idleMinutes)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap">
                            {formatProductiveTime(day.totalPresenceMinutes)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => handleInspectDay(day.date)}
                            >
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
                className="h-8 text-xs gap-1.5"
                onClick={() => setViewMode("daily")}
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Kembali ke rekap
              </Button>
              <input
                id="date-filter"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-8 bg-secondary border border-border/60 rounded-lg px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {pagination ? `${pagination.total} deteksi mentah` : `${logs.length} deteksi`}
            </span>
          </div>

          {rawDaySummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl p-3.5 border border-border/60 bg-card">
                <span className="text-xs text-muted-foreground block">Jam datang</span>
                <span className="font-mono text-sm font-medium text-foreground tabular-nums mt-1 block">
                  {format(new Date(rawDaySummary.firstSeen), "HH:mm")} WIB
                </span>
              </div>
              <div className="rounded-xl p-3.5 border border-border/60 bg-card">
                <span className="text-xs text-muted-foreground block">Jam keluar</span>
                <span className="font-mono text-sm font-medium text-foreground tabular-nums mt-1 block">
                  {format(new Date(rawDaySummary.lastSeen), "HH:mm")} WIB
                </span>
              </div>
              <div className="rounded-xl p-3.5 border border-border/60 bg-card">
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Durasi aktif
                </span>
                <span className="font-mono text-sm font-medium text-foreground tabular-nums mt-1 block">
                  {formatProductiveTime(rawDaySummary.activeMinutes)}
                </span>
              </div>
              <div className="rounded-xl p-3.5 border border-border/60 bg-card">
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Durasi idle
                </span>
                <span className="font-mono text-sm font-medium text-foreground tabular-nums mt-1 block">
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
                  className="h-12 bg-card border border-border/60 rounded-lg shimmer-line"
                />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border/60 rounded-xl">
              <History className="w-8 h-8 text-muted-foreground mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-foreground text-sm font-medium">Tidak ada data deteksi</p>
              <p className="text-muted-foreground text-xs mt-1">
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
                    <TableHead>Waktu (WIB)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Tanggal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-sm tabular-nums">
                        {format(new Date(log.timestamp), "HH:mm:ss")}
                      </TableCell>
                      <TableCell>
                        <StatusDotLabel status={log.status} />
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {format(new Date(log.timestamp), "d MMM yyyy", {
                          locale: localeId,
                        })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t border-border/50 text-xs text-muted-foreground tabular-nums">
                  <span>
                    Halaman <strong className="text-foreground font-medium">{pagination.page}</strong> dari{" "}
                    <strong className="text-foreground font-medium">{pagination.totalPages}</strong> ({pagination.total} deteksi)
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
      )}
    </div>
  );
}
