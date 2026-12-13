"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * English / اردو switch. The choice is stored in a cookie (so the
 * server renders the right language and direction) and in
 * localStorage under a per-user key, so each user on a shared
 * browser gets their own remembered language back at sign-in.
 */
export default function LangToggle({ lang, userKey = "guest" }: { lang: "en" | "ur"; userKey?: string }) {
  const router = useRouter();
  const storageKey = `campusos-lang:${userKey}`;

  // Restore this user's remembered language if the cookie differs.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if ((saved === "ur" || saved === "en") && saved !== lang) {
        document.cookie = `campusos-lang=${saved}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
        router.refresh();
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  function pick(next: "en" | "ur") {
    if (next === lang) return;
    try {
      localStorage.setItem(storageKey, next);
    } catch {}
    document.cookie = `campusos-lang=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    router.refresh();
  }

  const btn = (active: boolean) =>
    "min-h-[44px] min-w-[52px] px-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 " +
    (active ? "bg-navy-800 font-bold text-white dark:bg-violet-700" : "font-medium text-[var(--muted)] hover:text-[var(--heading)]");
  return (
    <span
      role="group"
      aria-label="Language / زبان"
      className="inline-flex shrink-0 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--surface)]"
    >
      <button type="button" aria-pressed={lang === "en"} onClick={() => pick("en")} className={btn(lang === "en")}>
        English
      </button>
      <button type="button" aria-pressed={lang === "ur"} onClick={() => pick("ur")} lang="ur" className={btn(lang === "ur") + " font-urdu"}>
        اردو
      </button>
    </span>
  );
}
