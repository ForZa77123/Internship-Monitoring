"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  CheckSquare,
  LogOut,
  ShieldCheck,
  UserCog,
  FileDown,
  History,
  ScrollText,
  Images,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { MobileDrawer } from "@/components/ui/mobile-drawer";

const navItems = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    description: "Pantau kehadiran real-time",
    icon: LayoutDashboard,
    id: "nav-admin-dashboard",
  },
  {
    href: "/admin/validation",
    label: "Validasi Logsheet",
    description: "Periksa laporan tugas intern",
    icon: CheckSquare,
    id: "nav-admin-validation",
  },
  {
    href: "/admin/izin",
    label: "Izin Absensi",
    description: "Daftar & persetujuan izin",
    icon: CalendarOff,
    id: "nav-admin-leave",
  },
  {
    href: "/admin/interns",
    label: "Kelola Intern",
    description: "Daftar & atur akun peserta",
    icon: UserCog,
    id: "nav-admin-interns",
  },
  {
    href: "/admin/presence",
    label: "Riwayat Kehadiran",
    description: "Rekap harian deteksi AI",
    icon: History,
    id: "nav-admin-presence",
  },
  {
    href: "/admin/evidence",
    label: "Foto Bukti",
    description: "Snapshot masuk & orang asing",
    icon: Images,
    id: "nav-admin-evidence",
  },
  {
    href: "/admin/logs",
    label: "Log Sistem",
    description: "Audit aksi pengguna",
    icon: ScrollText,
    id: "nav-admin-logs",
  },
  {
    href: "/admin/export",
    label: "Ekspor Laporan",
    description: "Unduh rekap data Excel (.xlsx)",
    icon: FileDown,
    id: "nav-admin-export",
  },
];

interface AdminSidebarProps {
  adminName: string;
}

function SidebarContent({
  adminName,
  collapsed = false,
  onToggleCollapse,
}: {
  adminName: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      <div
        className={cn(
          "py-4 border-b border-border/60 flex items-center",
          collapsed ? "flex-col gap-2 px-2" : "justify-between gap-2 px-4"
        )}
      >
        <div className={cn("flex items-center gap-2.5 min-w-0", collapsed && "justify-center")}>
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-primary-foreground" strokeWidth={1.75} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground leading-tight truncate">
                Sistem Monitoring
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                Administrator
              </p>
            </div>
          )}
        </div>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? "Perluas navigasi" : "Perkecil navigasi"}
            aria-label={collapsed ? "Perluas navigasi" : "Perkecil navigasi"}
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors shrink-0 cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>
        )}
      </div>

      <nav className={cn("flex-1 overflow-y-auto py-3 space-y-0.5", collapsed ? "px-2" : "px-3")}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              id={item.id}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center h-9 rounded-lg text-sm transition-colors",
                collapsed ? "justify-center px-0" : "gap-2.5 px-3",
                isActive
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className={cn("border-t border-border/60 space-y-1", collapsed ? "p-2" : "p-3")}>
        <div
          title={collapsed ? `${adminName} (Admin)` : undefined}
          className={cn(
            "flex items-center py-2 mb-1",
            collapsed ? "justify-center px-0" : "gap-2.5 px-3"
          )}
        >
          <div className="w-7 h-7 rounded-full bg-secondary border border-border/60 flex items-center justify-center shrink-0">
            <span className="text-xs font-medium text-foreground">
              {adminName.charAt(0).toUpperCase()}
            </span>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground truncate leading-tight">
                {adminName}
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight">Admin</p>
            </div>
          )}
        </div>
        <ThemeToggle compact={collapsed} />
        <Button
          id="admin-logout-btn"
          variant="ghost"
          title={collapsed ? "Keluar" : undefined}
          className={cn(
            "w-full text-muted-foreground hover:text-foreground h-9 text-sm",
            collapsed ? "justify-center px-0" : "justify-start gap-3 px-3"
          )}
          onClick={async () => {
            await signOut({ redirect: false });
            window.location.href = "/login";
          }}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && "Keluar"}
        </Button>
      </div>
    </>
  );
}

export function AdminSidebar({ adminName }: AdminSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sidebar-collapsed");
    if (saved === "1") setCollapsed(true);
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  };

  return (
    <>
      <aside
        className={cn(
          "hidden lg:flex flex-col sticky top-0 h-screen bg-card border-r border-border/60 shrink-0 transition-[width] duration-200",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <SidebarContent
          adminName={adminName}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </aside>

      <MobileDrawer brandName="Monitoring Magang">
        <SidebarContent adminName={adminName} />
      </MobileDrawer>
    </>
  );
}
