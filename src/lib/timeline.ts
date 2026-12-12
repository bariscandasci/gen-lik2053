import { SCENARIO_CLIMATE } from "@/lib/climateEngine";
import { PM25_SCENARIO, WHO_PM25_GUIDELINE, bundledAirQuality, countryToIso3, histPm25 } from "@/lib/airQuality";
import type { AirQualitySeries, CityAnalysis, CityHistory, HistoryEvent, ObservedSeries, TimelinePoint, TimelineSummary } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Parçalı zaman ekseni: 487 yıllık tarih, 86 yıllık gözlem ve 27     */
/*  yıllık projeksiyon ekranda okunabilir paylara bölünür.             */
/* ------------------------------------------------------------------ */

const ERA_YEARS = [1453, 1940, 2026, 2053];
const ERA_POS = [0, 40, 75, 100];

export const ERAS = [
  { from: 1453, to: 1940, label: "Tarihsel Dönem", sub: "Küçük Buzul Çağı · sanayi öncesi baz çizgisi" },
  { from: 1940, to: 2026, label: "Modern Gözlem", sub: "ERA5 yeniden analiz (Open-Meteo Historical)" },
  { from: 2026, to: 2053, label: "CMIP6 Projeksiyon", sub: "SSP5-8.5 vs. Net Sıfır + COP31 uyum" },
];

export function yearToPos(year: number) {
  for (let i = 0; i < ERA_YEARS.length - 1; i++) {
    if (year <= ERA_YEARS[i + 1]) {
      const t = (year - ERA_YEARS[i]) / (ERA_YEARS[i + 1] - ERA_YEARS[i]);
      return ERA_POS[i] + t * (ERA_POS[i + 1] - ERA_POS[i]);
    }
  }
  return 100;
}

export function posToYear(pos: number) {
  for (let i = 0; i < ERA_POS.length - 1; i++) {
    if (pos <= ERA_POS[i + 1]) {
      const t = (pos - ERA_POS[i]) / (ERA_POS[i + 1] - ERA_POS[i]);
      return Math.round(ERA_YEARS[i] + t * (ERA_YEARS[i + 1] - ERA_YEARS[i]));
    }
  }
  return 2053;
}

export const TIMELINE_TICKS = [1453, 1600, 1750, 1850, 1940, 1970, 2000, 2026, 2040, 2053].map(yearToPos);

/* ------------------------------------------------------------------ */
/*  Tarihsel iklim                                                     */
/* ------------------------------------------------------------------ */

/**
 * Kuzey Yarımküre sıcaklık anomalisi (°C, 1850–1900'e göre); PAGES 2k ve
 * Mann vd. (2009) yeniden yapılandırmalarının sadeleştirilmiş düğüm noktaları.
 * Maunder Minimumu (~1680) ve Tambora (1815) soğumalarını içerir.
 */
const GLOBAL_KNOTS: [number, number][] = [
  [1453, -0.15], [1500, -0.2], [1550, -0.3], [1600, -0.45], [1650, -0.5], [1680, -0.6], [1700, -0.45],
  [1750, -0.35], [1800, -0.4], [1815, -0.55], [1830, -0.4], [1850, -0.1], [1880, -0.05], [1900, 0], [1920, 0.1], [1940, 0.25],
];

function globalHistoricAnomaly(year: number) {
  for (let i = 0; i < GLOBAL_KNOTS.length - 1; i++) {
    const [y0, v0] = GLOBAL_KNOTS[i];
    const [y1, v1] = GLOBAL_KNOTS[i + 1];
    if (year <= y1) return v0 + ((year - y0) / (y1 - y0)) * (v1 - v0);
  }
  return GLOBAL_KNOTS[GLOBAL_KNOTS.length - 1][1];
}

export function genericHistory(lat: number): CityHistory {
  const absLat = Math.abs(lat);
  return {
    regionalFactor: absLat < 23 ? 0.85 : absLat < 45 ? 1.3 : 1.5,
    baseScore: 70,
    profile:
      "Sanayi öncesi iklim baz çizgisi: küresel Küçük Buzul Çağı yeniden yapılandırması enleme göre bölgesel katsayıyla ölçeklenmiştir. Bu nokta için tarihsel afet kaydı bulunmadığından dayanıklılık endeksi yalnızca iklim ve kentleşme trendini yansıtır.",
    events: [
      { year: 1850, title: "Sanayi Devrimi: sanayi öncesi baz çizgisinin sonu", kind: "marker", delta: 0 },
      { year: 1960, title: "Küresel kentleşme ivmesi", kind: "pressure", delta: 6 },
    ],
  };
}

