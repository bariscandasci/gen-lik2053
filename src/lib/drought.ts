import { memoEpoch } from "@/lib/dataEpoch";
import { DROUGHT_FIRST_YEAR, DROUGHT_LAST_YEAR, DROUGHT_MONTHS } from "@/data/drought";

export { DROUGHT_FIRST_YEAR, DROUGHT_LAST_YEAR };

/** "Bugün" referansı: son 5 tam yılın ortalaması (2021–2025). İklim normali: 1982–2011. */
const BASE_FROM = 2021;
const CLIM_TO = 2011;
/** Her ek şiddetli kuraklık ayı, su stresi indeksini (0–5) bu kadar artırır (12 ay ≈ +2,4 → ~+41 puan). */
export const DROUGHT_STRESS_PER_MONTH = 0.2;

export const isDroughtYear = (y: number) => Number.isInteger(y) && y >= DROUGHT_FIRST_YEAR && y <= DROUGHT_LAST_YEAR;

const national = memoEpoch((): number[] => Array.from({ length: DROUGHT_LAST_YEAR - DROUGHT_FIRST_YEAR + 1 }, (_, i) => {
  const all = Object.values(DROUGHT_MONTHS);
  return all.reduce((s, a) => s + a[i], 0) / all.length;
}));

const seriesFor = (province: string | null): number[] => (province && DROUGHT_MONTHS[province] ? DROUGHT_MONTHS[province] : national());
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** 1982–2025 yıllık şiddetli kuraklık ayı sayısı (0–12); aralık dışında undefined. */
export function droughtMonths(province: string | null, year: number): number | undefined {
  return isDroughtYear(year) ? seriesFor(province)[year - DROUGHT_FIRST_YEAR] : undefined;
}

/** İlin "bugün" düzeyi: 2021–2025 ortalaması (ay/yıl). */
export function droughtBase(province: string | null): number {
  return mean(seriesFor(province).slice(BASE_FROM - DROUGHT_FIRST_YEAR));
}

/** İlin iklim normali: 1982–2011 ortalaması (ay/yıl). 1982 öncesi geri tahmin için kullanılır. */
export function droughtClimatology(province: string | null): number {
  return mean(seriesFor(province).slice(0, CLIM_TO - DROUGHT_FIRST_YEAR + 1));
}

/** Yıl için kullanılan ay sayısı: 1982–2025 gerçek, öncesi iklim normali (tahmin). 2026 sonrası undefined. */
export function droughtMonthsOrClimate(province: string | null, year: number): number | undefined {
  if (year > DROUGHT_LAST_YEAR) return undefined;
  return droughtMonths(province, year) ?? droughtClimatology(province);
}

/** su stresi indeksine eklenecek gözlenen sapma (2026 → 0, 2026 sonrası → 0 çünkü senaryo parametreleri geçerli). */
export function droughtStressDelta(province: string | null, year: number): number {
  const mo = droughtMonthsOrClimate(province, year);
  return mo === undefined ? 0 : DROUGHT_STRESS_PER_MONTH * (mo - droughtBase(province));
}
