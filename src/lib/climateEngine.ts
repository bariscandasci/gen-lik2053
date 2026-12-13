import { PRESET_BY_ID, PRESET_CITIES } from "@/data/presetCities";
import { genericHotspots, rankHotspots } from "@/lib/hotspots";
import { currentEpoch } from "@/lib/dataEpoch";
import { estimateWind, windMeanToRisk, windPeakToRisk } from "@/lib/wind";
import { floodBase, floodCoverage, floodDelta, floodExpected, floodRecordsOrEstimate, isFloodYear } from "@/lib/flood";
import { droughtBase, droughtMonthsOrClimate, droughtStressDelta, isDroughtYear } from "@/lib/drought";
import { TEMP_FIRST_YEAR, TEMP_LAST_YEAR, earlyDecadeDt, isTempYear, observedDt, tempBase } from "@/lib/temperature";
import { factText, factsFor, WIND_TURBINE_MIN_10M, type PlanFacts } from "@/lib/planProfile";
import { QUAKE_MEDIAN_RISK, quakeFor, riskFromPga } from "@/data/earthquake";
import { airProvinceFor, estimatePm25, pm25PeakToRisk, pm25ToRisk, type Pm25Estimate } from "@/lib/pm25";
import { landslideCount, landslideCountToRisk } from "@/lib/landslide";
import type {
  CityAnalysis,
  CityReference,
  ClimateIndicators,
  DataSource,
  DefenseAction,
  DefensePlan,
  FinanceResult,
  GreenAIStats,
  HotspotDef,
  PathKey,
  PlanIntensity,
  PresetCity,
  ProjectionPoint,
  RiskBreakdown,
  RiskKey,
  ScenarioKey,
  ScoreResult,
  SdgTag,
  TimeState,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Sabitler                                                           */
/* ------------------------------------------------------------------ */

export const RISK_KEYS: RiskKey[] = ["heat", "flood", "drought", "wind", "air", "landslide", "quake"];

/** İklim eylem planına girebilen riskler. Deprem riski iklim eylemleriyle değişmediği için planın dışındadır (skora yine girer). */
export const CLIMATE_RISK_KEYS: RiskKey[] = RISK_KEYS.filter((k) => k !== "quake");

/**
 * Skor = 100 − Σ (ağırlık × alt risk). Ağırlıkların toplamı 1'dir.
 * Önceki altı riskli dağılım (ısı 0,18 · sel 0,21 · kuraklık 0,15 · rüzgar 0,17 · hava 0,13 · heyelan 0,16; heyelan payı
 * AFAD yerleşim kayıtlarında olayların %45'i, hasarlı yapıların %21'i heyelan olmasına dayanır) deprem riskine 0,15
 * ayrılınca 0,85 ile ölçeklenip iki ondalığa yuvarlandı. Deprem: AFAD tehlike haritası PGA (baskın %60 + maksimum %40)
 * (bkz. src/data/earthquake.ts).
 */
export const RISK_WEIGHTS: Record<RiskKey, number> = {
  heat: 0.15,
  flood: 0.18,
  drought: 0.13,
  wind: 0.14,
  air: 0.11,
  landslide: 0.14,
  quake: 0.15,
};

/** Isı, sel ve kuraklık riskleri: %75 iklim normali + %25 canlı Open-Meteo sinyali. */
export const BASELINE_WEIGHT = 0.75;
export const LIVE_WEIGHT = 0.25;

export const RISK_META: Record<RiskKey, { label: string; short: string; color: string }> = {
  heat: { label: "Aşırı Sıcak", short: "Sıcak", color: "#f97316" },
  flood: { label: "Sel & Taşkın", short: "Sel", color: "#38bdf8" },
  drought: { label: "Kuraklık & Su Stresi", short: "Kuraklık", color: "#f5c451" },
  wind: { label: "Rüzgar Hızı", short: "Rüzgâr", color: "#a78bfa" },
  air: { label: "Hava Kirliliği", short: "Hava", color: "#94a3b8" },
  quake: { label: "Deprem Riski", short: "Deprem", color: "#DC2626" },
  landslide: { label: "Heyelan", short: "Heyelan", color: "#b45309" },
};

export type PresetScenarioKey = Exclude<ScenarioKey, "year">;

export const PRESET_SCENARIOS: PresetScenarioKey[] = ["2026", "2053-crisis", "2053-resilient"];

export const SCENARIO_META: Record<PresetScenarioKey, { label: string; sub: string; year: number }> = {
  "2026": { label: "2026", sub: "Mevcut Durum", year: 2026 },
  "2053-crisis": { label: "2053", sub: "Önlem Alınmazsa · Kriz", year: 2053 },
  "2053-resilient": { label: "2053", sub: "SurHattı YZ Planı · Dirençli", year: 2053 },
};

interface ScenarioModifiers {
  /** Sıcaklık artışı (°C) */
  dT: number;
  /** Aşırı yağış yoğunluk çarpanı */
  precipFactor: number;
  /** Su stresi indeksi artışı (0–5 ölçeği) */
  waterStressDelta: number;
  /** Deniz seviyesi yükselmesi (m) */
  slrM: number;
  /** Yer çökmesinin biriktiği yıl sayısı */
  years: number;
  /** Kentleşme kaynaklı ısı adası / geçirimsizlik artışı */
  urbanDelta: number;
  /** Nüfus & varlık maruziyeti çarpanı */
  exposure: number;
  /** Hava kirliliği için takvim yılı (ölçüm 2013–2026, öncesi geri tahmin, sonrası projeksiyon) */
  dataYear: number;
  /** Temiz hava politikası çarpanı (1: mevcut; <1: Net Sıfır yolunun ortak yararı) */
  airPolicy: number;
  /** Kayıtlı sel sayısından gelen temel sel riski sapması (puan) */
  floodDelta: number;
}

const MODIFIERS: Record<"now" | "crisis" | "netZero", ScenarioModifiers> = {
  now: { dT: 0, precipFactor: 1, waterStressDelta: 0, slrM: 0, years: 0, urbanDelta: 0, exposure: 1, dataYear: 2026, airPolicy: 1, floodDelta: 0 },
  // IPCC AR6 SSP5-8.5 orta-yüzyıl bölgesel değerlerinin sadeleştirilmiş hâli
  crisis: { dT: 2.4, precipFactor: 1.25, waterStressDelta: 0.8, slrM: 0.4, years: 27, urbanDelta: 0.1, exposure: 1.12, dataYear: 2053, airPolicy: 1, floodDelta: 0 },
  // 2053 Net Sıfır yolu (SSP1-2.6'ya yakın)
  netZero: { dT: 1.1, precipFactor: 1.1, waterStressDelta: 0.35, slrM: 0.2, years: 27, urbanDelta: 0.03, exposure: 1.04, dataYear: 2053, airPolicy: 0.8, floodDelta: 0 },
};

/* ------------------------------------------------------------------ */
/*  Zaman Makinesi: 1453 → 2053                                        */
/* ------------------------------------------------------------------ */

export const YEAR_MIN = 1453;
export const TODAY_YEAR = 2026;
export const YEAR_MAX = 2053;

type Anchors = [year: number, value: number][];

/** Çapalar arasında doğrusal ara değer; uçların dışında uç değeri döndürür. */
function interp(anchors: Anchors, year: number) {
  if (year <= anchors[0][0]) return anchors[0][1];
  for (let i = 1; i < anchors.length; i++) {
    const [y1, v1] = anchors[i];
    if (year <= y1) {
      const [y0, v0] = anchors[i - 1];
      return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0);
    }
  }
  return anchors[anchors.length - 1][1];
}

/*
 * Sadeleştirilmiş tarihsel çapalar (ölçüm değil, literatürdeki eğilimlerin yuvarlanmış hâli):
 *  - Küresel sıcaklık anomalisi, 1850–1900 ortalamasına göre (°C): paleo-iklim yeniden
 *    yapılandırmaları (Küçük Buzul Çağı) + HadCRUT/Berkeley Earth eğilimi.
 *  - Küresel ortalama deniz seviyesi, 2026'ya göre (m): Holosen sonu + gelgit ölçer ve uydu kayıtları.
 *  - Dünya nüfusu (milyar): HYDE / BM tahminleri.
 */
const TEMP_ANOMALY: Anchors = [
  [1453, -0.3], [1600, -0.45], [1700, -0.4], [1800, -0.3], [1850, 0], [1900, -0.05],
  [1950, 0.1], [1980, 0.4], [2000, 0.75], [2026, 1.5],
];
const SEA_LEVEL_M: Anchors = [[1453, -0.4], [1800, -0.32], [1900, -0.27], [1950, -0.19], [2000, -0.08], [2026, 0]];
const WORLD_POP: Anchors = [[1453, 0.4], [1600, 0.55], [1800, 1.0], [1900, 1.65], [1950, 2.5], [2000, 6.1], [2026, 8.2]];

/** Kara yüzeyi küresel ortalamadan ~%20 hızlı ısınır. */
const LAND_WARMING_FACTOR = 1.2;
/** Yer çökmesi (yeraltı suyu çekimi) belirgin biçimde son ~56 yılda birikti (~1970 sonrası). */
const SUBSIDENCE_ONSET_YEARS = 56;

/**
 * Geçmiş yıllar: bugünün hava sinyali + tarihsel kayma (daha soğuk, daha düşük deniz seviyesi,
 * daha az nüfus ve geçirimsiz yüzey, daha az yer çökmesi). 2026 için tam olarak `now` modifikatörüne eşittir.
 */
const anchorDt = (year: number) => (interp(TEMP_ANOMALY, year) - interp(TEMP_ANOMALY, TODAY_YEAR)) * LAND_WARMING_FACTOR;
const OFFSETS = new Map<string, number>();
let offsetsEpoch = 0;

/** 1980 öncesi için çapa eğrisini, 1980–1989 gözlenen ortalamaya bağlayan il ofseti (°C). */
function backcastOffset(province: string | null): number {
  const key = province ?? "__TR__";
  if (offsetsEpoch !== currentEpoch()) {
    OFFSETS.clear();
    offsetsEpoch = currentEpoch();
  }
  const hit = OFFSETS.get(key);
  if (hit !== undefined) return hit;
  let a = 0;
  for (let y = TEMP_FIRST_YEAR; y < TEMP_FIRST_YEAR + 10; y++) a += anchorDt(y);
  const off = earlyDecadeDt(province) - a / 10;
  OFFSETS.set(key, off);
  return off;
}

export type HeatKind = "measured" | "backcast" | "now" | "projected";

/**
 * Isınma sapması ΔT (°C, "bugün" = 2021–2025 ortalamasına göre).
 * - 1980–2025: ilin gerçek ERA5 yıllık ortalama sıcaklığı.
 * - 1980 öncesi: küresel çapa eğrisi, 1980–1989 gözlenen ortalamaya bağlanmış geri tahmin.
 * - 2026: "bugün" (0). 2026 sonrası senaryo parametreleri `MODIFIERS`.
 */
function dtForYear(year: number, province: string | null): number {
  const obs = observedDt(province, year);
  if (obs !== undefined) return obs;
  if (year < TEMP_FIRST_YEAR) return anchorDt(year) + backcastOffset(province);
  return anchorDt(year);
}

