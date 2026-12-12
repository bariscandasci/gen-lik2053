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

/** Türkiye nüfusu, ADNKS 2024 (TÜİK). */
export const TR_POPULATION_2024 = 85_664_944;
/** Şebeke elektriği emisyon faktörü, tCO₂/MWh (Bakanlık, 2022: üretim 0,438; dağıtım tüketimi 0,474). */
export const GRID_EF_T_PER_MWH = 0.44;
/** Serin çatı: yıllık soğutma enerjisi tasarrufu aralığı, kWh/m² (LBNL çalışmaları; iklime ve binaya göre çok değişir). */
export const COOL_ROOF_KWH_PER_M2 = { low: 0.6, high: 7 };
/** Küçük rüzgar türbini kapasite faktörü: kaynaklı tipik değer bulunamadı, ekip varsayımı (NREL aralığı %1–49). */
export const SMALL_WIND_CF = { low: 0.1, high: 0.2 };
/** Rüzgâr perdesi: çift ağaç sırası, 4 m aralık → metre başına 0,5 ağaç (maliyet modelindeki tarif). */
export const WINDBREAK_TREES_PER_M = 0.5;

/** "15,7 milyon", "820 bin" gibi metni kişi sayısına çevirir; okunamazsa null. */
export function parsePopulation(text: string | undefined): number | null {
  if (!text) return null;
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(bin|milyon)/i);
  if (!m) return null;
  const v = parseFloat(m[1].replace(",", "."));
  return Math.round(v * (m[2].toLowerCase() === "milyon" ? 1e6 : 1e3));
}

/** Nüfus payına göre tahmini yıllık salım (Mt CO₂e). Sanayi yoğun illerde gerçek değer farklı olabilir. */
export function cityEmissionsMt(people: number, nationalMt: number): number {
  return (nationalMt * people) / TR_POPULATION_2024;
}

export interface CarbonPart {
  name: string;
  lowT: number;
  highT: number;
  kind: "kaynak" | "varsayim";
}

interface LineLike {
  name: string;
  unit: string;
  quantity: number;
}

/** Eylemin keşif dökümünden hesaplanabilen yıllık karbon etkisi (ton CO₂e/yıl). Hesaplanamayan satırlar dışarıda kalır. */
export function actionCarbon(lines: LineLike[]): { lowT: number; highT: number; parts: CarbonPart[] } {
  const parts: CarbonPart[] = [];
  for (const l of lines) {
    if (l.unit === "ağaç" || l.name === "Rüzgâr perdesi") {
      const trees = l.unit === "ağaç" ? l.quantity : l.quantity * WINDBREAK_TREES_PER_M;
      parts.push({ name: `${l.name} (ağaç tutumu)`, lowT: (trees * TREE_CO2_KG_PER_YEAR.low) / 1000, highT: (trees * TREE_CO2_KG_PER_YEAR.high) / 1000, kind: "kaynak" });
    } else if (l.name === "Serin çatı") {
      parts.push({
        name: "Serin çatı (soğutma enerjisi)",
        lowT: (l.quantity * COOL_ROOF_KWH_PER_M2.low * GRID_EF_T_PER_MWH) / 1000,
        highT: (l.quantity * COOL_ROOF_KWH_PER_M2.high * GRID_EF_T_PER_MWH) / 1000,
        kind: "kaynak",
      });
    } else if (l.unit === "kW" && /türbin/i.test(l.name)) {
      const mwh = (cf: number) => (l.quantity * cf * 8760) / 1000;
      parts.push({ name: `${l.name} (üretim)`, lowT: mwh(SMALL_WIND_CF.low) * GRID_EF_T_PER_MWH, highT: mwh(SMALL_WIND_CF.high) * GRID_EF_T_PER_MWH, kind: "varsayim" });
    }
  }
  return { lowT: parts.reduce((s, p) => s + p.lowT, 0), highT: parts.reduce((s, p) => s + p.highT, 0), parts };
}

export const ACTION_CARBON_SOURCES: SourceId[] = ["carbon-mcpherson", "carbon-psu-tree", "carbon-lbnl-coolroof", "carbon-ef", "carbon-nrel-wind"];

/** TEPAV Karbon Yoğunluğu Atlası (Climate TRACE + TÜİK, 2023): il emisyonu / il GSYH, kg CO₂/USD.
 *  Yalnızca atlasın metninde sayısal olarak yazılan iller; diğerleri için değer uydurulmaz. */
export const CITY_CARBON_INTENSITY: Record<string, number> = { istanbul: 0.05, ankara: 0.08, izmir: 0.14, karabuk: 1.26 };
export const NATIONAL_CARBON_INTENSITY = 0.2;
