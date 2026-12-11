"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const saved = localStorage.getItem("theme");
    if (saved === "light") {
      html.classList.add("light");
      html.classList.remove("dark");
      setIsLight(true);
    } else {
      html.classList.remove("light");
      html.classList.add("dark");
      setIsLight(false);
    }
  }, []);

  const toggle = () => {
    const html = document.documentElement;
    if (isLight) {
      html.classList.remove("light");
      html.classList.add("dark");
      localStorage.setItem("theme", "dark");
      setIsLight(false);
    } else {
      html.classList.add("light");
      html.classList.remove("dark");
      localStorage.setItem("theme", "light");
      setIsLight(true);
    }
  };

  const label = isLight ? "Mode Gelap" : "Mode Terang";

  return (
    <button
      id="theme-toggle-btn"
      type="button"
      onClick={toggle}
      title={compact ? label : undefined}
      className={`flex items-center w-full h-9 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors cursor-pointer ${
        compact ? "justify-center px-0" : "gap-3 px-3"
      }`}
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
    >
      {isLight ? (
        <Moon className="w-4 h-4 shrink-0" />
      ) : (
        <Sun className="w-4 h-4 shrink-0" />
      )}
      {!compact && <span className="truncate">{label}</span>}
    </button>
  );
}
