"use client";

import { useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  ScrollText,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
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

interface UserLogEntry {
  id: string;
  userId: string;
  action: string;
  description: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "INTERN";
    department?: string | null;
  };
}

interface UserLogResponse {
  data: UserLogEntry[];
  stats?: {
    total: number;
    todayCount: number;
    loginCount: number;
    validationCount: number;
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

function getActionBadge(action: string) {
  switch (action) {
    case "LOGIN":
      return { label: "Login", variant: "secondary" as const };
    case "CREATE_LOGSHEET":
      return { label: "Input logsheet", variant: "active" as const };
    case "UPDATE_LOGSHEET":
      return { label: "Revisi logsheet", variant: "idle" as const };
    case "DELETE_LOGSHEET":
      return { label: "Hapus logsheet", variant: "away" as const };
    case "VALIDATE_LOGSHEET":
      return { label: "Validasi admin", variant: "approved" as const };
    case "UPDATE_PROFILE":
      return { label: "Update profil", variant: "outline" as const };
    case "MANAGE_INTERN":
      return { label: "Kelola akun", variant: "outline" as const };
    case "EXPORT_REPORT":
      return { label: "Ekspor laporan", variant: "secondary" as const };
    default:
      return { label: action, variant: "outline" as const };
  }
}

export default function AdminUserLogsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const queryParams = new URLSearchParams();
  queryParams.set("page", currentPage.toString());
  queryParams.set("limit", "15");
  if (actionFilter !== "ALL") queryParams.set("action", actionFilter);
  if (dateFilter) queryParams.set("date", dateFilter);
  if (searchQuery.trim()) queryParams.set("search", searchQuery.trim());

  const { data, isLoading, isValidating, mutate } = useSWR<UserLogResponse>(
    `/api/user-logs?${queryParams.toString()}`,
    fetcher,
    { refreshInterval: 30_000, revalidateOnFocus: false }
  );

  const logs = data?.data ?? [];
  const stats = data?.stats;
  const pagination = data?.pagination;

  const filterButtons = [
    { key: "ALL", label: "Semua aksi" },
    { key: "LOGIN", label: "Login" },
    { key: "LOGSHEET", label: "Input / edit logsheet" },
    { key: "VALIDATE_LOGSHEET", label: "Validasi admin" },
    { key: "UPDATE_PROFILE", label: "Profil" },
    { key: "MANAGE_INTERN", label: "Kelola akun" },
    { key: "EXPORT_REPORT", label: "Ekspor" },
  ];

  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
            Log Sistem
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Catatan audit aksi penggunaan aplikasi oleh admin dan peserta, terpisah dari logsheet tugas harian
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => mutate()}
          disabled={isValidating}
          className="h-9 gap-2 self-start sm:self-auto text-xs"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-muted-foreground ${isValidating ? "animate-spin" : ""}`}
            strokeWidth={1.5}
          />
          Perbarui log
        </Button>
      </div>

      {/* Ringkasan Log Sistem */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="rounded-xl p-5 border border-border/60 bg-card">
          <span className="text-xs text-muted-foreground block">Total log tercatat</span>
          <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
            {stats?.total ?? logs.length}
          </p>
        </div>
        <div className="rounded-xl p-5 border border-border/60 bg-card">
          <span className="text-xs text-muted-foreground block">Aksi hari ini</span>
          <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
            {stats?.todayCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl p-5 border border-border/60 bg-card">
          <span className="text-xs text-muted-foreground block">Sesi login</span>
          <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
            {stats?.loginCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl p-5 border border-border/60 bg-card">
          <span className="text-xs text-muted-foreground block">Validasi logsheet</span>
          <p className="text-2xl font-medium text-foreground tabular-nums mt-2 leading-none">
            {stats?.validationCount ?? 0}
          </p>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="bg-card border border-border/60 rounded-xl p-4 mb-6 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
              strokeWidth={1.5}
            />
            <Input
              id="search-user-logs"
              placeholder="Cari nama pengguna, email, atau keterangan aksi"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="date-user-logs"
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 bg-secondary border border-border/60 rounded-lg px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            {dateFilter && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 text-xs"
                onClick={() => {
                  setDateFilter("");
                  setCurrentPage(1);
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={actionFilter === btn.key ? "default" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                setActionFilter(btn.key);
                setCurrentPage(1);
              }}
            >
              {btn.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Tabel Log Sistem */}
      <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2.5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-12 bg-secondary/40 rounded-lg shimmer-line" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-16 px-4">
            <ScrollText
              className="w-8 h-8 text-muted-foreground mx-auto mb-3"
              strokeWidth={1.5}
            />
            <p className="text-foreground text-sm font-medium">Belum ada log sistem ditemukan</p>
            <p className="text-muted-foreground text-xs mt-1">
              Ubah filter kategori, tanggal, atau kata kunci pencarian
            </p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[170px]">Waktu (WIB)</TableHead>
                  <TableHead className="w-[240px]">Pengguna</TableHead>
                  <TableHead className="w-[160px]">Kategori aksi</TableHead>
                  <TableHead>Keterangan aksi sistem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((item) => {
                  const badge = getActionBadge(item.action);
                  return (
                    <TableRow key={item.id} className="hover:bg-secondary/30">
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        <div className="font-medium text-foreground">
                          {format(new Date(item.createdAt), "dd MMM yyyy", {
                            locale: localeId,
                          })}
                        </div>
                        <div>{format(new Date(item.createdAt), "HH:mm:ss")}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-secondary border border-border/60 flex items-center justify-center shrink-0">
                            <span className="text-xs font-medium text-foreground">
                              {item.user.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-sm text-foreground truncate">
                                {item.user.name}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                · {item.user.role === "ADMIN" ? "Admin" : "Intern"}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {item.user.department
                                ? `${item.user.department} · ${item.user.email}`
                                : item.user.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {item.description}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-border/50 text-xs text-muted-foreground tabular-nums">
                <span>
                  Halaman <strong className="text-foreground font-medium">{pagination.page}</strong> dari{" "}
                  <strong className="text-foreground font-medium">{pagination.totalPages}</strong> ({pagination.total} log)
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
          </>
        )}
      </div>
    </div>
  );
}
