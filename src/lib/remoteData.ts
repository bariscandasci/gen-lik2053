"use client";

import { useEffect, useState } from "react";
import { DROUGHT_MONTHS } from "@/data/drought";
import { FLOOD_RECORDS } from "@/data/flood";
import { PM25_MONTHLY } from "@/data/pm25";
import { TEMP_ANNUAL, TEMP_NATIONAL } from "@/data/temperature";
import { WIND_MEAN, WIND_PEAK } from "@/data/wind";
import { bumpEpoch } from "@/lib/dataEpoch";

/**
 * Supabase'den il bazlı veri setlerini okur ve bellekteki gömülü verinin üzerine yazar.
 *
 * Güvenlik ağı: gömülü veri her zaman yedek olarak durur. Supabase erişilemez, gecikir veya beklenmeyen biçimde
 * veri dönerse (eksik il, yanlış uzunluk, sayı olmayan değer) uygulama gömülü veriyle aynen çalışır.
 * Genel (publishable) anahtar tarayıcıya gömülmek için tasarlanmıştır; tablolarda yalnızca `select` politikası vardır.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://motigjyuxbecbcdumsaz.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_rujguMkETfwi-VPh5eCnDw_0FQMPJjQ";
const CACHE_KEY = "surhatti:remote:v1";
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
interface Payload {
  climate: ClimateRow[];
  pm25: Pm25Row[];
}

const isNumArray = (a: unknown, len: number): a is number[] => Array.isArray(a) && a.length === len && a.every((v) => typeof v === "number" && Number.isFinite(v));

/** Beklenen il kümesi ve dizi uzunluklarıyla birebir uyuşmuyorsa null döner (hiçbir şey uygulanmaz). */
function validate(p: unknown): Payload | null {
  const x = p as Payload | null;
  if (!x || !Array.isArray(x.climate) || !Array.isArray(x.pm25)) return null;
  const provinces = Object.keys(PM25_MONTHLY);
  const sample = provinces[0];
  const lens = {
    temp: TEMP_ANNUAL[sample].length,
    drought: DROUGHT_MONTHS[sample].length,
    flood: FLOOD_RECORDS[sample].length,
    wind: WIND_MEAN[sample].length,
    pm25: PM25_MONTHLY[sample].length,
  };
  const byClimate = new Map(x.climate.map((r) => [r.il, r]));
  const byPm = new Map(x.pm25.map((r) => [r.il, r]));
  for (const il of provinces) {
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

function apply(p: Payload) {
  const byPm = new Map(p.pm25.map((r) => [r.il, r.seri]));
  for (const c of p.climate) {
    if (!(c.il in PM25_MONTHLY)) continue;
    TEMP_ANNUAL[c.il] = c.sicaklik;
    DROUGHT_MONTHS[c.il] = c.kuraklik;
    FLOOD_RECORDS[c.il] = c.sel;
    WIND_MEAN[c.il] = c.ruzgar_ort;
    WIND_PEAK[c.il] = c.ruzgar_tepe;
    PM25_MONTHLY[c.il] = byPm.get(c.il) as number[];
  }
  // Türkiye ortalaması 81 ilin aritmetik ortalamasıdır; yerinde güncellenir.
  const rows = Object.values(TEMP_ANNUAL);
  TEMP_NATIONAL.splice(0, TEMP_NATIONAL.length, ...TEMP_NATIONAL.map((_, i) => Math.round((rows.reduce((s, r) => s + r[i], 0) / rows.length) * 1000) / 1000));
  bumpEpoch();
}

async function get<T>(table: string): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, { headers: { apikey: SUPABASE_KEY }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${table}: HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

const fetchPayload = async (): Promise<Payload | null> => {
  const [climate, pm25] = await Promise.all([get<ClimateRow[]>("il_iklim_seri"), get<Pm25Row[]>("pm25_il_seri")]);
  return validate({ climate, pm25 });
};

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

export type RemoteSource = "cache" | "supabase" | "embedded";
let started: Promise<RemoteSource> | null = null;

/**
 * Tek seferlik başlatma. Önbellek varsa anında uygulanır ve Supabase arka planda yenilenir (bir sonraki açılış için).
 * Önbellek yoksa en fazla 1,5 sn beklenir; veri gelmezse gömülü veriyle devam edilir (veri yine de önbelleğe yazılır).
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
      apply(cached);
      return "cache";
    }
    const first = await Promise.race([network, new Promise<null>((r) => setTimeout(() => r(null), FIRST_VISIT_WAIT_MS))]);
    if (first) {
      apply(first);
      return "supabase";
    }
    return "embedded";
  })();
  return started;
}

/** Veri hazır olana kadar false. Sunucu ve ilk istemci çizimi aynı (false) olduğundan hidrasyon uyuşmazlığı oluşmaz. */
export function useRemoteData(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    initRemoteData().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}
