/**
 * 81 il için KONUM PROFİLİ (nüfus, ekonomik yapı, liman, kıyı, arazi). `scripts/build_profile.py` ile üretilir; elle düzenlemeyin.
 * Savunma planı bu profile bakarak eylem seçer ve kapsamı ölçekler (bkz. src/lib/planProfile.ts).
 *
 * Kaynaklar:
 *  - Nüfus yoğunluğu: TÜİK ADNKS, il bazlı (2025). Yaklaşık nüfus = yoğunluk × alan (alan, il poligonundan; göller dahildir,
 *    TÜİK yoğunlukta göl alanını düşer: Van, Konya gibi göllü illerde nüfus birkaç % yüksek çıkabilir).
 *  - Ekonomik yapı: TÜİK Bölgesel Hesaplar, İBBS-3 (81 il), cari fiyatlarla; paylar 2023–2025 ortalaması (gayrisafi katma değer içindeki yüzde).
 *  - Liman: Denizcilik Genel Müdürlüğü, liman başkanlıkları bazında yük elleçleme (2025); başkanlık, bağlı olduğu merkez ile sayılır.
 *  - Kıyı, alan, arazi: geoBoundaries il sınırları, Natural Earth komşu ülke sınırı (kara sınırını kıyıdan ayırmak için),
 *    AWS Terrain Tiles (Terrarium, z8; ~4 km ızgarada örneklenmiş rakım).
 * Bu değerler enerji kaynağı (jeotermal, güneş, rüzgar kurulu gücü) içermez: yüklenen enerji dosyaları il bazlı değil, ülke toplamıdır.
 */
export interface ProvinceProfile {
  areaKm2: number;
  /** TÜİK ADNKS nüfus yoğunluğu (kişi/km²). */
  density: number;
  /** Yaklaşık nüfus = yoğunluk × il alanı. */
  population: number;
  /** Kıyı şeridi uzunluğu (km); iç illerde 0. */
  coastKm: number;
  terrain: { n: number; mean: number; median: number; p90: number; max: number; low: number; high: number };
  /** Gayrisafi katma değer içindeki paylar (%). */
  gva: { agri: number; industry: number; services: number; manufacturing: number; construction: number; trade: number };
  /** İlin ulusal GSYH içindeki payı (%). */
  gdpSharePct: number;
  /** Liman yük elleçleme (milyon ton) ve bunun yurt dışı / transit bölümü. */
  portMt: number;
  portIntlMt: number;
  portTransitMt: number;
  /** Liman başkanlıkları (elleçleme sırasına göre). */
  ports: string[];
}

export const PROFILE_META = {"densityYear": 2025, "gvaYears": [2023, 2024, 2025], "portYear": 2025, "terrainZoom": 8, "terrainStepDeg": 0.04, "populationTotal": 87251000.0, "portTotalMt": 553.3} as const;

