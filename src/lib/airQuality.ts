import type { AirQualitySeries } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Hava kirliliği (PM2.5) zaman serisi                                */
/*                                                                     */
/*  Gerçek veri: WHO Global Health Observatory (GHO) — SDGPM25         */
/*  göstergesi, kentsel yerleşim tipi (RESIDENCEAREATYPE_URB), yıllık  */
/*  ortalama PM2.5 (µg/m³), 2010–2023.                                 */
/*  API: https://ghoapi.azureedge.net/api/SDGPM25                      */
/*                                                                     */
/*  WHO 2021 Hava Kalitesi Kılavuzu: yıllık PM2.5 için 5 µg/m³;        */
/*  ara hedefler IT-1…IT-4: 35 / 25 / 15 / 10 µg/m³.                   */
/*                                                                     */
/*  2010 öncesi değerler ölçüm değil, kentsel kömür/biyokütle dumanı   */
/*  literatürüne dayalı yeniden yapılandırmadır; 2010'dan itibaren     */
/*  WHO verisi kullanılır.                                             */
/* ------------------------------------------------------------------ */

export const WHO_PM25_GUIDELINE = 5;
export const WHO_PM25_INTERIM = [35, 25, 15, 10] as const;
export const WHO_PM25_YEARS = [
  2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023,
];

/** WHO GHO SDGPM25 (kentsel) gerçek değerleri — API'ye ulaşılamazsa çevrimdışı yedek. */
const WHO_URBAN_PM25: Record<string, number[]> = {
  TUR: [21.39, 20.32, 20.03, 20.07, 20.36, 20.22, 19.6, 20.03, 20.96, 20.76, 19.78, 19.96, 19.76, 21.11],
  USA: [9.45, 9.35, 9.1, 8.92, 8.89, 8.55, 7.8, 8.13, 8.4, 7.56, 7.95, 8.34, 8.04, 9.95],
  IDN: [20.72, 20.02, 20.4, 19.1, 19.26, 21.2, 17.66, 17.42, 16.71, 17.71, 13.08, 13.91, 14.21, 17.79],
  NGA: [44.95, 48.21, 48.62, 44.58, 45.65, 56.46, 54.51, 53.3, 51.22, 47.81, 53.67, 53.84, 54.92, 54.7],
  GLOBAL: [36.56, 35.89, 35.85, 36.14, 34.42, 34.46, 33.56, 32.52, 30.79, 29.06, 26.64, 26.95, 26.04, 27.3],
};

/* ------------------------------------------------------------------ */
/*  Ülke adı → ISO3                                                    */
/* ------------------------------------------------------------------ */

const normalize = (value: string) =>
  value
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const COUNTRY_TO_ISO3: Record<string, string> = {
  turkiye: "TUR", turkey: "TUR",
  abd: "USA", usa: "USA", "amerika birlesik devletleri": "USA", "united states": "USA", "united states of america": "USA",
  endonezya: "IDN", indonesia: "IDN",
  nijerya: "NGA", nigeria: "NGA",
  almanya: "DEU", germany: "DEU",
  fransa: "FRA", france: "FRA",
  italya: "ITA", italy: "ITA",
  ispanya: "ESP", spain: "ESP",
  yunanistan: "GRC", greece: "GRC",
  hollanda: "NLD", netherlands: "NLD",
  "birlesik krallik": "GBR", "united kingdom": "GBR", ingiltere: "GBR", uk: "GBR", gb: "GBR",
  cin: "CHN", china: "CHN",
  hindistan: "IND", india: "IND",
  brezilya: "BRA", brazil: "BRA",
  meksika: "MEX", mexico: "MEX",
  misir: "EGY", egypt: "EGY",
  pakistan: "PAK",
  banglades: "BGD", bangladesh: "BGD",
  rusya: "RUS", russia: "RUS",
  japonya: "JPN", japan: "JPN",
  "guney kore": "KOR", "south korea": "KOR", korea: "KOR",
  kanada: "CAN", canada: "CAN",
  avustralya: "AUS", australia: "AUS",
  fas: "MAR", morocco: "MAR",
  cezayir: "DZA", algeria: "DZA",
  tunus: "TUN", tunisia: "TUN",
  "suudi arabistan": "SAU", "saudi arabia": "SAU",
  "birlesik arap emirlikleri": "ARE", "united arab emirates": "ARE",
  iran: "IRN", irak: "IRQ", iraq: "IRQ",
  suriye: "SYR", syria: "SYR",
  ukrayna: "UKR", ukraine: "UKR",
  polonya: "POL", poland: "POL",
  isvec: "SWE", sweden: "SWE",
  norvec: "NOR", norway: "NOR",
  danimarka: "DNK", denmark: "DNK",
  avusturya: "AUT", austria: "AUT",
  isvicre: "CHE", switzerland: "CHE",
  belcika: "BEL", belgium: "BEL",
  portekiz: "PRT", portugal: "PRT",
  "guney afrika": "ZAF", "south africa": "ZAF",
  kenya: "KEN",
  etiyopya: "ETH", ethiopia: "ETH",
  kolombiya: "COL", colombia: "COL",
  arjantin: "ARG", argentina: "ARG",
};

