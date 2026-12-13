"use client";
import { useEffect, useState } from "react";

/**
 * Light / dark theme pill (like the SIS portal "Theme" control).
 * The initial class is set before first paint by the inline script in
 * app/layout.tsx: saved choice (localStorage "campusos-theme" / cookie)
 * wins, otherwise prefers-color-scheme. Toggling persists to both
 * localStorage and a cookie so the choice survives sign-in/out.
 */
export function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("campusos-theme", theme);
  } catch {}
  document.cookie = `campusos-theme=${theme}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

export default function ThemeToggle({ onDark = false }: { onDark?: boolean }) {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !(dark ?? document.documentElement.classList.contains("dark"));
    applyTheme(next ? "dark" : "light");
    setDark(next);
  }

  const isDark = dark ?? false;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={
        "inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 " +
        (onDark
          ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
          : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--info-bg)]")
      }
    >
      <span aria-hidden="true">{isDark ? "☀" : "☾"}</span>
      <span className={onDark ? "" : "hidden min-[480px]:inline"}>Theme: {dark === null ? "…" : isDark ? "Dark" : "Light"}</span>
      <span
        aria-hidden="true"
        className={
          "relative inline-block h-4 w-8 rounded-full transition-colors " +
          (isDark ? "bg-brand-500" : onDark ? "bg-white/25" : "bg-slate-300")
        }
      >
        <span
          className={
            "absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all " +
            (isDark ? "left-[18px]" : "left-0.5")
          }
        />
      </span>
    </button>
  );
}
