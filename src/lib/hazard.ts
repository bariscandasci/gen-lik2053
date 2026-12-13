import type { Map as GLMap } from "maplibre-gl";
import { useCallback, useEffect, useState } from "react";

/**
 * AFAD Türkiye Deprem Tehlike Haritası (2018): en büyük yer ivmesi (PGA, g), 50 yılda aşılma olasılığı %10
 * (tekrarlanma periyodu 475 yıl), zemin Vs30 = 760 m/s. Görsel scripts/digitize-afad-pga.py ile sayısallaştırıldı.
 */
export const HAZARD_PNG_URL = "/data/afad-pga.png";
export const HAZARD_GRID_URL = "/data/afad-pga-grid.json";
export const HAZARD_SOURCE = "pga";
export const HAZARD_LAYER = "pga-raster";
export const HAZARD_NOTE = "En Büyük Yer İvmesi (PGA, g) | 50 Yılda Aşılma Olasılığı %10 (Tekrarlanma Periyodu 475 Yıl)";
export const HAZARD_CREDIT = "Kaynak: AFAD Türkiye Deprem Tehlike Haritası";
/** AFAD lejant gradyanından örneklenen renk durakları (g → renk). */
export const HAZARD_STOPS: [number, string][] = [
  [0, "#FFFEBB"],
  [0.1, "#FECC39"],
  [0.2, "#FA4A0E"],
  [0.3, "#C30102"],
  [0.4, "#A70C1A"],
  [0.5, "#A31F44"],
];
export const HAZARD_GRADIENT = `linear-gradient(90deg, ${HAZARD_STOPS.map(([v, c]) => `${c} ${(v / 0.55) * 100}%`).join(", ")}, #A31F44 100%)`;

/** AFAD PGA bölgeleri: ≥0,4 çok yüksek · 0,3–0,4 yüksek · 0,2–0,3 orta · 0,1–0,2 düşük-orta · <0,1 çok düşük. */
export function hazardClass(pga: number): string {
  if (pga >= 0.4) return "Çok yüksek tehlike";
  if (pga >= 0.3) return "Yüksek tehlike";
  if (pga >= 0.2) return "Orta tehlike";
  if (pga >= 0.1) return "Düşük-orta tehlike";
  return "Çok düşük tehlike";
}

const STORAGE_KEY = "surhatti-hazard-v2";

/** "Deprem Tehlike Bölgeleri (AFAD PGA)" katman tercihi (varsayılan açık). */
export function useHazardLayerPref(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "0") setOn(false);
    } catch {
      /* gizli mod */
    }
  }, []);
  const set = useCallback((v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
    } catch {
      /* kota */
    }
  }, []);
  return [on, set];
}

interface Grid {
  lon0: number;
  lat1: number;
  step: number;
  nx: number;
  ny: number;
  scale: number;
  bounds: [number, number, number, number];
  bytes: Uint8Array;
}
let gridPromise: Promise<Grid> | null = null;

export function loadHazardGrid(): Promise<Grid> {
  gridPromise ??= fetch(HAZARD_GRID_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`PGA ızgarası yüklenemedi (${r.status})`);
      return r.json();
    })
    .then((j) => ({ ...j, bytes: Uint8Array.from(atob(j.data), (c) => c.charCodeAt(0)) }) as Grid)
    .catch((e) => {
      gridPromise = null;
      throw e;
    });
  return gridPromise;
}

/** Noktadaki PGA (g); ızgara dışındaysa null. */
export function pgaAt(g: Grid, lon: number, lat: number): number | null {
  const i = Math.floor((lon - g.lon0) / g.step);
  const j = Math.floor((g.lat1 - lat) / g.step);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return null;
  return g.bytes[j * g.nx + i] / g.scale;
}

/** Tehlike görselini harita üzerine ekler (il dolgusunun altına); görünürlüğü ayarlar. */
export function ensureHazardLayer(map: GLMap, visible: boolean, bounds: [number, number, number, number]): void {
  const [w, s, e, n] = bounds;
  if (!map.getSource(HAZARD_SOURCE)) {
    map.addSource(HAZARD_SOURCE, {
      type: "image",
      url: HAZARD_PNG_URL,
      coordinates: [
        [w, n],
        [e, n],
        [e, s],
        [w, s],
      ],
    });
  }
  if (!map.getLayer(HAZARD_LAYER)) {
    map.addLayer(
      {
        id: HAZARD_LAYER,
        type: "raster",
        source: HAZARD_SOURCE,
        layout: { visibility: visible ? "visible" : "none" },
        paint: { "raster-opacity": 0.78, "raster-resampling": "linear", "raster-fade-duration": 0 },
      },
      map.getLayer("prov-fill") ? "prov-fill" : undefined,
    );
  }
  map.setLayoutProperty(HAZARD_LAYER, "visibility", visible ? "visible" : "none");
}