/** Ülke adından ISO3 kodu; tanınmazsa null (küresel kentsel ortalamaya düşülür). */
export function countryToIso3(country: string): string | null {
  return COUNTRY_TO_ISO3[normalize(country)] ?? null;
}

/* ------------------------------------------------------------------ */
/*  WHO serisi                                                         */
/* ------------------------------------------------------------------ */

const CACHE_PREFIX = "surhatti:who-pm25:v1:";

export function bundledAirQuality(iso3: string | null): AirQualitySeries {
  const scope = iso3 && WHO_URBAN_PM25[iso3] ? iso3 : "GLOBAL";
  return {
    source: "who",
    iso3: scope === "GLOBAL" ? null : scope,
    years: [...WHO_PM25_YEARS],
    pm25: [...WHO_URBAN_PM25[scope]],
  };
}

/**
 * WHO GHO'dan ülke/küresel kentsel PM2.5 serisini çeker.
 * CORS nedeniyle doğrudan GHO yerine `/api/air-quality` proxy'si kullanılır.
 * Ağ yoksa veya seri boşsa gömülü gerçek WHO değerleri döner (demo modu güvenli).
 */
export async function fetchWhoPm25(
  iso3: string | null,
  { timeoutMs = 8000, offline = false }: { timeoutMs?: number; offline?: boolean } = {},
): Promise<AirQualitySeries> {
  const scope = iso3 ?? "GLOBAL";
  const key = `${CACHE_PREFIX}${new Date().getUTCFullYear()}:${scope}`;
  try {
    const cached = window.localStorage.getItem(key);
    if (cached) return JSON.parse(cached) as AirQualitySeries;
  } catch {
    // localStorage kapalıysa ağdan devam
  }
  if (offline) return bundledAirQuality(iso3);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/air-quality?iso3=${scope}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as AirQualitySeries;
    if (!data.years?.length || data.years.length !== data.pm25?.length) throw new Error("WHO serisi boş");
    try {
      window.localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // kota dolu / gizli mod: önbelleksiz devam
    }
    return data;
  } catch {
    return bundledAirQuality(iso3);
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/*  1453–2010 yeniden yapılandırma                                     */
/*  Düğümler: kentsel PM2.5 (µg/m³) ≈ sanayi öncesi duman → 20. yüzyıl  */
/*  kömür zirvesi → temiz hava mevzuatı sonrası düşüş. Son düğüm, WHO   */
/*  2010 kentsel değerine birebir bağlanır.                            */
/* ------------------------------------------------------------------ */

const PM25_HISTORY: Record<string, [number, number][]> = {
  TUR: [[1453, 12], [1750, 16], [1850, 26], [1900, 38], [1940, 48], [1960, 70], [1980, 88], [2000, 52], [2010, 21.39]],
  USA: [[1453, 8], [1750, 12], [1850, 30], [1900, 48], [1940, 58], [1960, 62], [1980, 35], [2000, 17], [2010, 9.45]],
  IDN: [[1453, 10], [1750, 14], [1850, 18], [1900, 22], [1940, 28], [1960, 40], [1980, 60], [2000, 45], [2010, 20.72]],
  NGA: [[1453, 9], [1750, 12], [1850, 14], [1900, 18], [1940, 22], [1960, 30], [1980, 42], [2000, 48], [2010, 44.95]],
  GLOBAL: [[1453, 10], [1750, 14], [1850, 24], [1900, 34], [1940, 44], [1960, 55], [1980, 52], [2000, 38], [2010, 36.56]],
};

export function histPm25(year: number, iso3: string | null): number {
  const knots = PM25_HISTORY[iso3 && PM25_HISTORY[iso3] ? iso3 : "GLOBAL"];
  if (year <= knots[0][0]) return knots[0][1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [y0, v0] = knots[i];
    const [y1, v1] = knots[i + 1];
    if (year <= y1) return v0 + ((year - y0) / (y1 - y0)) * (v1 - v0);
  }
  return knots[knots.length - 1][1];
}

/* ------------------------------------------------------------------ */
/*  2026–2053 senaryoları                                              */
/* ------------------------------------------------------------------ */

/**
 * SSP5-8.5 önlemsiz: fosil kilitlenmesi + iklim kaynaklı toz/duman artışı
 * nedeniyle 2053'te +%28. SurHattı + COP31: −%68, WHO 5 µg/m³ hedefine
 * yakınsama (kılavuz taban olarak korunur).
 */
export const PM25_SCENARIO = { crisis: 1.28, netZero: 0.32 } as const;
