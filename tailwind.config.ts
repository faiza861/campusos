import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#070b2e", 900: "#0b1035", 800: "#11164a", 700: "#1b2260", 600: "#232e7d" },
        brand: { 50: "#eef0fb", 100: "#dfe4f8", 500: "#3b4cc0", 600: "#2e3a9e", 700: "#232e7d" },
        peri: { 300: "#a5b4fc", 400: "#8b9cf9" },
        maroon: { DEFAULT: "#7a1e2b", dark: "#5c1420" },
      },
    },
  },
  plugins: [],
};
export default config;
