import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";
import colors from "tailwindcss/colors";

/**
 * Tema sistemi: palet renkleri CSS değişkenlerine bağlanır.
 *  - `html.dark` → Tailwind'in özgün paleti (mevcut koyu tasarım).
 *  - varsayılan (açık) → palet ters çevrilir (50↔950, 100↔900 …); böylece tüm
 *    `text-slate-400`, `bg-emerald-400/15`, `border-slate-700` gibi sınıflar açık
 *    zeminde otomatik olarak yüksek kontrastlı karşılığına döner.
 *  - `white` → açık modda koyu lacivert (#0F172A) olur (`text-white` = ana yazı rengi).
 */
const FAMILIES = [
  "slate",
  "gray",
  "zinc",
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "pink",
  "rose",
] as const;
const SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;

const flip = (shade: string) => String(1000 - Number(shade));

function channels(hex: string): string {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
}

const themeColors: Record<string, Record<string, string>> = {};
const lightVars: Record<string, string> = {};
const darkVars: Record<string, string> = {};

for (const family of FAMILIES) {
  const scale = (colors as unknown as Record<string, Record<string, string>>)[family];
  themeColors[family] = {};
  for (const shade of SHADES) {
    const name = `--c-${family}-${shade}`;
    themeColors[family][shade] = `rgb(var(${name}) / <alpha-value>)`;
    darkVars[name] = channels(scale[shade]);
    lightVars[name] = channels(scale[flip(shade)]);
  }
}
lightVars["--c-white"] = channels("#0f172a");
darkVars["--c-white"] = "255 255 255";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ...themeColors,
        white: "rgb(var(--c-white) / <alpha-value>)",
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
      boxShadow: {
        neon: "0 0 18px rgba(57,255,136,var(--glow-a))",
        gold: "0 0 18px rgba(245,196,81,var(--glow-a))",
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
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ":root": lightVars,
        "html.dark": darkVars,
      });
    }),
  ],
};

export default config;
