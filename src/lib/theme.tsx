"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "surhatti-theme";

/**
 * FOUC önleme: <head> içinde senkron çalışır. Kayıtlı tercih yalnızca "dark" ise sınıf eklenir;
 * kayıt yoksa (ilk açılış) sistem tercihine bakılmaksızın her zaman açık mod kalır.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');var d=document.documentElement;if(t==='dark'){d.classList.add('dark');d.style.colorScheme='dark';}else{d.classList.remove('dark');d.style.colorScheme='light';}}catch(e){}})();`;

interface ThemeCtx {
  theme: Theme;
  isDark: boolean;
  toggle: () => void;
  setTheme: (t: Theme) => void;
}

const Ctx = createContext<ThemeCtx>({ theme: "light", isDark: false, toggle: () => undefined, setTheme: () => undefined });

function apply(theme: Theme) {
  const root = document.documentElement;
  // Geçiş anında tüm CSS geçişleri (renk/kenarlık animasyonları) kapatılır: öğeler aynı anda, gecikmesiz değişir.
  root.classList.add("theme-switching");
  root.classList.toggle("dark", theme === "dark");
  void root.offsetHeight;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", theme === "dark" ? "#0B1120" : "#F8FAFC");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // SSR ve ilk istemci render'ı her zaman "light"; gerçek değer mount'ta DOM'dan okunur (hidrasyon uyumu).
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    setThemeState(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    apply(t);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t);
    } catch {
      /* gizli mod / kota: tercih yalnızca oturum boyunca geçerli */
    }
  }, []);

  const toggle = useCallback(() => setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark"), [setTheme]);

  const value = useMemo(() => ({ theme, isDark: theme === "dark", toggle, setTheme }), [theme, toggle, setTheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);

/** Parlak (koyu zemin için seçilmiş) vurgu renklerinin açık zeminde okunur karşılıkları. */
const INK_LIGHT: Record<string, string> = {
  "#ef4444": "#b91c1c",
  "#f59e0b": "#b45309",
  "#10b981": "#047857",
  "#39ff88": "#059669",
  "#34d399": "#047857",
  "#f97316": "#c2410c",
  "#38bdf8": "#0369a1",
  "#22d3ee": "#0e7490",
  "#f5c451": "#a16207",
  "#a78bfa": "#6d28d9",
  "#c8a46a": "#8a6a2f",
  "#e2e8f0": "#0f172a",
};

/** Metin/ikon rengi için: açık modda koyulaştırılmış, koyu modda özgün renk. Dolgu/halka renkleri için kullanmayın. */
export function useInk() {
  const { isDark } = useTheme();
  return useCallback((hex: string) => (isDark ? hex : (INK_LIGHT[hex.toLowerCase()] ?? hex)), [isDark]);
}

/** Recharts için temaya duyarlı renkler. */
export function useChartColors() {
  const { isDark } = useTheme();
  return useMemo(
    () =>
      isDark
        ? {
            grid: "#1e293b",
            axis: "#334155",
            tick: "#94a3b8",
            axisLabel: "#64748b",
            polarGrid: "#1e3a3a",
            polarTick: "#cbd5e1",
            polarRadius: "#475569",
            dotStroke: "#020617",
            dotLabel: "#020617",
            tooltipBg: "rgba(2,6,23,0.95)",
            tooltipBorder: "rgba(16,185,129,0.35)",
            tooltipText: "#e2e8f0",
            eraFill: ["#c8a46a", "#94a3b8", "#39ff88"],
            observed: "#e2e8f0",
            plan: "#39ff88",
            history: "#c8a46a",
            todayLine: "#f5c451",
            yearLine: "#38bdf8",
            a: "#f5c451",
            b: "#22d3ee",
            c: "#34d399",
          }
        : {
            grid: "#e2e8f0",
            axis: "#cbd5e1",
            tick: "#475569",
            axisLabel: "#64748b",
            polarGrid: "#cbd5e1",
            polarTick: "#334155",
            polarRadius: "#64748b",
            dotStroke: "#ffffff",
            dotLabel: "#ffffff",
            tooltipBg: "rgba(255,255,255,0.98)",
            tooltipBorder: "#cbd5e1",
            tooltipText: "#0f172a",
            eraFill: ["#a16207", "#64748b", "#059669"],
            observed: "#0f172a",
            plan: "#059669",
            history: "#8a6a2f",
            todayLine: "#b45309",
            yearLine: "#0369a1",
            a: "#d97706",
            b: "#0891b2",
            c: "#059669",
          },
    [isDark],
  );
}
