import { memoEpoch } from "@/lib/dataEpoch";
import { WIND_FIRST_YEAR, WIND_LAST_YEAR, WIND_MEAN, WIND_PEAK } from "@/data/wind";

export { WIND_FIRST_YEAR, WIND_LAST_YEAR };

/** Yıllık ortalama rüzgar hızı (m/s): 1 → 0 risk, 4 → 100 risk. */
export const WIND_MEAN_MIN = 1;
export const WIND_MEAN_MAX = 4;
/** Yıl içi en yüksek aylık maksimum (m/s): 5 → 0 risk, 25 → 100 risk (~Beaufort 10, ağaç/çatı hasarı). */
export const WIND_PEAK_MIN = 5;
export const WIND_PEAK_MAX = 25;
/** Gözlenen aşırı uçları (ör. 71 m/s) projeksiyon ortalamasında sınırlar. */
const PEAK_CAP = 30;
/** Geri tahmin: ilin 1980–1999 ortalaması. Projeksiyon: son 10 yılın ortalaması (rüzgar için senaryo trendi yoktur). */
const EARLY_TO = 1999;
const RECENT_YEARS = 10;

export const isWindYear = (y: number) => Number.isInteger(y) && y >= WIND_FIRST_YEAR && y <= WIND_LAST_YEAR;

const len = WIND_LAST_YEAR - WIND_FIRST_YEAR + 1;
const avgOver = (rows: number[][]) => Array.from({ length: len }, (_, i) => rows.reduce((s, r) => s + r[i], 0) / rows.length);
const natMean = memoEpoch(() => avgOver(Object.values(WIND_MEAN)));
const natPeak = memoEpoch(() => avgOver(Object.values(WIND_PEAK).map((a) => a.map((v) => Math.min(v, PEAK_CAP)))));

const meanSeries = (p: string | null) => (p && WIND_MEAN[p] ? WIND_MEAN[p] : natMean());
const peakSeries = (p: string | null) => (p && WIND_PEAK[p] ? WIND_PEAK[p] : natPeak());
const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

export type WindKind = "measured" | "backcast" | "projected";
export interface WindEstimate {
  /** Yıllık ortalama 10 m rüzgar hızı (m/s). */
  mean: number;
  /** Yıl içi en yüksek aylık maksimum rüzgar hızı (m/s). */
  peak: number;
  kind: WindKind;
}

export function estimateWind(province: string | null, year: number): WindEstimate {
  const m = meanSeries(province);
  const p = peakSeries(province);
  if (isWindYear(year)) return { mean: m[year - WIND_FIRST_YEAR], peak: p[year - WIND_FIRST_YEAR], kind: "measured" };
  if (year < WIND_FIRST_YEAR) {
    const n = EARLY_TO - WIND_FIRST_YEAR + 1;
    return { mean: avg(m.slice(0, n)), peak: avg(p.slice(0, n).map((v) => Math.min(v, PEAK_CAP))), kind: "backcast" };
  }
  return { mean: avg(m.slice(-RECENT_YEARS)), peak: avg(p.slice(-RECENT_YEARS).map((v) => Math.min(v, PEAK_CAP))), kind: "projected" };
}

const clamp100 = (x: number) => Math.min(100, Math.max(0, x));
export const windMeanToRisk = (v: number) => clamp100(((v - WIND_MEAN_MIN) / (WIND_MEAN_MAX - WIND_MEAN_MIN)) * 100);
export const windPeakToRisk = (v: number) => clamp100(((v - WIND_PEAK_MIN) / (WIND_PEAK_MAX - WIND_PEAK_MIN)) * 100);