function historicalModifiers(year: number, province: string | null = null): ScenarioModifiers {
  const dT = dtForYear(year, province);
  const popRatio = interp(WORLD_POP, year) / interp(WORLD_POP, TODAY_YEAR);
  const lessPeople = 1 - Math.sqrt(popRatio);
  return {
    dT,
    precipFactor: 1 + 0.08 * dT, // ~%8/°C: Clausius-Clapeyron'a yakın aşırı yağış duyarlılığı
    // nüfus etkisi + gözlenen şiddetli kuraklık ayı sapması (CHIRPS SPI-12, 1982–2025; öncesi iklim normali)
    waterStressDelta: -2.5 * lessPeople + droughtStressDelta(province, year),
    slrM: interp(SEA_LEVEL_M, year),
    years: Math.max(year - TODAY_YEAR, -SUBSIDENCE_ONSET_YEARS),
    urbanDelta: -0.6 * lessPeople,
    exposure: 0.6 + 0.4 * Math.sqrt(popRatio),
    dataYear: year,
    airPolicy: 1,
    floodDelta: floodDelta(province, year),
  };
}

function lerpModifiers(a: ScenarioModifiers, b: ScenarioModifiers, w: number): ScenarioModifiers {
  const l = (x: number, y: number) => x + (y - x) * w;
  return {
    dT: l(a.dT, b.dT),
    precipFactor: l(a.precipFactor, b.precipFactor),
    waterStressDelta: l(a.waterStressDelta, b.waterStressDelta),
    slrM: l(a.slrM, b.slrM),
    years: l(a.years, b.years),
    urbanDelta: l(a.urbanDelta, b.urbanDelta),
    exposure: l(a.exposure, b.exposure),
    dataYear: l(a.dataYear, b.dataYear),
    airPolicy: l(a.airPolicy, b.airPolicy),
    floodDelta: l(a.floodDelta, b.floodDelta),
  };
}

/** 2026 → 2053 ilerleme oranı (0–1). */
const futureProgress = (year: number) => clamp01((year - TODAY_YEAR) / (YEAR_MAX - TODAY_YEAR));

function modifiersForYear(year: number, path: PathKey, province: string | null = null): ScenarioModifiers {
  if (year <= TODAY_YEAR) return historicalModifiers(year, province);
  const target = path === "crisis" ? MODIFIERS.crisis : MODIFIERS.netZero;
  // Isınma başta yavaş, sonra hızlanır (t^1.3); 2053'te hazır senaryo değerlerine tam eşit.
  // Hava kirliliğinde yıl doğrusal ilerler (ısınma eğrisinden bağımsız); politika etkisi 2053'e doğru artar.
  return { ...lerpModifiers(MODIFIERS.now, target, Math.pow(futureProgress(year), 1.3)), dataYear: year };
}

export const SCENARIO_CLIMATE = {
  crisis: { dT: MODIFIERS.crisis.dT, precipFactor: MODIFIERS.crisis.precipFactor },
  netZero: { dT: MODIFIERS.netZero.dT, precipFactor: MODIFIERS.netZero.precipFactor },
};

/** COP31 Antalya YZ Taahhüdü: büyük LLM yerine hafif hibrit motor kullanımı varsayımları. */
export const GREEN_AI = {
  llmWhPerAnalysis: 2.9,
  hybridWhPerAnalysis: 0.04,
  waterLPerKWh: 4.5,
  gridKgCo2PerKWh: 0.42,
};

const FETCH_TIMEOUT_MS = 4500;
const ARCHIVE_TIMEOUT_MS = 6000;

/* ------------------------------------------------------------------ */
/*  Yardımcılar                                                        */
/* ------------------------------------------------------------------ */

const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function scoreBand(score: number): { label: string; color: string; tone: "red" | "orange" | "green" } {
  if (score < 45) return { label: "Kritik Gedik", color: "#ef4444", tone: "red" };
  if (score <= 70) return { label: "Sur Baskı Altında", color: "#f59e0b", tone: "orange" };
  return { label: "Sur Sağlam", color: "#10b981", tone: "green" };
}

function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestPreset(lat: number, lon: number): { city: PresetCity; distanceKm: number } {
  let best = PRESET_CITIES[0];
  let bestD = Infinity;
  for (const c of PRESET_CITIES) {
    const d = haversineKm(lat, lon, c.lat, c.lon);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return { city: best, distanceKm: bestD };
}

/* ------------------------------------------------------------------ */
/*  Open-Meteo istemcisi                                               */
/* ------------------------------------------------------------------ */

export async function fetchJson<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export interface ForecastResponse {
  elevation?: number;
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    temperature_2m_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
    wind_speed_10m_max?: (number | null)[];
    et0_fao_evapotranspiration?: (number | null)[];
  };
}

const nums = (arr?: (number | null)[]) => (arr ?? []).filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0);

export async function fetchForecast(lat: number, lon: number): Promise<{ indicators: Omit<ClimateIndicators, "elevation">; modelElevation?: number }> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m",
    daily: "temperature_2m_max,precipitation_sum,wind_speed_10m_max,et0_fao_evapotranspiration",
    past_days: "30",
    forecast_days: "7",
    timezone: "auto",
  });
  const data = await fetchJson<ForecastResponse>(`https://api.open-meteo.com/v1/forecast?${params}`);
  return parseForecast(data);
}

/** Open-Meteo forecast yanıtından (tek konum) göstergeleri çıkarır; toplu sorgularda her konum için ayrı çağrılır. */
export function parseForecast(data: ForecastResponse): { indicators: Omit<ClimateIndicators, "elevation">; modelElevation?: number } {
  const tmax = nums(data.daily?.temperature_2m_max);
  const precip = nums(data.daily?.precipitation_sum);
  const wind = nums(data.daily?.wind_speed_10m_max);
  const et0 = nums(data.daily?.et0_fao_evapotranspiration);
  if (!tmax.length || !data.current) throw new Error("Open-Meteo yanıtı eksik");

  return {
    modelElevation: data.elevation,
    indicators: {
      currentTemp: data.current.temperature_2m ?? mean(tmax),
      currentHumidity: data.current.relative_humidity_2m ?? 60,
      currentWind: data.current.wind_speed_10m ?? mean(wind),
      meanTmax: round1(mean(tmax)),
      peakTmax: round1(Math.max(...tmax)),
      hotDays: tmax.filter((t) => t >= 30).length,
      windowDays: tmax.length,
      totalPrecip: round1(sum(precip)),
      maxDailyPrecip: round1(precip.length ? Math.max(...precip) : 0),
      heavyRainDays: precip.filter((p) => p >= 20).length,
      et0Total: round1(sum(et0)),
      maxWind: round1(wind.length ? Math.max(...wind) : 0),
    },
  };
}

export async function fetchElevation(lat: number, lon: number): Promise<number> {
  const data = await fetchJson<{ elevation?: number[] }>(
    `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}`,
  );
  const e = data.elevation?.[0];
  if (typeof e !== "number" || Number.isNaN(e)) throw new Error("Rakım verisi yok");
  return e;
}

/** Son tam takvim yılının günlük verisinden mevsimden bağımsız iklim normali (Open-Meteo Archive). */
export interface Climatology {
  summerTmax: number;
  annualPrecip: number;
  rx1day: number;
  annualEt0: number;
}

export async function fetchClimatology(lat: number, lon: number): Promise<Climatology> {
  const year = new Date().getFullYear() - 1;
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    start_date: `${year}-01-01`,
    end_date: `${year}-12-31`,
    daily: "temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration",
    timezone: "auto",
  });
  const data = await fetchJson<ForecastResponse>(`https://archive-api.open-meteo.com/v1/archive?${params}`, ARCHIVE_TIMEOUT_MS);
  return parseClimatology(data);
}

/** Open-Meteo arşiv yanıtından (tek konum) iklim normalini çıkarır. */
export function parseClimatology(data: ForecastResponse): Climatology {
  const tmax = nums(data.daily?.temperature_2m_max);
  const precip = nums(data.daily?.precipitation_sum);
  const et0 = nums(data.daily?.et0_fao_evapotranspiration);
  if (tmax.length < 300) throw new Error("Arşiv verisi eksik");
  // "Yaz maksimumu": yılın en sıcak %25'lik diliminin ortalaması (yarım küreden bağımsız).
  const hottest = [...tmax].sort((a, b) => b - a).slice(0, Math.ceil(tmax.length / 4));
  const scale = 365 / tmax.length;
  return {
    summerTmax: round1(mean(hottest)),
    annualPrecip: sum(precip) * scale,
    rx1day: precip.length ? Math.max(...precip) : 0,
    annualEt0: sum(et0) * scale,
  };
}

/**
 * Son tam takvim yılının günlük arşivinden göstergeler. Anlık hava ve 37 günlük pencere yerine yılın tamamı
 * kullanıldığından sonuç, aynı takvim yılında herkes ve her saat için aynıdır (il koroplet haritası bunu kullanır).
 */
