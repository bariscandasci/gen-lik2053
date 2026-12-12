"use client";

import { useEffect, useState } from "react";
import { DROUGHT_FIRST_YEAR, DROUGHT_LAST_YEAR, DROUGHT_MONTHS } from "@/data/drought";
import { FLOOD_FIRST_YEAR, FLOOD_LAST_YEAR, FLOOD_RECORDS } from "@/data/flood";
import { PM25_FIRST_YEAR, PM25_LAST_YEAR, PM25_MONTHLY } from "@/data/pm25";
import { PROVINCE_NAMES } from "@/data/provinces";
import { TEMP_ANNUAL, TEMP_FIRST_YEAR, TEMP_LAST_YEAR_IN_FILE, TEMP_NATIONAL } from "@/data/temperature";
import { WIND_FIRST_YEAR, WIND_LAST_YEAR, WIND_MEAN, WIND_PEAK } from "@/data/wind";
import { bumpEpoch } from "@/lib/dataEpoch";

/**
 * İl bazlı veri setlerini (sıcaklık, kuraklık, sel, rüzgar, PM2.5) yükler ve bellekteki veri depolarına yazar.
 * Veri pakete gömülü değildir; kaynak sırası:
 *   1. Tarayıcı önbelleği (önceki Supabase yanıtı): anında uygulanır, Supabase arka planda yenilenir.
 *   2. Supabase (il_iklim_seri, pm25_il_seri görünümleri): ilk ziyarette en fazla 1,5 sn beklenir.
 *   3. Statik yedek /data/iklim-yedek.json (aynı kaynaktan üretilir, supabase/generate.py): Supabase erişilemez,
 *      gecikir ya da beklenmeyen biçimde veri dönerse (eksik il, yanlış uzunluk, sayı olmayan değer) kullanılır.
 *   4. Hiçbiri yoksa durum "unavailable" olur ve uygulama hata ekranı gösterir (sahte veriyle çalışmaz).
 * Genel (publishable) anahtar tarayıcıya gömülmek için tasarlanmıştır; tablolarda yalnızca `select` politikası vardır.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://motigjyuxbecbcdumsaz.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_rujguMkETfwi-VPh5eCnDw_0FQMPJjQ";
const CACHE_KEY = "surhatti:remote:v1";
/** Statik yedek adresi (public/data). */
export const FALLBACK_URL = "/data/iklim-yedek.json";
/** Önbellek yokken ilk açılışta Supabase'i en fazla bu kadar bekle (ms). */
const FIRST_VISIT_WAIT_MS = 1500;
const FETCH_TIMEOUT_MS = 8000;

interface ClimateRow {
  il: string;
  sicaklik: number[];
  kuraklik: number[];
  sel: number[];
  ruzgar_ort: number[];
  ruzgar_tepe: number[];
}
interface Pm25Row {
  il: string;
  seri: number[];
}
export interface Payload {
  climate: ClimateRow[];
  pm25: Pm25Row[];
}

const isNumArray = (a: unknown, len: number): a is number[] => Array.isArray(a) && a.length === len && a.every((v) => typeof v === "number" && Number.isFinite(v));

/** Beklenen il kümesi ve dizi uzunluklarıyla birebir uyuşmuyorsa null döner (hiçbir şey uygulanmaz). */
function validate(p: unknown): Payload | null {
  const x = p as Payload | null;
  if (!x || !Array.isArray(x.climate) || !Array.isArray(x.pm25)) return null;
  const lens = {
    temp: TEMP_LAST_YEAR_IN_FILE - TEMP_FIRST_YEAR + 1,
    drought: DROUGHT_LAST_YEAR - DROUGHT_FIRST_YEAR + 1,
    flood: FLOOD_LAST_YEAR - FLOOD_FIRST_YEAR + 1,
    wind: WIND_LAST_YEAR - WIND_FIRST_YEAR + 1,
    pm25: (PM25_LAST_YEAR - PM25_FIRST_YEAR + 1) * 12,
  };
  const byClimate = new Map(x.climate.map((r) => [r.il, r]));
  const byPm = new Map(x.pm25.map((r) => [r.il, r]));
  for (const il of PROVINCE_NAMES) {
    const c = byClimate.get(il);
    const m = byPm.get(il);
    if (!c || !m) return null;
    if (!isNumArray(c.sicaklik, lens.temp) || !isNumArray(c.kuraklik, lens.drought) || !isNumArray(c.sel, lens.flood)) return null;
    if (!isNumArray(c.ruzgar_ort, lens.wind) || !isNumArray(c.ruzgar_tepe, lens.wind) || !isNumArray(m.seri, lens.pm25)) return null;
  }
  return x;
}

