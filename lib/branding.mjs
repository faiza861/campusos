// SINGLE branding configuration for CAMPUSOS.
// Change the institution name, campus, logo or colours HERE and the
// pages, certificate, verification, manifest, seed data and AI
// assistant text follow. Static assets generated to match these values
// (regenerate if colours/logo change): public/logo.svg (classic shield
// emblem, light backgrounds), public/logo-dark.svg (dark backgrounds),
// public/logo-mono.svg (one-colour print), public/icon-32.png,
// public/icon-192.png, public/icon-512.png, app/icon.png,
// app/apple-icon.png, app/favicon.ico — binary icons restored from
// assets-base64/ by scripts/restore-assets.mjs.
// The emblem is an original geometric shield with an open book and a
// small gold star, drawn for this project; it does not imitate any
// real university or company logo. Gold is used only for the emblem
// and certificates; deep indigo is the primary colour and violet the
// single accent elsewhere.
// The institution below is fictional, created for this student
// competition project; it is not affiliated with any real university.
export const BRANDING = {
  universityName: "CampusOS Demo University",
  shortName: "CampusOS Demo",
  wordmark: "CampusOS",
  wordmarkSub: "Demo University",
  campusName: "Main Campus",
  portalName: "CAMPUSOS — Smart Campus Portal",
  logoPath: "/logo.svg",
  logoDarkPath: "/logo-dark.svg",
  logoMonoPath: "/logo-mono.svg",
  logoAlt: "CampusOS Demo University logo",
  disclaimer: "Student competition project. Not an official university system.",
  colors: {
    primary: "#23235f", // deep indigo
    primaryDark: "#17173a",
    primaryDeep: "#10102a",
    accent: "#6d28d9", // violet (single accent)
    accentLight: "#8b5cf6",
    gold: "#c9a227", // emblem + certificates only
    lightBackground: "#f4f4f8",
    darkBackground: "#12122b",
    themeColor: "#23235f",
  },
};

export const UNIVERSITY = BRANDING.universityName;
export const CAMPUS = BRANDING.campusName;
export const UNIVERSITY_CAMPUS = `${BRANDING.universityName}, ${BRANDING.campusName}`;
