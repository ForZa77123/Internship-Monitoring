"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  History,
  Calendar,
  Users,
  ChevronLeft,
  ChevronRight,
  Search,
  ListFilter,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

interface Intern {
  id: string;
  name: string;
  email: string;
  department?: string | null;
}

interface DailyResponse {
  data: DailyPresenceSummary[];
  stats: {
    totalDays: number;
    totalActiveMinutes: number;
    totalIdleMinutes: number;
    avgActiveMinutes: number;
  };
  intern: Intern;
}

interface RawPresenceResponse {
  data: PresenceLog[];
  dailySummary?: DailyPresenceSummary | null;
  intern: Intern;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ListResponse {
  data: Intern[];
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

export default function AdminPresenceHistoryPage() {
  const [selectedInternId, setSelectedInternId] = useState("");
  const [viewMode, setViewMode] = useState<"daily" | "raw">("daily");
  const [daysRange, setDaysRange] = useState<"7" | "30" | "all">("30");
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: internsData, isLoading: isLoadingInterns } = useSWR<ListResponse>(
    "/api/interns/manage/list",
    fetcher,
    { revalidateOnFocus: false }
  );

  const interns = internsData?.data ?? [];

  useEffect(() => {
    if (!selectedInternId && interns.length > 0) {
      setSelectedInternId(interns[0].id);
    }
  }, [interns, selectedInternId]);

  const filteredInterns = interns.filter(
    (i) =>
      i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (i.department ?? "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const { data: dailyData, isLoading: isLoadingDaily } = useSWR<DailyResponse>(
    selectedInternId && viewMode === "daily"
      ? `/api/interns/${selectedInternId}/presence?mode=daily&days=${daysRange}`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const { data: rawData, isLoading: isLoadingRaw } = useSWR<RawPresenceResponse>(
    selectedInternId && viewMode === "raw"
      ? `/api/interns/${selectedInternId}/presence?date=${selectedDate}&page=${currentPage}&limit=20`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const activeIntern =
    interns.find((i) => i.id === selectedInternId) ??
    dailyData?.intern ??
    rawData?.intern;

  const dailySummaries = dailyData?.data ?? [];
  const dailyStats = dailyData?.stats;

  const rawLogs = rawData?.data ?? [];
  const rawPagination = rawData?.pagination;
  const rawDaySummary = rawData?.dailySummary;

  const handleSelectIntern = (internId: string) => {
    setSelectedInternId(internId);
    setCurrentPage(1);
  };

  const handleInspectDay = (dateStr: string) => {
    setSelectedDate(dateStr);
    setCurrentPage(1);
    setViewMode("raw");
  };

  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
          Riwayat Kehadiran Harian
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Rekap jam datang, jam keluar, durasi aktif, dan durasi idle per hari dari deteksi kamera AI
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daftar Peserta */}
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-8 bg-card border border-border/60 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-border/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">
                  Peserta magang
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {filteredInterns.length} peserta
                </span>
              </div>
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <Input
                  id="intern-search"
                  type="text"
                  placeholder="Cari nama atau divisi"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-8 text-sm"
                />
              </div>
            </div>

            {isLoadingInterns ? (
              <div className="p-3 space-y-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-12 bg-secondary/50 rounded-lg shimmer-line" />
                ))}
              </div>
            ) : filteredInterns.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">
                Peserta tidak ditemukan
              </div>
            ) : (
              <div className="divide-y divide-border/50 max-h-[460px] overflow-y-auto">
                {filteredInterns.map((intern) => {
                  const isSelected = selectedInternId === intern.id;
                  return (
                    <button
                      key={intern.id}
                      onClick={() => handleSelectIntern(intern.id)}
                      className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-center gap-3 ${
                        isSelected
                          ? "bg-secondary text-foreground"
                          : "hover:bg-secondary/40 text-foreground"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-medium shrink-0 border ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-secondary border-border/60 text-foreground"
                        }`}
                      >
                        {intern.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate leading-snug">{intern.name}</p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {intern.department ?? intern.email}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Panel Rekap Harian & Detail */}
        <div className="lg:col-span-8">
          {!selectedInternId ? (
            <div className="text-center py-20 bg-card border border-dashed border-border/60 rounded-xl">
              <Users className="w-8 h-8 text-muted-foreground mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-foreground text-sm font-medium">Pilih peserta terlebih dahulu</p>
              <p className="text-muted-foreground text-xs mt-1">
                Klik nama peserta di sebelah kiri untuk melihat rekap kehadiran hariannya
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Bar Peserta Terpilih + Mode Switch */}
              <div className="bg-card border border-border/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-secondary border border-border/60 flex items-center justify-center shrink-0">
                    <span className="text-sm font-medium text-foreground">
                      {activeIntern?.name?.charAt(0).toUpperCase() ?? "?"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-medium text-sm text-foreground truncate">
                        {activeIntern?.name ?? "Peserta"}
                      </h2>
                      {activeIntern?.department && (
                        <span className="text-xs text-muted-foreground">
                          · {activeIntern.department}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {activeIntern?.email}
                    </p>
                  </div>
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
                <>
                  {/* Filter Rentang */}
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

                  {/* 4 KPI Netral */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl p-4 border border-border/60 bg-card">
                      <span className="text-xs text-muted-foreground block">Hari hadir</span>
                      <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                        {dailyStats?.totalDays ?? 0}
                        <span className="text-xs font-normal text-muted-foreground ml-1">hari</span>
                      </p>
                    </div>
                    <div className="rounded-xl p-4 border border-border/60 bg-card">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Total aktif
                      </span>
                      <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                        {formatProductiveTime(dailyStats?.totalActiveMinutes ?? 0)}
                      </p>
                    </div>
                    <div className="rounded-xl p-4 border border-border/60 bg-card">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Total idle
                      </span>
                      <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                        {formatProductiveTime(dailyStats?.totalIdleMinutes ?? 0)}
                      </p>
                    </div>
                    <div className="rounded-xl p-4 border border-border/60 bg-card">
                      <span className="text-xs text-muted-foreground block">Rata-rata aktif</span>
                      <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
                        {formatProductiveTime(dailyStats?.avgActiveMinutes ?? 0)}
                        <span className="text-xs font-normal text-muted-foreground ml-1">/hari</span>
                      </p>
                    </div>
                  </div>

                  {/* Tabel Ringkasan Harian */}
                  <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
                    {isLoadingDaily ? (
                      <div className="p-4 space-y-2.5">
                        {[...Array(5)].map((_, i) => (
                          <div key={i} className="h-12 bg-secondary/40 rounded-lg shimmer-line" />
                        ))}
                      </div>
                    ) : dailySummaries.length === 0 ? (
                      <div className="text-center py-16 px-4">
                        <History
                          className="w-8 h-8 text-muted-foreground mx-auto mb-3"
                          strokeWidth={1.5}
                        />
                        <p className="text-foreground text-sm font-medium">
                          Belum ada riwayat kehadiran
                        </p>
                        <p className="text-muted-foreground text-xs mt-1">
                          Tidak ada data deteksi AI pada rentang waktu yang dipilih
                        </p>
                      </div>
                    ) : (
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
                                  <TableCell className="font-mono text-sm tabular-nums whitespace-nowrap text-foreground">
                                    {format(new Date(day.firstSeen), "HH:mm")}
                                  </TableCell>
                                  <TableCell className="font-mono text-sm tabular-nums whitespace-nowrap text-foreground">
                                    {format(new Date(day.lastSeen), "HH:mm")}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-sm tabular-nums whitespace-nowrap text-emerald-600 dark:text-emerald-400 font-medium">
                                    {formatProductiveTime(day.activeMinutes)}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-sm tabular-nums whitespace-nowrap text-amber-600 dark:text-amber-400">
                                    {formatProductiveTime(day.idleMinutes)}
                                  </TableCell>
                                  <TableCell className="text-right whitespace-nowrap">
                                    <div className="font-mono text-sm font-medium text-foreground tabular-nums">
                                      {formatProductiveTime(day.totalPresenceMinutes)}
                                    </div>
                                    <div className="text-xs text-muted-foreground tabular-nums">
                                      {day.totalDetections} deteksi
                                    </div>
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
                    )}
                  </div>
                </>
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
                      {rawPagination ? `${rawPagination.total} deteksi mentah` : `${rawLogs.length} deteksi`}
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

                  <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
                    {isLoadingRaw ? (
                      <div className="p-4 space-y-2">
                        {[...Array(5)].map((_, i) => (
                          <div key={i} className="h-11 bg-secondary/40 rounded shimmer-line" />
                        ))}
                      </div>
                    ) : rawLogs.length === 0 ? (
                      <div className="text-center py-16 px-4">
                        <History
                          className="w-8 h-8 text-muted-foreground mx-auto mb-3"
                          strokeWidth={1.5}
                        />
                        <p className="text-foreground text-sm font-medium">Tidak ada log deteksi</p>
                        <p className="text-muted-foreground text-xs mt-1">
                          Belum ada data pada{" "}
                          {format(new Date(selectedDate + "T00:00:00"), "d MMMM yyyy", {
                            locale: localeId,
                          })}
                        </p>
                      </div>
                    ) : (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Waktu (WIB)</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className="text-right">Tanggal</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {rawLogs.map((log) => (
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

                        {rawPagination && rawPagination.totalPages > 1 && (
                          <div className="flex items-center justify-between p-4 border-t border-border/50 text-xs text-muted-foreground tabular-nums">
                            <span>
                              Halaman <strong className="text-foreground font-medium">{rawPagination.page}</strong> dari{" "}
                              <strong className="text-foreground font-medium">{rawPagination.totalPages}</strong> ({rawPagination.total} deteksi)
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
                                disabled={currentPage >= rawPagination.totalPages}
                                onClick={() => setCurrentPage((p) => p + 1)}
                              >
                                Berikutnya
                                <ChevronRight className="w-3.5 h-3.5 ml-1" strokeWidth={1.5} />
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
