import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sur: {
          bg: "#020617",
          panel: "#0b1424",
          line: "#1e3a3a",
          gold: "#f5c451",
          neon: "#39ff88",
          emerald: "#10b981",
          danger: "#ef4444",
          warn: "#f59e0b",
        },
      },
      fontFamily: {
        display: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      // Sade tema: eski neon/altın parlamaları kapalı (bileşenler sınıf adını hâlâ kullanıyor).
      boxShadow: {
        neon: "none",
        gold: "none",
      },
      keyframes: {
        scan: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100%)" },
        },
      },
      animation: {
        scan: "scan 6s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
