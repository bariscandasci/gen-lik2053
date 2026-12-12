import { PRESET_BY_ID, PRESET_CITIES } from "@/data/presetCities";
import { genericHotspots, rankHotspots } from "@/lib/hotspots";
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
  PresetCity,
  ProjectionPoint,
  RiskBreakdown,
  RiskKey,
  ScenarioKey,
  ScoreResult,
  SdgTag,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Sabitler                                                           */
/* ------------------------------------------------------------------ */

export const RISK_KEYS: RiskKey[] = ["heat", "flood", "drought", "coastal"];

/** Skor = 100 − Σ (ağırlık × alt risk). Ağırlıkların toplamı 1'dir. */
export const RISK_WEIGHTS: Record<RiskKey, number> = {
  heat: 0.25,
  flood: 0.3,
  drought: 0.2,
  coastal: 0.25,
};

/** Isı, sel ve kuraklık riskleri: %75 iklim normali + %25 canlı Open-Meteo sinyali. */
export const BASELINE_WEIGHT = 0.75;
export const LIVE_WEIGHT = 0.25;

export const RISK_META: Record<RiskKey, { label: string; short: string; color: string }> = {
  heat: { label: "Aşırı Sıcak", short: "Sıcak", color: "#f97316" },
  flood: { label: "Sel & Taşkın", short: "Sel", color: "#38bdf8" },
  drought: { label: "Kuraklık & Su Stresi", short: "Kuraklık", color: "#f5c451" },
  coastal: { label: "Kıyı & Rakım Riski", short: "Kıyı", color: "#a78bfa" },
};

export const SCENARIO_META: Record<ScenarioKey, { label: string; sub: string; year: number }> = {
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
}

const MODIFIERS: Record<"now" | "crisis" | "netZero", ScenarioModifiers> = {
  now: { dT: 0, precipFactor: 1, waterStressDelta: 0, slrM: 0, years: 0, urbanDelta: 0, exposure: 1 },
  // IPCC AR6 SSP5-8.5 orta-yüzyıl bölgesel değerlerinin sadeleştirilmiş hâli
  crisis: { dT: 2.4, precipFactor: 1.25, waterStressDelta: 0.8, slrM: 0.4, years: 27, urbanDelta: 0.1, exposure: 1.12 },
  // 2053 Net Sıfır yolu (SSP1-2.6'ya yakın)
  netZero: { dT: 1.1, precipFactor: 1.1, waterStressDelta: 0.35, slrM: 0.2, years: 27, urbanDelta: 0.03, exposure: 1.04 },
};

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

async function fetchJson<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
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

