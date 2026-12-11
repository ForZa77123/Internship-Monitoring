"use client";

import { useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { CalendarOff, RefreshCw } from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination-bar";

type LeaveType = "SICK" | "CAMPUS" | "PERSONAL";

interface AdminLeaveItem {
  id: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    department?: string | null;
  };
}

interface AdminLeaveResponse {
  data: AdminLeaveItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

const TYPE_LABEL: Record<LeaveType, string> = {
  SICK: "Sakit",
  CAMPUS: "Keperluan Kampus",
  PERSONAL: "Keperluan Pribadi",
};

export default function AdminLeavePage() {
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  const { data, isLoading, isValidating, mutate } = useSWR<AdminLeaveResponse>(
    `/api/leave-requests?type=${typeFilter}&page=${page}&limit=10`,
    fetcher,
    { revalidateOnFocus: false }
  );

  const items = data?.data ?? [];
  const pagination = data?.pagination;

  const tabs = [
    { key: "ALL", label: "Semua" },
    { key: "SICK", label: "Sakit" },
    { key: "CAMPUS", label: "Keperluan Kampus" },
    { key: "PERSONAL", label: "Keperluan Pribadi" },
  ];

  return (
    <div className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold text-foreground tracking-tight">
          Izin Absensi
        </h1>
        <button
          type="button"
          onClick={() => mutate()}
          disabled={isValidating}
          title="Perbarui"
          aria-label="Perbarui"
          className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none"
        >
          <RefreshCw className={`w-4 h-4 ${isValidating ? "animate-spin" : ""}`} strokeWidth={1.75} />
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setTypeFilter(tab.key);
              setPage(1);
            }}
            className={`h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              typeFilter === tab.key
                ? "bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground hover:bg-secondary shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-card rounded-md shimmer-line" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-card rounded-md py-16 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
          <CalendarOff className="w-8 h-8 text-muted-foreground mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Belum ada catatan izin absensi</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const startStr = format(new Date(item.startDate), "d MMM yyyy", { locale: localeId });
            const endStr = format(new Date(item.endDate), "d MMM yyyy", { locale: localeId });
            const dateRange = startStr === endStr ? startStr : `${startStr} – ${endStr}`;
            const createdStr = format(new Date(item.createdAt), "d MMM yyyy, HH:mm", { locale: localeId });

            return (
              <div
                key={item.id}
                className="bg-card rounded-md p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-secondary flex items-center justify-center text-sm font-medium text-foreground shrink-0">
                      {item.user.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {item.user.name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {item.user.department ?? item.user.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-foreground bg-secondary px-2.5 py-1 rounded">
                      {TYPE_LABEL[item.type]}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                      Tercatat
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                  <span>
                    Tanggal izin: <span className="text-foreground font-medium">{dateRange}</span>
                  </span>
                  <span>Dicatat {createdStr} WIB</span>
                </div>

                <p className="text-sm text-foreground/90 leading-relaxed">{item.reason}</p>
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
          itemLabel="catatan"
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
