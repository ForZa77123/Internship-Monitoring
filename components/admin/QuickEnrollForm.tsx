"use client";

import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Loader2, UserPlus, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  enrollFromStranger,
  fetchPersonnel,
  type PersonnelResponse,
} from "@/lib/ai-client";

interface QuickEnrollFormProps {
  evidenceUrls: string[];
  submitLabel?: string;
  onSuccess?: (message: string) => void;
}

/**
 * Form ringkas untuk mendaftarkan 1 atau banyak snapshot Unknown/Stranger
 * langsung ke dataset & otak AI (ArcFace) tanpa upload file manual.
 */
export function QuickEnrollForm({
  evidenceUrls,
  submitLabel,
  onSuccess,
}: QuickEnrollFormProps) {
  const { mutate } = useSWRConfig();
  const [targetMode, setTargetMode] = useState<"new" | "existing">("new");
  const [newPersonnelId, setNewPersonnelId] = useState("");
  const [selectedExistingId, setSelectedExistingId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const { data: personnelData } = useSWR<PersonnelResponse>(
    "ai:personnel",
    () => fetchPersonnel(),
    { revalidateOnFocus: false, shouldRetryOnError: false, dedupingInterval: 5_000 }
  );

  const realPersonnel = (personnelData?.personnel ?? []).filter((p) => !p.is_system);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const targetId =
      targetMode === "new" ? newPersonnelId.trim() : selectedExistingId.trim();

    if (!targetId) {
      setError(
        targetMode === "new"
          ? "Nama / ID personel baru wajib diisi."
          : "Pilih personel terdaftar terlebih dahulu."
      );
      return;
    }

    if (evidenceUrls.length === 0) {
      setError("Pilih minimal 1 foto Unknown terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await enrollFromStranger({
        personnel_id: targetId,
        evidence_urls: evidenceUrls,
      });

      setSuccessMsg(res.message);
      if (targetMode === "new") setNewPersonnelId("");

      await Promise.all([
        mutate("ai:personnel"),
        mutate("ai:strangers:today"),
        mutate((key) => Array.isArray(key) && key[0] === "ai:evidence"),
      ]);

      onSuccess?.(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mendaftarkan foto Unknown.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const count = evidenceUrls.length;
  const buttonText =
    submitLabel ??
    (count > 1
      ? `Daftarkan ${count} Foto Unknown ke Otak AI`
      : "Daftarkan ke Otak AI");

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center gap-1.5 bg-secondary/60 p-1 rounded-md w-fit">
        <button
          type="button"
          onClick={() => {
            setTargetMode("new");
            setError("");
          }}
          className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            targetMode === "new"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Personel Baru
        </button>
        <button
          type="button"
          onClick={() => {
            setTargetMode("existing");
            setError("");
            if (!selectedExistingId && realPersonnel.length > 0) {
              setSelectedExistingId(realPersonnel[0].personnel_id);
            }
          }}
          className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            targetMode === "existing"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Gabung Personel Lama ({realPersonnel.length})
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        {targetMode === "new" ? (
          <Input
            type="text"
            value={newPersonnelId}
            onChange={(e) => setNewPersonnelId(e.target.value)}
            placeholder="Contoh: 004_Budi atau Budi"
            disabled={isSubmitting}
            className="h-9 flex-1"
          />
        ) : (
          <select
            value={selectedExistingId}
            onChange={(e) => setSelectedExistingId(e.target.value)}
            disabled={isSubmitting || realPersonnel.length === 0}
            className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {realPersonnel.length === 0 ? (
              <option value="">Belum ada personel terdaftar</option>
            ) : (
              realPersonnel.map((p) => (
                <option key={p.personnel_id} value={p.personnel_id}>
                  {p.personnel_id} ({p.prototype_vectors} vektor)
                </option>
              ))
            )}
          </select>
        )}

        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting || count === 0}
          className="h-9 gap-1.5 shrink-0"
        >
          {isSubmitting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
          {isSubmitting ? "Memproses..." : buttonText}
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}
    </form>
  );
}