export const PROVINCE_PROFILES: Record<string, ProvinceProfile> = {
 "Adana": {
  "areaKm2": 13686,
  "density": 169.6,
  "population": 2321000.0,
  "coastKm": 201,
  "terrain": {
   "n": 870,
   "mean": 674,
   "median": 398,
   "p90": 1607,
   "max": 2840,
   "low": 41.5,
   "high": 15.1
  },
  "gva": {
   "agri": 9.4,
   "industry": 31.2,
   "services": 59.5,
   "manufacturing": 19.8,
   "construction": 6.6,
   "trade": 28.9
  },
  "gdpSharePct": 1.98,
  "portMt": 51.37,
  "portIntlMt": 19.6,
  "portTransitMt": 29.07,
  "ports": [
   "Ceyhan"
  ]
 },
 "Adıyaman": {
  "areaKm2": 7431,
  "density": 82.7,
  "population": 615000.0,
  "coastKm": 0,
  "terrain": {
   "n": 482,
   "mean": 934,
   "median": 802,
   "p90": 1531,
   "max": 2420,
   "low": 0.0,
   "high": 11.0
  },
  "gva": {
   "agri": 11.5,
   "industry": 39.1,
   "services": 49.4,
   "manufacturing": 11.7,
   "construction": 22.2,
   "trade": 14.5
  },
  "gdpSharePct": 0.42,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Afyonkarahisar": {
  "areaKm2": 13975,
  "density": 54.7,
  "population": 765000.0,
  "coastKm": 0,
  "terrain": {
   "n": 904,
   "mean": 1191,
   "median": 1143,
   "p90": 1515,
   "max": 2444,
   "low": 0.0,
   "high": 10.6
  },
  "gva": {
   "agri": 22.9,
   "industry": 25.6,
   "services": 51.6,
   "manufacturing": 16.3,
   "construction": 6.4,
   "trade": 20.9
  },
  "gdpSharePct": 0.58,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Aksaray": {
  "areaKm2": 7819,
  "density": 61.1,
  "population": 478000.0,
  "coastKm": 0,
  "terrain": {
   "n": 502,
   "mean": 1098,
   "median": 1031,
   "p90": 1317,
   "max": 2573,
   "low": 0.0,
   "high": 3.8
  },
  "gva": {
   "agri": 23.7,
   "industry": 27.5,
   "services": 48.8,
   "manufacturing": 20.1,
   "construction": 5.7,
   "trade": 24.3
  },
  "gdpSharePct": 0.41,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Amasya": {
  "areaKm2": 5625,
  "density": 60.6,
  "population": 341000.0,
  "coastKm": 0,
  "terrain": {
   "n": 372,
   "mean": 882,
   "median": 849,
   "p90": 1341,
   "max": 2018,
   "low": 0.0,
   "high": 5.9
  },
  "gva": {
   "agri": 19.9,
   "industry": 20.4,
   "services": 59.8,
   "manufacturing": 13.0,
   "construction": 3.9,
   "trade": 18.9
  },
  "gdpSharePct": 0.26,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Ankara": {
  "areaKm2": 25622,
  "density": 237.9,
  "population": 6096000.0,
  "coastKm": 0,
  "terrain": {
   "n": 1689,
   "mean": 1044,
   "median": 1019,
   "p90": 1371,
   "max": 1905,
   "low": 0.0,
   "high": 5.6
  },
  "gva": {
   "agri": 1.6,
   "industry": 25.6,
   "services": 72.8,
   "manufacturing": 15.6,
   "construction": 6.5,
   "trade": 20.7
  },
  "gdpSharePct": 10.04,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Antalya": {
  "areaKm2": 20322,
  "density": 135.2,
  "population": 2748000.0,
  "coastKm": 653,
  "terrain": {
   "n": 1285,
   "mean": 971,
   "median": 968,
   "p90": 1881,
   "max": 2723,
   "low": 17.6,
   "high": 24.7
  },
  "gva": {
   "agri": 8.9,
   "industry": 16.1,
   "services": 75.1,
   "manufacturing": 7.4,
   "construction": 6.3,
   "trade": 42.1
  },
  "gdpSharePct": 3.45,
  "portMt": 7.02,
  "portIntlMt": 3.48,
  "portTransitMt": 0.0,
  "ports": [
   "Antalya",
   "Alanya"
  ]
 },
 "Ardahan": {
  "areaKm2": 4929,
  "density": 18.6,
  "population": 92000.0,
  "coastKm": 0,
  "terrain": {
   "n": 332,
   "mean": 2143,
   "median": 2100,
   "p90": 2526,
   "max": 2917,
   "low": 0.0,
   "high": 99.1
  },
  "gva": {
   "agri": 32.9,
   "industry": 12.3,
   "services": 54.8,
   "manufacturing": 1.2,
   "construction": 4.6,
   "trade": 12.3
  },
  "gdpSharePct": 0.08,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Artvin": {
  "areaKm2": 7359,
  "density": 23.3,
  "population": 172000.0,
  "coastKm": 41,
  "terrain": {
   "n": 493,
   "mean": 1625,
   "median": 1618,
   "p90": 2541,
   "max": 3527,
   "low": 1.4,
   "high": 57.0
  },
  "gva": {
   "agri": 16.4,
   "industry": 22.4,
   "services": 61.2,
   "manufacturing": 10.0,
   "construction": 6.4,
   "trade": 20.1
  },
  "gdpSharePct": 0.15,
  "portMt": 0.39,
  "portIntlMt": 0.05,
  "portTransitMt": 0.0,
  "ports": [
   "Hopa"
  ]
 },
 "Aydın": {
  "areaKm2": 8086,
  "density": 145.8,
  "population": 1179000.0,
  "coastKm": 292,
  "terrain": {
   "n": 512,
   "mean": 439,
   "median": 356,
   "p90": 1025,
   "max": 1721,
   "low": 37.1,
   "high": 1.4
  },
  "gva": {
   "agri": 16.9,
   "industry": 25.4,
   "services": 57.7,
   "manufacturing": 14.2,
   "construction": 6.8,
   "trade": 23.1
  },
  "gdpSharePct": 1.02,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Ağrı": {
  "areaKm2": 11321,
  "density": 43.6,
  "population": 494000.0,
  "coastKm": 0,
  "terrain": {
   "n": 736,
   "mean": 2072,
   "median": 1996,
   "p90": 2628,
   "max": 3419,
   "low": 0.0,
   "high": 98.8
  },
  "gva": {
   "agri": 23.0,
   "industry": 11.0,
   "services": 65.9,
   "manufacturing": 4.0,
   "construction": 5.5,
   "trade": 16.2
  },
  "gdpSharePct": 0.22,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Balıkesir": {
  "areaKm2": 14557,
  "density": 90.8,
  "population": 1322000.0,
  "coastKm": 675,
  "terrain": {
   "n": 957,
   "mean": 433,
   "median": 375,
   "p90": 884,
   "max": 1581,
   "low": 27.6,
   "high": 0.4
  },
  "gva": {
   "agri": 11.8,
   "industry": 33.7,
   "services": 54.4,
   "manufacturing": 21.8,
   "construction": 4.7,
   "trade": 22.2
  },
  "gdpSharePct": 1.32,
  "portMt": 9.11,
  "portIntlMt": 6.06,
  "portTransitMt": 0.07,
  "ports": [
   "Bandıma",
   "Marmara Adası",
   "Erdek",
   "Ayvalık"
  ]
 },
 "Bartın": {
  "areaKm2": 2379,
  "density": 90.8,
  "population": 216000.0,
  "coastKm": 108,
  "terrain": {
   "n": 164,
   "mean": 478,
   "median": 405,
   "p90": 1035,
   "max": 1495,
   "low": 26.2,
   "high": 0.0
  },
  "gva": {
   "agri": 11.9,
   "industry": 29.2,
   "services": 58.8,
   "manufacturing": 20.6,
   "construction": 6.7,
   "trade": 18.7
  },
  "gdpSharePct": 0.15,
  "portMt": 1.59,
  "portIntlMt": 1.56,
  "portTransitMt": 0.0,
  "ports": [
   "Bartın"
  ]
 },
 "Batman": {
  "areaKm2": 4564,
  "density": 147.5,
  "population": 673000.0,
  "coastKm": 0,
  "terrain": {
   "n": 294,
   "mean": 939,
   "median": 856,
   "p90": 1411,
   "max": 2610,
   "low": 0.0,
   "high": 9.5
  },
  "gva": {
   "agri": 8.6,
   "industry": 33.9,
   "services": 57.5,
   "manufacturing": 17.7,
   "construction": 5.9,
   "trade": 16.4
  },
  "gdpSharePct": 0.35,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Bayburt": {
  "areaKm2": 3591,
  "density": 22.4,
  "population": 80000.0,
  "coastKm": 0,
  "terrain": {
   "n": 239,
   "mean": 1951,
   "median": 1898,
   "p90": 2402,
   "max": 3204,
   "low": 0.0,
   "high": 98.7
  },
  "gva": {
   "agri": 25.9,
   "industry": 9.1,
   "services": 65.0,
   "manufacturing": 1.8,
   "construction": 4.9,
   "trade": 8.9
  },
  "gdpSharePct": 0.06,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Bilecik": {
  "areaKm2": 4153,
  "density": 54.2,
  "population": 225000.0,
  "coastKm": 0,
  "terrain": {
   "n": 272,
   "mean": 723,
   "median": 755,
   "p90": 1133,
   "max": 1665,
   "low": 5.9,
   "high": 0.7
  },
  "gva": {
   "agri": 8.4,
   "industry": 50.6,
   "services": 41.0,
   "manufacturing": 37.7,
   "construction": 7.2,
   "trade": 15.1
  },
  "gdpSharePct": 0.28,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Bingöl": {
  "areaKm2": 8251,
  "density": 35.1,
  "population": 290000.0,
  "coastKm": 0,
  "terrain": {
   "n": 541,
   "mean": 1738,
   "median": 1756,
   "p90": 2264,
   "max": 2828,
   "low": 0.0,
   "high": 69.5
  },
  "gva": {
   "agri": 12.7,
   "industry": 20.4,
   "services": 66.9,
   "manufacturing": 5.4,
   "construction": 8.6,
   "trade": 10.6
  },
  "gdpSharePct": 0.18,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Bitlis": {
  "areaKm2": 8346,
  "density": 55.2,
  "population": 461000.0,
  "coastKm": 0,
  "terrain": {
   "n": 535,
   "mean": 1825,
   "median": 1768,
   "p90": 2263,
   "max": 3616,
   "low": 0.0,
   "high": 88.6
  },
  "gva": {
   "agri": 20.9,
   "industry": 13.7,
   "services": 65.4,
   "manufacturing": 4.5,
   "construction": 6.9,
   "trade": 13.6
  },
  "gdpSharePct": 0.19,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Bolu": {
  "areaKm2": 8198,
  "density": 39.7,
  "population": 325000.0,
  "coastKm": 0,
  "terrain": {
   "n": 547,
   "mean": 1175,
   "median": 1168,
   "p90": 1591,
   "max": 2251,
   "low": 0.0,
   "high": 16.8
  },
  "gva": {
   "agri": 10.0,
   "industry": 37.6,
   "services": 52.4,
   "manufacturing": 31.4,
   "construction": 4.1,
   "trade": 23.8
  },
  "gdpSharePct": 0.41,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Burdur": {
  "areaKm2": 7330,
  "density": 40.4,
  "population": 296000.0,
  "coastKm": 0,
  "terrain": {
   "n": 471,
   "mean": 1178,
   "median": 1177,
   "p90": 1578,
   "max": 2088,
   "low": 0.0,
   "high": 14.6
  },
  "gva": {
   "agri": 21.4,
   "industry": 24.6,
   "services": 54.0,
   "manufacturing": 16.4,
   "construction": 3.0,
   "trade": 18.3
  },
  "gdpSharePct": 0.25,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Bursa": {
  "areaKm2": 10791,
  "density": 314.3,
  "population": 3391000.0,
  "coastKm": 152,
  "terrain": {
   "n": 712,
   "mean": 499,
   "median": 428,
   "p90": 1044,
   "max": 2403,
   "low": 29.6,
   "high": 2.4
  },
  "gva": {
   "agri": 4.9,
   "industry": 44.1,
   "services": 51.1,
   "manufacturing": 37.1,
   "construction": 4.6,
   "trade": 26.1
  },
  "gdpSharePct": 3.81,
  "portMt": 17.79,
  "portIntlMt": 13.93,
  "portTransitMt": 1.69,
  "ports": [
   "Gemlik",
   "Mudanya"
  ]
 },
 "Denizli": {
  "areaKm2": 11943,
  "density": 88.2,
  "population": 1053000.0,
  "coastKm": 0,
  "terrain": {
   "n": 763,
   "mean": 983,
   "median": 936,
   "p90": 1428,
   "max": 2338,
   "low": 2.2,
   "high": 7.6
  },
  "gva": {
   "agri": 11.7,
   "industry": 33.7,
   "services": 54.6,
   "manufacturing": 25.8,
   "construction": 3.5,
   "trade": 23.3
  },
  "gdpSharePct": 1.0,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Diyarbakır": {
  "areaKm2": 15147,
  "density": 123.7,
  "population": 1873000.0,
  "coastKm": 0,
  "terrain": {
   "n": 976,
   "mean": 899,
   "median": 826,
   "p90": 1252,
   "max": 2621,
   "low": 0.0,
   "high": 4.9
  },
  "gva": {
   "agri": 13.5,
   "industry": 21.0,
   "services": 65.5,
   "manufacturing": 6.1,
   "construction": 10.9,
   "trade": 17.6
  },
  "gdpSharePct": 1.0,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Düzce": {
  "areaKm2": 2607,
  "density": 168.0,
  "population": 438000.0,
  "coastKm": 30,
  "terrain": {
   "n": 177,
   "mean": 625,
   "median": 566,
   "p90": 1245,
   "max": 1650,
   "low": 20.3,
   "high": 2.3
  },
  "gva": {
   "agri": 6.6,
   "industry": 40.5,
   "services": 52.9,
   "manufacturing": 32.9,
   "construction": 5.7,
   "trade": 25.8
  },
  "gdpSharePct": 0.42,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Edirne": {
  "areaKm2": 6213,
  "density": 69.2,
  "population": 430000.0,
  "coastKm": 81,
  "terrain": {
   "n": 422,
   "mean": 103,
   "median": 84,
   "p90": 232,
   "max": 461,
   "low": 87.0,
   "high": 0.0
  },
  "gva": {
   "agri": 17.5,
   "industry": 20.9,
   "services": 61.6,
   "manufacturing": 12.5,
   "construction": 4.2,
   "trade": 24.6
  },
  "gdpSharePct": 0.4,
  "portMt": 1.26,
  "portIntlMt": 1.25,
  "portTransitMt": 0.0,
  "ports": [
   "Enez"
  ]
 },
 "Elazığ": {
  "areaKm2": 9161,
  "density": 68.9,
  "population": 631000.0,
  "coastKm": 0,
  "terrain": {
   "n": 590,
   "mean": 1219,
   "median": 1196,
   "p90": 1611,
   "max": 2158,
   "low": 0.0,
   "high": 16.8
  },
  "gva": {
   "agri": 12.0,
   "industry": 27.5,
   "services": 60.5,
   "manufacturing": 12.3,
   "construction": 11.0,
   "trade": 17.4
  },
  "gdpSharePct": 0.47,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Erzincan": {
  "areaKm2": 11690,
  "density": 20.7,
  "population": 241000.0,
  "coastKm": 0,
  "terrain": {
   "n": 774,
   "mean": 1822,
   "median": 1748,
   "p90": 2484,
   "max": 3375,
   "low": 0.0,
   "high": 74.3
  },
  "gva": {
   "agri": 13.9,
   "industry": 26.3,
   "services": 59.8,
   "manufacturing": 5.8,
   "construction": 5.3,
   "trade": 17.1
  },
  "gdpSharePct": 0.23,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Erzurum": {
  "areaKm2": 24946,
  "density": 29.5,
  "population": 736000.0,
  "coastKm": 0,
  "terrain": {
   "n": 1644,
   "mean": 2080,
   "median": 2079,
   "p90": 2554,
   "max": 3349,
   "low": 0.0,
   "high": 95.0
  },
  "gva": {
   "agri": 17.1,
   "industry": 15.9,
   "services": 67.0,
   "manufacturing": 4.6,
   "construction": 6.9,
   "trade": 16.4
  },
  "gdpSharePct": 0.53,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Eskişehir": {
  "areaKm2": 13964,
  "density": 66.5,
  "population": 928000.0,
  "coastKm": 0,
  "terrain": {
   "n": 913,
   "mean": 978,
   "median": 941,
   "p90": 1254,
   "max": 1720,
   "low": 0.0,
   "high": 1.4
  },
  "gva": {
   "agri": 7.1,
   "industry": 43.4,
   "services": 49.5,
   "manufacturing": 34.3,
   "construction": 3.9,
   "trade": 19.5
  },
  "gdpSharePct": 1.1,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Gaziantep": {
  "areaKm2": 6793,
  "density": 329.2,
  "population": 2236000.0,
  "coastKm": 0,
  "terrain": {
   "n": 426,
   "mean": 717,
   "median": 696,
   "p90": 976,
   "max": 1542,
   "low": 0.0,
   "high": 0.2
  },
  "gva": {
   "agri": 7.2,
   "industry": 44.7,
   "services": 48.1,
   "manufacturing": 34.4,
   "construction": 7.9,
   "trade": 21.7
  },
  "gdpSharePct": 1.82,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Giresun": {
  "areaKm2": 6960,
  "density": 65.5,
  "population": 456000.0,
  "coastKm": 149,
  "terrain": {
   "n": 467,
   "mean": 1319,
   "median": 1437,
   "p90": 2108,
   "max": 2812,
   "low": 4.5,
   "high": 46.5
  },
  "gva": {
   "agri": 12.3,
   "industry": 25.9,
   "services": 61.8,
   "manufacturing": 17.9,
   "construction": 4.2,
   "trade": 17.4
  },
  "gdpSharePct": 0.31,
  "portMt": 1.9,
  "portIntlMt": 1.16,
  "portTransitMt": 0.0,
  "ports": [
   "Giresun",
   "Tirebolu"
  ]
 },
 "Gümüşhane": {
  "areaKm2": 6676,
  "density": 20.9,
  "population": 139000.0,
  "coastKm": 0,
  "terrain": {
   "n": 442,
   "mean": 1844,
   "median": 1827,
   "p90": 2330,
   "max": 2883,
   "low": 0.0,
   "high": 81.4
  },
  "gva": {
   "agri": 16.2,
   "industry": 16.6,
   "services": 67.2,
   "manufacturing": 4.7,
   "construction": 4.2,
   "trade": 13.2
  },
  "gdpSharePct": 0.09,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Hakkâri": {
  "areaKm2": 7057,
  "density": 39.2,
  "population": 277000.0,
  "coastKm": 0,
  "terrain": {
   "n": 442,
   "mean": 2126,
   "median": 2106,
   "p90": 2856,
   "max": 3661,
   "low": 0.0,
   "high": 87.1
  },
  "gva": {
   "agri": 8.1,
   "industry": 8.7,
   "services": 83.2,
   "manufacturing": 1.0,
   "construction": 4.7,
   "trade": 8.0
  },
  "gdpSharePct": 0.19,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Hatay": {
  "areaKm2": 5536,
  "density": 283.5,
  "population": 1569000.0,
  "coastKm": 199,
  "terrain": {
   "n": 346,
   "mean": 454,
   "median": 298,
   "p90": 1152,
   "max": 1776,
   "low": 41.3,
   "high": 2.3
  },
  "gva": {
   "agri": 7.3,
   "industry": 37.2,
   "services": 55.5,
   "manufacturing": 14.9,
   "construction": 18.7,
   "trade": 26.4
  },
  "gdpSharePct": 1.43,
  "portMt": 70.91,
  "portIntlMt": 61.49,
  "portTransitMt": 4.4,
  "ports": [
   "İskenderun"
  ]
 },
 "Isparta": {
  "areaKm2": 8673,
  "density": 54.6,
  "population": 474000.0,
  "coastKm": 0,
  "terrain": {
   "n": 558,
   "mean": 1308,
   "median": 1252,
   "p90": 1835,
   "max": 2563,
   "low": 0.0,
   "high": 24.6
  },
  "gva": {
   "agri": 19.5,
   "industry": 19.1,
   "services": 61.3,
   "manufacturing": 11.9,
   "construction": 3.8,
   "trade": 18.6
  },
  "gdpSharePct": 0.4,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Iğdır": {
  "areaKm2": 3576,
  "density": 56.8,
  "population": 203000.0,
  "coastKm": 0,
  "terrain": {
   "n": 232,
   "mean": 1506,
   "median": 1283,
   "p90": 2485,
   "max": 4168,
   "low": 0.0,
   "high": 42.7
  },
  "gva": {
   "agri": 23.2,
   "industry": 9.9,
   "services": 67.0,
   "manufacturing": 1.9,
   "construction": 5.3,
   "trade": 22.1
  },
  "gdpSharePct": 0.13,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kahramanmaraş": {
  "areaKm2": 14263,
  "density": 80.5,
  "population": 1148000.0,
  "coastKm": 0,
  "terrain": {
   "n": 925,
   "mean": 1320,
   "median": 1337,
   "p90": 1930,
   "max": 2858,
   "low": 0.5,
   "high": 36.4
  },
  "gva": {
   "agri": 10.2,
   "industry": 46.4,
   "services": 43.4,
   "manufacturing": 20.6,
   "construction": 17.8,
   "trade": 14.0
  },
  "gdpSharePct": 0.93,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Karabük": {
  "areaKm2": 4178,
  "density": 62.1,
  "population": 259000.0,
  "coastKm": 0,
  "terrain": {
   "n": 284,
   "mean": 907,
   "median": 948,
   "p90": 1344,
   "max": 1691,
   "low": 0.7,
   "high": 3.5
  },
  "gva": {
   "agri": 7.8,
   "industry": 35.1,
   "services": 57.1,
   "manufacturing": 25.4,
   "construction": 5.0,
   "trade": 19.0
  },
  "gdpSharePct": 0.22,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Karaman": {
  "areaKm2": 8528,
  "density": 30.3,
  "population": 258000.0,
  "coastKm": 0,
  "terrain": {
   "n": 537,
   "mean": 1380,
   "median": 1308,
   "p90": 1900,
   "max": 3044,
   "low": 0.0,
   "high": 34.1
  },
  "gva": {
   "agri": 33.9,
   "industry": 27.8,
   "services": 38.3,
   "manufacturing": 19.8,
   "construction": 4.1,
   "trade": 10.9
  },
  "gdpSharePct": 0.28,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kars": {
  "areaKm2": 10268,
  "density": 26.4,
  "population": 271000.0,
  "coastKm": 0,
  "terrain": {
   "n": 683,
   "mean": 1976,
   "median": 1961,
   "p90": 2433,
   "max": 3105,
   "low": 0.0,
   "high": 91.8
  },
  "gva": {
   "agri": 32.2,
   "industry": 9.0,
   "services": 58.9,
   "manufacturing": 3.1,
   "construction": 4.0,
   "trade": 11.2
  },
  "gdpSharePct": 0.18,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kastamonu": {
  "areaKm2": 13124,
  "density": 28.9,
  "population": 379000.0,
  "coastKm": 165,
  "terrain": {
   "n": 883,
   "mean": 1029,
   "median": 1058,
   "p90": 1460,
   "max": 2229,
   "low": 2.0,
   "high": 8.3
  },
  "gva": {
   "agri": 18.9,
   "industry": 26.3,
   "services": 54.9,
   "manufacturing": 14.3,
   "construction": 6.7,
   "trade": 16.7
  },
  "gdpSharePct": 0.35,
  "portMt": 0.32,
  "portIntlMt": 0.14,
  "portTransitMt": 0.0,
  "ports": [
   "İnebolu"
  ]
 },
 "Kayseri": {
  "areaKm2": 17181,
  "density": 85.3,
  "population": 1465000.0,
  "coastKm": 0,
  "terrain": {
   "n": 1106,
   "mean": 1566,
   "median": 1530,
   "p90": 2014,
   "max": 3456,
   "low": 0.0,
   "high": 53.6
  },
  "gva": {
   "agri": 8.1,
   "industry": 36.6,
   "services": 55.2,
   "manufacturing": 25.2,
   "construction": 5.3,
   "trade": 22.7
  },
  "gdpSharePct": 1.4,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kilis": {
  "areaKm2": 1394,
  "density": 111.9,
  "population": 156000.0,
  "coastKm": 0,
  "terrain": {
   "n": 88,
   "mean": 656,
   "median": 648,
   "p90": 803,
   "max": 992,
   "low": 0.0,
   "high": 0.0
  },
  "gva": {
   "agri": 18.6,
   "industry": 29.9,
   "services": 51.6,
   "manufacturing": 18.1,
   "construction": 9.0,
   "trade": 12.2
  },
  "gdpSharePct": 0.12,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kocaeli": {
  "areaKm2": 3421,
  "density": 632.5,
  "population": 2164000.0,
  "coastKm": 216,
  "terrain": {
   "n": 233,
   "mean": 274,
   "median": 215,
   "p90": 549,
   "max": 1334,
   "low": 45.9,
   "high": 0.0
  },
  "gva": {
   "agri": 0.7,
   "industry": 48.5,
   "services": 50.7,
   "manufacturing": 41.7,
   "construction": 4.2,
   "trade": 29.1
  },
  "gdpSharePct": 3.89,
  "portMt": 83.94,
  "portIntlMt": 69.35,
  "portTransitMt": 2.84,
  "ports": [
   "Kocaeli"
  ]
 },
 "Konya": {
  "areaKm2": 40796,
  "density": 59.2,
  "population": 2415000.0,
  "coastKm": 0,
  "terrain": {
   "n": 2620,
   "mean": 1184,
   "median": 1078,
   "p90": 1586,
   "max": 2982,
   "low": 0.0,
   "high": 12.6
  },
  "gva": {
   "agri": 17.6,
   "industry": 31.1,
   "services": 51.3,
   "manufacturing": 23.3,
   "construction": 4.4,
   "trade": 21.6
  },
  "gdpSharePct": 2.14,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kütahya": {
  "areaKm2": 11798,
  "density": 48.7,
  "population": 575000.0,
  "coastKm": 0,
  "terrain": {
   "n": 768,
   "mean": 1105,
   "median": 1100,
   "p90": 1379,
   "max": 2282,
   "low": 0.0,
   "high": 3.5
  },
  "gva": {
   "agri": 10.9,
   "industry": 40.2,
   "services": 48.8,
   "manufacturing": 25.2,
   "construction": 5.4,
   "trade": 16.7
  },
  "gdpSharePct": 0.52,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kırklareli": {
  "areaKm2": 6363,
  "density": 59.3,
  "population": 377000.0,
  "coastKm": 66,
  "terrain": {
   "n": 434,
   "mean": 253,
   "median": 201,
   "p90": 514,
   "max": 824,
   "low": 49.5,
   "high": 0.0
  },
  "gva": {
   "agri": 9.6,
   "industry": 45.4,
   "services": 45.0,
   "manufacturing": 31.1,
   "construction": 7.5,
   "trade": 19.4
  },
  "gdpSharePct": 0.45,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kırıkkale": {
  "areaKm2": 4766,
  "density": 59.9,
  "population": 285000.0,
  "coastKm": 0,
  "terrain": {
   "n": 310,
   "mean": 956,
   "median": 950,
   "p90": 1198,
   "max": 1502,
   "low": 0.0,
   "high": 0.3
  },
  "gva": {
   "agri": 6.9,
   "industry": 48.3,
   "services": 44.8,
   "manufacturing": 36.1,
   "construction": 8.0,
   "trade": 14.0
  },
  "gdpSharePct": 0.29,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Kırşehir": {
  "areaKm2": 6573,
  "density": 37.9,
  "population": 249000.0,
  "coastKm": 0,
  "terrain": {
   "n": 433,
   "mean": 1109,
   "median": 1123,
   "p90": 1313,
   "max": 1580,
   "low": 0.0,
   "high": 1.8
  },
  "gva": {
   "agri": 21.2,
   "industry": 26.7,
   "services": 52.1,
   "manufacturing": 19.5,
   "construction": 3.3,
   "trade": 15.9
  },
  "gdpSharePct": 0.2,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Malatya": {
  "areaKm2": 12288,
  "density": 62.8,
  "population": 772000.0,
  "coastKm": 0,
  "terrain": {
   "n": 797,
   "mean": 1400,
   "median": 1416,
   "p90": 1893,
   "max": 2527,
   "low": 0.0,
   "high": 40.5
  },
  "gva": {
   "agri": 9.6,
   "industry": 35.8,
   "services": 54.7,
   "manufacturing": 13.9,
   "construction": 19.4,
   "trade": 15.2
  },
  "gdpSharePct": 0.64,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Manisa": {
  "areaKm2": 13228,
  "density": 111.1,
  "population": 1470000.0,
  "coastKm": 0,
  "terrain": {
   "n": 858,
   "mean": 492,
   "median": 472,
   "p90": 939,
   "max": 2044,
   "low": 24.2,
   "high": 0.3
  },
  "gva": {
   "agri": 14.4,
   "industry": 45.2,
   "services": 40.3,
   "manufacturing": 33.5,
   "construction": 3.8,
   "trade": 17.0
  },
  "gdpSharePct": 1.54,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Mardin": {
  "areaKm2": 8607,
  "density": 103.0,
  "population": 887000.0,
  "coastKm": 0,
  "terrain": {
   "n": 547,
   "mean": 804,
   "median": 878,
   "p90": 1080,
   "max": 1345,
   "low": 0.0,
   "high": 0.0
  },
  "gva": {
   "agri": 12.8,
   "industry": 18.8,
   "services": 68.4,
   "manufacturing": 12.8,
   "construction": 3.8,
   "trade": 32.1
  },
  "gdpSharePct": 0.54,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Mersin": {
  "areaKm2": 16146,
  "density": 122.3,
  "population": 1975000.0,
  "coastKm": 424,
  "terrain": {
   "n": 1020,
   "mean": 1039,
   "median": 1032,
   "p90": 1955,
   "max": 3390,
   "low": 14.8,
   "high": 29.3
  },
  "gva": {
   "agri": 12.2,
   "industry": 27.4,
   "services": 60.4,
   "manufacturing": 11.1,
   "construction": 14.4,
   "trade": 35.1
  },
  "gdpSharePct": 2.09,
  "portMt": 46.76,
  "portIntlMt": 44.5,
  "portTransitMt": 0.21,
  "ports": [
   "Mersin",
   "Taşucu"
  ]
 },
 "Muğla": {
  "areaKm2": 12560,
  "density": 88.6,
  "population": 1112000.0,
  "coastKm": 1840,
  "terrain": {
   "n": 798,
   "mean": 608,
   "median": 504,
   "p90": 1349,
   "max": 2736,
   "low": 27.2,
   "high": 6.6
  },
  "gva": {
   "agri": 10.8,
   "industry": 18.8,
   "services": 70.4,
   "manufacturing": 6.9,
   "construction": 8.2,
   "trade": 38.1
  },
  "gdpSharePct": 1.28,
  "portMt": 6.22,
  "portIntlMt": 6.12,
  "portTransitMt": 0.0,
  "ports": [
   "Güllük",
   "Göcek",
   "Marmaris"
  ]
 },
 "Muş": {
  "areaKm2": 8796,
  "density": 45.1,
  "population": 397000.0,
  "coastKm": 0,
  "terrain": {
   "n": 573,
   "mean": 1701,
   "median": 1644,
   "p90": 2110,
   "max": 2956,
   "low": 0.0,
   "high": 72.3
  },
  "gva": {
   "agri": 25.4,
   "industry": 13.5,
   "services": 61.1,
   "manufacturing": 4.7,
   "construction": 6.6,
   "trade": 17.5
  },
  "gdpSharePct": 0.2,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Nevşehir": {
  "areaKm2": 5472,
  "density": 58.1,
  "population": 318000.0,
  "coastKm": 0,
  "terrain": {
   "n": 350,
   "mean": 1213,
   "median": 1178,
   "p90": 1478,
   "max": 1844,
   "low": 0.0,
   "high": 8.3
  },
  "gva": {
   "agri": 19.2,
   "industry": 16.3,
   "services": 64.5,
   "manufacturing": 9.9,
   "construction": 3.7,
   "trade": 26.6
  },
  "gdpSharePct": 0.27,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Niğde": {
  "areaKm2": 7278,
  "density": 52.3,
  "population": 381000.0,
  "coastKm": 0,
  "terrain": {
   "n": 468,
   "mean": 1623,
   "median": 1499,
   "p90": 2232,
   "max": 3386,
   "low": 0.0,
   "high": 49.8
  },
  "gva": {
   "agri": 26.0,
   "industry": 23.6,
   "services": 50.4,
   "manufacturing": 14.4,
   "construction": 3.4,
   "trade": 16.2
  },
  "gdpSharePct": 0.3,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Ordu": {
  "areaKm2": 5778,
  "density": 130.5,
  "population": 754000.0,
  "coastKm": 151,
  "terrain": {
   "n": 384,
   "mean": 874,
   "median": 826,
   "p90": 1581,
   "max": 2254,
   "low": 8.9,
   "high": 13.8
  },
  "gva": {
   "agri": 12.4,
   "industry": 23.3,
   "services": 64.3,
   "manufacturing": 14.1,
   "construction": 5.2,
   "trade": 20.9
  },
  "gdpSharePct": 0.51,
  "portMt": 1.52,
  "portIntlMt": 0.92,
  "portTransitMt": 0.0,
  "ports": [
   "Ünye",
   "Fatsa"
  ]
 },
 "Osmaniye": {
  "areaKm2": 3348,
  "density": 170.1,
  "population": 570000.0,
  "coastKm": 0,
  "terrain": {
   "n": 213,
   "mean": 558,
   "median": 346,
   "p90": 1352,
   "max": 2013,
   "low": 31.5,
   "high": 7.5
  },
  "gva": {
   "agri": 9.5,
   "industry": 39.2,
   "services": 51.3,
   "manufacturing": 25.0,
   "construction": 7.9,
   "trade": 16.0
  },
  "gdpSharePct": 0.4,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Rize": {
  "areaKm2": 3832,
  "density": 88.1,
  "population": 338000.0,
  "coastKm": 137,
  "terrain": {
   "n": 259,
   "mean": 1473,
   "median": 1338,
   "p90": 2821,
   "max": 3301,
   "low": 8.5,
   "high": 45.9
  },
  "gva": {
   "agri": 12.5,
   "industry": 26.2,
   "services": 61.2,
   "manufacturing": 12.5,
   "construction": 9.3,
   "trade": 21.5
  },
  "gdpSharePct": 0.28,
  "portMt": 0.73,
  "portIntlMt": 0.24,
  "portTransitMt": 0.0,
  "ports": [
   "Rize"
  ]
 },
 "Sakarya": {
  "areaKm2": 4815,
  "density": 234.2,
  "population": 1128000.0,
  "coastKm": 56,
  "terrain": {
   "n": 326,
   "mean": 356,
   "median": 160,
   "p90": 931,
   "max": 1544,
   "low": 53.7,
   "high": 0.3
  },
  "gva": {
   "agri": 5.4,
   "industry": 45.9,
   "services": 48.7,
   "manufacturing": 38.4,
   "construction": 4.7,
   "trade": 23.8
  },
  "gdpSharePct": 1.19,
  "portMt": 1.72,
  "portIntlMt": 1.67,
  "portTransitMt": 0.0,
  "ports": [
   "Karasu"
  ]
 },
 "Samsun": {
  "areaKm2": 9636,
  "density": 146.3,
  "population": 1410000.0,
  "coastKm": 264,
  "terrain": {
   "n": 651,
   "mean": 534,
   "median": 559,
   "p90": 1011,
   "max": 1857,
   "low": 27.0,
   "high": 0.9
  },
  "gva": {
   "agri": 10.3,
   "industry": 22.4,
   "services": 67.3,
   "manufacturing": 14.1,
   "construction": 4.6,
   "trade": 28.9
  },
  "gdpSharePct": 1.16,
  "portMt": 12.83,
  "portIntlMt": 11.32,
  "portTransitMt": 0.0,
  "ports": [
   "Samsun"
  ]
 },
 "Siirt": {
  "areaKm2": 5518,
  "density": 59.0,
  "population": 326000.0,
  "coastKm": 0,
  "terrain": {
   "n": 358,
   "mean": 1257,
   "median": 1144,
   "p90": 1922,
   "max": 2776,
   "low": 0.0,
   "high": 33.2
  },
  "gva": {
   "agri": 20.5,
   "industry": 19.6,
   "services": 59.9,
   "manufacturing": 8.6,
   "construction": 6.6,
   "trade": 13.4
  },
  "gdpSharePct": 0.2,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Sinop": {
  "areaKm2": 5622,
  "density": 40.0,
  "population": 225000.0,
  "coastKm": 206,
  "terrain": {
   "n": 385,
   "mean": 686,
   "median": 654,
   "p90": 1177,
   "max": 1634,
   "low": 12.5,
   "high": 0.5
  },
  "gva": {
   "agri": 20.2,
   "industry": 19.4,
   "services": 60.4,
   "manufacturing": 11.1,
   "construction": 5.7,
   "trade": 17.5
  },
  "gdpSharePct": 0.16,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Sivas": {
  "areaKm2": 28569,
  "density": 22.3,
  "population": 638000.0,
  "coastKm": 0,
  "terrain": {
   "n": 1876,
   "mean": 1597,
   "median": 1583,
   "p90": 1930,
   "max": 2867,
   "low": 0.0,
   "high": 64.1
  },
  "gva": {
   "agri": 16.6,
   "industry": 26.9,
   "services": 56.5,
   "manufacturing": 10.4,
   "construction": 6.0,
   "trade": 17.0
  },
  "gdpSharePct": 0.5,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Tekirdağ": {
  "areaKm2": 6192,
  "density": 194.3,
  "population": 1203000.0,
  "coastKm": 153,
  "terrain": {
   "n": 417,
   "mean": 161,
   "median": 145,
   "p90": 261,
   "max": 752,
   "low": 75.3,
   "high": 0.0
  },
  "gva": {
   "agri": 3.4,
   "industry": 55.5,
   "services": 41.2,
   "manufacturing": 47.8,
   "construction": 4.2,
   "trade": 19.7
  },
  "gdpSharePct": 1.63,
  "portMt": 50.61,
  "portIntlMt": 25.44,
  "portTransitMt": 17.46,
  "ports": [
   "Tekirdağ"
  ]
 },
 "Tokat": {
  "areaKm2": 10036,
  "density": 60.6,
  "population": 609000.0,
  "coastKm": 0,
  "terrain": {
   "n": 668,
   "mean": 1085,
   "median": 1130,
   "p90": 1495,
   "max": 2062,
   "low": 0.6,
   "high": 9.6
  },
  "gva": {
   "agri": 19.8,
   "industry": 17.7,
   "services": 62.5,
   "manufacturing": 11.6,
   "construction": 3.9,
   "trade": 17.6
  },
  "gdpSharePct": 0.36,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Trabzon": {
  "areaKm2": 4666,
  "density": 176.4,
  "population": 823000.0,
  "coastKm": 188,
  "terrain": {
   "n": 316,
   "mean": 1188,
   "median": 1116,
   "p90": 2209,
   "max": 3168,
   "low": 6.0,
   "high": 35.4
  },
  "gva": {
   "agri": 6.3,
   "industry": 19.0,
   "services": 74.7,
   "manufacturing": 11.2,
   "construction": 6.1,
   "trade": 27.8
  },
  "gdpSharePct": 0.64,
  "portMt": 3.15,
  "portIntlMt": 2.7,
  "portTransitMt": 0.01,
  "ports": [
   "Trabzon",
   "Sürmene"
  ]
 },
 "Tunceli": {
  "areaKm2": 7606,
  "density": 11.2,
  "population": 85000.0,
  "coastKm": 0,
  "terrain": {
   "n": 500,
   "mean": 1611,
   "median": 1546,
   "p90": 2289,
   "max": 3105,
   "low": 0.0,
   "high": 54.0
  },
  "gva": {
   "agri": 12.1,
   "industry": 9.5,
   "services": 78.4,
   "manufacturing": 1.2,
   "construction": 5.4,
   "trade": 5.8
  },
  "gdpSharePct": 0.09,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Uşak": {
  "areaKm2": 5566,
  "density": 66.7,
  "population": 371000.0,
  "coastKm": 0,
  "terrain": {
   "n": 363,
   "mean": 924,
   "median": 887,
   "p90": 1268,
   "max": 1836,
   "low": 0.0,
   "high": 3.6
  },
  "gva": {
   "agri": 10.8,
   "industry": 39.0,
   "services": 50.2,
   "manufacturing": 23.1,
   "construction": 5.3,
   "trade": 17.3
  },
  "gdpSharePct": 0.33,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Van": {
  "areaKm2": 20709,
  "density": 59.5,
  "population": 1232000.0,
  "coastKm": 0,
  "terrain": {
   "n": 1340,
   "mean": 2246,
   "median": 2233,
   "p90": 2784,
   "max": 3438,
   "low": 0.0,
   "high": 99.8
  },
  "gva": {
   "agri": 12.3,
   "industry": 12.0,
   "services": 75.6,
   "manufacturing": 4.5,
   "construction": 5.4,
   "trade": 20.3
  },
  "gdpSharePct": 0.51,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Yalova": {
  "areaKm2": 786,
  "density": 394.9,
  "population": 310000.0,
  "coastKm": 133,
  "terrain": {
   "n": 55,
   "mean": 283,
   "median": 235,
   "p90": 632,
   "max": 802,
   "low": 41.8,
   "high": 0.0
  },
  "gva": {
   "agri": 2.5,
   "industry": 47.1,
   "services": 50.4,
   "manufacturing": 39.2,
   "construction": 6.4,
   "trade": 21.3
  },
  "gdpSharePct": 0.35,
  "portMt": 3.55,
  "portIntlMt": 3.37,
  "portTransitMt": 0.0,
  "ports": [
   "Yalova"
  ]
 },
 "Yozgat": {
  "areaKm2": 13416,
  "density": 30.8,
  "population": 413000.0,
  "coastKm": 0,
  "terrain": {
   "n": 876,
   "mean": 1198,
   "median": 1178,
   "p90": 1483,
   "max": 2101,
   "low": 0.0,
   "high": 8.9
  },
  "gva": {
   "agri": 22.3,
   "industry": 19.0,
   "services": 58.7,
   "manufacturing": 9.2,
   "construction": 7.7,
   "trade": 16.6
  },
  "gdpSharePct": 0.29,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Zonguldak": {
  "areaKm2": 3172,
  "density": 172.8,
  "population": 548000.0,
  "coastKm": 142,
  "terrain": {
   "n": 211,
   "mean": 360,
   "median": 343,
   "p90": 656,
   "max": 980,
   "low": 27.0,
   "high": 0.0
  },
  "gva": {
   "agri": 4.9,
   "industry": 40.9,
   "services": 54.2,
   "manufacturing": 24.6,
   "construction": 7.0,
   "trade": 19.5
  },
  "gdpSharePct": 0.49,
  "portMt": 21.41,
  "portIntlMt": 19.53,
  "portTransitMt": 0.0,
  "ports": [
   "Zonguldak",
   "Karadeniz Ereğli"
  ]
 },
 "Çanakkale": {
  "areaKm2": 9794,
  "density": 58.1,
  "population": 569000.0,
  "coastKm": 760,
  "terrain": {
   "n": 650,
   "mean": 247,
   "median": 218,
   "p90": 514,
   "max": 887,
   "low": 46.8,
   "high": 0.0
  },
  "gva": {
   "agri": 20.1,
   "industry": 29.8,
   "services": 50.2,
   "manufacturing": 12.2,
   "construction": 5.5,
   "trade": 20.4
  },
  "gdpSharePct": 0.64,
  "portMt": 16.59,
  "portIntlMt": 14.57,
  "portTransitMt": 0.0,
  "ports": [
   "Karabiga",
   "Çanakkale"
  ]
 },
 "Çankırı": {
  "areaKm2": 7613,
  "density": 26.4,
  "population": 201000.0,
  "coastKm": 0,
  "terrain": {
   "n": 507,
   "mean": 1174,
   "median": 1201,
   "p90": 1579,
   "max": 2190,
   "low": 0.0,
   "high": 16.8
  },
  "gva": {
   "agri": 15.1,
   "industry": 37.5,
   "services": 47.4,
   "manufacturing": 30.5,
   "construction": 5.2,
   "trade": 14.4
  },
  "gdpSharePct": 0.19,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Çorum": {
  "areaKm2": 12513,
  "density": 41.9,
  "population": 524000.0,
  "coastKm": 0,
  "terrain": {
   "n": 831,
   "mean": 991,
   "median": 990,
   "p90": 1387,
   "max": 1971,
   "low": 0.0,
   "high": 6.0
  },
  "gva": {
   "agri": 16.1,
   "industry": 27.8,
   "services": 56.1,
   "manufacturing": 20.8,
   "construction": 4.7,
   "trade": 19.1
  },
  "gdpSharePct": 0.41,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "İstanbul": {
  "areaKm2": 5453,
  "density": 2943.4,
  "population": 16051000.0,
  "coastKm": 624,
  "terrain": {
   "n": 365,
   "mean": 115,
   "median": 111,
   "p90": 210,
   "max": 355,
   "low": 87.1,
   "high": 0.0
  },
  "gva": {
   "agri": 0.1,
   "industry": 23.5,
   "services": 76.4,
   "manufacturing": 15.2,
   "construction": 6.0,
   "trade": 38.0
  },
  "gdpSharePct": 29.41,
  "portMt": 44.26,
  "portIntlMt": 25.33,
  "portTransitMt": 11.64,
  "ports": [
   "Ambarlı",
   "İstanbul",
   "Tuzla"
  ]
 },
 "İzmir": {
  "areaKm2": 11969,
  "density": 376.3,
  "population": 4504000.0,
  "coastKm": 1135,
  "terrain": {
   "n": 775,
   "mean": 333,
   "median": 223,
   "p90": 809,
   "max": 1803,
   "low": 46.5,
   "high": 0.8
  },
  "gva": {
   "agri": 5.3,
   "industry": 33.6,
   "services": 61.1,
   "manufacturing": 25.7,
   "construction": 4.9,
   "trade": 29.9
  },
  "gdpSharePct": 5.89,
  "portMt": 98.33,
  "portIntlMt": 80.64,
  "portTransitMt": 1.76,
  "ports": [
   "Aliağa",
   "İzmir",
   "Çeşme",
   "Dikili"
  ]
 },
 "Şanlıurfa": {
  "areaKm2": 19248,
  "density": 117.8,
  "population": 2267000.0,
  "coastKm": 0,
  "terrain": {
   "n": 1219,
   "mean": 628,
   "median": 595,
   "p90": 862,
   "max": 1811,
   "low": 0.0,
   "high": 0.4
  },
  "gva": {
   "agri": 28.0,
   "industry": 17.3,
   "services": 54.7,
   "manufacturing": 6.4,
   "construction": 7.3,
   "trade": 16.4
  },
  "gdpSharePct": 1.04,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 },
 "Şırnak": {
  "areaKm2": 7230,
  "density": 79.7,
  "population": 576000.0,
  "coastKm": 0,
  "terrain": {
   "n": 464,
   "mean": 1346,
   "median": 1220,
   "p90": 2485,
   "max": 3198,
   "low": 0.0,
   "high": 36.9
  },
  "gva": {
   "agri": 7.0,
   "industry": 11.3,
   "services": 81.6,
   "manufacturing": 2.6,
   "construction": 4.9,
   "trade": 38.8
  },
  "gdpSharePct": 0.38,
  "portMt": 0.0,
  "portIntlMt": 0.0,
  "portTransitMt": 0.0,
  "ports": []
 }
};
