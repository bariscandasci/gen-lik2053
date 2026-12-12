import { memoEpoch } from "@/lib/dataEpoch";
import { FLOOD_FIRST_YEAR, FLOOD_LAST_YEAR, FLOOD_RECORDS } from "@/data/flood";

export { FLOOD_FIRST_YEAR, FLOOD_LAST_YEAR };

/** "Bugünkü" referans düzey: 2007–2020 ortalaması (kayıt kapsamının oturduğu dönem). 2021–2026 için kayıt yoktur, bu düzey tahmin olarak kullanılır. */
const REF_FROM = 2007;
/** Geri tahmin (1980 öncesi): ilin 1980–1999 ortalaması. */
const EARLY_TO = 1999;
/** Bir yılda bu kadar kayıt ve üzeri "tam sinyal" sayılır (uç değerleri, ör. İstanbul 1997 = 32, sınırlar). */
export const FLOOD_CAP = 6;
/** Tam sinyal (FLOOD_CAP kayıt) kaç temel risk puanı ekler. */
export const FLOOD_POINTS = 18;

export const isFloodYear = (y: number) => Number.isInteger(y) && y >= FLOOD_FIRST_YEAR && y <= FLOOD_LAST_YEAR;

const len = FLOOD_LAST_YEAR - FLOOD_FIRST_YEAR + 1;
const national = memoEpoch((): number[] => Array.from({ length: len }, (_, i) => {
  const all = Object.values(FLOOD_RECORDS);
  return all.reduce((s, a) => s + Math.min(a[i], FLOOD_CAP), 0) / all.length;
}));

const seriesFor = (p: string | null): number[] => (p && FLOOD_RECORDS[p] ? FLOOD_RECORDS[p].map((v) => Math.min(v, FLOOD_CAP)) : national());
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** 1980–2020 yıllık kayıtlı sel sayısı (üst sınırlı); aralık dışında undefined. */
export function floodRecords(p: string | null, year: number): number | undefined {
  return isFloodYear(year) ? seriesFor(p)[year - FLOOD_FIRST_YEAR] : undefined;
}

/** İlin referans düzeyi: 2007–2020 ortalaması (kayıt/yıl). */
export function floodBase(p: string | null): number {
  return mean(seriesFor(p).slice(REF_FROM - FLOOD_FIRST_YEAR));
}

/** 1980 öncesi geri tahmin düzeyi: ilin 1980–1999 ortalaması. */
export function floodEarly(p: string | null): number {
  return mean(seriesFor(p).slice(0, EARLY_TO - FLOOD_FIRST_YEAR + 1));
}

/** Yıl için kullanılan kayıt sayısı: 1980–2020 gerçek, öncesi geri tahmin; 2021+ undefined (referans düzey = sapma 0). */
export function floodRecordsOrEstimate(p: string | null, year: number): number | undefined {
  if (year > FLOOD_LAST_YEAR) return undefined;
  return floodRecords(p, year) ?? floodEarly(p);
}

/** Ulusal kayıt düzeyi (il başına ortalama, üst sınırlı) / 2007–2020 ortalaması. */
const nationalRatio = memoEpoch((): number[] => {
  const nat = national();
  const ref = mean(nat.slice(REF_FROM - FLOOD_FIRST_YEAR)) || 1;
  return nat.map((v) => v / ref);
});

/**
 * Kayıt kapsamı (0–1): o yıl ulusal olarak kaydedilen sel sayısının 2007–2020 ortalamasına oranı, 1'de sınırlı.
 * Kayıt sayısı 1980'lerden 2010'lara kısmen raporlama kapsamının genişlemesiyle arttı (ve 2016'dan sonra yeniden düşüyor);
 * bu oran, "kayıt yok" ile "sel yaşanmadı"yı ayırır. 1980 öncesi için 1980–1999 ortalaması kullanılır.
 */
export function floodCoverage(year: number): number {
  const r = nationalRatio();
  const v = isFloodYear(year) ? r[year - FLOOD_FIRST_YEAR] : mean(r.slice(0, EARLY_TO - FLOOD_FIRST_YEAR + 1));
  return Math.min(1, Math.max(0, v));
}

/** Kayıt kapsamına göre beklenen kayıt sayısı: ilin referans düzeyi × o yılın kapsamı. */
export function floodExpected(p: string | null, year: number): number {
  return floodBase(p) * floodCoverage(year);
}

/**
 * Sel temel riskine eklenecek gözlenen sapma (puan): (kayıt − kapsama göre beklenen) ölçeklenmiş hâli.
 * Kapsamın düşük olduğu yıllarda (1980'ler, 2018–2020) kayıt yokluğu riski düşürmez; kayıtlı bir olay ise tam sayılır.
 * 2021 ve sonrası 0: kayıt yok, senaryo parametreleri geçerli.
 */
export function floodDelta(p: string | null, year: number): number {
  const r = floodRecordsOrEstimate(p, year);
  return r === undefined ? 0 : (FLOOD_POINTS * (r - floodExpected(p, year))) / FLOOD_CAP;
}
