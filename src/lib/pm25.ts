import { currentEpoch, memoEpoch } from "@/lib/dataEpoch";
import { PM25_FIRST_YEAR, PM25_LAST_YEAR, PM25_MONTHLY } from "@/data/pm25";
import { PROVINCE_NAMES } from "@/data/provinces";
import { TURKEY_PROVINCES } from "@/data/turkeyProvinces";

export { PM25_FIRST_YEAR, PM25_LAST_YEAR };

export const PM25_YEARS: number[] = Array.from({ length: PM25_LAST_YEAR - PM25_FIRST_YEAR + 1 }, (_, i) => PM25_FIRST_YEAR + i);
export const MONTH_NAMES = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const MONTH_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** Referans eşikler (µg/m³): DSÖ 2021 yıllık rehber değeri ve AB yıllık sınır değeri. */
export const PM25_WHO = 5;
export const PM25_EU = 25;

/** Harita renk sınıfları (yüksek = kötü). */
export const PM25_BANDS = [
  { max: 10, label: "Düşük", color: "#10b981" },
  { max: 20, label: "Orta", color: "#f59e0b" },
  { max: Infinity, label: "Yüksek", color: "#ef4444" },
] as const;

export function pm25Band(value: number): { label: string; color: string } {
  const b = PM25_BANDS.find((x) => value <= x.max) ?? PM25_BANDS[2];
  return { label: `${b.label} kirlilik`, color: b.color };
}

export const PM25_PROVINCES: string[] = [...PROVINCE_NAMES];

export const isPm25Year = (y: number) => Number.isInteger(y) && y >= PM25_FIRST_YEAR && y <= PM25_LAST_YEAR;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** İl için değer: month 0 = yıllık ortalama, 1–12 = o ayın değeri. */
export function pm25Value(province: string, year: number, month: number): number | undefined {
  const s = PM25_MONTHLY[province];
  if (!s || !isPm25Year(year)) return undefined;
  const base = (year - PM25_FIRST_YEAR) * 12;
  if (month >= 1 && month <= 12) return s[base + month - 1];
  let sum = 0;
  for (let m = 0; m < 12; m++) sum += s[base + m];
  return r1(sum / 12);
}

/** Tüm iller için seçili dönem değerleri (harita ve sıralama). */
export function pm25Scores(year: number, month: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of PM25_PROVINCES) {
    const v = pm25Value(p, year, month);
    if (v !== undefined) out[p] = v;
  }
  return out;
}

export interface Pm25Point {
  /** 0 tabanlı ay sırası (grafik x ekseni). */
  i: number;
  year: number;
  month: number;
  label: string;
  value: number;
  national: number;
}

const national = memoEpoch((): number[] => {
  const n = (PM25_LAST_YEAR - PM25_FIRST_YEAR + 1) * 12;
  return Array.from({ length: n }, (_, i) => r1(PM25_PROVINCES.reduce((a, p) => a + PM25_MONTHLY[p][i], 0) / PM25_PROVINCES.length));
});

/** Bir ilin 2013–2026 aylık serisi ve Türkiye (81 il) ortalaması. */
export function pm25Series(province: string): Pm25Point[] {
  const s = PM25_MONTHLY[province] ?? [];
  return s.map((value, i) => {
    const year = PM25_FIRST_YEAR + Math.floor(i / 12);
    const month = (i % 12) + 1;
    return { i, year, month, label: `${MONTH_SHORT[month - 1]} ${year}`, value, national: national()[i] };
  });
}

/** Yıllık ortalama (il) ve Türkiye ortalaması. */
export function pm25Annual(province: string): { year: number; value: number; national: number }[] {
  return PM25_YEARS.map((y) => {
    const v = pm25Value(province, y, 0) ?? 0;
    const base = (y - PM25_FIRST_YEAR) * 12;
    const nat = r1(national().slice(base, base + 12).reduce((a, b) => a + b, 0) / 12);
    return { year: y, value: v, national: nat };
  });
}

