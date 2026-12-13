"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  X,
  Camera,
  Upload,
  Users,
  UserCheck,
  Check,
  Loader2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ImageOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuickEnrollForm } from "@/components/admin/QuickEnrollForm";
import {
  evidenceImageSrc,
  fetchEnrollStatus,
  fetchEvidenceList,
  fetchPersonnel,
  fetchStrangers,
  normalizeEvidencePath,
  startEnrollCapture,
  enrollUploadPhotos,
  todayLocalDate,
  splitAiTimestamp,
  type EnrollJob,
  type EvidenceResponse,
  type PersonnelResponse,
  type StrangersResponse,
} from "@/lib/ai-client";

type EnrollTab = "unknown" | "capture" | "upload" | "personnel";

interface UnknownThumb {
  path: string;
  src: string;
  label: string;
  enrolledAs?: string;
}

interface EnrollModalProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_JOB: EnrollJob = {
  active: false,
  personnel_id: "",
  target_samples: 12,
  captured_count: 0,
  status: "idle",
  message: "",
};

function isSameJob(a: EnrollJob, b: EnrollJob): boolean {
  return (
    a.active === b.active &&
    a.personnel_id === b.personnel_id &&
    a.target_samples === b.target_samples &&
    a.captured_count === b.captured_count &&
    a.status === b.status &&
    a.message === b.message
  );
}

/**
 * Modal manajemen Enrollment & Dataset AI (Pilih Unknown multi-select,
 * Auto-Capture CCTV, Upload Foto, dan Daftar Otak AI).
 * Menggunakan backdrop solid tanpa backdrop-blur agar tidak lag di atas MJPEG stream.
 */
