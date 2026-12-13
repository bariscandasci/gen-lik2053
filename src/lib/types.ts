export type RiskKey = "heat" | "flood" | "drought" | "wind" | "air" | "landslide" | "quake";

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
  /** Hava kirliliği profili: PM2.5 veri setindeki il adı (null: Türkiye ortalaması). Eski önbelleklerde yoktur. */
  air?: { province: string | null };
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
  /** Ekranda gösterilen tarih etiketi (ör. "1591–1596", "28 Temmuz 2021"); yoksa `year`. */
  when?: string;
  /** Olayın kısa açıklaması. */
  text?: string;
  /** Okuma notu / sınırlama (ör. "tek ölçüm tüm ili temsil etmez"). */
  note?: string;
  /** yerel: o ile özgü; bolgesel: bölgesel olay; kuresel: küresel referans. */
  scope?: "yerel" | "bolgesel" | "kuresel";
  /** Kaynaklar (l: ad, u: bağlantı; yoksa yalnızca ad). */
  refs?: { l: string; u?: string }[];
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

export interface TimelineSummary {
  liaMin: { year: number; value: number };
  warmingSince1453: number;
  warmingSince1940: number;
  crisis2053: number;
  plan2053: number;
  rainChangeSince1940: number;
  source: ObservedSeries["source"];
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

export type SdgTag = "SKH 11" | "SKH 13" | "Yeşil YZ";

/** 25–54 orta bant, 55 ve üzeri yüksek bant. 25'in altı plana girmez. */
export type PlanIntensity = "orta" | "yuksek";

export interface DefenseTrigger {
  risk: RiskKey;
  /** 2053 kriz riski, 0–100. Yüksek kötü. */
  value: number;
}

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
  /** Bu eylemin neden seçildiği: risk bandı ve bütçe payı. */
  reason: string;
  /** Eski önbellekte yoktur; yoksa yüksek bant sayılır. */
  intensity?: PlanIntensity;
  /** Bu kartı açan riskler ve 2053 kriz değerleri. */
  because?: DefenseTrigger[];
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
