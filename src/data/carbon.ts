/**
 * Türkiye sera gazı emisyonu (LULUCF hariç, Mt CO₂e) — yalnızca kaynakta bulunan yıllar.
 * Aradaki yıllar uydurulmaz; grafik bilinen noktaları düz çizgiyle birleştirir (arası "doğrusal ara değer").
 * Not: Farklı yayınlar envanter revizyonları nedeniyle küçük farklar verir; 2019 değeri eski revizyondandır.
 */
import type { SourceId } from "@/data/sources";

export interface CarbonPoint {
  year: number;
  mt: number;
  src: SourceId;
}

export const TR_GHG: CarbonPoint[] = [
  { year: 1990, mt: 228.0, src: "carbon-soer" },
  { year: 2000, mt: 306.4, src: "carbon-soer" },
  { year: 2005, mt: 344.8, src: "carbon-soer" },
  { year: 2010, mt: 405.3, src: "carbon-soer" },
  { year: 2015, mt: 480.1, src: "carbon-soer" },
  { year: 2019, mt: 506.1, src: "carbon-tuik-2019" },
  { year: 2020, mt: 523.9, src: "carbon-tuik-2023" },
  { year: 2021, mt: 564.4, src: "carbon-tuik-2023" },
  { year: 2022, mt: 558.3, src: "carbon-soer" },
  { year: 2023, mt: 598.9, src: "carbon-tuik-2023" },
  { year: 2024, mt: 584.5, src: "carbon-tuik-2024" },
];

export const CARBON_END_YEAR = 2053;

export interface CarbonRow {
  year: number;
  gercek?: number;
  /** Önlemsiz: 2010–2024 gözlemlerine doğrusal en küçük kareler eğilimi (ekip varsayımı). */
  bau?: number;
  /** 2053 net sıfıra doğrusal yol (şematik). */
  hedef?: number;
}

/** 2010–2024 arası noktalara en küçük kareler doğrusu: yıllık eğim (Mt/yıl). */
export function trendSlope(points = TR_GHG): number {
  const pts = points.filter((p) => p.year >= 2010);
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.year, 0) / n;
  const my = pts.reduce((s, p) => s + p.mt, 0) / n;
  const num = pts.reduce((s, p) => s + (p.year - mx) * (p.mt - my), 0);
  const den = pts.reduce((s, p) => s + (p.year - mx) ** 2, 0);
  return num / den;
}

export function carbonSeries(): CarbonRow[] {
  const last = TR_GHG[TR_GHG.length - 1];
  const slope = trendSlope();
  const known = new Map(TR_GHG.map((p) => [p.year, p.mt]));
  const rows: CarbonRow[] = [];
  for (let y = 1990; y <= CARBON_END_YEAR; y++) {
    const row: CarbonRow = { year: y };
    if (known.has(y)) row.gercek = known.get(y);
    if (y >= last.year) {
      row.bau = Math.round((last.mt + slope * (y - last.year)) * 10) / 10;
      row.hedef = Math.round(last.mt * (1 - (y - last.year) / (CARBON_END_YEAR - last.year)) * 10) / 10;
    }
    rows.push(row);
  }
  return rows;
}

/** Ağaç başına yıllık CO₂ tutumu (kg): genç/küçük sokak ağacı alt sınırı ve büyük olgun ağaç üst sınırı. */
export const TREE_CO2_KG_PER_YEAR = { low: 16, high: 173 };
export const TREE_SOURCES: SourceId[] = ["carbon-mcpherson", "carbon-psu-tree"];