export function EnrollModal({ open, onClose }: EnrollModalProps) {
  const { mutate } = useSWRConfig();
  const [tab, setTab] = useState<EnrollTab>("unknown");

  // Tab 1: Pilih Unknown (multi-select)
  const [onlyUnenrolled, setOnlyUnenrolled] = useState(true);
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);

  // Tab 2: Auto-Capture CCTV (Port 5001)
  const [captureName, setCaptureName] = useState("");
  const [sampleCount, setSampleCount] = useState(12);
  const [captureError, setCaptureError] = useState("");
  const [startingCapture, setStartingCapture] = useState(false);
  const [job, setJob] = useState<EnrollJob>(DEFAULT_JOB);

  const inFlightRef = useRef(false);
  const prevStatusRef = useRef<string>("idle");

  // Tab 3: Upload Foto (Port 5000)
  const [uploadName, setUploadName] = useState("");
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  const { data: personnelData, isValidating: loadingPersonnel } = useSWR<PersonnelResponse>(
    open ? "ai:personnel" : null,
    () => fetchPersonnel(),
    { revalidateOnFocus: false, shouldRetryOnError: false, dedupingInterval: 5_000 }
  );

  const { data: strangersData } = useSWR<StrangersResponse>(
    open && tab === "unknown" ? "ai:strangers:today" : null,
    () => fetchStrangers(),
    { revalidateOnFocus: false, shouldRetryOnError: false, dedupingInterval: 5_000 }
  );

  const today = todayLocalDate();
  const { data: evidenceData } = useSWR<EvidenceResponse>(
    open && tab === "unknown" ? ["ai:evidence", today, "stranger"] : null,
    () => fetchEvidenceList(today, "stranger"),
    { revalidateOnFocus: false, shouldRetryOnError: false, dedupingInterval: 5_000 }
  );

  const pollStatusOnce = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2_000);
    try {
      const res = await fetchEnrollStatus(ctrl.signal);
      if (res?.job) {
        const nextJob = res.job;
        const prev = prevStatusRef.current;
        prevStatusRef.current = nextJob.status;

        setJob((curr) => (isSameJob(curr, nextJob) ? curr : nextJob));

        // Refresh daftar personel 1x saja saat transisi ke completed
        if ((prev === "capturing" || prev === "training") && nextJob.status === "completed") {
          mutate("ai:personnel");
        }
      }
    } catch {
      // Server 5001 offline / timeout; abaikan tanpa crash
    } finally {
      clearTimeout(timer);
      inFlightRef.current = false;
    }
  }, [mutate]);

  // Saat modal dibuka: panggil /api/personnel & /api/enroll_status cukup 1x
  useEffect(() => {
    if (!open) return;
    mutate("ai:personnel");
    pollStatusOnce();
  }, [open, mutate, pollStatusOnce]);

  // Aktifkan polling HANYA ketika job.active === true atau status capturing/training
  const isJobRunning = job.active || job.status === "capturing" || job.status === "training";
  useEffect(() => {
    if (!open || !isJobRunning) return;
    const timer = setInterval(() => {
      pollStatusOnce();
    }, 1_500);
    return () => clearInterval(timer);
  }, [open, isJobRunning, pollStatusOnce]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  const unknownThumbs = useMemo<UnknownThumb[]>(() => {
    const map = new Map<string, UnknownThumb>();

    for (const s of strangersData?.strangers ?? []) {
      const p = normalizeEvidencePath(s.evidence_url);
      const src = evidenceImageSrc(p);
      if (!p || !src) continue;
      const { time } = splitAiTimestamp(s.timestamp);
      map.set(p, {
        path: p,
        src,
        label: `${time}${s.area_id ? ` · ${s.area_id}` : ""}`,
        enrolledAs: s.enrolled_as,
      });
    }

    for (const item of evidenceData?.items ?? []) {
      if (item.type !== "stranger") continue;
      const p = normalizeEvidencePath(item.url);
      const src = evidenceImageSrc(p);
      if (!p || !src) continue;
      const existing = map.get(p);
      if (existing) {
        if (!existing.enrolledAs && item.enrolled_as) existing.enrolledAs = item.enrolled_as;
        continue;
      }
      const { time } = splitAiTimestamp(item.modified_at);
      map.set(p, {
        path: p,
        src,
        label: time !== "—" ? time : item.filename,
        enrolledAs: item.enrolled_as,
      });
    }

    const list = Array.from(map.values());
    return onlyUnenrolled ? list.filter((x) => !x.enrolledAs) : list;
  }, [strangersData, evidenceData, onlyUnenrolled]);

  const toggleSelect = (path: string) => {
    setSelectedPaths((prev) =>
      prev.includes(path) ? prev.filter((x) => x !== path) : prev.length < 30 ? [...prev, path] : prev
    );
  };

  const handleStartCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaptureError("");
    if (!captureName.trim()) {
      setCaptureError("Nama / ID personel wajib diisi.");
      return;
    }
    setStartingCapture(true);
    try {
      const res = await startEnrollCapture(captureName.trim(), sampleCount);
      if (res.job) {
        prevStatusRef.current = res.job.status;
        setJob(res.job);
      }
      pollStatusOnce();
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : "Gagal memulai auto-capture.");
    } finally {
      setStartingCapture(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError("");
    setUploadSuccess("");
    if (!uploadName.trim()) {
      setUploadError("Nama / ID personel wajib diisi.");
      return;
    }
    if (uploadFiles.length === 0) {
      setUploadError("Pilih minimal 1 file foto wajah.");
      return;
    }
    setUploading(true);
    try {
      const res = await enrollUploadPhotos(uploadName.trim(), uploadFiles);
      setUploadSuccess(res.message);
      setUploadFiles([]);
      mutate("ai:personnel");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  const personnel = personnelData?.personnel ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manajemen Enrollment Otak AI"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(2,6,23,0.84)] p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-card border border-border/70 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border/60">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Protokol Enrollment & Dataset AI
            </h2>
            <p className="text-xs text-muted-foreground">
              Incremental update ArcFace (tambah/gabung vektor tanpa menghapus data lama)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal enrollment"
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-border/70 hover:bg-secondary text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 border-b border-border/60 bg-secondary/30">
          {(
            [
              { id: "unknown", label: "1. Pilih Unknown", icon: UserCheck },
              { id: "capture", label: "2. Auto-Capture CCTV", icon: Camera },
              { id: "upload", label: "3. Upload Foto", icon: Upload },
              { id: "personnel", label: `4. Daftar Otak AI (${personnel.filter((p) => !p.is_system).length})`, icon: Users },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground border border-border/60"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === "unknown" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyUnenrolled}
                    onChange={(e) => setOnlyUnenrolled(e.target.checked)}
                    className="rounded border-border"
                  />
                  Belum terdaftar saja
                </label>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="tabular-nums font-medium text-foreground">
                    {selectedPaths.length} foto dipilih
                  </span>
                  {selectedPaths.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedPaths([])}
                      className="text-primary hover:underline cursor-pointer"
                    >
                      Reset pilihan
                    </button>
                  )}
                </div>
              </div>

              {unknownThumbs.length === 0 ? (
                <div className="rounded-lg border border-border/60 bg-secondary/30 p-8 text-center">
                  <ImageOff className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {onlyUnenrolled
                      ? "Tidak ada snapshot Unknown yang belum terdaftar hari ini."
                      : "Belum ada snapshot Unknown hari ini atau server AI offline."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {unknownThumbs.map((thumb) => {
                    const checked = selectedPaths.includes(thumb.path);
                    return (
                      <button
                        key={thumb.path}
                        type="button"
                        onClick={() => toggleSelect(thumb.path)}
                        className={`group relative rounded-md overflow-hidden border text-left transition-all cursor-pointer ${
                          checked
                            ? "border-primary ring-2 ring-primary/40"
                            : "border-border/70 hover:border-foreground/40"
                        }`}
                      >
                        <div className="aspect-[4/3] bg-black relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumb.src}
                            alt={thumb.label}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-white transition-colors ${
                              checked ? "bg-primary" : "bg-black/60 border border-white/50"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                          </span>
                          {thumb.enrolledAs && (
                            <span className="absolute bottom-1 left-1 rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-medium text-white">
                              {thumb.enrolledAs}
                            </span>
                          )}
                        </div>
                        <p className="px-2 py-1 text-[10px] text-muted-foreground truncate bg-card">
                          {thumb.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="border-t border-border/60 pt-4">
                <QuickEnrollForm
                  evidenceUrls={selectedPaths}
                  onSuccess={() => setSelectedPaths([])}
                />
              </div>
            </div>
          )}

          {tab === "capture" && (
            <form onSubmit={handleStartCapture} className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Ambil sampel wajah otomatis langsung dari kamera CCTV lokal (port 5001) untuk peserta yang sedang duduk di area ROI.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-foreground mb-1">
                    ID / Nama Folder Personel
                  </label>
                  <Input
                    type="text"
                    value={captureName}
                    onChange={(e) => setCaptureName(e.target.value)}
                    placeholder="Contoh: 004_Budi"
                    disabled={startingCapture || isJobRunning}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1">
                    Jumlah Sampel (5–30)
                  </label>
                  <Input
                    type="number"
                    min={5}
                    max={30}
                    value={sampleCount}
                    onChange={(e) => setSampleCount(Number(e.target.value) || 12)}
                    disabled={startingCapture || isJobRunning}
                  />
                </div>
              </div>

              <Button type="submit" disabled={startingCapture || isJobRunning} className="gap-2">
                {startingCapture || isJobRunning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                {isJobRunning ? "Sedang memproses..." : "Mulai Auto-Capture & Update Otak AI"}
              </Button>

              {captureError && (
                <div className="flex items-start gap-2 rounded-md bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{captureError}</span>
                </div>
              )}

              {job.status !== "idle" && (
                <div className="rounded-lg border border-border/60 bg-secondary/40 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between font-medium text-foreground">
                    <span>
                      Status: <code className="font-mono">{job.status}</code>
                      {job.personnel_id ? ` · ${job.personnel_id}` : ""}
                    </span>
                    <span className="tabular-nums">
                      {job.captured_count}/{job.target_samples}
                    </span>
                  </div>
                  {job.message && <p className="text-muted-foreground">{job.message}</p>}
                </div>
              )}
            </form>
          )}

          {tab === "upload" && (
            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">
                  ID / Nama Personel
                </label>
                <Input
                  type="text"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder="Contoh: 004_Budi"
                  disabled={uploading}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1">
                  Pilih Foto Wajah (bisa lebih dari satu)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setUploadFiles(Array.from(e.target.files ?? []))}
                  disabled={uploading}
                  className="block w-full text-xs text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-secondary file:text-foreground hover:file:bg-secondary/80"
                />
                {uploadFiles.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {uploadFiles.length} file dipilih
                  </p>
                )}
              </div>

              <Button type="submit" disabled={uploading} className="gap-2">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? "Mengunggah & Memproses..." : "Upload & Enroll ke Otak AI"}
              </Button>

              {uploadError && (
                <div className="flex items-start gap-2 rounded-md bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
              )}
              {uploadSuccess && (
                <div className="flex items-start gap-2 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{uploadSuccess}</span>
                </div>
              )}
            </form>
          )}

          {tab === "personnel" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Daftar dataset & vektor ArcFace yang aktif di server AI
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => mutate("ai:personnel")}
                  disabled={loadingPersonnel}
                  className="h-8 gap-1.5 text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingPersonnel ? "animate-spin" : ""}`} />
                  Muat ulang
                </Button>
              </div>

              <div className="divide-y divide-border/60 rounded-lg border border-border/60">
                {personnel.length === 0 ? (
                  <p className="p-4 text-xs text-muted-foreground text-center">
                    Belum ada data personel atau server AI lokal sedang offline.
                  </p>
                ) : (
                  personnel.map((p) => (
                    <div
                      key={p.personnel_id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-foreground truncate">
                          {p.personnel_id}
                        </span>
                        {p.is_system && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            Sistem
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-muted-foreground tabular-nums">
                        <span>{p.dataset_photos} foto</span>
                        <span>{p.prototype_vectors} vektor</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            p.enrolled
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {p.enrolled ? "Aktif" : "Belum enroll"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
