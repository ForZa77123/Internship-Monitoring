"use client";

import { useEffect, useState } from "react";
import { X, ExternalLink, ImageOff, CheckCircle2 } from "lucide-react";
import { QuickEnrollForm } from "@/components/admin/QuickEnrollForm";

export interface EvidencePreview {
  src: string;
  title: string;
  subtitle?: string;
  evidencePath?: string;
  isStranger?: boolean;
  enrolledAs?: string;
}

interface EvidencePreviewModalProps {
  preview: EvidencePreview | null;
  onClose: () => void;
}

/** Modal pratinjau foto bukti deteksi; tutup dengan Esc, klik latar, atau tombol X. */
export function EvidencePreviewModal({ preview, onClose }: EvidencePreviewModalProps) {
  const [failed, setFailed] = useState(false);
  const [enrolledLabel, setEnrolledLabel] = useState<string | undefined>(preview?.enrolledAs);

  useEffect(() => {
    setFailed(false);
    setEnrolledLabel(preview?.enrolledAs);
  }, [preview?.src, preview?.enrolledAs]);

  useEffect(() => {
    if (!preview) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [preview, onClose]);

  if (!preview) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={preview.title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-8"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-card border border-border/60 rounded-xl overflow-hidden shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-border/60">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{preview.title}</p>
            {preview.subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{preview.subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={preview.src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border/70 bg-card hover:bg-secondary text-xs font-medium text-foreground transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
              Tab baru
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-border/70 bg-card hover:bg-secondary text-foreground transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="bg-black flex items-center justify-center max-h-[60vh]">
          {failed ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <ImageOff className="w-6 h-6 text-white/60" strokeWidth={1.5} />
              <p className="text-sm text-white/80">Gambar tidak dapat dimuat</p>
              <p className="text-xs text-white/50">Server AI lokal mungkin sedang offline</p>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview.src}
              alt={preview.title}
              onError={() => setFailed(true)}
              className="max-h-[60vh] w-auto max-w-full object-contain"
            />
          )}
        </div>

        {preview.isStranger && preview.evidencePath && (
          <div className="border-t border-border/60 bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-foreground">
                Daftarkan Subjek Ini Langsung ke Otak AI
              </p>
              {enrolledLabel && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  Terdaftar: {enrolledLabel}
                </span>
              )}
            </div>
            <QuickEnrollForm
              evidenceUrls={[preview.evidencePath]}
              onSuccess={() => {
                if (!enrolledLabel) setEnrolledLabel("Baru didaftarkan");
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

interface AiServerBadgeProps {
  online: boolean;
  checking?: boolean;
}

interface EvidenceThumbProps {
  src: string | null;
  alt: string;
  className?: string;
  onOpen?: () => void;
}

/** Thumbnail foto bukti dengan fallback ikon bila gambar gagal dimuat. */
export function EvidenceThumb({ src, alt, className = "", onOpen }: EvidenceThumbProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-secondary/60 border border-border/60 text-muted-foreground ${className}`}
        title={src ? "Gambar tidak dapat dimuat" : "Tidak ada foto bukti"}
      >
        <ImageOff className="w-4 h-4" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      title="Klik untuk memperbesar"
      className={`group relative overflow-hidden bg-black border border-border/60 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
    </button>
  );
}

/** Badge status koneksi ke server AI lokal (port 5000). */
export function AiServerBadge({ online, checking }: AiServerBadgeProps) {
  if (checking) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
        Menghubungkan…
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
        online ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-rose-500"}`} />
      {online ? "Server AI terhubung" : "Server AI Lokal Offline"}
    </span>
  );
}