/** Yalnızca testler için dışa açıktır. */
export const validateRemotePayload = validate;

/** Doğrulanmış yükü bellekteki veri depolarına yazar ve türetilmiş değerleri (ulusal ortalamalar) geçersiz kılar. */
export function applyRemotePayload(p: Payload) {
  const known = new Set<string>(PROVINCE_NAMES);
  const byPm = new Map(p.pm25.map((r) => [r.il, r.seri]));
  for (const c of p.climate) {
    if (!known.has(c.il)) continue;
    TEMP_ANNUAL[c.il] = c.sicaklik;
    DROUGHT_MONTHS[c.il] = c.kuraklik;
    FLOOD_RECORDS[c.il] = c.sel;
    WIND_MEAN[c.il] = c.ruzgar_ort;
    WIND_PEAK[c.il] = c.ruzgar_tepe;
    PM25_MONTHLY[c.il] = byPm.get(c.il) as number[];
  }
  // Türkiye ortalaması 81 ilin aritmetik ortalamasıdır; yerinde güncellenir.
  const rows = Object.values(TEMP_ANNUAL);
  if (!rows.length) return;
  const nat = rows[0].map((_, i) => Math.round((rows.reduce((s, r) => s + r[i], 0) / rows.length) * 1000) / 1000);
  TEMP_NATIONAL.splice(0, TEMP_NATIONAL.length, ...nat);
  bumpEpoch();
}

async function getJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

const get = <T>(table: string) => getJson<T>(`${SUPABASE_URL}/rest/v1/${table}?select=*`, { apikey: SUPABASE_KEY });

const fetchPayload = async (): Promise<Payload | null> => {
  const [climate, pm25] = await Promise.all([get<ClimateRow[]>("il_iklim_seri"), get<Pm25Row[]>("pm25_il_seri")]);
  return validate({ climate, pm25 });
};

/** Statik yedek: aynı sitenin /data klasöründen, aynı doğrulamayla. */
const fetchFallback = async (): Promise<Payload | null> => validate(await getJson<unknown>(FALLBACK_URL));

function readCache(): Payload | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? validate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeCache(p: Payload) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(p));
  } catch {
    /* kota dolu: önbelleksiz devam */
  }
}

export type RemoteSource = "cache" | "supabase" | "static" | "unavailable";
let started: Promise<RemoteSource> | null = null;

/**
 * Tek seferlik başlatma. Önbellek varsa anında uygulanır ve Supabase arka planda yenilenir (bir sonraki açılış için).
 * Önbellek yoksa Supabase en fazla 1,5 sn beklenir; veri gelmezse (hata, gecikme, geçersiz biçim) statik yedeğe geçilir.
 * Geç gelen Supabase yanıtı oturum ortasında rakamları değiştirmemek için yalnızca önbelleğe yazılır.
 */
export function initRemoteData(): Promise<RemoteSource> {
  if (started) return started;
  started = (async (): Promise<RemoteSource> => {
    const cached = readCache();
    const network = fetchPayload().then(
      (p) => {
        if (p) writeCache(p);
        return p;
      },
      () => null,
    );
    if (cached) {
      applyRemotePayload(cached);
      return "cache";
    }
    const first = await Promise.race([network, new Promise<null>((r) => setTimeout(() => r(null), FIRST_VISIT_WAIT_MS))]);
    if (first) {
      applyRemotePayload(first);
      return "supabase";
    }
    const backup = await fetchFallback().catch(() => null);
    if (backup) {
      applyRemotePayload(backup);
      return "static";
    }
    return "unavailable";
  })();
  return started;
}

export type RemoteStatus = "loading" | "ready" | "unavailable";

/** Veri hazır olana kadar "loading". Sunucu ve ilk istemci çizimi aynı olduğundan hidrasyon uyuşmazlığı oluşmaz. */
export function useRemoteStatus(): RemoteStatus {
  const [status, setStatus] = useState<RemoteStatus>("loading");
  useEffect(() => {
    let alive = true;
    initRemoteData().then((src) => alive && setStatus(src === "unavailable" ? "unavailable" : "ready"));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}

/** Eski ad: veri hazır mı. */
export const useRemoteData = (): boolean => useRemoteStatus() === "ready";
