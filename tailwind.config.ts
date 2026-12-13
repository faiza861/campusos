import type { Config } from "tailwindcss";
// Colours come from the single branding config (lib/branding.mjs):
// deep indigo primary, one violet accent, neutral backgrounds.
// Green/amber/red are reserved for status. Gold appears only in the
// emblem and on certificates. Token names (navy/brand/peri/maroon)
// are legacy class names kept so untouched pages keep working; their
// values are now the indigo/violet palette.
import { BRANDING } from "./lib/branding.mjs";
const c = BRANDING.colors;
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: c.primaryDeep, 900: c.primaryDark, 800: c.primary, 700: "#2e2e7a", 600: "#3b3485" },
        brand: { 50: "#eeeafd", 100: "#ddd6fe", 500: c.accent, 600: c.accent, 700: "#4c1d95" },
        peri: { 300: "#c4b5fd", 400: "#a78bfa" },
        maroon: { DEFAULT: c.accent, dark: "#4c1d95" },
        gold: { DEFAULT: c.gold },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        urdu: ["var(--font-urdu)", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