interface ForecastResponse {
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
  const baseline = clamp(0.35 * ref.rx1day * m.precipFactor + 0.015 * ref.annualPrecip + 15 * clamp01(ref.imperviousness + m.urbanDelta));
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

function coastalRisk(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers): RiskBreakdown {
  const elev = Math.max(effectiveElevation(ref, ind, m), -5);
  const E = ref.coastalExposure;
  const baseline = clamp(100 * E * Math.exp(-elev / 60) + 0.1 * ref.subsidenceMmYr);
  const live = clamp(E * Math.max(0, ind.maxWind - 40) * 0.4);
  return { baseline, live, value: clamp((baseline + live) * m.exposure) };
}

function computeRisks(ref: CityReference, ind: ClimateIndicators, m: ScenarioModifiers): Record<RiskKey, RiskBreakdown> {
  return {
    heat: heatRisk(ref, ind, m),
    flood: floodRisk(ref, ind, m),
    drought: droughtRisk(ref, ind, m),
    coastal: coastalRisk(ref, ind, m),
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

const ACTION_LIBRARY: Record<RiskKey | "warning", ActionTemplate> = {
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
      { tag: "COP31", detail: "Uydu termal analizi, hafif YZ" },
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
      { tag: "COP31", detail: "Doğa temelli çözüm + Yeşil YZ" },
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
      { tag: "COP31", detail: "Düşük su ayak izli YZ" },
    ],
    describe: ({ ref }) =>
      `Su stresi indeksi 2053'te ${Math.min(5, ref.waterStress + MODIFIERS.crisis.waterStressDelta).toFixed(1)}/5'e çıkıyor. Çatı yağmur suyu hasadı, gri su geri kazanımı ve IoT sayaçlarla kayıp-kaçak tespiti; YZ talep tahmini baraj doluluk krizlerini 6 ay önceden öngörür.`,
  },
  coastal: {
    id: "golden-horn-chain",
    category: "Yaşayan Sahil Suru",
    title: "Haliç Zinciri 2.0: Akıllı Kıyı Kalkanı",
    historicInspiration: "1453'te Haliç'i kapatan dev zincir — bu kez denizin kendisine karşı",
    maxReductions: { coastal: 0.6, flood: 0.15 },
    costScaleM: 50,
    bcr: 5.5,
    waterM3PerM: 9000,
    co2TPerM: 85,
    tags: [
      { tag: "SKH 11", detail: "11.b Entegre afet risk planı" },
      { tag: "SKH 13", detail: "13.1 Kıyı uyumu" },
      { tag: "COP31", detail: "Kıyı kentleri dayanıklılık gündemi" },
    ],
    describe: ({ ref, ind }) => {
      const elev = effectiveElevation(ref, ind, MODIFIERS.crisis);
      const driver = ref.subsidenceMmYr >= 10 ? `yılda ${ref.subsidenceMmYr} mm yer çökmesi` : "fırtına kabarması";
      return `2053'te etkin rakım ${elev.toFixed(1)} m; +${MODIFIERS.crisis.slrM * 100} cm deniz seviyesi ve ${driver} kıyı şeridini tehdit ediyor. Mangrov/tuz bataklığı kuşağı, hareketli taşkın kapakları ve YZ ile gelgit-fırtına kabarması tahmini.`;
    },
  },
  warning: {
    id: "early-warning",
    category: "Erken Uyarı Sistemi",
    title: "Sur Gözcüleri: YZ Erken Uyarı Ağı",
    historicInspiration: "Galata ve Beyazıt yangın kuleleri; surlardaki gözcü burçları",
    maxReductions: { heat: 0.2, flood: 0.22, drought: 0.1, coastal: 0.15 },
    costScaleM: 8,
    bcr: 9,
    waterM3PerM: 0,
    co2TPerM: 2,
    tags: [
      { tag: "SKH 11", detail: "11.5 Afet kayıplarını azaltma" },
      { tag: "SKH 13", detail: "13.3 Farkındalık & erken uyarı" },
      { tag: "COP31", detail: "Antalya YZ Taahhüdü · Yeşil YZ" },
    ],
    describe: ({ name }) =>
      `Open-Meteo canlı akışı ve yerel sensörlerle ${name} için sel, sıcak hava dalgası ve fırtına uyarıları 72 saat önceden, mahalle ölçeğinde. BM "Herkes için Erken Uyarı" hedefiyle uyumlu; uç cihazda çalışan hafif model, bulut LLM'e göre ~%99 daha az enerji harcar.`,
  },
};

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
 * COP31 bütçe optimizatörü: bütçeyi 0,5 M$'lık dilimlerle, o anda marjinal faydası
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

  const byPriority = [...RISK_KEYS].sort((a, b) => crisisRisks[b].value - crisisRisks[a].value);
  const topRisks = byPriority.slice(0, 2);
  const templates = [ACTION_LIBRARY[topRisks[0]], ACTION_LIBRARY[topRisks[1]], ACTION_LIBRARY.warning];
  const optimized = optimizeBudget(templates, crisisRisks, budgetM, costIndex);

  const crisisScore = Math.round(rawScore(crisisRisks));
  const nzScore = Math.round(rawScore(nzRisks));

