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
  /** Rakım API'si tam 0 m döndürdü ve en yakın hazır şehre uzak: büyük olasılıkla açık deniz. */
  openWater?: boolean;
  source: DataSource;
  sourceNote: string;
  indicators: ClimateIndicators;
  reference: CityReference;
  scenarios: Record<ScenarioKey, ScoreResult>;
  plan: DefensePlan;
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