/* ------------------------------------------------------------------ */
/*  Modern gözlem (1940 → bugün)                                       */
/* ------------------------------------------------------------------ */

interface ArchiveResponse {
  daily?: { time?: string[]; temperature_2m_mean?: (number | null)[]; precipitation_sum?: (number | null)[] };
}

const BASE_FROM = 1940;
const BASE_TO = 1970;

/** Open-Meteo Historical (ERA5) arşivinden yıllık ortalama sıcaklık anomalisi ve yıllık en yüksek günlük yağış (Rx1day) endeksi. */
const OBSERVED_CACHE_PREFIX = "surhatti:era5:v1:";

/** ERA5 yıllık serisi yılda bir değişir; ücretsiz Open-Meteo kotasını (429) korumak için tarayıcıda saklanır. */
export async function fetchObservedSeries(
  lat: number,
  lon: number,
  { timeoutMs = 15000, offline = false }: { timeoutMs?: number; offline?: boolean } = {},
): Promise<ObservedSeries> {
  const key = `${OBSERVED_CACHE_PREFIX}${new Date().getUTCFullYear()}:${lat.toFixed(2)},${lon.toFixed(2)}`;
  try {
    const cached = window.localStorage.getItem(key);
    if (cached) return JSON.parse(cached) as ObservedSeries;
  } catch {
    // localStorage kapalıysa ağdan devam
  }
  if (offline) throw new Error("Demo modu: ERA5 önbellekte yok");
  const series = await fetchArchiveSeries(lat, lon, timeoutMs);
  try {
    window.localStorage.setItem(key, JSON.stringify(series));
  } catch {
    // kota dolu / gizli mod: önbelleksiz devam
  }
  return series;
}

async function fetchArchiveSeries(lat: number, lon: number, timeoutMs: number): Promise<ObservedSeries> {
  const lastYear = new Date().getUTCFullYear() - 1;
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    start_date: "1940-01-01",
    end_date: `${lastYear}-12-31`,
    daily: "temperature_2m_mean,precipitation_sum",
    timezone: "GMT",
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://archive-api.open-meteo.com/v1/archive?${params}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ArchiveResponse;
    const time = data.daily?.time ?? [];
    const temp = data.daily?.temperature_2m_mean ?? [];
    const rain = data.daily?.precipitation_sum ?? [];
    const byYear = new Map<number, { tSum: number; tN: number; rx: number }>();
    time.forEach((d, i) => {
      const y = Number(d.slice(0, 4));
      const e = byYear.get(y) ?? { tSum: 0, tN: 0, rx: 0 };
      const t = temp[i];
      const p = rain[i];
      if (typeof t === "number") {
        e.tSum += t;
        e.tN += 1;
      }
      if (typeof p === "number") e.rx = Math.max(e.rx, p);
      byYear.set(y, e);
    });
    const years = [...byYear.keys()].filter((y) => (byYear.get(y)?.tN ?? 0) > 300).sort((a, b) => a - b);
    if (years.length < 40) throw new Error("ERA5 serisi yetersiz");
    const meanT = years.map((y) => byYear.get(y)!.tSum / byYear.get(y)!.tN);
    const rx = years.map((y) => byYear.get(y)!.rx);
    const baseIdx = years.map((y, i) => (y >= BASE_FROM && y <= BASE_TO ? i : -1)).filter((i) => i >= 0);
    const baseT = baseIdx.reduce((s, i) => s + meanT[i], 0) / baseIdx.length;
    const baseRx = baseIdx.reduce((s, i) => s + rx[i], 0) / baseIdx.length || 1;
    return {
      source: "era5",
      years,
      tempAnomaly: meanT.map((t) => t - baseT),
      rainIndex: rx.map((r) => (100 * r) / baseRx),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** ERA5'e ulaşılamazsa: bölgesel katsayılı sanayileşme trendi (1975 sonrası hızlanan ısınma, °C başına %7 yağış yoğunlaşması). */
export function modelObservedSeries(history: CityHistory): ObservedSeries {
  const years: number[] = [];
  const tempAnomaly: number[] = [];
  const rainIndex: number[] = [];
  const lastYear = new Date().getUTCFullYear() - 1;
  for (let y = 1940; y <= lastYear; y++) {
    const trend = y < 1975 ? 0 : ((history.regionalFactor / 1.3) * 1.15 * (y - 1975)) / 50;
    const a = trend + 0.12 * Math.sin(y / 2.7) + 0.08 * Math.sin(y / 6.1);
    years.push(y);
    tempAnomaly.push(a);
    rainIndex.push(100 * (1 + 0.07 * trend) + 6 * Math.sin(y / 3.3) + 4 * Math.sin(y / 8.9));
  }
  return { source: "model", years, tempAnomaly, rainIndex };
}

function rollingMean(values: number[], window: number) {
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    const from = Math.max(0, i - half);
    const to = Math.min(values.length - 1, i + half);
    let s = 0;
    for (let j = from; j <= to; j++) s += values[j];
    return s / (to - from + 1);
  });
}