  let current = nzRisks;
  let prevScore = nzScore;
  const ctx: PlanContext = { name, ref, ind };
  const actions: DefenseAction[] = optimized.map(({ template: t, saturation, amountM }) => {
    current = applyReductions(current, t.maxReductions, saturation);
    const s = Math.round(rawScore(current));
    const gain = s - prevScore;
    prevScore = s;
    return {
      id: t.id,
      category: t.category,
      title: t.title,
      historicInspiration: t.historicInspiration,
      description: t.describe(ctx),
      targetRisks: (Object.keys(t.maxReductions) as RiskKey[]).filter((k) => (t.maxReductions[k] ?? 0) >= 0.3),
      tags: t.tags,
      scoreGain: gain,
      amountM,
    };
  });

  const resilientScore = prevScore;
  const plan: DefensePlan = {
    topRisks,
    netZeroGain: nzScore - crisisScore,
    actions,
    summary: `${name} için en kritik iki gedik: ${RISK_META[topRisks[0]].label} ve ${RISK_META[topRisks[1]].label}. Önlem alınmazsa 2053 skoru ${crisisScore}; Net Sıfır yolu ve ${budgetM} M$'lık SurHattı planıyla ${resilientScore}.`,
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
    marginalRoi: round1(Math.max(...optimized.map((o) => o.marginal))),
    waterM3PerYear: Math.round(optimized.reduce((s, o) => s + o.waterM3, 0)),
    co2TPerYear: Math.round(optimized.reduce((s, o) => s + o.co2T, 0)),
    investmentGain: resilientScore - nzScore,
    totalGain: resilientScore - crisisScore,
  };

  const crisisValues = Object.fromEntries(RISK_KEYS.map((k) => [k, crisisRisks[k].value])) as Record<RiskKey, number>;
  const hotspots = rankHotspots(hotspotDefs ?? genericHotspots(lat, lon, byPriority), crisisValues, budgetM);

  const scenarios: Record<ScenarioKey, ScoreResult> = {
    "2026": toResult(nowRisks),
    "2053-crisis": toResult(crisisRisks, crisisScore),
    "2053-resilient": toResult(current, resilientScore),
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
  const name = p?.name ?? `Özel Nokta (${target.lat.toFixed(2)}, ${target.lon.toFixed(2)})`;
  const costIndex = p?.economy.costIndex ?? CUSTOM_COST_INDEX;
  const { scenarios, plan, finance, hotspots } = buildScenarios({
    name: p?.shortName ?? "Bu bölge",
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
    shortName: p?.shortName ?? "Özel Nokta",
    country: p?.country ?? `${target.lat.toFixed(2)}°, ${target.lon.toFixed(2)}°`,
    flag: p?.flag ?? "📍",
    lat: target.lat,
    lon: target.lon,
    isPreset: Boolean(p),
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

/** Aynı iklim verisiyle planı, finansman çıktılarını ve mikro bölgeleri yeni bütçeye göre yeniden hesaplar (API çağrısı yok). */
export function withBudget(a: CityAnalysis, budgetM: number): CityAnalysis {
  // Eski sürümün önbelleğe yazdığı analizlerde finance/hotspots alanı yoktur; yeniden hesaplanır.
  if (a.finance?.budgetM === budgetM && a.hotspots) return a;
  const preset = a.isPreset ? PRESET_BY_ID[a.id] : undefined;
  const next = buildAnalysis({ lat: a.lat, lon: a.lon, preset }, a.indicators, a.source, a.sourceNote, a.reference, budgetM);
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

export function projectTrajectory(a: CityAnalysis): ProjectionPoint[] {
  const s0 = a.scenarios["2026"].score;
  const sc = a.scenarios["2053-crisis"].score;
  const sr = a.scenarios["2053-resilient"].score;
  const points: ProjectionPoint[] = [];
  for (let year = 2026; year <= 2053; year += 3) {
    const t = (year - 2026) / 27;
    points.push({
      year,
      crisis: Math.round(s0 + (sc - s0) * Math.pow(t, 1.3)),
      resilient: Math.round(s0 + (sr - s0) * (1 - Math.pow(1 - t, 2))),
    });
  }
  return points;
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
