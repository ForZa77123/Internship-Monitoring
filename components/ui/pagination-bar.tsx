"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}

/**
 * Menghasilkan urutan nomor halaman ringkas dengan ellipsis:
 * contoh: [1, "...", 4, 5, 6, "...", 59]
 */
function buildPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | "ellipsis")[] = [1];

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");

  pages.push(total);
  return pages;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  itemLabel = "data",
  onPageChange,
}: PaginationBarProps) {
  if (totalPages <= 1) return null;

  const pageNumbers = buildPageNumbers(page, totalPages);

  return (
    <div className="pt-4 mt-4 border-t border-border/40 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground tabular-nums">
        Halaman <span className="font-medium text-foreground">{page}</span> dari{" "}
        <span className="font-medium text-foreground">{totalPages}</span> ({totalItems} {itemLabel})
      </p>

      <nav aria-label="Navigasi halaman" className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          title="Halaman sebelumnya"
          aria-label="Halaman sebelumnya"
          className="inline-flex items-center justify-center h-8 w-8 rounded-md bg-secondary/70 hover:bg-secondary text-foreground transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
        </button>

        {pageNumbers.map((item, idx) =>
          item === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              className="inline-flex items-center justify-center h-8 w-7 text-xs text-muted-foreground select-none"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? "page" : undefined}
              className={`inline-flex items-center justify-center h-8 min-w-8 px-2 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                item === page
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/50 hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          title="Halaman berikutnya"
          aria-label="Halaman berikutnya"
          className="inline-flex items-center justify-center h-8 w-8 rounded-md bg-secondary/70 hover:bg-secondary text-foreground transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </nav>
    </div>
  );
}