export function parseAnnualIndicators(data: ForecastResponse): { indicators: Omit<ClimateIndicators, "elevation">; modelElevation?: number } {
  const tmax = nums(data.daily?.temperature_2m_max);
  const precip = nums(data.daily?.precipitation_sum);
  const et0 = nums(data.daily?.et0_fao_evapotranspiration);
  if (tmax.length < 300) throw new Error("Arşiv verisi eksik");
  return {
    modelElevation: data.elevation,
    indicators: {
      currentTemp: round1(mean(tmax)),
      currentHumidity: 60,
      currentWind: 0,
      meanTmax: round1(mean(tmax)),
      peakTmax: round1(Math.max(...tmax)),
      hotDays: tmax.filter((t) => t >= 30).length,
      windowDays: tmax.length,
      totalPrecip: round1(sum(precip)),
      maxDailyPrecip: round1(precip.length ? Math.max(...precip) : 0),
      heavyRainDays: precip.filter((p) => p >= 20).length,
      et0Total: round1(sum(et0)),
      maxWind: 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Alt risk formülleri (0–100, yüksek = kötü)                         */
/* ------------------------------------------------------------------ */

function heatRisk(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers): RiskBreakdown {
  const baseline = clamp((ref.summerTmaxNormal + m.dT - 22) * 5 + clamp01(ref.urbanHeatIsland + m.urbanDelta) * 10);
  const hotRatio = clamp01(ind.hotDays / Math.max(ind.windowDays, 1) + m.dT * 0.05);
  const live = clamp((ind.peakTmax + m.dT - 18) * 3 + hotRatio * 40);
  return { baseline, live, value: clamp((BASELINE_WEIGHT * baseline + LIVE_WEIGHT * live) * m.exposure) };
}

function floodRisk(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers): RiskBreakdown {
  const baseline = clamp(0.35 * ref.rx1day * m.precipFactor + 0.015 * ref.annualPrecip + 15 * clamp01(ref.imperviousness + m.urbanDelta) + m.floodDelta);
  const annualized = (ind.totalPrecip * 365) / Math.max(ind.windowDays, 1);
  const live = clamp(1.2 * ind.maxDailyPrecip * m.precipFactor + 8 * ind.heavyRainDays * m.precipFactor + 0.01 * annualized);
  return { baseline, live, value: clamp((BASELINE_WEIGHT * baseline + LIVE_WEIGHT * live) * m.exposure) };
}

function droughtRisk(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers): RiskBreakdown {
  const baseline = clamp(17 * Math.min(5, ref.waterStress + m.waterStressDelta));
  const et0 = ind.et0Total * (1 + 0.04 * m.dT);
  const deficit = (et0 - ind.totalPrecip) / Math.max(et0, 1);
  const live = clamp(deficit * 100);
  return { baseline, live, value: clamp((BASELINE_WEIGHT * baseline + LIVE_WEIGHT * live) * m.exposure) };
}

export function effectiveElevation(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers) {
  return ind.elevation - m.slrM - (ref.subsidenceMmYr * m.years) / 1000;
}

/**
 * Rüzgar hızı riski (10 m, il bazlı): %75 yıllık ortalama (1 → 0, 4 m/s → 100) + %25 yıl içi en yüksek aylık maksimum (5 → 0, 25 m/s → 100).
 * 1980–2026 gerçek veri; 1980 öncesi ilin 1980–1999 ortalaması, 2026 sonrası son 10 yılın ortalaması (rüzgar için senaryo trendi yoktur).
 */
function windRisk(ref: CityReference, _ind: ClimateIndicators, m: ScenarioModifiers): RiskBreakdown {
  const est = estimateWind(ref.air?.province ?? null, m.dataYear);
  const baseline = windMeanToRisk(est.mean);
  const live = windPeakToRisk(est.peak);
  return { baseline, live, value: clamp((BASELINE_WEIGHT * baseline + LIVE_WEIGHT * live) * m.exposure) };
}

/**
 * Hava kirliliği riski (PM2.5): %75 yıllık ortalama (DSÖ 5 → 0, 35 → 100) + %25 kış tepe ayı (10 → 0, 60 → 100).
 * 2013–2026 gerçek ölçüm; diğer yıllar `estimatePm25` tahmini.
 */
/**
 * Heyelan riski: 1959–2013 AFAD il sayısının karekök ölçeği.
 * Yağış tetikleyicidir (ÇEM): senaryo yağış çarpanı riski sınırlı büyütür, 1,00 iken değişmez.
 */
export function landslideRisk(ref: CityReference, m: ScenarioModifiers): RiskBreakdown {
  const count = landslideCount(ref.air?.province ?? null);
  const inventory = landslideCountToRisk(count);
  const rain = 1 + 0.25 * (m.precipFactor - 1);
  const value = clamp(inventory * rain * m.exposure);
  return { baseline: inventory, live: value, value };
}

export function airRisk(ref: CityReference, m: ScenarioModifiers): RiskBreakdown {
  const est = estimatePm25(ref.air?.province ?? null, m.dataYear, { dT: m.dT, policy: m.airPolicy });
  const baseline = pm25ToRisk(est.annual);
  const live = pm25PeakToRisk(est.peak);
  return { baseline, live, value: clamp((BASELINE_WEIGHT * baseline + LIVE_WEIGHT * live) * m.exposure) };
}

/**
 * Deprem riski: ilin AFAD Deprem Tehlike Haritası'ndaki (PGA, 50 yılda %10 aşılma) yerleşim ağırlıklı ve maksimum ivmesinden (src/data/earthquake.ts).
 * Tektonik tehlike iklim senaryosuna ve yıla göre değişmez; bu yüzden skora her senaryoda ve her yılda aynı değerle girer.
 * `baseline` yerleşim ağırlıklı PGA'dan, `live` maksimum PGA'dan türetilen risktir. İl bilinmiyorsa Türkiye ortancası kullanılır.
 */
export function quakeRisk(ref: CityReference): RiskBreakdown {
  const q = quakeFor(ref.air?.province ?? null);
  if (!q) return { baseline: QUAKE_MEDIAN_RISK, live: QUAKE_MEDIAN_RISK, value: QUAKE_MEDIAN_RISK };
  return { baseline: riskFromPga(q.pgaNufus, q.pgaNufus), live: riskFromPga(q.pgaMax, q.pgaMax), value: q.depremRiski };
}

function computeRisks(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers): Record<RiskKey, RiskBreakdown> {
  return {
    heat: heatRisk(ref, ind, m),
    flood: floodRisk(ref, ind, m),
    drought: droughtRisk(ref, ind, m),
    wind: windRisk(ref, ind, m),
    air: airRisk(ref, m),
    quake: quakeRisk(ref),
    landslide: landslideRisk(ref, m),
  };
}

function rawScore(risks: Record<RiskKey, RiskBreakdown>) {
  return clamp(100 - RISK_KEYS.reduce((s, k) => s + RISK_WEIGHTS[k] * risks[k].value, 0));
}

function toResult(risks: Record<RiskKey, RiskBreakdown>, score?: number): ScoreResult {
  const rounded = Object.fromEntries(
    RISK_KEYS.map((k) => [k, { value: round1(risks[k].value), baseline: round1(risks[k].baseline), live: round1(risks[k].live) }]),
  ) as Record<RiskKey, RiskBreakdown>;
  const contributions = Object.fromEntries(RISK_KEYS.map((k) => [k, round1(RISK_WEIGHTS[k] * risks[k].value)])) as Record<RiskKey, number>;
  return { score: score ?? Math.round(rawScore(risks)), risks: rounded, contributions };
}

/* ------------------------------------------------------------------ */
/*  YZ Savunma Planı üreteci                                           */
/* ------------------------------------------------------------------ */

interface PlanContext {
  name: string;
  ref: CityReference;
  ind: ClimateIndicators;
  /** İlin nüfus, ekonomi, liman, kıyı ve arazi profili; il bilinmiyorsa null (genel şablon). */
  facts: PlanFacts | null;
}

interface ActionTemplate {
  id: string;
  category: string;
  title: string;
  historicInspiration: string;
  /** Bütçe doygunluğa ulaştığında elde edilen azami risk azaltımı. */
  maxReductions: Partial<Record<RiskKey, number>>;
  /** Doygunluk maliyet ölçeği (milyon $, costIndex = 1 için). Etki = 1 − e^(−bütçe / ölçek). */
  costScaleM: number;
  /** Fayda/maliyet oranı (GCA "Adapt Now" 2019 aralıklarıyla uyumlu). */
  bcr: number;
  waterM3PerM: number;
  co2TPerM: number;
  tags: { tag: SdgTag; detail: string }[];
  describe: (ctx: PlanContext) => string;
}

/**
 * Tarihî ilham metni. İstanbul'a özgü yapılar (Yerebatan, Binbirdirek, Galata, Beyazıt, Bozdoğan Kemeri, Haliç) yalnızca İstanbul'da
 * kullanılır; Karabük'te Safranbolu avluları kalır. Diğer illerde Anadolu geneli için doğru olan genel bir ilham kullanılır.
 */
const GENERIC_INSPIRATION: Record<string, string> = {
  "cool-corridors": "Anadolu'nun avlulu, kalın duvarlı geleneksel evleri: avlu ağacı ve çardakla yazın serin kalan yerleşim düzeni",
  "sponge-city": "Anadolu'da dere yatağına uyumlu taş köprü ve istinat duvarı geleneği",
  "flood-plain": "Anadolu'da dere yatağına uyumlu taş köprü ve istinat duvarı geleneği",
  "digital-cistern": "Anadolu'da Osmanlı vakıf çeşmeleri ve su yolları: suyu depolayıp mahalleye dağıtan kamu geleneği",
  "farm-irrigation": "Anadolu'da Osmanlı vakıf çeşmeleri ve su yolları: suyu depolayıp dağıtan kamu geleneği",
  "flood-harvest": "Anadolu'da su kemerleri, sarnıçlar ve çeşmeler: yağmuru tutup kurak mevsimde dağıtan su mühendisliği",
  "wind-shield": "Anadolu köy ve konaklarının rüzgâr perdesi ağaç sıraları ile yüksek avlu duvarları",
  "wind-screen": "Anadolu köy ve konaklarının rüzgâr perdesi ağaç sıraları ile yüksek avlu duvarları",
  "clean-air-ring": "Anadolu kentlerinin bahçe ve su kuşakları: şehrin nefes alan yeşil kuşağı",
  "clean-heating": "Anadolu'nun kalın duvarlı taş ve kerpiç yapıları: ısıyı tutan geleneksel yalıtım",
  "early-warning": "Anadolu'da yol üstü kule ve gözetleme noktaları: tehlikeyi önceden bildiren uyarı hattı",
  "port-shield": "Anadolu kıyılarında dalgakıran ve rıhtımla korunan antik ve Osmanlı dönemi ticaret limanları",
};
const ISTANBUL_INSPIRATION: Record<string, string> = { "cool-corridors": "Osmanlı külliye bahçeleri ve mahalle çeşmeleri: gölge ve suyla serinleyen İstanbul dokusu" };

function inspirationOf(t: ActionTemplate, facts: PlanFacts | null): string {
  if (!facts) return t.historicInspiration;
  if (facts.province === "İstanbul") return ISTANBUL_INSPIRATION[t.id] ?? t.historicInspiration;
  if (facts.province === "Karabük" && t.id === "cool-corridors") return t.historicInspiration;
  return GENERIC_INSPIRATION[t.id] ?? t.historicInspiration;
}

/** Deprem riski iklim eylemleriyle değişmediği için planda kendi eylem kartı yoktur. */
const ACTION_LIBRARY: Record<Exclude<RiskKey, "quake"> | "warning", ActionTemplate> = {
  heat: {
    id: "cool-corridors",
    category: "Yeşil Altyapı",
    title: "Serin Sur Koridorları & Kent Ormanı",
    historicInspiration: "Osmanlı külliye bahçeleri ve Safranbolu avlularının doğal serinletme mimarisi",
    maxReductions: { heat: 0.6, flood: 0.1 },
    costScaleM: 35,
    bcr: 3.2,
    waterM3PerM: 6000,
    co2TPerM: 140,
    tags: [
      { tag: "SKH 11", detail: "11.7 Yeşil alana erişim" },
      { tag: "SKH 13", detail: "13.1 Isı dalgasına uyum" },
      { tag: "Yeşil YZ", detail: "Uydu termal analizi, hafif YZ" },
    ],
    describe: ({ name, ref }) =>
      `${name} için yaz maksimumunun 2053'te ~${(ref.summerTmaxNormal + MODIFIERS.crisis.dT).toFixed(1)}°C'ye çıkması bekleniyor. YZ, termal uydu verisinden en sıcak %10'luk mahalleleri seçip ağaçlandırma, serin çatı ve gölgeli yürüyüş koridorlarını önceliklendirir; yüzey sıcaklığında 2–4°C düşüş hedeflenir.`,
  },
  flood: {
    id: "sponge-city",
    category: "Yeşil Altyapı · Sünger Şehir",
    title: "Sünger Şehir Kalkanı",
    historicInspiration: "Bozdoğan Su Kemeri ve derelerin doğal taşkın yataklarını koruyan Bizans-Osmanlı su mühendisliği",
    maxReductions: { flood: 0.65, heat: 0.12 },
    costScaleM: 35,
    bcr: 4.5,
    waterM3PerM: 22000,
    co2TPerM: 35,
    tags: [
      { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
      { tag: "SKH 13", detail: "13.1 İklim dirençliliği" },
      { tag: "Yeşil YZ", detail: "Doğa temelli çözüm + Yeşil YZ" },
    ],
    describe: ({ ref }) =>
      `Günlük ${Math.round(ref.rx1day * MODIFIERS.crisis.precipFactor)} mm'ye ulaşabilecek aşırı yağışa karşı geçirgen kaplama, biyo-hendek, yağmur bahçesi ve dere yatağı rehabilitasyonu. YZ destekli drenaj dijital ikizi, taşkın tutma hacmini en kritik havzalara yönlendirir (%${Math.round(ref.imperviousness * 100)} geçirimsiz yüzey hedefi: −%20).`,
  },
  drought: {
    id: "digital-cistern",
    category: "Akıllı Su Yönetimi · Sarnıç Mirası",
    title: "Dijital Sarnıç Ağı",
    historicInspiration: "Yerebatan ve Binbirdirek sarnıçları — Bizans'ın kuşatmaya dayanıklı su sigortası",
    maxReductions: { drought: 0.65, heat: 0.05 },
    costScaleM: 30,
    bcr: 3.8,
    waterM3PerM: 55000,
    co2TPerM: 18,
    tags: [
      { tag: "SKH 11", detail: "11.6 Kentsel kaynak verimliliği" },
      { tag: "SKH 13", detail: "13.2 İklim politikası entegrasyonu" },
      { tag: "Yeşil YZ", detail: "Düşük su ayak izli YZ" },
    ],
    describe: ({ ref }) =>
      `Su stresi indeksi 2053'te ${Math.min(5, ref.waterStress + MODIFIERS.crisis.waterStressDelta).toFixed(1)}/5'e çıkıyor. Çatı yağmur suyu hasadı, gri su geri kazanımı ve IoT sayaçlarla kayıp-kaçak tespiti; YZ talep tahmini baraj doluluk krizlerini 6 ay önceden öngörür.`,
  },
  wind: {
    id: "wind-shield",
    category: "Rüzgâr Kalkanı",
    title: "Rüzgâr Kalkanı: Rüzgâr Perdesi ve Fırtına Erken Uyarısı",
    historicInspiration: "Anadolu köy ve konaklarının rüzgâr perdesi ağaç sıraları ile yüksek avlu duvarları",
    maxReductions: { wind: 0.35, heat: 0.03 },
    costScaleM: 12,
    bcr: 3.5,
    waterM3PerM: 0,
    co2TPerM: 90,
    tags: [
      { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
      { tag: "SKH 13", detail: "13.1 İklim kaynaklı tehlikelere dayanıklılık" },
      { tag: "Yeşil YZ", detail: "Doğa temelli çözümler ve erken uyarı" },
    ],
    describe: ({ name, ref }) => {
      const province = ref.air?.province ?? null;
      const now = estimateWind(province, TODAY_YEAR);
      return `${name} için yıllık ortalama 10 m rüzgar hızı ${now.mean.toFixed(1)} m/s, yıl içi en yüksek aylık maksimum ${now.peak.toFixed(0)} m/s (1980–2026 il verisi). Rüzgâr perdesi ağaç sıraları, çatı-cephe sabitleme denetimi ve fırtına erken uyarısı hasarı azaltır; rüzgar için senaryo trendi yoktur, değerler son 10 yılın ortalamasıdır.`;
    },
  },
  air: {
    id: "clean-air-ring",
    category: "Temiz Hava",
    title: "Temiz Hava Surları: Düşük Emisyon Kuşağı",
    historicInspiration: "Osmanlı kentlerinin rüzgâr koridorları, bahçe ve su kuşakları: şehrin nefes alan yeşil surları",
    maxReductions: { air: 0.5, heat: 0.08 },
    costScaleM: 28,
    bcr: 4.1,
    waterM3PerM: 1500,
    co2TPerM: 220,
    tags: [
      { tag: "SKH 11", detail: "11.6 Kentlerde hava kalitesi" },
      { tag: "SKH 13", detail: "13.2 İklim ve hava kalitesi ortak yararı" },
      { tag: "Yeşil YZ", detail: "Temiz hava & iklim ortak yararı" },
    ],
    describe: ({ name, ref }) => {
      const province = ref.air?.province ?? null;
      const now = estimatePm25(province, TODAY_YEAR);
      const crisis = estimatePm25(province, YEAR_MAX, { dT: MODIFIERS.crisis.dT });
      return `${name} için yıllık PM2.5 ${now.annual.toFixed(1)} µg/m³ (DSÖ rehberi 5, AB sınırı 25); önlem alınmazsa 2053'te ~${crisis.annual.toFixed(1)} µg/m³ tahmin ediliyor. Düşük emisyon bölgeleri, kömür/odun ısıtmadan ısı pompasına geçiş, sanayi bacalarında sensörlü denetim ve rüzgâr koridoru koruyan yeşil kuşaklar; YZ, ölçüm ağından kış tepe saatlerini öngörüp mahalle bazlı uyarı üretir.`;
    },
  },
  landslide: {
    id: "slope-guard",
    category: "Yamaç · Heyelan",
    title: "Yamaç Islahı ve Heyelan İzleme",
    historicInspiration: "Anadolu yamaç köylerinin çevirme hendeği ve teras duvarı",
    maxReductions: { landslide: 0.45 },
    costScaleM: 22,
    bcr: 3.6,
    waterM3PerM: 0,
    co2TPerM: 40,
    tags: [
      { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
      { tag: "SKH 13", detail: "13.1 İklim kaynaklı tehlikelere dayanıklılık" },
      { tag: "Yeşil YZ", detail: "Yağış eşiği ve yamaç izleme" },
    ],
    describe: ({ name, ref }) => {
      const province = ref.air?.province ?? null;
      const count = landslideCount(province);
      return `${name} için 1959–2013 AFAD kaydında ${count} heyelan var. Çevirme hendeği, ıslah sekisi ve eğimölçer yamaç suyunu keser; aktif kayma üzerindeki yeni yapı durur.`;
    },
  },
  warning: {
    id: "early-warning",
    category: "Erken Uyarı Sistemi",
    title: "Sur Gözcüleri: YZ Erken Uyarı Ağı",
    historicInspiration: "Galata ve Beyazıt yangın kuleleri; surlardaki gözcü burçları",
    maxReductions: { heat: 0.2, flood: 0.22, drought: 0.1, wind: 0.15, air: 0.1, landslide: 0.18 },
    costScaleM: 8,
    bcr: 9,
    waterM3PerM: 0,
    co2TPerM: 2,
    tags: [
      { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
      { tag: "SKH 13", detail: "13.3 Farkındalık & erken uyarı" },
      { tag: "Yeşil YZ", detail: "Uç cihazda hafif erken uyarı" },
    ],
    describe: ({ name }) =>
      `Open-Meteo canlı akışı ve yerel sensörlerle ${name} için sel, sıcak hava dalgası ve fırtına uyarıları 72 saat önceden, mahalle ölçeğinde. BM "Herkes için Erken Uyarı" hedefiyle uyumlu; uç cihazda çalışan hafif model, bulut LLM'e göre ~%99 daha az enerji harcar.`,
  },
};

/** 2053 kriz riski bu değerin altındaysa o başlık için kart açılmaz. */
const RISK_QUIET = 25;
/** Bu değer ve üzeri yüksek banttır. Altı, eşikteki orta banttır. */
const RISK_SEVERE = 55;

interface IdeaChoice {
  id: string;
  intensity: PlanIntensity;
  because: { risk: RiskKey; value: number }[];
  priority: number;
}

function bandOf(value: number): PlanIntensity | null {
  if (value < RISK_QUIET) return null;
  return value >= RISK_SEVERE ? "yuksek" : "orta";
}

/**
 * Risk puanlarından ve ilin profilinden eylem seçer (en çok 3 kart). Aynı risk, ilin özelliğine göre farklı bir işe dönüşür:
 *  - sel: yoğun yerleşimde sünger şehir, seyrek yerleşimde dere yatağı ve taşkın ovası düzenlemesi
 *  - kuraklık: tarım ağırlıklı ilde damla sulama, diğerlerinde kent sarnıcı
 *  - hava: sanayi ağırlıklı ilde baca filtresi, diğerlerinde konut ısınması ve düşük emisyon
 *  - rüzgar: ortalama hız türbin eşiğini aşıyorsa türbin ve kalkan, aşmıyorsa yalnız perde ve sabitleme
 *  - heyelan: 25–54 yamaç drenajı, 55 ve üzeri ıslah sekisi ve izleme
 *  - liman ekseni olan ilde (yılda ≥ 5 Mt) sel/rüzgar eşikteyse ayrıca liman ve lojistik dayanıklılığı
 * `facts` null ise (il bilinmiyor) önceki genel şablon kullanılır.
 */
export function chooseIdeas(values: Record<RiskKey, number>, facts: PlanFacts | null): IdeaChoice[] {
  const choices: IdeaChoice[] = [];
  const flood = bandOf(values.flood);
  const drought = bandOf(values.drought);
  if (flood && drought) {
    choices.push({
      id: "flood-harvest",
      intensity: values.flood >= RISK_SEVERE || values.drought >= RISK_SEVERE ? "yuksek" : "orta",
      because: [
        { risk: "flood", value: values.flood },
        { risk: "drought", value: values.drought },
      ],
      priority: Math.max(values.flood, values.drought),
    });
  } else if (flood) {
    choices.push({ id: facts && !facts.dense ? "flood-plain" : "sponge-city", intensity: flood, because: [{ risk: "flood", value: values.flood }], priority: values.flood });
  } else if (drought) {
    choices.push({ id: facts?.agrarian ? "farm-irrigation" : "digital-cistern", intensity: drought, because: [{ risk: "drought", value: values.drought }], priority: values.drought });
  }
  const heat = bandOf(values.heat);
  if (heat) choices.push({ id: "cool-corridors", intensity: heat, because: [{ risk: "heat", value: values.heat }], priority: values.heat });
  const air = bandOf(values.air);
  if (air) choices.push({ id: facts && !facts.industrial ? "clean-heating" : "clean-air-ring", intensity: air, because: [{ risk: "air", value: values.air }], priority: values.air });
  const wind = bandOf(values.wind);
  if (wind) choices.push({ id: facts && !facts.turbineSuitable ? "wind-screen" : "wind-shield", intensity: wind, because: [{ risk: "wind", value: values.wind }], priority: values.wind });
  const slide = bandOf(values.landslide);
  if (slide) choices.push({ id: "slope-guard", intensity: slide, because: [{ risk: "landslide", value: values.landslide }], priority: values.landslide });
  if (facts?.port) {
    const driver = (["flood", "wind"] as const).filter((k) => values[k] >= RISK_QUIET);
    if (driver.length) {
      const top = Math.max(...driver.map((k) => values[k]));
      choices.push({ id: "port-shield", intensity: bandOf(top) ?? "orta", because: driver.map((k) => ({ risk: k, value: values[k] })), priority: top });
    }
  }

  const synergy = choices.find((c) => c.id === "flood-harvest");
  const rest = choices.filter((c) => c.id !== "flood-harvest").sort((a, b) => b.priority - a.priority);
  const picked = [...(synergy ? [synergy] : []), ...rest].slice(0, 3);
  picked.sort((a, b) => b.priority - a.priority);
  return picked;
}

function makeTemplate(id: string, intensity: PlanIntensity, active: RiskKey[], facts: PlanFacts | null = null): ActionTemplate | null {
  const droughtToo = active.includes("drought");
  const windToo = active.includes("wind");
  if (id === "cool-corridors") {
    const base = ACTION_LIBRARY.heat;
    const describe: ActionTemplate["describe"] = ({ name, ref, facts }) => {
      const hot = (ref.summerTmaxNormal + MODIFIERS.crisis.dT).toFixed(1);
      const where = facts ? ` ${factText.people(facts)}${facts.dense ? ": gölge ve serinletme en çok kalabalık mahallelere değer" : ""}.` : "";
      const water = droughtToo ? " Kuraklık da eşikte: tür kuraklığa dayanıklı seçilir, sulama sarnıç veya taşkın deposuyla sınırlanır." : "";
      if (intensity === "orta") {
        return `${name} için yaz maksimumu 2053'te ~${hot}°C.${where} Orta bantta öneri sokak ve avlu ağacıdır: gölge ve 1–2°C yüzey serinlemesi. Serin çatı ve geniş koridor bu bantta açılmaz.${water}`;
      }
      return `${name} için yaz maksimumu 2053'te ~${hot}°C.${where} Yüksek bantta kent ormanı, serin çatı ve gölgeli yaya aksı birlikte uygulanır; yüzey sıcaklığında 2–4°C düşüş hedeflenir.${water}`;
    };
    if (intensity === "yuksek") return { ...base, describe };
    return { ...base, title: "Sokak Ağacı ve Gölge", category: "Yeşil Altyapı · Ağaç", costScaleM: 22, maxReductions: { heat: 0.4 }, bcr: 3, describe };
  }
  if (id === "sponge-city") {
    const base = ACTION_LIBRARY.flood;
    const describe: ActionTemplate["describe"] = ({ ref, facts }) => {
      const rain = Math.round(ref.rx1day * MODIFIERS.crisis.precipFactor);
      const where = facts ? `${factText.people(facts)}: geçirimsiz yüzey ve kent drenajı belirleyici. ` : "";
      if (intensity === "orta") {
        return `${where}Günlük ${rain} mm'ye çıkabilecek yağışa karşı orta bantta geçirgen kaplama ve biyo-hendek yeter. Dere yatağını baştan açmak ve büyük tutma göleti bu bantta yok. Kuraklık eşiğin altında olduğu için tutulan su kuraklık deposuna bağlanmaz.`;
      }
      return `${where}Günlük ${rain} mm'ye ulaşabilecek aşırı yağışa karşı geçirgen kaplama, biyo-hendek, yağmur bahçesi ve dere yatağı rehabilitasyonu. YZ destekli drenaj dijital ikizi, taşkın tutma hacmini en kritik havzalara yönlendirir (%${Math.round(ref.imperviousness * 100)} geçirimsiz yüzey hedefi: −%20).`;
    };
    if (intensity === "yuksek") return { ...base, describe };
    return { ...base, title: "Geçirgen Kaplama ve Biyo-hendek", category: "Yeşil Altyapı · Sünger Şehir", costScaleM: 18, maxReductions: { flood: 0.35, heat: 0.05 }, bcr: 3.4, describe };
  }
  if (id === "digital-cistern") {
    const base = ACTION_LIBRARY.drought;
    const describe: ActionTemplate["describe"] = ({ ref, facts }) => {
      const stress = Math.min(5, ref.waterStress + MODIFIERS.crisis.waterStressDelta).toFixed(1);
      const where = facts ? ` ${factText.people(facts)}; tarımın payı düşük (%${facts.profile.gva.agri.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}), bu yüzden kent suyu ve depolama öne çıkar.` : "";
      if (intensity === "orta") {
        return `Su stresi 2053'te ${stress}/5.${where} Sel eşiğin altında olduğu için taşkın suyu bu plana girmez. Orta bantta çatı yağmur suyu tankı ve kaçak sayacı yeter; gri su hattı ve altı aylık talep modeli açılmaz.`;
      }
      return `Su stresi indeksi 2053'te ${stress}/5'e çıkıyor.${where} Çatı yağmur suyu hasadı, gri su geri kazanımı ve IoT sayaçlarla kayıp-kaçak tespiti; YZ talep tahmini baraj doluluk krizlerini 6 ay önceden öngörür.`;
    };
    if (intensity === "yuksek") return { ...base, describe };
    return { ...base, title: "Çatı Sarnıcı", category: "Akıllı Su Yönetimi · Sarnıç Mirası", costScaleM: 16, maxReductions: { drought: 0.35 }, bcr: 3.2, describe };
  }
  if (id === "flood-harvest") {
    const describe: ActionTemplate["describe"] = ({ ref }) => {
      const rain = Math.round(ref.rx1day * MODIFIERS.crisis.precipFactor);
      const stress = Math.min(5, ref.waterStress + MODIFIERS.crisis.waterStressDelta).toFixed(1);
      if (intensity === "orta") {
        return `Sel ve kuraklık birlikte eşikte. Günlük ${rain} mm yağışın pikini tutan havuz, çökeltme ve kaba filtreden sonra kurak ay deposuna bağlanır. Su stresi 2053'te ${stress}/5. Ayrı sünger şehir ve ayrı sarnıç kartı açılmaz.`;
      }
      return `Sel ve kuraklık birlikte yüksek. Günlük ${rain} mm yağış için havza tutma, çökeltme ve arıtma, kurak ay sarnıcına tek sistemle bağlanır. Su stresi 2053'te ${stress}/5. Tutulan su içme suyu değildir; sulama ve sanayi prosesi için kullanılır.`;
    };
    return {
      id: "flood-harvest",
      category: "Su Döngüsü · Taşkın Hasadı",
      title: intensity === "yuksek" ? "Taşkın Suyu Arıtma ve Kuraklık Deposu" : "Taşkın Tutma ve Kuraklık Deposu",
      historicInspiration: "Bozdoğan kemeri ve sarnıçlar: yağmuru tutup kente sonra vermek",
      maxReductions: intensity === "yuksek" ? { flood: 0.55, drought: 0.55, heat: 0.05 } : { flood: 0.4, drought: 0.4 },
      costScaleM: intensity === "yuksek" ? 42 : 24,
      bcr: 4.2,
      waterM3PerM: 40000,
      co2TPerM: 20,
      tags: [
        { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
        { tag: "SKH 13", detail: "13.1 İklim dirençliliği" },
        { tag: "Yeşil YZ", detail: "Su döngüsünü tek sistemde toplama" },
      ],
      describe,
    };
  }
  if (id === "wind-shield") {
    const base = ACTION_LIBRARY.wind;
    const describe: ActionTemplate["describe"] = ({ name, ref }) => {
      const now = estimateWind(ref.air?.province ?? null, TODAY_YEAR);
      const mean = now.mean.toFixed(1);
      const peak = now.peak.toFixed(0);
      const suit = ` Ortalama, türbin eşiğinin (10 m'de ${WIND_TURBINE_MIN_10M.toLocaleString("tr-TR")} m/s ≈ hub yüksekliğinde 6 m/s) üzerinde.`;
      if (intensity === "orta") {
        return `${name} için yıllık ortalama 10 m rüzgar ${mean} m/s, en yüksek aylık maksimum ${peak} m/s.${suit} Orta bantta çatı tipi küçük türbin ve rüzgar koridorunu kapatmama yeter. Rüzgar perdesi ve çatı sabitleme programı açılmaz.`;
      }
      return `${name} için yıllık ortalama 10 m rüzgar ${mean} m/s, en yüksek aylık maksimum ${peak} m/s.${suit} Yüksek bantta dağıtık küçük türbin elektrik üretir; perde ve çatı-cephe sabitleme fırtına hasarını keser.`;
    };
    if (intensity === "yuksek") {
      return { ...base, title: "Rüzgar Türbini ve Fırtına Kalkanı", category: "Rüzgar · Elektrik ve Kalkan", maxReductions: { wind: 0.35, heat: 0.03 }, co2TPerM: 160, describe };
    }
    return { ...base, title: "Çatı Tipi Rüzgar Türbini", category: "Rüzgar · Elektrik", costScaleM: 10, maxReductions: { wind: 0.12 }, bcr: 2.8, co2TPerM: 120, describe };
  }
  if (id === "clean-air-ring") {
    const base = ACTION_LIBRARY.air;
    const describe: ActionTemplate["describe"] = ({ name, ref, facts }) => {
      const province = ref.air?.province ?? null;
      const now = estimatePm25(province, TODAY_YEAR);
      const crisis = estimatePm25(province, YEAR_MAX, { dT: MODIFIERS.crisis.dT });
      const source = facts ? ` Kaynak sanayi: ${factText.industry(facts)}${facts.port ? `; ${factText.port(facts)}` : ""}.` : "";
      const corridor = windToo ? " Rüzgar da eşikte: yeni tesis rüzgar koridorunu kapatmayacak ve kirli havayı konuta süpürmeyecek şekilde skorlanır." : "";
      const head = `${name} için yıllık PM2.5 ${now.annual.toFixed(1)} µg/m³ (DSÖ rehberi 5). Önlem alınmazsa 2053'te ~${crisis.annual.toFixed(1)} µg/m³.${source}`;
      if (intensity === "orta") {
        return `${head} Orta bantta mevcut fabrika bacasına filtre ve sürekli toz ölçümü. Yeni tesis için yer seçimi programı bu bantta açılmaz.${corridor}`;
      }
      return `${head} Yüksek bantta bacaya filtre zorunlu. YZ, yeni tesis için konut mesafesi, inversiyon çukuru ve rüzgar koridorunu birlikte skorlar.${corridor}`;
    };
    if (intensity === "yuksek") return { ...base, title: "Baca Filtresi ve YZ Yer Seçimi", category: "Temiz Hava · Sanayi", describe };
    return { ...base, title: "Baca Filtresi", category: "Temiz Hava · Sanayi", costScaleM: 14, maxReductions: { air: 0.28 }, bcr: 3.4, describe };
  }
  if (id === "clean-heating") {
    const base = ACTION_LIBRARY.air;
    const describe: ActionTemplate["describe"] = ({ name, ref, facts }) => {
      const province = ref.air?.province ?? null;
      const now = estimatePm25(province, TODAY_YEAR);
      const crisis = estimatePm25(province, YEAR_MAX, { dT: MODIFIERS.crisis.dT });
      const head = `${name} için yıllık PM2.5 ${now.annual.toFixed(1)} µg/m³ (DSÖ rehberi 5), yıl içi en yüksek aylık ortalama ${now.peak.toFixed(1)} µg/m³. Önlem alınmazsa 2053'te ~${crisis.annual.toFixed(1)} µg/m³.`;
      const why = facts
        ? ` ${factText.people(facts)}; ${factText.industry(facts)}: sanayi payı baca filtresi kartını açacak düzeyde değil, bu yüzden konut ısınması ve kent içi trafik hedeflenir.${facts.highland ? ` ${factText.elevation(facts)}: kışın ısınma yükü yüksek olduğundan yalıtım en etkili iştir.` : ""}`
        : "";
      if (intensity === "orta") return `${head}${why} Orta bantta bina kabuğu yalıtımı ve verimli ısıtma dönüşümü. Düşük emisyon bölgesi bu bantta açılmaz.`;
      return `${head}${why} Yüksek bantta yalıtım ve ısıtma dönüşümüne ek olarak düşük emisyon bölgesi, kış inversiyon uyarısı ve mahalle ölçümü birlikte uygulanır.`;
    };
    if (intensity === "yuksek") {
      return { ...base, id, title: "Temiz Isınma ve Düşük Emisyon Bölgesi", category: "Temiz Hava · Konut Isınması", costScaleM: 26, maxReductions: { air: 0.5, heat: 0.03 }, bcr: 3.4, co2TPerM: 240, waterM3PerM: 0, describe };
    }
    return { ...base, id, title: "Konut Isınmasında Yalıtım ve Verimli Isıtma", category: "Temiz Hava · Konut Isınması", costScaleM: 16, maxReductions: { air: 0.3 }, bcr: 3.4, co2TPerM: 240, waterM3PerM: 0, describe };
  }
  if (id === "farm-irrigation") {
    const base = ACTION_LIBRARY.drought;
    const describe: ActionTemplate["describe"] = ({ name, ref, facts }) => {
      const stress = Math.min(5, ref.waterStress + MODIFIERS.crisis.waterStressDelta).toFixed(1);
      const why = facts ? ` ${factText.agri(facts)} (${factText.people(facts)}): su kullanımının ağırlığı tarımdadır.` : "";
      if (intensity === "orta") {
        return `${name} için su stresi 2053'te ${stress}/5.${why} Orta bantta damla sulama hattı ve sulama sayacı. Kayıp-kaçak ve toprak nemi programı açılmaz.`;
      }
      return `${name} için su stresi 2053'te ${stress}/5.${why} Yüksek bantta damla sulama, sulama kayıp-kaçak tespiti ve toprak nemi sensörleriyle sulama çizelgesi birlikte uygulanır; YZ talep tahmini kuraklığı mevsim öncesinden bildirir.`;
    };
    const tags: ActionTemplate["tags"] = [
      { tag: "SKH 13", detail: "13.1 Kuraklığa dayanıklılık" },
      { tag: "Yeşil YZ", detail: "Su verimli tarım ve kuraklık erken uyarısı" },
    ];
    const common = { ...base, id, category: "Su Yönetimi · Tarım", bcr: 3.6, co2TPerM: 25, waterM3PerM: 60_000, tags, describe };
    if (intensity === "yuksek") return { ...common, title: "Tarımda Su Verimliliği: Damla Sulama ve Kayıp-Kaçak", costScaleM: 26, maxReductions: { drought: 0.55, heat: 0.03 } };
    return { ...common, title: "Damla Sulama ve Sulama Sayacı", costScaleM: 14, maxReductions: { drought: 0.35 } };
  }
  if (id === "flood-plain") {
    const base = ACTION_LIBRARY.flood;
    const describe: ActionTemplate["describe"] = ({ ref, facts }) => {
      const rain = Math.round(ref.rx1day * MODIFIERS.crisis.precipFactor);
      const why = facts ? `${factText.people(facts)}: yoğun yerleşim eşiğinin altında olduğundan kent sünger şehri yerine dere ve ova düzenlemesi seçildi. ` : "";
      if (intensity === "orta") return `${why}Günlük ${rain} mm'ye çıkabilecek yağış için orta bantta dere yatağı düzenlemesi ve tutma hacmi. İstasyon ağı ve geniş taşkın ovası bu bantta açılmaz.`;
      return `${why}Günlük ${rain} mm'ye ulaşabilecek aşırı yağış için dere yatağı rehabilitasyonu, taşkın ovası ve tutma hacmi; havza yağış ve seviye istasyonlarıyla uyarı eşiği kalibre edilir.`;
    };
    const common = { ...base, id, category: "Su Döngüsü · Dere Yatağı", co2TPerM: 30, waterM3PerM: 20_000, bcr: 4.0, describe };
    if (intensity === "yuksek") return { ...common, title: "Dere Yatağı ve Taşkın Ovası Rehabilitasyonu", costScaleM: 28, maxReductions: { flood: 0.55, heat: 0.03 } };
    return { ...common, title: "Dere Yatağı Düzenlemesi", costScaleM: 16, maxReductions: { flood: 0.35 } };
  }
  if (id === "wind-screen") {
    const base = ACTION_LIBRARY.wind;
    const describe: ActionTemplate["describe"] = ({ name, ref }) => {
      const now = estimateWind(ref.air?.province ?? null, TODAY_YEAR);
      const head = `${name} için yıllık ortalama 10 m rüzgar ${now.mean.toFixed(1)} m/s, en yüksek aylık maksimum ${now.peak.toFixed(0)} m/s. Ortalama, türbin eşiğinin (10 m'de ${WIND_TURBINE_MIN_10M.toLocaleString("tr-TR")} m/s ≈ hub yüksekliğinde 6 m/s) altında: türbin önerilmez, risk fırtına hasarından gelir.`;
      if (intensity === "orta") return `${head} Orta bantta rüzgâr perdesi ve anemometre istasyonu. Çatı sabitleme programı açılmaz.`;
      return `${head} Yüksek bantta rüzgâr perdesi, çatı ve cephe sabitleme ve fırtına eşiği için anemometre ağı birlikte uygulanır.`;
    };
    if (intensity === "yuksek") return { ...base, id, title: "Rüzgâr Perdesi ve Çatı Sabitleme", category: "Rüzgâr · Fırtına Kalkanı", costScaleM: 12, maxReductions: { wind: 0.35, heat: 0.03 }, bcr: 3.5, co2TPerM: 90, describe };
    return { ...base, id, title: "Rüzgâr Perdesi", category: "Rüzgâr · Fırtına Kalkanı", costScaleM: 8, maxReductions: { wind: 0.2 }, bcr: 3.5, co2TPerM: 90, describe };
  }
  if (id === "port-shield") {
    const describe: ActionTemplate["describe"] = ({ name, ref, facts }) => {
      const wind = estimateWind(ref.air?.province ?? null, TODAY_YEAR);
      const head = `${name} için ${facts ? factText.port(facts) : "liman ve lojistik ekseni var"}.`;
      const risk = ` Aşırı yağış ve fırtına rıhtım, vinç ve yığın alanında operasyonu durdurur; en yüksek aylık rüzgar ${wind.peak.toFixed(0)} m/s.`;
      if (intensity === "orta") return `${head}${risk} Orta bantta rıhtım drenajı ve liman meteoroloji istasyonu; vinç sabitleme programı açılmaz.`;
      return `${head}${risk} Yüksek bantta rıhtım ve drenaj yükseltme, vinç ve yığın sabitleme ile liman meteoroloji istasyonu birlikte uygulanır.`;
    };
    return {
      id,
      category: "Ticaret ve Lojistik · Liman",
      title: intensity === "yuksek" ? "Liman ve Lojistik Hattı Dayanıklılığı" : "Liman Drenajı ve Fırtına Uyarısı",
      historicInspiration: "Anadolu kıyılarında dalgakıran ve rıhtımla korunan antik ve Osmanlı dönemi ticaret limanları",
      maxReductions: intensity === "yuksek" ? { wind: 0.2, flood: 0.2 } : { wind: 0.12, flood: 0.12 },
      costScaleM: intensity === "yuksek" ? 30 : 18,
      bcr: 3.0,
      waterM3PerM: 0,
      co2TPerM: 80,
      tags: [
        { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
        { tag: "SKH 13", detail: "13.1 İklim kaynaklı tehlikelere dayanıklılık" },
        { tag: "Yeşil YZ", detail: "Meteorolojik erken uyarı" },
      ],
      describe,
    };
  }
  if (id === "slope-guard") {
    const base = ACTION_LIBRARY.landslide;
    const describe: ActionTemplate["describe"] = ({ name, ref }) => {
      const province = ref.air?.province ?? null;
      const count = landslideCount(province);
      const head = `${name} için 1959–2013 AFAD kaydında ${count} heyelan var. Çubuğu grafikte seçilemeyen iller 0 yazıldı; bu, sıfır olay iddiası değildir.`;
      if (intensity === "orta") return `${head} Orta bantta çevirme hendeği, yamaç ormanını kesmeme ve yağış eşiği. Islah sekisi ve eğimölçer programı açılmaz.`;
      return `${head} Yüksek bantta çevirme hendeği, ıslah sekisi, eğimölçer ve yamaç ormanının korunması birlikte uygulanır. Aktif kayma üzerindeki yeni yapı, duyarlılık haritasına göre durur.`;
    };
    if (intensity === "orta") return { ...base, title: "Yamaç Drenajı", category: "Yamaç · Heyelan", costScaleM: 12, maxReductions: { landslide: 0.28 }, describe };
    return { ...base, describe };
  }
  if (id === "early-warning") {
    const base = ACTION_LIBRARY.warning;
    if (active.length === 0) return base;
    const maxReductions: Partial<Record<RiskKey, number>> = {};
    for (const k of active) maxReductions[k] = base.maxReductions[k] ?? 0.12;
    const names = active.map((k) => RISK_META[k].label).join(", ");
    return {
      ...base,
      maxReductions,
      describe: ({ name, facts }) =>
        `${name} için uyarı ağı yalnızca eşikteki başlıklara bakar: ${names}. 72 saat önceden, mahalle ölçeğinde.${facts ? ` ${factText.people(facts)}.` : ""} Eşiğin altındaki risk için sensör kurulmaz.`,
    };
  }
  return null;
}

function applyReductions(risks: Record<RiskKey, RiskBreakdown>, reductions: Partial<Record<RiskKey, number>>, saturation: number) {
  const next = { ...risks };
  for (const k of RISK_KEYS) {
    const r = (reductions[k] ?? 0) * saturation;
    // value, baseline ve live birlikte ölçeklenir; ekrandaki ayrıştırma çubukla tutarlı kalır.
    if (r > 0) {
      const f = 1 - r;
      next[k] = { value: risks[k].value * f, baseline: risks[k].baseline * f, live: risks[k].live * f };
    }
  }
  return next;
}

const saturationOf = (amountM: number, scaleM: number) => 1 - Math.exp(-amountM / scaleM);

function riskMultiplier(t: ActionTemplate, crisisRisks: Record<RiskKey, RiskBreakdown>) {
  const keys = Object.keys(t.maxReductions) as RiskKey[];
  const weighted = keys.reduce((s, k) => s + (t.maxReductions[k] ?? 0) * crisisRisks[k].value, 0);
  const totalW = keys.reduce((s, k) => s + (t.maxReductions[k] ?? 0), 0) || 1;
  return weighted / totalW / 60;
}

/**
 * Bütçe optimizatörü: bütçeyi 0,5 M$'lık dilimlerle, o anda marjinal faydası
 * (önlenen hasar) en yüksek eyleme verir. Fayda eğrisi azalan getirili olduğu için
 * bu açgözlü yöntem içbükey problemde optimum dağıtımı bulur.
 */
function optimizeBudget(templates: ActionTemplate[], crisisRisks: Record<RiskKey, RiskBreakdown>, budgetM: number, costIndex: number) {
  const step = 0.5;
  const amounts = templates.map(() => 0);
  const scales = templates.map((t) => t.costScaleM * costIndex);
  const mult = templates.map((t) => t.bcr * riskMultiplier(t, crisisRisks));
  for (let spent = 0; spent + step <= budgetM + 1e-9; spent += step) {
    let best = 0;
    let bestMarginal = -Infinity;
    templates.forEach((_, i) => {
      const marginal = mult[i] * Math.exp(-amounts[i] / scales[i]);
      if (marginal > bestMarginal) {
        bestMarginal = marginal;
        best = i;
      }
    });
    amounts[best] += step;
  }
  return templates.map((t, i) => {
    const saturation = saturationOf(amounts[i], scales[i]);
    return {
      template: t,
      amountM: amounts[i],
      saturation,
      benefitM: mult[i] * scales[i] * saturation,
      marginal: mult[i] * Math.exp(-amounts[i] / scales[i]),
      waterM3: t.waterM3PerM * scales[i] * saturation,
      co2T: t.co2TPerM * scales[i] * saturation,
    };
  });
}

interface ScenarioInputs {
  name: string;
  ref: CityReference;
  ind: ClimateIndicators;
  budgetM: number;
  costIndex: number;
  hotspotDefs: HotspotDef[] | null;
  lat: number;
  lon: number;
}

function buildScenarios({ name, ref, ind, budgetM, costIndex, hotspotDefs, lat, lon }: ScenarioInputs) {
  const nowRisks = computeRisks(ref, ind, MODIFIERS.now);
  const crisisRisks = computeRisks(ref, ind, MODIFIERS.crisis);
  const nzRisks = computeRisks(ref, ind, MODIFIERS.netZero);

  const byPriority = [...CLIMATE_RISK_KEYS].sort((a, b) => crisisRisks[b].value - crisisRisks[a].value);
  const values = Object.fromEntries(RISK_KEYS.map((k) => [k, crisisRisks[k].value])) as Record<RiskKey, number>;
  const province = ref.air?.province ?? null;
  const facts = factsFor(province, estimateWind(province, TODAY_YEAR).mean);
  const picked = chooseIdeas(values, facts);
  const active = CLIMATE_RISK_KEYS.filter((k) => values[k] >= RISK_QUIET);
  const chosen = picked.flatMap((p) => {
    const template = makeTemplate(p.id, p.intensity, active, facts);
    return template ? [{ ...p, template }] : [];
  });
  const warning = chosen.length ? makeTemplate("early-warning", "yuksek", active, facts) : null;
  const templates = warning ? [...chosen.map((c) => c.template), warning] : [];
  const meta: { intensity?: PlanIntensity; because: { risk: RiskKey; value: number }[] }[] = [
    ...chosen.map((c) => ({ intensity: c.intensity, because: c.because })),
    ...(warning ? [{ because: active.map((k) => ({ risk: k, value: values[k] })) }] : []),
  ];
  const optimized = templates.length ? optimizeBudget(templates, crisisRisks, budgetM, costIndex) : [];

  const crisisScore = Math.round(rawScore(crisisRisks));
  const nzScore = Math.round(rawScore(nzRisks));

  let current = nzRisks;
  let prevScore = nzScore;
  const ctx: PlanContext = { name, ref, ind, facts };
  const actions: DefenseAction[] = optimized.map(({ template: t, saturation, amountM }, i) => {
    current = applyReductions(current, t.maxReductions, saturation);
    const s = Math.round(rawScore(current));
    const gain = s - prevScore;
    prevScore = s;
    const m = meta[i];
    const triggers = m?.because ?? [];
    const riskText = triggers.map((b) => `${RISK_META[b.risk].label} ${Math.round(b.value)}/100`).join(" ve ");
    const bandText = m?.intensity === "orta" ? "Orta bant (25–54)." : m?.intensity === "yuksek" ? "Yüksek bant (55 ve üzeri)." : "";
    const sharePart =
      budgetM > 0 && amountM > 0 ? ` Bütçenin %${Math.round((amountM / budgetM) * 100)}'i bu eyleme ayrıldı.` : amountM === 0 ? " Bu bütçede öncelik dışı kaldı." : "";
    const reason =
      t.id === "early-warning"
        ? `Eşikteki başlıklar (2053 kriz senaryosu): ${riskText}. Erken uyarı yalnız bunlara bakar; 25'in altındaki risk için sensör kurulmaz.${sharePart}`
        : t.id === "flood-harvest"
          ? `2053 kriz senaryosunda ${riskText} birlikte eşikte olduğu için taşkın suyu kuraklık deposuna bağlanır. ${bandText}${sharePart}`
          : `2053 kriz senaryosunda ${riskText}. ${bandText} Bu bantta önerilen iş budur.${sharePart}`;
    return {
      id: t.id,
      category: t.category,
      title: t.title,
      historicInspiration: inspirationOf(t, facts),
      description: t.describe(ctx),
      reason,
      targetRisks: m?.because.map((b) => b.risk) ?? (Object.keys(t.maxReductions) as RiskKey[]),
      tags: t.tags,
      scoreGain: gain,
      amountM,
      intensity: m?.intensity,
      because: m?.because,
    };
  });

  const resilientScore = prevScore;
  const covered = new Set(picked.flatMap((p) => p.because.map((b) => b.risk)));
  const topRisks = [...covered].sort((a, b) => values[b] - values[a]);
  const fmt = (k: RiskKey) => `${RISK_META[k].label} ${Math.round(values[k])}`;
  const quiet = byPriority.filter((k) => values[k] < RISK_QUIET);
  const leftOut = byPriority.filter((k) => values[k] >= RISK_QUIET && !covered.has(k));
  const summary =
    picked.length === 0
      ? `${name} için en yüksek risk ${fmt(byPriority[0])}. 25 eşiğinin altındaki başlığa ayrı savunma yatırımı açılmaz. Önlem alınmazsa 2053 skoru ${crisisScore}.`
      : `${name} için plana giren riskler: ${topRisks.map(fmt).join(", ")}.${quiet.length ? ` ${quiet.map(fmt).join(", ")} 25'in altında, plana alınmadı.` : ""}${leftOut.length ? ` ${leftOut.map(fmt).join(", ")} eşikte, fakat üç kart dolduğu için ayrı kart açılmadı.` : ""} Önlem alınmazsa 2053 skoru ${crisisScore}; Net Sıfır yolu ve ${budgetM} M$'lık SurHattı planıyla ${resilientScore}.`;
  const plan: DefensePlan = {
    topRisks,
    netZeroGain: nzScore - crisisScore,
    actions,
    summary,
  };

  const avoidedDamageM = optimized.reduce((s, o) => s + o.benefitM, 0);
  const finance: FinanceResult = {
    budgetM,
    allocations: optimized.map((o) => ({
      actionId: o.template.id,
      title: o.template.title,
      category: o.template.category,
      amountM: o.amountM,
      share: budgetM > 0 ? o.amountM / budgetM : 0,
      saturation: round1(o.saturation * 100) / 100,
    })),
    avoidedDamageM: Math.round(avoidedDamageM),
    roi: budgetM > 0 ? round1(avoidedDamageM / budgetM) : 0,
    marginalRoi: optimized.length ? round1(Math.max(...optimized.map((o) => o.marginal))) : 0,
    waterM3PerYear: Math.round(optimized.reduce((s, o) => s + o.waterM3, 0)),
    co2TPerYear: Math.round(optimized.reduce((s, o) => s + o.co2T, 0)),
    investmentGain: resilientScore - nzScore,
    totalGain: resilientScore - crisisScore,
  };

  const crisisValues = Object.fromEntries(RISK_KEYS.map((k) => [k, crisisRisks[k].value])) as Record<RiskKey, number>;
  const baseDefs = hotspotDefs ?? genericHotspots(lat, lon, byPriority);
  const defs = baseDefs.some((d) => d.risk === "landslide") ? baseDefs : [...baseDefs, ...genericHotspots(lat, lon, ["landslide"])];
  const hotspots = rankHotspots(defs, crisisValues, budgetM);

  const scenarios: Record<ScenarioKey, ScoreResult> = {
    "2026": toResult(nowRisks),
    "2053-crisis": toResult(crisisRisks, crisisScore),
    "2053-resilient": toResult(current, resilientScore),
    // "year" yer tutucudur; seçilen yılın gerçek sonucunu arayüz `scoreForYear` ile üstüne yazar.
    year: toResult(nowRisks),
  };
  return { scenarios, plan, finance, hotspots };
}

/* ------------------------------------------------------------------ */
/*  Analiz giriş noktaları                                             */
/* ------------------------------------------------------------------ */

/** Hazır veri seti olmayan koordinatlar için iklim normali tahmini (şeffaf sezgisel model). */
export function estimateReference(
  lat: number,
  ind: ClimateIndicators,
  liveForecast: boolean,
  fallbackRef: CityReference,
  clim?: Climatology,
): CityReference {
  const absLat = Math.abs(lat);
  const latTmax = absLat < 20 ? 32 : 36 - 0.25 * (absLat - 20);
  // Yıllık arşiv normali varsa onu kullan; yoksa 37 günlük pencereyi ölçekleyen (mevsime duyarlı) sezgisele düş.
  const summerTmaxNormal = clim ? clim.summerTmax : round1(latTmax - (6.5 * Math.max(ind.elevation, 0)) / 1000);
  const annualPrecip = clim
    ? clamp(clim.annualPrecip, 50, 4000)
    : liveForecast
      ? clamp((ind.totalPrecip * 365) / Math.max(ind.windowDays, 1), 50, 4000)
      : fallbackRef.annualPrecip;
  const annualEt0 = clim ? clim.annualEt0 : (ind.et0Total * 365) / Math.max(ind.windowDays, 1);
  const aridity = annualPrecip / Math.max(annualEt0, 1);
  const rxSource = clim ? clim.rx1day : ind.maxDailyPrecip * 2.5;
  const e = ind.elevation;
  const coastalExposure = e <= 0.5 ? 1 : e < 10 ? 0.8 : e < 30 ? 0.55 : e < 100 ? 0.3 : e < 300 ? 0.1 : 0;
  return {
    summerTmaxNormal,
    annualPrecip: Math.round(annualPrecip),
    rx1day: Math.round(clamp(Math.max(rxSource, annualPrecip / 18), 20, 250)),
    waterStress: round1(clamp((5 * (1.2 - aridity)) / 1.2, 0, 5)),
    coastalExposure,
    subsidenceMmYr: 0,
    urbanHeatIsland: 0.5,
    imperviousness: 0.5,
  };
}

export interface AnalyzeTarget {
  lat: number;
  lon: number;
  preset?: PresetCity;
  /** Demo Modu: ağa hiç çıkma, yedek referans veriyle analiz et. */
  offline?: boolean;
  /**
   * Hazır şehir olmayan noktalar için görünen ad (örn. arama çubuğundan seçilen
   * ülke). Verilmezse "Özel Nokta (lat, lon)" kullanılır.
   */
  label?: string;
}

export const BUDGET_MIN_M = 10;
export const BUDGET_MAX_M = 150;
export const DEFAULT_BUDGET_M = 60;
const CUSTOM_COST_INDEX = 0.6;
const OPEN_WATER_MIN_PRESET_KM = 25;

export function buildAnalysis(
  target: AnalyzeTarget,
  indicators: ClimateIndicators,
  source: DataSource,
  sourceNote: string,
  reference: CityReference,
  budgetM = DEFAULT_BUDGET_M,
): CityAnalysis {
  const p = target.preset;
  const customLabel = target.label?.trim() || undefined;
  // Uzun ülke adları harita kalkanı etiketinde taşmasın.
  const shortLabel = customLabel && customLabel.length > 18 ? `${customLabel.slice(0, 17)}…` : customLabel;
  const name = p?.name ?? customLabel ?? `Özel Nokta (${target.lat.toFixed(2)}, ${target.lon.toFixed(2)})`;
  const costIndex = p?.economy.costIndex ?? CUSTOM_COST_INDEX;
  // Hava profili: koordinatın düştüğü il (PM2.5 veri seti); önbellekteki referansta varsa korunur.
  if (!reference.air) reference = { ...reference, air: { province: airProvinceFor(target.lat, target.lon, customLabel) } };
  const { scenarios, plan, finance, hotspots } = buildScenarios({
    name: p?.shortName ?? shortLabel ?? "Bu bölge",
    ref: reference,
    ind: indicators,
    budgetM,
    costIndex,
    hotspotDefs: p?.hotspots ?? null,
    lat: target.lat,
    lon: target.lon,
  });
  return {
    id: p?.id ?? "custom",
    name,
    shortName: p?.shortName ?? shortLabel ?? "Özel Nokta",
    country: p?.country ?? `${target.lat.toFixed(2)}°, ${target.lon.toFixed(2)}°`,
    flag: p?.flag ?? "📍",
    lat: target.lat,
    lon: target.lon,
    isPreset: Boolean(p),
    label: customLabel,
    source,
    sourceNote,
    indicators,
    reference,
    scenarios,
    plan,
    costIndex,
    finance,
    hotspots,
    analyzedAt: Date.now(),
  };
}

const SCENARIO_KEYS = ["2026", "2053-crisis", "2053-resilient", "year"] as const;

/** Önbellekteki analiz bu sürümün bütün risk anahtarlarını taşıyor mu. Eksik anahtar (ör. heyelan) beyaz ekran açar. */
function analysisIsCurrent(a: CityAnalysis, budgetM: number): boolean {
  if (a.finance?.budgetM !== budgetM || !a.hotspots) return false;
  return SCENARIO_KEYS.every((key) => {
    const scenario = a.scenarios?.[key];
    return !!scenario && RISK_KEYS.every((k) => scenario.risks?.[k] != null && scenario.contributions?.[k] != null);
  });
}

/** Aynı iklim verisiyle planı, finansman çıktılarını ve mikro bölgeleri yeni bütçeye göre yeniden hesaplar (API çağrısı yok). */
export function withBudget(a: CityAnalysis, budgetM: number): CityAnalysis {
  // Eski sürümün önbelleği finance/hotspots ya da yeni bir risk anahtarı taşımayabilir; o kayıt yeniden hesaplanır.
  if (analysisIsCurrent(a, budgetM)) return a;
  const preset = a.isPreset ? PRESET_BY_ID[a.id] : undefined;
  const next = buildAnalysis({ lat: a.lat, lon: a.lon, preset, label: a.label }, a.indicators, a.source, a.sourceNote, a.reference, budgetM);
  return { ...next, analyzedAt: a.analyzedAt, openWater: a.openWater };
}

/** Yedek veriden anında analiz (ilk yükleme ve çevrimdışı mod). */
export function analyzePresetOffline(preset: PresetCity): CityAnalysis {
  return buildAnalysis(
    { lat: preset.lat, lon: preset.lon, preset },
    preset.fallback,
    "fallback",
    "Çevrimdışı referans veri seti",
    preset.reference,
  );
}

/** Canlı Open-Meteo verisiyle analiz; hata/gecikmede akıllı yedeğe düşer. */
export async function analyzeLocation(target: AnalyzeTarget): Promise<CityAnalysis> {
  const { lat, lon, preset, offline } = target;
  const nearest = nearestPreset(lat, lon);
  const fallbackCity = preset ?? nearest.city;

  const skipped = (): Promise<never> => Promise.reject(new Error("Demo modu: ağ çağrısı yok"));
  const [forecastRes, elevationRes, climRes] = await Promise.allSettled([
    offline ? skipped() : fetchForecast(lat, lon),
    offline ? skipped() : fetchElevation(lat, lon),
    // İklim normali yalnızca hazır veri seti olmayan noktalar için gerekli.
    offline || preset ? skipped() : fetchClimatology(lat, lon),
  ]);

  const forecastOk = forecastRes.status === "fulfilled";
  const elevationOk = elevationRes.status === "fulfilled";

  const base: Omit<ClimateIndicators, "elevation"> = forecastOk ? forecastRes.value.indicators : fallbackCity.fallback;
  const elevation = elevationOk
    ? elevationRes.value
    : forecastOk && typeof forecastRes.value.modelElevation === "number"
      ? forecastRes.value.modelElevation
      : fallbackCity.fallback.elevation;

  const indicators: ClimateIndicators = { ...base, elevation: round1(elevation) };

  const source: DataSource = forecastOk && elevationOk ? "live" : forecastOk || elevationOk ? "partial" : "fallback";
  const prefix = offline ? "Demo modu" : "API erişilemedi";
  let sourceNote =
    source === "live"
      ? "Open-Meteo canlı · Forecast + Elevation API"
      : source === "partial"
        ? `Kısmi canlı veri (${forecastOk ? "rakım" : "hava"} yedekten)`
        : preset
          ? `${prefix} · referans veri seti`
          : `${prefix} · en yakın referans: ${nearest.city.shortName} (${Math.round(nearest.distanceKm)} km)`;

  const clim = climRes.status === "fulfilled" ? climRes.value : undefined;
  const reference = preset ? preset.reference : estimateReference(lat, indicators, forecastOk, nearest.city.reference, clim);
  if (!preset) sourceNote += clim ? " · iklim normali: Open-Meteo Archive (1 yıl)" : " · iklim normali tahmini";

  const analysis = buildAnalysis(target, indicators, source, sourceNote, reference);
  // Rakım API'si okyanusta tam 0 döndürür; hazır şehirlerden uzaksa noktayı açık deniz say.
  analysis.openWater = !preset && elevationOk && elevationRes.value === 0 && nearest.distanceKm > OPEN_WATER_MIN_PRESET_KM;
  return analysis;
}

/* ------------------------------------------------------------------ */
/*  Projeksiyon & Yeşil YZ                                             */
/* ------------------------------------------------------------------ */

/**
 * Seçilen yıl için tam skor ve alt risk dökümü.
 * - Yıl ≤ 2026: geçmiş modeli (yol seçimi etkisiz).
 * - Yıl > 2026: `path` ile kriz ya da SurHattı planı; plan etkisi hızlı başlar, 2053'te tam olur.
 *   Plan etkisi bütçe optimizatörünün her eyleme ayırdığı tutardan (`plan.actions[i].amountM`)
 *   aynı doygunluk formülüyle yeniden kurulur; bütçe değişince uçlar yine hazır senaryoyla birebir kalır.
 * 2026, 2053-kriz ve 2053-dirençli uçları hazır senaryo sonuçlarıyla birebir aynıdır.
 */
export function scoreForYear(a: CityAnalysis, year: number, path: PathKey): ScoreResult {
  let risks = computeRisks(a.reference, a.indicators, modifiersForYear(year, path, a.reference.air?.province ?? null));
  if (path === "resilient" && year > TODAY_YEAR) {
    const t = futureProgress(year);
    const ramp = 1 - Math.pow(1 - t, 2);
    for (const action of a.plan.actions) {
      const watched = action.because?.map((b) => b.risk) ?? [];
      const tpl = makeTemplate(action.id, action.intensity ?? "yuksek", watched);
      if (!tpl) continue;
      risks = applyReductions(risks, tpl.maxReductions, saturationOf(action.amountM, tpl.costScaleM * a.costIndex) * ramp);
    }
  }
  return toResult(risks);
}

export function projectTrajectory(a: CityAnalysis): ProjectionPoint[] {
  const points: ProjectionPoint[] = [];
  for (let year = TODAY_YEAR; year <= YEAR_MAX; year += 3) {
    points.push({ year, crisis: scoreForYear(a, year, "crisis").score, resilient: scoreForYear(a, year, "resilient").score });
  }
  return points;
}

export function eraOf(year: number): string {
  if (year <= 1700) return "Küçük Buzul Çağı";
  if (year <= 1850) return "Küçük Buzul Çağı'nın sonu";
  if (year <= 1950) return "Sanayi Devrimi";
  if (year <= 2000) return "Büyük İvme · nüfus ve fosil yakıt";
  if (year < TODAY_YEAR) return "Hızlı ısınma dönemi";
  if (year === TODAY_YEAR) return "Bugün";
  return "Gelecek tahmini";
}

/** Seçilen yılın veri niteliği: kullanıcıya neyin ölçüm, neyin model olduğunu açıkça söyler. */
export function dataQuality(year: number): { label: string; tone: "past" | "now" | "future" } {
  if (year < 1850) return { label: "Paleo-iklim yeniden yapılandırması · belirsizlik yüksek", tone: "past" };
  if (year < TODAY_YEAR) return { label: "Gözlem eğilimlerinden türetilmiş model", tone: "past" };
  if (year === TODAY_YEAR) return { label: "Bugün · canlı veri", tone: "now" };
  return { label: "Projeksiyon · belirsizlik yıl ilerledikçe artar", tone: "future" };
}

/** Hazır senaryolar için sabit meta; serbest yıl için seçilen zamandan üretilir. */
/** Seçili yıl ve yol için PM2.5 değeri (ölçüm / geri tahmin / projeksiyon) ve türü; panel ve grafikler kullanır. */
export function airEstimateFor(province: string | null, year: number, path: PathKey): Pm25Estimate {
  const m = modifiersForYear(year, path, province);
  return estimatePm25(province, m.dataYear, { dT: m.dT, policy: m.airPolicy });
}

/** Seçili yıl için ilin yıllık ortalama sıcaklığı (°C), "bugüne" göre sapması ve verinin türü (ölçüm / geri tahmin / bugün / senaryo tahmini). */
export function heatEstimate(ref: CityReference, year: number, path: PathKey): { annualMean: number; dT: number; kind: HeatKind } {
  const province = ref.air?.province ?? null;
  const m = modifiersForYear(year, path, province);
  const kind: HeatKind = isTempYear(year) ? "measured" : year < TEMP_FIRST_YEAR ? "backcast" : year <= TODAY_YEAR ? "now" : "projected";
  return { annualMean: tempBase(province) + m.dT, dT: m.dT, kind };
}

export type FloodKind = "measured" | "backcast" | "estimate" | "now" | "projected";

/** Seçili yıl için ilin kayıtlı sel sayısı (üst sınırlı), 2007–2020 referans düzeyi ve verinin türü. */
export function floodEstimate(ref: CityReference, year: number): { records: number | null; base: number; coverage: number; expected: number; kind: FloodKind } {
  const province = ref.air?.province ?? null;
  const kind: FloodKind = isFloodYear(year) ? "measured" : year < 1980 ? "backcast" : year <= 2025 ? "estimate" : year === TODAY_YEAR ? "now" : "projected";
  const records = floodRecordsOrEstimate(province, year);
  return { records: records === undefined ? null : records, base: floodBase(province), coverage: floodCoverage(year), expected: floodExpected(province, year), kind };
}

export type DroughtKind = "measured" | "backcast" | "now" | "projected";

/** Seçili yıl için ilin şiddetli kuraklık ayı sayısı (SPI-12), "bugün" (2021–2025) ortalaması ve verinin türü. */
export function droughtEstimate(ref: CityReference, year: number): { months: number | null; base: number; kind: DroughtKind } {
  const province = ref.air?.province ?? null;
  const kind: DroughtKind = isDroughtYear(year) ? "measured" : year < 1982 ? "backcast" : year <= TODAY_YEAR ? "now" : "projected";
  const months = droughtMonthsOrClimate(province, year);
  return { months: months === undefined ? null : months, base: droughtBase(province), kind };
}

export const airEstimate = (ref: CityReference, year: number, path: PathKey): Pm25Estimate => airEstimateFor(ref.air?.province ?? null, year, path);

export function scenarioMeta(scenario: ScenarioKey, time: TimeState): { label: string; sub: string; year: number } {
  if (scenario !== "year") return SCENARIO_META[scenario];
  const sub =
    time.year > TODAY_YEAR ? (time.path === "crisis" ? "Önlem Alınmazsa · Kriz" : "SurHattı YZ Planı · Dirençli") : eraOf(time.year);
  return { label: String(time.year), sub, year: time.year };
}

export function greenAISavings(analyses: number): GreenAIStats {
  const whPer = GREEN_AI.llmWhPerAnalysis - GREEN_AI.hybridWhPerAnalysis;
  const energySavedWh = whPer * analyses;
  return {
    analyses,
    energySavedWh,
    waterSavedMl: energySavedWh * GREEN_AI.waterLPerKWh,
    co2SavedG: energySavedWh * GREEN_AI.gridKgCo2PerKWh,
  };
}
