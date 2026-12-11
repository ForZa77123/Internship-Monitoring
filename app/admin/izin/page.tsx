"use client";

import { useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { CalendarOff, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaginationBar } from "@/components/ui/pagination-bar";

type LeaveType = "SICK" | "CAMPUS" | "PERSONAL";
type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "RECORDED";

interface AdminLeaveItem {
  id: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  reviewNote?: string | null;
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

const STATUS_META: Record<LeaveStatus, { label: string; dot: string; text: string }> = {
  RECORDED: {
    label: "Tercatat (Sakit)",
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

function LeaveReviewCard({
  item,
  onReviewed,
}: {
  item: AdminLeaveItem;
  onReviewed: () => void;
}) {
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const meta = STATUS_META[item.status] ?? STATUS_META.PENDING;
  const startStr = format(new Date(item.startDate), "d MMM yyyy", { locale: localeId });
  const endStr = format(new Date(item.endDate), "d MMM yyyy", { locale: localeId });
  const dateRange = startStr === endStr ? startStr : `${startStr} – ${endStr}`;
  const needsApproval = item.type !== "SICK" && item.status === "PENDING";

  const handleReview = async (action: "APPROVED" | "REJECTED") => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/leave-requests/${item.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      if (res.ok) onReviewed();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-card rounded-md p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none space-y-3">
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
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
        </div>
      </div>

      <div className="text-xs text-muted-foreground tabular-nums">
        Tanggal izin: <span className="text-foreground font-medium">{dateRange}</span>
      </div>

      <p className="text-sm text-foreground/90 leading-relaxed">{item.reason}</p>

      {item.reviewNote && (
        <p className="text-xs text-muted-foreground px-3 py-2 rounded bg-secondary/60">
          <span className="font-medium text-foreground">Catatan:</span> {item.reviewNote}
        </p>
      )}

      {needsApproval && (
        <div className="pt-3 border-t border-border/40 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan admin (opsional)"
            className="flex-1 h-9 px-3 text-xs bg-background border border-input rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="danger"
              size="sm"
              className="h-9 text-xs gap-1.5"
              disabled={submitting}
              onClick={() => handleReview("REJECTED")}
            >
              <XCircle className="w-3.5 h-3.5" />
              Tolak
            </Button>
            <Button
              type="button"
              variant="success"
              size="sm"
              className="h-9 text-xs gap-1.5"
              disabled={submitting}
              onClick={() => handleReview("APPROVED")}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Setujui
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminLeavePage() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  const { data, isLoading, isValidating, mutate } = useSWR<AdminLeaveResponse>(
    `/api/leave-requests?status=${statusFilter}&page=${page}&limit=10`,
    fetcher,
    { revalidateOnFocus: false }
  );

  const items = data?.data ?? [];
  const pagination = data?.pagination;

  const tabs = [
    { key: "ALL", label: "Semua" },
    { key: "PENDING", label: "Menunggu" },
    { key: "RECORDED", label: "Tercatat (Sakit)" },
    { key: "APPROVED", label: "Disetujui" },
    { key: "REJECTED", label: "Ditolak" },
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
              setStatusFilter(tab.key);
              setPage(1);
            }}
            className={`h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === tab.key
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
            <div key={i} className="h-28 bg-card rounded-md shimmer-line" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-card rounded-md py-16 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
          <CalendarOff className="w-8 h-8 text-muted-foreground mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Belum ada data izin absensi</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <LeaveReviewCard key={item.id} item={item} onReviewed={() => mutate()} />
          ))}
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
  );
}