/* ------------------------------------------------------------------ */
/*  Tarihsel dayanıklılık endeksi                                      */
/* ------------------------------------------------------------------ */

function eventEffect(e: HistoryEvent, year: number) {
  if (year < e.year) return 0;
  const dt = year - e.year;
  switch (e.kind) {
    case "infra":
      return e.delta * Math.min(1, dt / 15);
    case "pressure":
      return -e.delta * Math.min(1, dt / 20);
    case "disaster":
      return -e.delta * Math.exp(-dt / 12);
    default:
      return 0;
  }
}

function historicScore(history: CityHistory, year: number) {
  const v = history.baseScore + history.events.reduce((s, e) => s + eventEffect(e, year), 0);
  return Math.max(0, Math.min(100, v));
}

/* ------------------------------------------------------------------ */
/*  600 yıllık zaman ikizi                                             */
/* ------------------------------------------------------------------ */

export interface TimelineEventMark extends HistoryEvent {
  pos: number;
  score: number;
}

export interface TimelineResult {
  points: TimelinePoint[];
  events: TimelineEventMark[];
  summary: TimelineSummary;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function buildTimeline(a: CityAnalysis, history: CityHistory, observed: ObservedSeries, air?: AirQualitySeries): TimelineResult {
  const rf = history.regionalFactor;
  const offset = globalHistoricAnomaly(1940) * rf;
  const smoothT = rollingMean(observed.tempAnomaly, 9).map((v) => v + offset);
  const smoothR = rollingMean(observed.rainIndex, 9);
  const obsT = new Map(observed.years.map((y, i) => [y, smoothT[i]]));
  const obsR = new Map(observed.years.map((y, i) => [y, smoothR[i]]));
  const firstObs = observed.years[0];
  const lastObs = observed.years[observed.years.length - 1];

  /* WHO PM2.5: 2010–güncel gerçek kentsel ölçüm; 2010 öncesi yeniden yapılandırma. */
  const airSeries = air ?? bundledAirQuality(countryToIso3(a.country));
  const pmByYear = new Map(airSeries.years.map((y, i) => [y, airSeries.pm25[i]]));
  const lastPmYear = airSeries.years[airSeries.years.length - 1];
  const pmLast = pmByYear.get(lastPmYear) ?? airSeries.pm25[airSeries.pm25.length - 1];
  const pm2010 = pmByYear.get(2010) ?? airSeries.pm25[0];

  const t1940 = obsT.get(1940) ?? smoothT[0];
  const r1940 = obsR.get(1940) ?? smoothR[0];
  const t2026 = obsT.get(lastObs)!;
  const r2026 = obsR.get(lastObs)!;

  const s0 = a.scenarios["2026"].score;
  const sc = a.scenarios["2053-crisis"].score;
  const sr = a.scenarios["2053-resilient"].score;
  const raw2026 = historicScore(history, 2026);
  const modernScore = (y: number) => historicScore(history, y) + ((s0 - raw2026) * (y - 1940)) / 86;

  const tempHist = (y: number) => globalHistoricAnomaly(y) * rf + 0.06 * Math.sin(y / 7.3);
  const rainHist = (y: number) => 100 + 5 * Math.sin(y / 37) + 3 * Math.sin(y / 11);

  const histYears = new Set<number>();
  for (let y = 1453; y < 1940; y += 10) histYears.add(y);
  history.events.filter((e) => e.year < 1940).forEach((e) => histYears.add(e.year));

  const points: TimelinePoint[] = [];
  [...histYears].sort((x, y) => x - y).forEach((year) => {
    points.push({
      year,
      pos: yearToPos(year),
      tempHist: r2(tempHist(year)),
      rainHist: Math.round(rainHist(year)),
      pmHist: r2(histPm25(year, airSeries.iso3)),
      scoreHist: Math.round(historicScore(history, year)),
    });
  });

  points.push({
    year: 1940,
    pos: yearToPos(1940),
    tempHist: r2(t1940),
    tempObs: r2(t1940),
    rainHist: Math.round(r1940),
    rainObs: Math.round(r1940),
    pmHist: r2(histPm25(1940, airSeries.iso3)),
    scoreHist: Math.round(historicScore(history, 1940)),
    scoreObs: Math.round(historicScore(history, 1940)),
  });

  const modernYears = new Set<number>();
  for (let year = Math.max(1941, firstObs); year < 2026; year++) modernYears.add(year);
  airSeries.years.forEach((year) => {
    if (year > 1940 && year < 2026) modernYears.add(year);
  });
  [...modernYears].sort((x, y) => x - y).forEach((year) => {
    const t = obsT.get(year) ?? t2026;
    const r = obsR.get(year) ?? r2026;
    const pm = pmByYear.get(year);
    const point: TimelinePoint = { year, pos: yearToPos(year), tempObs: r2(t), rainObs: Math.round(r), scoreObs: Math.round(modernScore(year)) };
    if (pm !== undefined) point.pmObs = r2(pm);
    else if (year < 2010) point.pmHist = r2(histPm25(year, airSeries.iso3));
    points.push(point);
  });

  const { crisis, netZero } = SCENARIO_CLIMATE;
  for (let year = 2026; year <= 2053; year++) {
    const t = (year - 2026) / 27;
    const crisisShape = Math.pow(t, 1.2);
    const planShape = 1 - Math.pow(1 - t, 1.6);
    const p: TimelinePoint = {
      year,
      pos: yearToPos(year),
      tempCrisis: r2(t2026 + crisis.dT * crisisShape),
      tempPlan: r2(t2026 + netZero.dT * planShape),
      rainCrisis: Math.round(r2026 * (1 + (crisis.precipFactor - 1) * crisisShape)),
      rainPlan: Math.round(r2026 * (1 + (netZero.precipFactor - 1) * planShape)),
      pmCrisis: r2(Math.max(WHO_PM25_GUIDELINE, pmLast * (1 + (PM25_SCENARIO.crisis - 1) * crisisShape))),
      pmPlan: r2(Math.max(WHO_PM25_GUIDELINE, pmLast * (1 - (1 - PM25_SCENARIO.netZero) * planShape))),
      scoreCrisis: Math.round(s0 + (sc - s0) * Math.pow(t, 1.3)),
      scorePlan: Math.round(s0 + (sr - s0) * (1 - Math.pow(1 - t, 2))),
    };
    if (year === 2026) {
      p.tempObs = r2(t2026);
      p.rainObs = Math.round(r2026);
      p.pmObs = r2(pmLast);
      p.scoreObs = s0;
    }
    points.push(p);
  }

  const scoreAt = (y: number) => (y <= 1940 ? historicScore(history, y) : y <= 2026 ? modernScore(y) : s0);
  const events: TimelineEventMark[] = history.events.map((e) => ({ ...e, pos: yearToPos(e.year), score: Math.round(scoreAt(e.year)) }));

  let liaMin = { year: 1453, value: Infinity };
  for (const p of points) {
    if (p.tempHist !== undefined && p.year < 1940 && p.tempHist < liaMin.value) liaMin = { year: p.year, value: p.tempHist };
  }
  const end = points[points.length - 1];
  let guidelineYear: number | null = null;
  for (const p of points) {
    if (p.pmPlan !== undefined && p.pmPlan <= WHO_PM25_GUIDELINE) {
      guidelineYear = p.year;
      break;
    }
  }
  const summary: TimelineSummary = {
    liaMin,
    warmingSince1453: r2(t2026 - tempHist(1453)),
    warmingSince1940: r2(t2026 - t1940),
    crisis2053: end.tempCrisis ?? t2026,
    plan2053: end.tempPlan ?? t2026,
    rainChangeSince1940: Math.round(r2026 - r1940),
    source: observed.source,
    pm25: {
      iso3: airSeries.iso3,
      guideline: WHO_PM25_GUIDELINE,
      v2010: r2(pm2010),
      v2023: r2(pmLast),
      changeSince2010: Math.round((pmLast / pm2010 - 1) * 100),
      changeSince1453: Math.round((pmLast / histPm25(1453, airSeries.iso3) - 1) * 100),
      yearsOverGuideline: airSeries.pm25.filter((v) => v > WHO_PM25_GUIDELINE).length,
      sampleYears: airSeries.years.length,
      crisis2053: end.pmCrisis ?? r2(pmLast * PM25_SCENARIO.crisis),
      plan2053: end.pmPlan ?? r2(pmLast * PM25_SCENARIO.netZero),
      guidelineYear,
    },
  };
  return { points, events, summary };
}
