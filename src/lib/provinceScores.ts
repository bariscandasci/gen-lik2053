import { TR_PLACES } from "@/data/trPlaces";
import { pm25Band } from "@/lib/pm25";
import { PRESET_CITIES } from "@/data/presetCities";
import {
  DEFAULT_BUDGET_M,
  buildAnalysis,
  estimateReference,
  fetchJson,
  nearestPreset,
  parseAnnualIndicators,
  parseClimatology,
  scoreBand,
  scoreForYear,
  RISK_META,
  type ForecastResponse,
} from "@/lib/climateEngine";
import { foldTr } from "@/lib/search";
import type { CityAnalysis, CityReference, ClimateIndicators, PathKey, RiskKey, ScoreResult } from "@/lib/types";

/** 81 il için koroplet girdisi: göstergeler + iklim normali + veri kaynağı. */
export interface ProvinceInput {
  indicators: ClimateIndicators;
  reference: CityReference;
  /** live: Open-Meteo canlı + arşiv · estimate: en yakın hazır şehre dayalı tahmin. */
  source: "live" | "estimate";
}

export type ProvinceInputs = Record<string, ProvinceInput>;

export interface ProvinceSite {
  name: string;
  lat: number;
  lon: number;
}

export const PROVINCE_SITES: ProvinceSite[] = TR_PLACES.filter((p) => p.kind === "province").map((p) => ({ name: p.name, lat: p.lat, lon: p.lon }));

/** Hazır (canlı analizli) şehirlerin il adı eşleşmesi: koroplet bu illerde şehir skorunu kullanır. */
export const PRESET_PROVINCE: Record<string, string> = Object.fromEntries(
  PRESET_CITIES.map((c) => [foldTr(c.shortName.split(" ")[0]), c.id]),
);
export const presetIdForProvince = (name: string): string | undefined => PRESET_PROVINCE[foldTr(name)];

const CACHE_KEY = "surhatti-provinces-v2";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CHUNK = 27;

const chunks = <T,>(arr: T[], n: number): T[][] => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const asArray = <T,>(v: T | T[]): T[] => (Array.isArray(v) ? v : [v]);

/** Ağ yoksa: en yakın hazır şehrin yedek göstergeleri + şeffaf iklim normali tahmini. */
function estimateInput(site: ProvinceSite): ProvinceInput {
  const near = nearestPreset(site.lat, site.lon).city;
  const indicators = near.fallback;
  return { indicators, reference: estimateReference(site.lat, indicators, false, near.reference), source: "estimate" };
}

export function estimateAllProvinces(): ProvinceInputs {
  return Object.fromEntries(PROVINCE_SITES.map((s) => [s.name, estimateInput(s)]));
}

function loadCache(): ProvinceInputs | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { t, data } = JSON.parse(raw) as { t: number; data: ProvinceInputs };
    if (Date.now() - t > CACHE_TTL_MS || Object.keys(data).length < PROVINCE_SITES.length) return null;
    return data;
  } catch {
    return null;
  }
}

function saveCache(data: ProvinceInputs) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data }));
  } catch {
    /* kota dolu: önbelleksiz devam */
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const RETRY_DELAYS_MS = [800, 2500];

/** Geçici hatalarda (429, zaman aşımı, ağ kesintisi) birkaç kez yeniden dener. */
async function fetchWithRetry<T>(url: string, timeoutMs: number): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await fetchJson<T>(url, timeoutMs);
    } catch (e) {
      lastError = e;
      if (attempt < RETRY_DELAYS_MS.length) await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }
  throw lastError;
}

/**
 * 81 il merkezi için Open-Meteo arşivini TOPLU sorgular (27'şerli 3 istek). Göstergeler son tam takvim yılının
 * günlük verisinden çıkarılır: anlık hava ve son haftalar kullanılmaz, bu yüzden sonuç herkes için ve günün her saatinde
 * aynıdır. Başarısız istekler yeniden denenir; hâlâ başarısız iller tahminle tamamlanır ve eksik sonuç önbelleğe
 * YAZILMAZ (aksi halde tahminli bir harita 6 saat boyunca kalıcılaşırdı). Tam sonuç 6 saat önbelleğe alınır.
 */
export async function fetchProvinceInputs(): Promise<ProvinceInputs> {
  const cached = loadCache();
  if (cached) return cached;

  const result: ProvinceInputs = {};
  const groups = chunks(PROVINCE_SITES, CHUNK);
  const year = new Date().getFullYear() - 1;

  await Promise.all(
    groups.map(async (group) => {
      const lat = group.map((g) => g.lat.toFixed(3)).join(",");
      const lon = group.map((g) => g.lon.toFixed(3)).join(",");
      let data: ForecastResponse[] = [];
      try {
        data = asArray(
          await fetchWithRetry<ForecastResponse | ForecastResponse[]>(
            `https://archive-api.open-meteo.com/v1/archive?${new URLSearchParams({
              latitude: lat,
              longitude: lon,
              start_date: `${year}-01-01`,
              end_date: `${year}-12-31`,
              daily: "temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration",
              timezone: "auto",
            })}`,
            30000,
          ),
        );
      } catch {
        /* bu grup tahminle tamamlanır */
      }

      group.forEach((site, i) => {
        try {
          const parsed = parseAnnualIndicators(data[i] ?? {});
          const indicators: ClimateIndicators = { ...parsed.indicators, elevation: Math.round(parsed.modelElevation ?? 0) };
          const clim = parseClimatology(data[i] ?? {});
          const near = nearestPreset(site.lat, site.lon).city;
          result[site.name] = { indicators, reference: estimateReference(site.lat, indicators, true, near.reference, clim), source: "live" };
        } catch {
          result[site.name] = estimateInput(site);
        }
      });
    }),
  );

  // Yalnızca 81 ilin tamamı gerçek veriyle kurulduysa önbelleğe yaz.
  if (Object.values(result).every((r) => r.source === "live")) saveCache(result);
  return result;
}

