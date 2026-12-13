import type { Map as GLMap } from "maplibre-gl";
import { useCallback, useEffect, useState } from "react";

/** Diri fay segmentleri (TUCBS / MTA, EMME kataloğu): scripts/optimize-faults.mjs ile hafifletilmiştir. */
export const FAULT_DATA_URL = "/data/turkiye_fay_hatlari.geojson";
export const FAULT_SOURCE = "faults";
export const FAULT_LAYERS = ["faults-glow", "faults", "faults-hit"] as const;
/** Bu kayma hızı (mm/yıl) ve üzeri ana fay sayılır: kalın, koyu kırmızı. */
export const MAIN_FAULT_RATE = 5;
export const FAULT_MAIN_COLOR = "#DC2626";
export const FAULT_MINOR_COLOR = "#F97316";

const STORAGE_KEY = "surhatti-faults-v1";

/** "Diri Fay Hatları" katmanı tercihi: localStorage'da saklanır (varsayılan açık). */
export function useFaultLayerPref(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === "0") setOn(false);
    } catch {
      /* gizli mod: varsayılan */
    }
  }, []);
  const set = useCallback((v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
    } catch {
      /* kota dolu ya da kapalı: tercih yalnızca bu oturumda geçerli */
    }
  }, []);
  return [on, set];
}

/** Kayma türü (EMME) → Türkçe. */
export function slipTypeTr(type: string | undefined): string {
  switch (type) {
    case "Dextral":
      return "Sağ yanal doğrultu atımlı";
    case "Sinistral":
      return "Sol yanal doğrultu atımlı";
    case "Normal":
      return "Normal fay";
    case "Reverse":
      return "Ters / bindirme fayı";
    case "Dextral-Normal":
      return "Sağ yanal, normal bileşenli";
    case "Sinistral-Normal":
      return "Sol yanal, normal bileşenli";
    case "Dextral-Reverse":
      return "Sağ yanal, ters bileşenli";
    case "Sinistral-Reverse":
      return "Sol yanal, ters bileşenli";
    default:
      return type ? type : "Diri fay";
  }
}

/** Haritada henüz yoksa fay kaynağını ve çizgi katmanlarını ekler; görünürlüğü ayarlar. Stil değişiminde tekrar çağrılabilir. */
export function ensureFaultLayers(map: GLMap, visible: boolean): void {
  if (!map.getSource(FAULT_SOURCE)) map.addSource(FAULT_SOURCE, { type: "geojson", data: FAULT_DATA_URL });
  const vis = visible ? "visible" : "none";
  // Şehir halkası ve kalkanların altında kalsın.
  const before = map.getLayer("zone-fill") ? "zone-fill" : undefined;
  const rateWidth = (k: number) => ["interpolate", ["linear"], ["get", "rate"], 0, 0.7 * k, 5, 1.6 * k, 20, 3.2 * k];
  const colour = ["case", [">=", ["get", "rate"], MAIN_FAULT_RATE], FAULT_MAIN_COLOR, FAULT_MINOR_COLOR];

  if (!map.getLayer("faults-glow")) {
    map.addLayer(
      {
        id: "faults-glow",
        type: "line",
        source: FAULT_SOURCE,
        filter: [">=", ["get", "rate"], MAIN_FAULT_RATE],
        layout: { visibility: vis, "line-cap": "round", "line-join": "round" },
        paint: { "line-color": FAULT_MAIN_COLOR, "line-opacity": 0.22, "line-blur": 3, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 5, 10, 12] },
      },
      before,
    );
  }
  if (!map.getLayer("faults")) {
    map.addLayer(
      {
        id: "faults",
        type: "line",
        source: FAULT_SOURCE,
        layout: { visibility: vis, "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": colour as never,
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, rateWidth(1), 10, rateWidth(2.4)] as never,
          "line-opacity": ["interpolate", ["linear"], ["get", "rate"], 0, 0.6, 5, 0.9, 15, 1] as never,
        },
      },
      before,
    );
  }
  if (!map.getLayer("faults-hit")) {
    // Görünmez, geniş çizgi: fare ile üzerine gelmeyi ve dokunmayı kolaylaştırır.
    map.addLayer(
      { id: "faults-hit", type: "line", source: FAULT_SOURCE, layout: { visibility: vis }, paint: { "line-color": "#000000", "line-opacity": 0, "line-width": 12 } },
      before,
    );
  }
  for (const id of FAULT_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis);
}
