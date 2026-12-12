export type RiskKey = "heat" | "flood" | "drought" | "coastal";

/** "year": Zaman Makinesi ile seçilen serbest yıl (1453–2053). Diğerleri hazır senaryo kısayollarıdır. */
export type ScenarioKey = "2026" | "2053-crisis" | "2053-resilient" | "year";

/** 2026 sonrası gelecek yolu: önlem alınmazsa kriz ya da SurHattı planıyla dirençli. */
export type PathKey = "crisis" | "resilient";

export interface TimeState {
  year: number;
  path: PathKey;
}

export type DataSource = "live" | "partial" | "cached" | "fallback";

export interface ClimateIndicators {
  currentTemp: number;
  currentHumidity: number;
  currentWind: number;
  meanTmax: number;
  peakTmax: number;
  hotDays: number;
  windowDays: number;
  totalPrecip: number;
  maxDailyPrecip: number;
  heavyRainDays: number;
  et0Total: number;
  maxWind: number;
  elevation: number;
}

export interface CityReference {
  summerTmaxNormal: number;
  annualPrecip: number;
  rx1day: number;
  waterStress: number;
  coastalExposure: number;
  subsidenceMmYr: number;
  urbanHeatIsland: number;
  imperviousness: number;
}

export interface PresetCity {
  id: string;
  name: string;
  shortName: string;
  country: string;
  flag: string;
  lat: number;
  lon: number;
  population: string;
  historicDefense: {
    title: string;
    story: string;
  };
  headlineThreat: string;
  reference: CityReference;
  fallback: ClimateIndicators;
  economy: EconomyProfile;
  history: CityHistory;
  hotspots: HotspotDef[];
}

export interface EconomyProfile {
  /** Uyum yatırımlarının doygunluk maliyet çarpanı (İstanbul = 1). */
  costIndex: number;
  gdpBnUsd: number;
}

export type HistoryEventKind = "infra" | "disaster" | "pressure" | "marker";

export interface HistoryEvent {
  year: number;
  title: string;
  kind: HistoryEventKind;
  /** Dayanıklılık endeksine etkisi (puan). infra: kalıcı +, disaster: geçici −, pressure: kalıcı −. */
  delta: number;
}

export interface CityHistory {
  /** Bölgesel ısınmanın küresel ortalamaya oranı. */
  regionalFactor: number;
  /** 1453'teki tarihsel dayanıklılık endeksi. */
  baseScore: number;
  profile: string;
  events: HistoryEvent[];
}

export interface HotspotDef {
  id: string;
  name: string;
  lat: number;
  lon: number;
  risk: RiskKey;
  severity: number;
  area: string;
  exposed: string;
  intervention: string;
}

export interface HotspotTarget extends HotspotDef {
  rank: number;
  priority: number;
  budgetM: number;
}

export interface BudgetAllocation {
  actionId: string;
  title: string;
  category: string;
  amountM: number;
  share: number;
  saturation: number;
}

export interface FinanceResult {
  budgetM: number;
  allocations: BudgetAllocation[];
  avoidedDamageM: number;
  roi: number;
  /** Bir sonraki 1$'ın önleyeceği hasar ($). 1'in altı bütçe doygunluğunu gösterir. */
  marginalRoi: number;
  waterM3PerYear: number;
  co2TPerYear: number;
  investmentGain: number;
  totalGain: number;
}

export interface TimelinePoint {
  year: number;
  pos: number;
  tempHist?: number;
  tempObs?: number;
  tempCrisis?: number;
  tempPlan?: number;
  rainHist?: number;
  rainObs?: number;
  rainCrisis?: number;
  rainPlan?: number;
  pmHist?: number;
  pmObs?: number;
  pmCrisis?: number;
  pmPlan?: number;
  scoreHist?: number;
  scoreObs?: number;
  scoreCrisis?: number;
  scorePlan?: number;
}

export interface ObservedSeries {
  source: "era5" | "model";
  years: number[];
  tempAnomaly: number[];
  rainIndex: number[];
}

/** WHO GHO SDGPM25 kentsel PM2.5 serisi (µg/m³, 2010–güncel). */
export interface AirQualitySeries {
  source: "who";
  /** Ülke kodu; null ise WHO küresel kentsel ortalaması kullanıldı. */
  iso3: string | null;
  years: number[];
  pm25: number[];
}

export interface AirQualitySummary {
  iso3: string | null;
  /** WHO 2021 kılavuz değeri (5 µg/m³). */
  guideline: number;
  v2010: number;
  v2023: number;
  /** 2010 → son WHO yılı yüzde değişimi. */
  changeSince2010: number;
  /** 1453 yeniden yapılandırmasına göre yüzde değişim. */
  changeSince1453: number;
  /** WHO kılavuzunu aşan örnek yıl sayısı. */
  yearsOverGuideline: number;
  sampleYears: number;
  crisis2053: number;
  plan2053: number;
  /** SurHattı + COP31 eğrisinin kılavuza indiği ilk yıl (yoksa null). */
  guidelineYear: number | null;
}

export interface TimelineSummary {
  liaMin: { year: number; value: number };
  warmingSince1453: number;
  warmingSince1940: number;
  crisis2053: number;
  plan2053: number;
  rainChangeSince1940: number;
  source: ObservedSeries["source"];
  pm25?: AirQualitySummary;
}

export interface RiskBreakdown {
  value: number;
  baseline: number;
  live: number;
}

export interface ScoreResult {
  score: number;
  risks: Record<RiskKey, RiskBreakdown>;
  contributions: Record<RiskKey, number>;
}

export type SdgTag = "SKH 11" | "SKH 13" | "COP31";

export interface DefenseAction {
  id: string;
  category: string;
  title: string;
  historicInspiration: string;
  description: string;
  targetRisks: RiskKey[];
  tags: { tag: SdgTag; detail: string }[];
  scoreGain: number;
  amountM: number;
}

export interface DefensePlan {
  topRisks: RiskKey[];
  netZeroGain: number;
  actions: DefenseAction[];
  summary: string;
}

export interface CityAnalysis {
  id: string;
  name: string;
  shortName: string;
  country: string;
  flag: string;
  lat: number;
  lon: number;
  isPreset: boolean;
  /** Hazır şehir olmayan noktalar için kullanıcı/arama kaynaklı görünen ad. */
  label?: string;
  /** Rakım API'si tam 0 m döndürdü ve en yakın hazır şehre uzak: büyük olasılıkla açık deniz. */
  openWater?: boolean;
  source: DataSource;
  sourceNote: string;
  indicators: ClimateIndicators;
  reference: CityReference;
  scenarios: Record<ScenarioKey, ScoreResult>;
  plan: DefensePlan;
  costIndex: number;
  finance: FinanceResult;
  hotspots: HotspotTarget[];
  analyzedAt: number;
}

export interface ProjectionPoint {
  year: number;
  crisis: number;
  resilient: number;
}

export interface GreenAIStats {
  analyses: number;
  waterSavedMl: number;
  energySavedWh: number;
  co2SavedG: number;
}
