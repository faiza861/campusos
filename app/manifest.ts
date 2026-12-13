import type { MetadataRoute } from "next";
import { BRANDING } from "@/lib/branding.mjs";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `CAMPUSOS — Smart Campus Portal, ${BRANDING.universityName}`,
    short_name: "CAMPUSOS",
    description:
      `Smart Campus Portal of ${BRANDING.universityName}, ${BRANDING.campusName} — paperless requests, approvals, notices, timetable and a campus AI assistant.`,
    start_url: "/",
    display: "standalone",
    background_color: BRANDING.colors.darkBackground,
    theme_color: BRANDING.colors.themeColor,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  };
}