/** Giriş verisinden il analizlerini kurar (bütçe: varsayılan; koroplet yıl/yol ile hesaplanır). */
export function buildProvinceAnalyses(inputs: ProvinceInputs): Record<string, CityAnalysis> {
  const out: Record<string, CityAnalysis> = {};
  for (const site of PROVINCE_SITES) {
    const input = inputs[site.name] ?? estimateInput(site);
    out[site.name] = buildAnalysis(
      { lat: site.lat, lon: site.lon, label: site.name },
      input.indicators,
      input.source === "live" ? "live" : "fallback",
      input.source === "live" ? "Open-Meteo arşivi (son tam yıl)" : "Tahmin · en yakın hazır şehre göre",
      input.reference,
      DEFAULT_BUDGET_M,
    );
  }
  return out;
}

/** Harita katmanı: toplam dayanıklılık skoru ya da tek bir alt risk (yüksek = kötü). */
export type ProvinceLayer = "score" | RiskKey | "pm25";

export const PROVINCE_LAYERS: { key: ProvinceLayer; label: string; short: string }[] = [
  { key: "score", label: "Toplam dayanıklılık skoru", short: "Skor" },
  { key: "heat", label: RISK_META.heat.label, short: RISK_META.heat.short },
  { key: "flood", label: RISK_META.flood.label, short: RISK_META.flood.short },
  { key: "drought", label: RISK_META.drought.label, short: RISK_META.drought.short },
  { key: "wind", label: RISK_META.wind.label, short: RISK_META.wind.short },
  { key: "air", label: RISK_META.air.label, short: RISK_META.air.short },
  { key: "quake", label: RISK_META.quake.label, short: RISK_META.quake.short },
  { key: "landslide", label: RISK_META.landslide.label, short: RISK_META.landslide.short },
  { key: "pm25", label: "PM2.5 ölçümü (2013–2026)", short: "PM2.5" },
];

/** Harita göstergesi: katmana göre renk sınıfları. */
export function layerLegend(layer: ProvinceLayer): { c: string; l: string }[] {
  if (layer === "score")
    return [
      { c: "#ef4444", l: "< 45 Kritik gedik" },
      { c: "#f59e0b", l: "45–70 Baskı altında" },
      { c: "#10b981", l: "> 70 Sur sağlam" },
    ];
  if (layer === "pm25")
    return [
      { c: "#ef4444", l: "> 20 µg/m³ yüksek" },
      { c: "#f59e0b", l: "10–20 orta" },
      { c: "#10b981", l: "≤ 10 düşük" },
    ];
  return [
    { c: "#ef4444", l: "> 55 Yüksek risk" },
    { c: "#f59e0b", l: "30–55 Orta risk" },
    { c: "#10b981", l: "< 30 Düşük risk" },
  ];
}

export const isProvinceLayer = (v: string | null): v is ProvinceLayer => PROVINCE_LAYERS.some((l) => l.key === v);

/** Katmanın metrik adı (balon ve açıklamalar için). */
export const layerMetric = (layer: ProvinceLayer): string => (layer === "score" ? "Dayanıklılık" : layer === "pm25" ? "PM2.5" : `${RISK_META[layer].label} riski`);

/** Değerin gösterim metni: skorlar /100, PM2.5 µg/m³. */
export const layerValueText = (layer: ProvinceLayer, value: number): string =>
  layer === "pm25" ? `${value.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} µg/m³` : `${value}/100`;

/** Değere göre renk ve etiket: risk katmanlarında ölçek ters çevrilir (yüksek risk = kırmızı). */
export function layerBand(layer: ProvinceLayer, value: number): { label: string; color: string } {
  if (layer === "score") return scoreBand(value);
  if (layer === "pm25") return pm25Band(value);
  const b = scoreBand(100 - value);
  return { color: b.color, label: b.tone === "green" ? "Düşük risk" : b.tone === "orange" ? "Orta risk" : "Yüksek risk" };
}

/** Seçili yıl, yol ve katman için il → değer. `overrides`: hazır şehirlerin canlı analiz sonucu (tutarlılık için önceliklidir). */
export function provinceScoresFor(
  analyses: Record<string, CityAnalysis>,
  year: number,
  path: PathKey,
  overrides: Record<string, ScoreResult>,
  layer: Exclude<ProvinceLayer, "pm25"> = "score",
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, a] of Object.entries(analyses)) {
    const id = presetIdForProvince(name);
    const r = id && overrides[id] ? overrides[id] : scoreForYear(a, year, path);
    out[name] = layer === "score" ? r.score : r.risks[layer].value;
  }
  return out;
}
