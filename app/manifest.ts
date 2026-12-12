import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CAMPUSOS — Smart Campus Portal",
    short_name: "CAMPUSOS",
    description:
      "Smart Campus Portal of COMSATS University Islamabad, Sahiwal Campus — paperless requests, approvals, notices, timetable and a campus AI assistant.",
    start_url: "/",
    display: "standalone",
    background_color: "#070b24",
    theme_color: "#0b1035",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  };
}
