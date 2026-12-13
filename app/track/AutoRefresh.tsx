"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
// @ts-ignore - plain JS module
import { TRACK_REFRESH_MS } from "@/lib/track.mjs";

/** Refreshes the server-rendered tracking list every 15 seconds.
 *  Pauses while the tab is hidden; router.refresh() re-renders in
 *  place without a full page reload. */
export default function AutoRefresh() {
  const router = useRouter();
  const [updated, setUpdated] = useState<string | null>(null);
  useEffect(() => {
    setUpdated(new Date().toLocaleTimeString());
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      setUpdated(new Date().toLocaleTimeString());
    };
    const id = setInterval(tick, TRACK_REFRESH_MS);
    return () => clearInterval(id);
  }, [router]);
  return (
    <p className="faint text-xs" role="status">
      Updates automatically every 15 seconds{updated ? ` · last updated ${updated}` : ""}.
    </p>
  );
}
