import type { Metadata } from "next";
import { EvidenceGallery } from "@/components/admin/EvidenceGallery";
import type { EvidenceType } from "@/lib/ai-client";

export const metadata: Metadata = {
  title: "Foto Bukti Deteksi",
};

const ALLOWED_TYPES: EvidenceType[] = ["all", "entry", "stranger"];

export default async function AdminEvidencePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawType = Array.isArray(params.type) ? params.type[0] : params.type;
  const initialType: EvidenceType = ALLOWED_TYPES.includes(rawType as EvidenceType)
    ? (rawType as EvidenceType)
    : "all";

  return (
    <div className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
          Foto Bukti Deteksi
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Snapshot otomatis kamera AI saat personel masuk area kerja dan saat orang tak dikenal terdeteksi
        </p>
      </div>

      <EvidenceGallery initialType={initialType} />
    </div>
  );
}
