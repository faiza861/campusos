// SINGLE branding configuration for CAMPUSOS.
// Change the institution name, campus, logo or colours HERE and the
// pages, certificate, verification, manifest, seed data and AI
// assistant text follow. Static assets generated to match these values
// (regenerate if colours/logo change): public/logo.svg (source mark),
// public/icon-32.png, public/icon-192.png, public/icon-512.png,
// app/icon.png, app/apple-icon.png, app/favicon.ico — all restored
// from assets-base64/ by scripts/restore-assets.mjs.
// The institution below is fictional, created for this student
// competition project; it is not affiliated with any real university.
export const BRANDING = {
  universityName: "CampusOS Demo University",
  shortName: "CampusOS Demo",
  campusName: "Main Campus",
  portalName: "CAMPUSOS — Smart Campus Portal",
  logoPath: "/logo.svg",
  logoAlt: "CampusOS Demo University logo",
  disclaimer: "Student competition project. Not an official university system.",
  colors: {
    primary: "#0f766e", // teal
    primaryDark: "#06302c",
    primaryDeep: "#04211f",
    accent: "#b45309", // amber
    accentLight: "#f59e0b",
    lightBackground: "#eef6f5",
    darkBackground: "#04211f",
    themeColor: "#06302c",
  },
};

export const UNIVERSITY = BRANDING.universityName;
export const CAMPUS = BRANDING.campusName;
export const UNIVERSITY_CAMPUS = `${BRANDING.universityName}, ${BRANDING.campusName}`;
