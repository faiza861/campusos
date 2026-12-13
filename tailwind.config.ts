import type { Config } from "tailwindcss";
// Colours come from the single branding config (lib/branding.mjs).
// Token names (navy/brand/peri/maroon) are legacy class names kept so
// no layout classes change; their values are the teal/amber palette.
import { BRANDING } from "./lib/branding.mjs";
const c = BRANDING.colors;
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#03211f", 900: c.primaryDark, 800: "#0a3f39", 700: "#0d5249", 600: c.primary },
        brand: { 50: "#e6f4f2", 100: "#ccebe6", 500: "#14919b", 600: c.primary, 700: c.primary },
        peri: { 300: "#5eead4", 400: "#2dd4bf" },
        maroon: { DEFAULT: c.accent, dark: "#92400e" },
      },
    },
  },
  plugins: [],
};
export default config;