/** Dönem etiketi: "2026 yıllık ortalama" veya "Mart 2026". */
export const pm25PeriodLabel = (year: number, month: number) => (month >= 1 && month <= 12 ? `${MONTH_NAMES[month - 1]} ${year}` : `${year} yıllık ortalama`);

export function inRing(x: number, y: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Kıyıdaki noktalar (ör. İstanbul'un haliç/boğaz kıyısı) ülke sınırına kırpılmış poligonun dışında kalabilir; bu kadar derece içindeki en yakın il kabul edilir. */
const COAST_TOLERANCE_DEG = 0.25;

/** Koordinatın düştüğü il adı; poligon içinde değilse, kıyıya yakınsa en yakın il, değilse null. */
export function provinceAt(lat: number, lon: number): string | null {
  for (const f of TURKEY_PROVINCES.features) {
    for (const poly of f.geometry.coordinates) {
      if (inRing(lon, lat, poly[0]) && !poly.slice(1).some((h) => inRing(lon, lat, h))) return f.properties.name;
    }
  }
  let best: string | null = null;
  let bestD = COAST_TOLERANCE_DEG * COAST_TOLERANCE_DEG;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const f of TURKEY_PROVINCES.features) {
    for (const poly of f.geometry.coordinates) {
      for (const [x, y] of poly[0]) {
        const d = ((x - lon) * k) ** 2 + (y - lat) ** 2;
        if (d < bestD) {
          bestD = d;
          best = f.properties.name;
        }
      }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/*  Yıl bazlı PM2.5 tahmini: ölçüm (2013–2026), geri tahmin, projeksiyon */
/* ------------------------------------------------------------------ */

export type Pm25Kind = "measured" | "backcast" | "projected";

export interface Pm25Estimate {
  /** Yıllık ortalama (µg/m³). */
  annual: number;
  /** Yılın en yüksek aylık değeri (µg/m³). */
  peak: number;
  kind: Pm25Kind;
}

/** Hava riski ölçeği: DSÖ 2021 rehberi (5) → 0, DSÖ ara hedef 1 (35) → 100. */
export const PM25_RISK_MIN = 5;
export const PM25_RISK_MAX = 35;
/** Tepe ay ölçeği: 10 → 0, 60 → 100. */
export const PM25_PEAK_MIN = 10;
export const PM25_PEAK_MAX = 60;

/** 2013 düzeyine göre tarihsel oran çapaları (ölçüm değil, kömür/biyokütle dönemi eğilimlerinin yuvarlanmış hâli). */
const BACKCAST_RATIO: [number, number][] = [
  [1453, 0.42],
  [1600, 0.46],
  [1800, 0.5],
  [1900, 0.65],
  [1950, 0.95],
  [1980, 1.4],
  [2000, 1.3],
  [2013, 1],
];
/** Doğal arka plan alt sınırı (toz, deniz tuzu, biyojenik). */
const PM25_BACKGROUND = 3;
/** Projeksiyonda trendin doygunluk süresi (yıl) ve en büyük yıllık eğim (µg/m³/yıl). */
const TREND_TAU = 8;
const TREND_CLAMP = 0.5;
const TODAY = 2026;
/** İklim cezası: her +1 °C için kış durgunluğu, toz ve orman yangını dumanı kaynaklı ~%5 artış. */
const CLIMATE_PENALTY_PER_C = 0.05;

function interpRatio(year: number): number {
  const a = BACKCAST_RATIO;
  if (year <= a[0][0]) return a[0][1];
  for (let i = 1; i < a.length; i++) {
    if (year <= a[i][0]) {
      const [y0, v0] = a[i - 1];
      const [y1, v1] = a[i];
      return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0);
    }
  }
  return 1;
}

const natAnnual = memoEpoch((): number[] =>
  PM25_YEARS.map((y) => {
    const base = (y - PM25_FIRST_YEAR) * 12;
    return national().slice(base, base + 12).reduce((a, b) => a + b, 0) / 12;
  }),
);

interface ProvinceStats {
  annual: number[];
  /** Aylık tepenin yıllık ortalamaya oranı (ölçüm yıllarının ortalaması). */
  peakRatio: number;
  slope: number;
  anchor: number;
}

const STATS = new Map<string, ProvinceStats>();
let statsEpoch = -1;

function statsFor(province: string | null): ProvinceStats {
  // Veri yüklendiğinde (epoch değişince) önbelleğe alınmış il istatistikleri geçersizdir.
  if (statsEpoch !== currentEpoch()) {
    STATS.clear();
    statsEpoch = currentEpoch();
  }
  const key = province && PM25_MONTHLY[province] ? province : "__TR__";
  const hit = STATS.get(key);
  if (hit) return hit;
  const annual = key === "__TR__" ? natAnnual() : PM25_YEARS.map((y) => pm25Value(key, y, 0) ?? 0);
  const monthly = key === "__TR__" ? national() : PM25_MONTHLY[key];
  let ratioSum = 0;
  PM25_YEARS.forEach((_, yi) => ratioSum += Math.max(...monthly.slice(yi * 12, yi * 12 + 12)) / Math.max(annual[yi], 0.1));
  const n = annual.length;
  const xm = (n - 1) / 2;
  const ym = annual.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  annual.forEach((v, i) => {
    num += (i - xm) * (v - ym);
    den += (i - xm) ** 2;
  });
  const slope = Math.max(-TREND_CLAMP, Math.min(TREND_CLAMP, num / den));
  const stats: ProvinceStats = { annual, peakRatio: ratioSum / n, slope, anchor: (annual[n - 1] + annual[n - 2] + annual[n - 3]) / 3 };
  STATS.set(key, stats);
  return stats;
}

/**
 * Yıl için PM2.5 değeri.
 * - 2013–2026: gerçek ölçüm (il bazlı aylık veri setinden).
 * - 2013 öncesi: geri tahmin (2013 düzeyi × tarihsel oran, doğal arka plan alt sınırıyla).
 * - 2026 sonrası: projeksiyon = son 3 yıl ortalaması + doygunluğa giden doğrusal trend; iklim cezası (`dT`) ve politika çarpanı (`policy`) uygulanır.
 * `province` null ise Türkiye (81 il) ortalaması kullanılır.
 */
export function estimatePm25(province: string | null, year: number, opts: { dT?: number; policy?: number } = {}): Pm25Estimate {
  const st = statsFor(province);
  const monthly = province && PM25_MONTHLY[province] ? PM25_MONTHLY[province] : national();
  if (isPm25Year(year)) {
    const yi = year - PM25_FIRST_YEAR;
    return { annual: st.annual[yi], peak: Math.max(...monthly.slice(yi * 12, yi * 12 + 12)), kind: "measured" };
  }
  if (year < PM25_FIRST_YEAR) {
    const annual = Math.max(PM25_BACKGROUND, st.annual[0] * interpRatio(year));
    return { annual, peak: annual * st.peakRatio, kind: "backcast" };
  }
  const t = year - TODAY;
  const delta = st.slope * TREND_TAU * (1 - Math.exp(-t / TREND_TAU));
  const annual = Math.max(PM25_BACKGROUND, (st.anchor + delta) * (1 + CLIMATE_PENALTY_PER_C * Math.max(0, opts.dT ?? 0)) * (opts.policy ?? 1));
  return { annual, peak: annual * st.peakRatio, kind: "projected" };
}

/** Koordinat (ve varsa ad) için hava profili: il adı, yoksa null (Türkiye ortalaması). */
export function airProvinceFor(lat: number, lon: number, label?: string): string | null {
  if (label && PM25_MONTHLY[label]) return label;
  return provinceAt(lat, lon);
}

/** PM2.5 yıllık ortalamasından 0–100 hava riski (yüksek = kötü). */
export const pm25ToRisk = (annual: number) => Math.min(100, Math.max(0, ((annual - PM25_RISK_MIN) / (PM25_RISK_MAX - PM25_RISK_MIN)) * 100));
export const pm25PeakToRisk = (peak: number) => Math.min(100, Math.max(0, ((peak - PM25_PEAK_MIN) / (PM25_PEAK_MAX - PM25_PEAK_MIN)) * 100));
