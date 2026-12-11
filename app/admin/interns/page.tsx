"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import {
  Pencil,
  Trash2,
  UserPlus,
  Loader2,
  CheckCircle2,
  XCircle,
  Search,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaginationBar } from "@/components/ui/pagination-bar";

const PAGE_SIZE = 10;

interface Intern {
  id: string;
  name: string;
  email: string;
  department?: string | null;
  role: string;
  createdAt: string;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function ManageInternsPage() {
  const { data, mutate, isLoading } = useSWR<{ data: Intern[] }>(
    "/api/interns/manage/list",
    fetcher,
    { revalidateOnFocus: false }
  );

  const interns = data?.data ?? [];

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIntern, setEditingIntern] = useState<Intern | null>(null);

  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formDepartment, setFormDepartment] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const filteredInterns = interns.filter(
    (intern) =>
      intern.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      intern.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (intern.department ?? "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filteredInterns.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedInterns = filteredInterns.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const resetForm = () => {
    setFormName("");
    setFormEmail("");
    setFormDepartment("");
    setFormPassword("");
    setFormError("");
    setIsFormOpen(false);
    setEditingIntern(null);
    setShowPassword(false);
  };

  const openCreateForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (intern: Intern) => {
    setFormName(intern.name);
    setFormEmail(intern.email);
    setFormDepartment(intern.department ?? "");
    setFormPassword("");
    setFormError("");
    setEditingIntern(intern);
    setIsFormOpen(true);
    setShowPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!formName || !formEmail) {
      setFormError("Nama dan email wajib diisi.");
      return;
    }

    if (!editingIntern && !formPassword) {
      setFormError("Password wajib diisi untuk akun baru.");
      return;
    }

    if (formPassword && formPassword.length < 8) {
      setFormError("Password minimal 8 karakter.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingIntern) {
        const payload: Record<string, string> = {
          id: editingIntern.id,
          name: formName,
          email: formEmail,
          department: formDepartment,
        };
        if (formPassword) payload.password = formPassword;

        const res = await fetch("/api/interns/manage", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const data = await res.json();
          setFormError(data.error ?? "Terjadi kesalahan.");
          return;
        }

        setSuccessMessage("Data akun peserta berhasil diperbarui");
      } else {
        const res = await fetch("/api/interns/manage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName,
            email: formEmail,
            department: formDepartment,
            password: formPassword,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          setFormError(data.error ?? "Terjadi kesalahan.");
          return;
        }

        setSuccessMessage("Akun peserta baru berhasil dibuat");
      }

      setTimeout(() => setSuccessMessage(""), 3000);
      resetForm();
      mutate();
    } catch {
      setFormError("Gagal mengirim data. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/interns/manage?id=${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setSuccessMessage("Akun peserta berhasil dihapus");
        setTimeout(() => setSuccessMessage(""), 3000);
        mutate();
      }
    } finally {
      setDeletingId(null);
      setShowDeleteConfirm(null);
    }
  };

  return (
    <div className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium text-foreground leading-tight">
            Kelola Akun Peserta
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Daftar akun manual maupun yang otomatis dibuat saat wajah dikenali kamera AI
          </p>
        </div>
        <Button
          id="open-create-intern-btn"
          onClick={openCreateForm}
          disabled={isFormOpen}
          className="self-start sm:self-auto h-9"
        >
          <UserPlus className="w-4 h-4" strokeWidth={1.5} />
          Tambah akun intern
        </Button>
      </div>

      {successMessage && (
        <div className="flex items-center gap-2 p-3 mb-5 rounded-lg border border-emerald-500/30 bg-card text-emerald-600 dark:text-emerald-400 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          {successMessage}
        </div>
      )}

      {isFormOpen && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">
              {editingIntern ? `Edit akun — ${editingIntern.name}` : "Tambah akun intern baru"}
            </CardTitle>
            <CardDescription>
              {editingIntern
                ? "Perbarui nama, email login, divisi, atau atur password baru untuk peserta ini."
                : "Daftarkan akun login agar peserta dapat mengisi logsheet harian di Portal Magang."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="intern-name" className="text-xs font-medium text-foreground">
                    Nama lengkap <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="intern-name"
                    placeholder="Ahmad Budi Santoso"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="intern-email" className="text-xs font-medium text-foreground">
                    Email <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="intern-email"
                    type="email"
                    placeholder="nama@email.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="intern-department" className="text-xs font-medium text-foreground">
                    Divisi / bagian <span className="text-muted-foreground font-normal">(opsional)</span>
                  </label>
                  <Input
                    id="intern-department"
                    placeholder="UI/UX, Front End, Back End, Data, AI"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="intern-password" className="text-xs font-medium text-foreground block">
                    {editingIntern ? "Password baru (opsional)" : "Password"}
                    {!editingIntern && <span className="text-destructive"> *</span>}
                  </label>
                  <div className="relative">
                    <Input
                      id="intern-password"
                      type={showPassword ? "text" : "password"}
                      placeholder={editingIntern ? "Kosongkan jika tidak diubah" : "Minimal 8 karakter"}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      required={!editingIntern}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {formError && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                  <XCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {formError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="secondary" onClick={resetForm} disabled={isSubmitting}>
                  Batal
                </Button>
                <Button id="submit-intern-btn" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                      Menyimpan
                    </>
                  ) : editingIntern ? (
                    "Simpan perubahan"
                  ) : (
                    "Buat akun"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
            strokeWidth={1.5}
          />
          <Input
            id="search-interns"
            placeholder="Cari nama, email, atau divisi"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <span className="text-xs text-muted-foreground tabular-nums">
          {filteredInterns.length}
          {searchQuery ? ` dari ${interns.length}` : ""} peserta terdaftar
        </span>
      </div>

      <div className="bg-card rounded-md overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
        {isLoading ? (
          <div className="p-4 space-y-2.5">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-14 bg-secondary/40 rounded-lg shimmer-line" />
            ))}
          </div>
        ) : filteredInterns.length === 0 ? (
          <div className="text-center py-16 px-4">
            <UserPlus
              className="w-8 h-8 text-muted-foreground mx-auto mb-3"
              strokeWidth={1.5}
            />
            <p className="text-foreground text-sm font-medium">
              {searchQuery ? "Peserta tidak ditemukan" : "Belum ada akun peserta magang"}
            </p>
            <p className="text-muted-foreground text-xs mt-1">
              {searchQuery
                ? "Coba ubah kata kunci pencarian"
                : "Klik Tambah akun intern di kanan atas untuk mendaftarkan peserta"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {pagedInterns.map((intern) => (
              <div
                key={intern.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 hover:bg-secondary/30 transition-colors"
              >
                <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-secondary border border-border/60 shrink-0">
                  <span className="text-sm font-medium text-foreground">
                    {intern.name.charAt(0).toUpperCase()}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-foreground text-sm truncate">
                      {intern.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      · {intern.department ?? "Belum ada divisi"}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 text-xs text-muted-foreground mt-0.5 tabular-nums">
                    <span className="truncate">{intern.email}</span>
                    <span className="hidden sm:inline text-border">·</span>
                    <span>
                      Terdaftar{" "}
                      {format(new Date(intern.createdAt), "d MMM yyyy", {
                        locale: localeId,
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    id={`edit-intern-${intern.id}`}
                    variant="outline"
                    size="sm"
                    onClick={() => openEditForm(intern)}
                    className="h-8 text-xs gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
                    Edit akun
                  </Button>

                  {showDeleteConfirm === intern.id ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        id={`confirm-delete-${intern.id}`}
                        variant="danger"
                        size="sm"
                        className="h-8 text-xs"
                        disabled={deletingId === intern.id}
                        onClick={() => handleDelete(intern.id)}
                      >
                        {deletingId === intern.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
                        ) : (
                          "Ya, hapus"
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => setShowDeleteConfirm(null)}
                      >
                        Batal
                      </Button>
                    </div>
                  ) : (
                    <Button
                      id={`delete-intern-${intern.id}`}
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-destructive"
                      onClick={() => setShowDeleteConfirm(intern.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Hapus
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <PaginationBar
        page={currentPage}
        totalPages={totalPages}
        totalItems={filteredInterns.length}
        itemLabel="peserta"
        onPageChange={setPage}
      />
    </div>
  );
}
