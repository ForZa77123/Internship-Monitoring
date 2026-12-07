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
  Clock,
  Activity,
  Pause,
  LogIn,
  LogOut,
  ListFilter,
  ArrowLeft,
  Info,
  Eye,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

function StatusBadge({ status }: { status: PresenceLog["status"] }) {
  const map = {
    ACTIVE: { variant: "active" as const, label: "Aktif" },
    IDLE: { variant: "idle" as const, label: "Idle" },
    AWAY: { variant: "away" as const, label: "Tidak di Tempat" },
  };
  const { variant, label } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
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

  // Otomatis pilih peserta pertama agar halaman langsung menampilkan ringkasan harian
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
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <History className="w-4 h-4 text-primary" />
          <span className="text-[10px] text-primary uppercase tracking-widest font-semibold">
            Rekap Kehadiran AI
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
          Riwayat Kehadiran Harian
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Ringkasan jam datang, jam keluar, durasi aktif, dan durasi idle per hari berdasarkan deteksi kamera AI.
        </p>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-3 p-3.5 mb-6 rounded-xl bg-primary/[0.04] border border-primary/15">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Data deteksi kamera AI diringkas otomatis menjadi <strong className="text-foreground">rekap per hari</strong> agar mudah dipantau. Klik tombol <strong className="text-foreground">Detail</strong> pada salah satu tanggal jika ingin memeriksa catatan deteksi mentah per detik.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar Daftar Peserta */}
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-8 space-y-3">
            <div className="bg-card border border-border/60 rounded-xl p-4">
              <label
                htmlFor="intern-search"
                className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center justify-between mb-3"
              >
                <span className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  Pilih Peserta Magang
                </span>
                <span className="text-[11px] font-normal text-muted-foreground">
                  {filteredInterns.length} peserta
                </span>
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  id="intern-search"
                  type="text"
                  placeholder="Cari nama, email, atau divisi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-8 text-sm"
                />
              </div>
            </div>

            <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
              {isLoadingInterns ? (
                <div className="p-3 space-y-2">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-12 bg-secondary/50 rounded-lg shimmer-line" />
                  ))}
                </div>
              ) : filteredInterns.length === 0 ? (
                <div className="p-6 text-center text-muted-foreground text-sm">
                  Peserta tidak ditemukan.
                </div>
              ) : (
                <div className="divide-y divide-border/50 max-h-[420px] overflow-y-auto">
                  {filteredInterns.map((intern) => {
                    const isSelected = selectedInternId === intern.id;
                    return (
                      <button
                        key={intern.id}
                        onClick={() => handleSelectIntern(intern.id)}
                        className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-center gap-3 ${
                          isSelected
                            ? "bg-primary/10 text-primary border-l-2 border-l-primary"
                            : "hover:bg-secondary/70 text-foreground"
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {intern.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold truncate">{intern.name}</p>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {intern.department ? `${intern.department} • ` : ""}
                            {intern.email}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Panel Utama Rekap & Detail */}
        <div className="lg:col-span-8">
          {!selectedInternId ? (
            <div className="text-center py-20 bg-card border border-dashed border-border/60 rounded-xl">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-foreground font-medium">Pilih peserta terlebih dahulu</p>
              <p className="text-muted-foreground text-sm mt-1">
                Klik nama peserta di daftar sebelah kiri untuk melihat rekap kehadiran hariannya.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Header Peserta Terpilih + Mode Switch */}
              <div className="bg-card border border-border/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                    <span className="text-sm font-bold text-primary">
                      {activeIntern?.name?.charAt(0).toUpperCase() ?? "?"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-semibold text-base text-foreground truncate">
                        {activeIntern?.name ?? "Peserta"}
                      </h2>
                      {activeIntern?.department && (
                        <Badge variant="secondary" className="text-[11px]">
                          {activeIntern.department}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {activeIntern?.email}
                    </p>
                  </div>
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

              {viewMode === "daily" ? (
                <>
                  {/* Filter Rentang Waktu */}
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

                  {/* KPI Ringkasan */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl p-3.5 border border-border bg-card">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Hari Hadir
                        </span>
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <p className="text-xl font-bold text-foreground">
                        {dailyStats?.totalDays ?? 0}{" "}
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
                        {formatProductiveTime(dailyStats?.totalActiveMinutes ?? 0)}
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
                        {formatProductiveTime(dailyStats?.totalIdleMinutes ?? 0)}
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
                        {formatProductiveTime(dailyStats?.avgActiveMinutes ?? 0)}
                        <span className="text-xs font-normal text-muted-foreground"> /hari</span>
                      </p>
                    </div>
                  </div>

                  {/* Tabel Ringkasan Harian */}
                  <div className="bg-card border border-border/60 rounded-xl overflow-hidden shadow-sm">
                    {isLoadingDaily ? (
                      <div className="p-4 space-y-2.5">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className="h-12 bg-secondary/40 border border-border/40 rounded-lg shimmer-line"
                          />
                        ))}
                      </div>
                    ) : dailySummaries.length === 0 ? (
                      <div className="text-center py-16 px-4">
                        <History className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                        <p className="text-foreground font-medium">
                          Belum ada riwayat kehadiran
                        </p>
                        <p className="text-muted-foreground text-sm mt-1">
                          Tidak ada data deteksi AI untuk peserta ini pada rentang waktu yang dipilih.
                        </p>
                      </div>
                    ) : (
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
                                <TableRow key={day.date} className="hover:bg-secondary/40">
                                  <TableCell className="whitespace-nowrap">
                                    <div className="font-medium text-sm text-foreground">
                                      {format(dateObj, "d MMM yyyy", { locale: localeId })}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                      {format(dateObj, "EEEE", { locale: localeId })}
                                    </div>
                                  </TableCell>
                                  <TableCell className="font-mono text-sm whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1.5 text-foreground">
                                      <LogIn className="w-3.5 h-3.5 text-emerald-500" />
                                      {format(new Date(day.firstSeen), "HH:mm")}
                                    </span>
                                  </TableCell>
                                  <TableCell className="font-mono text-sm whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1.5 text-foreground">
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
                                  <TableCell className="whitespace-nowrap">
                                    <div className="text-sm font-semibold text-foreground">
                                      {formatProductiveTime(day.totalPresenceMinutes)}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground">
                                      {day.totalDetections} deteksi AI
                                    </div>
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
                    )}
                  </div>
                </>
              ) : (
                /* View Mode: Log Deteksi Mentah (Drill-Down per Tanggal) */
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
                      {rawPagination
                        ? `${rawPagination.total} log deteksi mentah`
                        : `${rawLogs.length} log`}
                    </span>
                  </div>

                  {/* Ringkasan singkat tanggal terpilih */}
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

                  <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
                    {isLoadingRaw ? (
                      <div className="p-4 space-y-2">
                        {[...Array(5)].map((_, i) => (
                          <div key={i} className="h-11 bg-secondary/40 rounded shimmer-line" />
                        ))}
                      </div>
                    ) : rawLogs.length === 0 ? (
                      <div className="text-center py-16 px-4">
                        <History className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                        <p className="text-foreground font-medium">Tidak ada log deteksi</p>
                        <p className="text-muted-foreground text-sm mt-1">
                          Belum ada data deteksi AI pada{" "}
                          {format(new Date(selectedDate + "T00:00:00"), "d MMMM yyyy", {
                            locale: localeId,
                          })}
                          .
                        </p>
                      </div>
                    ) : (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Waktu Deteksi (WIB)</TableHead>
                              <TableHead>Status AI</TableHead>
                              <TableHead className="text-right">Tanggal</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {rawLogs.map((log) => (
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

                        {rawPagination && rawPagination.totalPages > 1 && (
                          <div className="flex items-center justify-between p-4 border-t border-border/50 text-xs text-muted-foreground">
                            <span>
                              Halaman <strong>{rawPagination.page}</strong> dari{" "}
                              <strong>{rawPagination.totalPages}</strong> (Total{" "}
                              {rawPagination.total} deteksi)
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
                                disabled={currentPage >= rawPagination.totalPages}
                                onClick={() => setCurrentPage((p) => p + 1)}
                              >
                                Berikutnya
                                <ChevronRight className="w-3.5 h-3.5 ml-1" />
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
