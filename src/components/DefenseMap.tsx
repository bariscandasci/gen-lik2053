"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { GeoJSONSource, Map as GLMap, Marker, Popup, setWorkerUrl, type MapLayerMouseEvent, type StyleSpecification } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import TransitionHud from "@/components/map/TransitionHud";
import { TURKEY_BORDER } from "@/data/turkeyBorder";
import { TURKEY_PROVINCES } from "@/data/turkeyProvinces";
import { loadTrGeometry } from "@/lib/trGeometry";
import { runSkyZoom, type CameraPhase } from "@/lib/cameraSequence";
import { RISK_META, scoreBand } from "@/lib/climateEngine";
import { layerBand, layerMetric, layerValueText, type ProvinceLayer } from "@/lib/provinceScores";
import { sfxTick, sfxWhoosh } from "@/lib/sfx";
import { HAZARD_CREDIT, HAZARD_GRADIENT, HAZARD_NOTE, ensureHazardLayer, hazardClass, loadHazardGrid, pgaAt } from "@/lib/hazard";
import { FAULT_MAIN_COLOR, FAULT_MINOR_COLOR, MAIN_FAULT_RATE, ensureFaultLayers, nearestProvince, slipTypeTr } from "@/lib/faults";
import type { CityAnalysis, HotspotTarget, ScenarioKey } from "@/lib/types";

export interface MapFocus {
  lat: number;
  lon: number;
  /** Dalış kullanılmayan düz geçişlerde hedef zoom (eski Leaflet ölçeği; içeride GL ölçeğine çevrilir). */
  zoom: number;
  key: number;
  /** true: Sky-Zoom sekansı (yüksel → geç → 3 kademe dal). false: düz uçuş. */
  dive?: boolean;
  /** Sekans sırasında HUD'da gösterilen hedef adı. */
  label?: string;
}

interface Props {
  cities: CityAnalysis[];
  selectedId: string;
  scenario: ScenarioKey;
  focus: MapFocus | null;
  pendingPoint: { lat: number; lon: number } | null;
  hotspots: HotspotTarget[];
  onSelect: (id: string) => void;
  onMapClick: (lat: number, lon: number) => void;
  /** Kamera sekansının aşaması; "idle" dışında panel geçici gizlenir. */
  onPhase?: (phase: CameraPhase) => void;
  /** Uygulama teması ve uydu seçimi: uydu kapalıyken açık/koyu temiz altlık kullanılır. */
  isDark: boolean;
  satellite: boolean;
  /** İl → skor (koroplet). null/undefined: katman boş. */
  provinceScores?: Record<string, number> | null;
  /** Koroplet katmanı görünür mü. */
  showProvinces?: boolean;
  provinceLayer?: ProvinceLayer;
  /** Diri fay hatları katmanı görünür mü (TUCBS / MTA). */
  showFaults?: boolean;
  /** AFAD deprem tehlike (PGA) görseli görünür mü. */
  showHazard?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Harita katmanları: anahtarsız uydu + 3D arazi                      */
/* ------------------------------------------------------------------ */

const ESRI_IMAGERY = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const TERRARIUM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

// Anahtar gerektirmeyen Esri açık/koyu gri altlıkları (uydu katmanıyla aynı sağlayıcı).
const ESRI_LIGHT = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const ESRI_DARK = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const BASE_ATTR = 'Basemap &copy; <a href="https://www.esri.com">Esri</a>, HERE, Garmin, OpenStreetMap contributors · Veri: <a href="https://open-meteo.com">Open-Meteo</a>';

/** Hangi katmanın görüneceği: uydu seçiliyse uydu, değilse temaya uygun (açık/koyu) temiz harita. */
type Basemap = "sat" | "light" | "dark";
const basemapOf = (isDark: boolean, satellite: boolean): Basemap => (satellite ? "sat" : isDark ? "dark" : "light");
const BG: Record<Basemap, string> = { sat: "#020617", light: "#e2e8f0", dark: "#0b1120" };

/* Türkiye odağı */
const TURKEY_CENTER: [number, number] = [35.2433, 38.9637];
const TURKEY_ZOOM = 5.6;
const TURKEY_BOUNDS: [[number, number], [number, number]] = [
  [24.5, 34.5],
  [46.0, 43.5],
];
const TURKEY_MIN_ZOOM = 5.2;
/** Türkiye dışını soluklaştıran maske: dünya poligonu + Türkiye deliği. */
const maskFor = (border: GeoJSON.MultiPolygon): GeoJSON.Feature<GeoJSON.Polygon> => ({
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [
      [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]],
      ...border.coordinates.map((poly) => poly[0].slice().reverse()),
    ],
  },
});
const MASK_DATA = maskFor(TURKEY_BORDER);
const MASK_PAINT: Record<Basemap, { color: string; opacity: number }> = {
  sat: { color: "#020617", opacity: 0.55 },
  light: { color: "#f8fafc", opacity: 0.6 },
  dark: { color: "#020617", opacity: 0.55 },
};
const BORDER_COLOR: Record<Basemap, string> = { sat: "#34d399", light: "#047857", dark: "#34d399" };

function buildStyle(initial: Basemap): StyleSpecification {
  const vis = (b: Basemap) => ({ visibility: (initial === b ? "visible" : "none") as "visible" | "none" });
  return {
    version: 8,
    // Boya/opaklık değişimleri anında uygulanır (varsayılan 300 ms geçiş, tema değişiminde gecikme gibi görünür).
    transition: { duration: 0, delay: 0 },
    sources: {
      sat: {
        type: "raster",
        tiles: [ESRI_IMAGERY],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery &copy; <a href="https://www.esri.com">Esri</a>, Maxar, Earthstar Geographics · Veri: <a href="https://open-meteo.com">Open-Meteo</a>',
      },
      labels: { type: "raster", tiles: [ESRI_LABELS], tileSize: 256, maxzoom: 15 },
      light: { type: "raster", tiles: [ESRI_LIGHT], tileSize: 256, maxzoom: 16, attribution: BASE_ATTR },
      dark: { type: "raster", tiles: [ESRI_DARK], tileSize: 256, maxzoom: 16, attribution: BASE_ATTR },
      // Arazi ve gölgelendirme aynı DEM'i ayrı kaynaklardan okur (MapLibre önerisi).
      dem: { type: "raster-dem", tiles: [TERRARIUM], tileSize: 256, maxzoom: 15, encoding: "terrarium", attribution: "Terrain: Mapzen / AWS" },
      "dem-hs": { type: "raster-dem", tiles: [TERRARIUM], tileSize: 256, maxzoom: 15, encoding: "terrarium" },
    },
    layers: [
      // Karolar yüklenemezse bile kalkanlar düz zeminde görünür kalır.
      { id: "bg", type: "background", paint: { "background-color": BG[initial] } },
      { id: "sat", type: "raster", source: "sat", layout: vis("sat"), paint: { "raster-saturation": -0.12, "raster-contrast": 0.1, "raster-brightness-max": 0.9, "raster-fade-duration": 0 } },
      { id: "light", type: "raster", source: "light", paint: { "raster-opacity": initial === "light" ? 1 : 0, "raster-fade-duration": 0 } },
      { id: "dark", type: "raster", source: "dark", paint: { "raster-opacity": initial === "dark" ? 1 : 0, "raster-fade-duration": 0 } },
      {
        id: "hill",
        type: "hillshade",
        source: "dem-hs",
        paint: {
          "hillshade-exaggeration": initial === "sat" ? 0.3 : 0.18,
          "hillshade-shadow-color": initial === "light" ? "#64748b" : "#000000",
          "hillshade-highlight-color": "#ffffff",
          "hillshade-accent-color": initial === "light" ? "#64748b" : "#000000",
        },
      },
      { id: "labels", type: "raster", source: "labels", layout: vis("sat"), paint: { "raster-opacity": 0.8 } },
    ],
    terrain: { source: "dem", exaggeration: 1.3 },
  };
}

const HOTSPOT_MIN_ZOOM = 7;
const ZONE_RADIUS_KM = 45;
/** Eski Leaflet zoom değerleri (256 px karo) → MapLibre (512 px karo): bir basamak eksik. */
const LEGACY_ZOOM_OFFSET = -1;

/* ------------------------------------------------------------------ */
/*  Yardımcılar                                                        */
/* ------------------------------------------------------------------ */

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

function circleCoords(lat: number, lon: number, radiusKm: number, steps = 96): [number, number][] {
  const out: [number, number][] = [];
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.05));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    out.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return out;
}

/** Savunma hattı: dolgulu bölge + dış kesikli sur halkası + ince iç halka. */
function zoneData(lat: number, lon: number, color: string): GeoJSON.FeatureCollection {
  const outer = circleCoords(lat, lon, ZONE_RADIUS_KM);
  const inner = circleCoords(lat, lon, ZONE_RADIUS_KM * 0.5);
  return {
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: { color, ring: "fill" }, geometry: { type: "Polygon", coordinates: [outer] } },
      { type: "Feature", properties: { color, ring: "outer" }, geometry: { type: "LineString", coordinates: outer } },
      { type: "Feature", properties: { color, ring: "inner" }, geometry: { type: "LineString", coordinates: inner } },
    ],
  };
}

/** İl çokgenleri yalnızca geometri taşır (`promoteId: name`); renk/skor `feature-state` ile verilir. Böylece skor değişince geometri yeniden işlenmez. */
const provinceCollection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: features.map((f) => ({ type: "Feature", properties: { name: (f.properties as { name: string }).name }, geometry: f.geometry })),
});
const PROVINCE_NAMES = TURKEY_PROVINCES.features.map((f) => f.properties.name);

/** Skorlara göre il renklerini (koroplet) feature-state olarak yazar. Skoru olmayan il şeffaf kalır. */
function applyProvinceState(map: GLMap, scores: Record<string, number> | null | undefined, layer: ProvinceLayer) {
  if (!map.getSource("provinces")) return;
  for (const name of PROVINCE_NAMES) {
    const score = scores?.[name];
    const band = score === undefined ? null : layerBand(layer, score);
    map.setFeatureState({ source: "provinces", id: name }, { score: score ?? -1, label: band?.label ?? "", color: band?.color ?? "#94a3b8" });
  }
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

function hasNeighbourBelow(city: CityAnalysis, all: CityAnalysis[]) {
  return all.some((o) => o.id !== city.id && Math.abs(o.lon - city.lon) < 8 && o.lat < city.lat && city.lat - o.lat < 8);
}

function shieldElement(city: CityAnalysis, score: number, selected: boolean, labelAbove: boolean) {
  const band = scoreBand(score);
  // Daha düşük skor → daha hızlı nabız (alarm hissi)
  const duration = band.tone === "red" ? 1.2 : band.tone === "orange" ? 2 : 3;
  const el = document.createElement("div");
  el.className = "shield-icon";
  el.style.width = "64px";
  el.style.height = "64px";
  el.style.cursor = "pointer";
  el.innerHTML = `
    <div class="shield ${selected ? "is-selected" : ""}" style="--c:${band.color};--d:${duration}s">
      <span class="ring"></span><span class="ring r2"></span><span class="ring r3"></span>
      <span class="core">${score}</span>
      <span class="shield-label${labelAbove ? " above" : ""}">${escapeHtml(city.flag)} ${escapeHtml(city.shortName)}</span>
    </div>`;
  return el;
}

function pendingElement() {
  const el = document.createElement("div");
  el.className = "shield-icon";
  el.style.width = "64px";
  el.style.height = "64px";
  el.innerHTML = `<div class="shield" style="--c:#f5c451;--d:0.9s"><span class="ring"></span><span class="ring r2"></span><span class="core">…</span></div>`;
  return el;
}

function hotspotElement(h: HotspotTarget) {
  const el = document.createElement("div");
  el.className = "shield-icon";
  el.style.width = "22px";
  el.style.height = "22px";
  el.innerHTML = `<div class="hotspot-pin" style="--c:${RISK_META[h.risk].color}"><span>${h.rank}</span></div>`;
  return el;
}

/* ------------------------------------------------------------------ */
/*  Bileşen                                                            */
/* ------------------------------------------------------------------ */

export default function DefenseMap({ cities, selectedId, scenario, focus, pendingPoint, hotspots, onSelect, onMapClick, onPhase, isDark, satellite, provinceScores, showProvinces = true, provinceLayer = "score", showFaults = true, showHazard = false }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [phase, setPhase] = useState<CameraPhase>("idle");
  const [hud, setHud] = useState({ label: "", lat: 0, lon: 0 });
  const [soundOn, setSoundOn] = useState(false);

  // Güncel callback'ler: harita olayları bir kez bağlanır, eski closure'a takılmaz.
  const clickRef = useRef(onMapClick);
  const selectRef = useRef(onSelect);
  const phaseCbRef = useRef(onPhase);
  const soundRef = useRef(soundOn);
  clickRef.current = onMapClick;
  selectRef.current = onSelect;
  phaseCbRef.current = onPhase;
  soundRef.current = soundOn;
  /** Her yeni kamera hedefinde artar; eski sekans bunu görünce kendini bırakır. */
  const seqRef = useRef(0);

  const selected = cities.find((c) => c.id === selectedId);
  const basemap = basemapOf(isDark, satellite);
  const basemapRef = useRef(basemap);
  /** Tek seferde yalnızca bir balon açık kalır; işaretçi (şehir/mikro bölge) balonu il balonundan önceliklidir. */
  const activePopupRef = useRef<Popup | null>(null);
  const overMarkerRef = useRef(false);
  const openPopup = useCallback((map: GLMap, popup: Popup, lngLat: [number, number], html: string) => {
    if (activePopupRef.current && activePopupRef.current !== popup) activePopupRef.current.remove();
    popup.setLngLat(lngLat).setHTML(html).addTo(map);
    activePopupRef.current = popup;
  }, []);
  const closePopup = useCallback((popup: Popup) => {
    popup.remove();
    if (activePopupRef.current === popup) activePopupRef.current = null;
  }, []);
  const scoresRef = useRef(provinceScores);
  const showRef = useRef(showProvinces);
  const hazardRef = useRef(showHazard);
  hazardRef.current = showHazard;
  const faultsRef = useRef(showFaults);
  faultsRef.current = showFaults;
  const layerRef = useRef(provinceLayer);
  layerRef.current = provinceLayer;
  scoresRef.current = provinceScores;
  showRef.current = showProvinces;
  basemapRef.current = basemap;

  // 1) Haritayı bir kez kur
  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;
    let map: GLMap;
    try {
      // Worker dosyası public/maplibre altında (scripts/copy-maplibre-worker.mjs): paketlemede kendi adresi bulunamıyor.
      setWorkerUrl(new URL("/maplibre/maplibre-gl-worker.mjs", window.location.href).href);
      map = new GLMap({
        container: containerRef.current,
        style: buildStyle(basemapRef.current),
        center: TURKEY_CENTER,
        zoom: TURKEY_ZOOM,
        minZoom: TURKEY_MIN_ZOOM,
        maxBounds: TURKEY_BOUNDS,
        maxZoom: 17,
        maxPitch: 70,
        attributionControl: { compact: true },
      });
    } catch {
      setError("Harita başlatılamadı: tarayıcınızda WebGL kapalı ya da desteklenmiyor.");
      return;
    }
    mapRef.current = map;
    map.getCanvas().style.cursor = "crosshair";
    // Kapsayıcı boyutu değişince (odak modu tam ekran geçişi) tuval yeniden ölçülür.
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    map.on("load", () => {
      const m = MASK_PAINT[basemapRef.current];
      map.addSource("tr-mask", { type: "geojson", data: MASK_DATA });
      map.addSource("tr-border", { type: "geojson", data: { type: "Feature", properties: {}, geometry: TURKEY_BORDER } });
      map.addLayer({ id: "tr-mask", type: "fill", source: "tr-mask", paint: { "fill-color": m.color, "fill-opacity": m.opacity } });
      map.addSource("provinces", {
        type: "geojson",
        data: provinceCollection(TURKEY_PROVINCES.features as unknown as GeoJSON.Feature[]),
        promoteId: "name",
        attribution: "Sınırlar: geoBoundaries (CC BY 4.0)",
      });
      map.addLayer({
        id: "prov-fill",
        type: "fill",
        source: "provinces",
        layout: { visibility: showRef.current ? "visible" : "none" },
        paint: {
          "fill-color": ["coalesce", ["feature-state", "color"], "#94a3b8"],
          "fill-opacity": ["case", [">=", ["coalesce", ["feature-state", "score"], -1], 0], 0.42, 0],
        },
      });
      map.addLayer({
        id: "prov-line",
        type: "line",
        source: "provinces",
        layout: { visibility: showRef.current ? "visible" : "none" },
        paint: { "line-color": BORDER_COLOR[basemapRef.current], "line-width": 0.6, "line-opacity": 0.55 },
      });
      map.addLayer({ id: "tr-border", type: "line", source: "tr-border", paint: { "line-color": BORDER_COLOR[basemapRef.current], "line-width": 1.6, "line-opacity": 0.9 } });
      map.addSource("zone", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "zone-fill", type: "fill", source: "zone", filter: ["==", ["get", "ring"], "fill"], paint: { "fill-color": ["get", "color"], "fill-opacity": 0.1 } });
      map.addLayer({
        id: "zone-outer",
        type: "line",
        source: "zone",
        filter: ["==", ["get", "ring"], "outer"],
        paint: { "line-color": ["get", "color"], "line-width": 2, "line-dasharray": [3, 3], "line-opacity": 0.95 },
      });
      map.addLayer({
        id: "zone-inner",
        type: "line",
        source: "zone",
        filter: ["==", ["get", "ring"], "inner"],
        paint: { "line-color": ["get", "color"], "line-width": 1, "line-opacity": 0.55 },
      });
      ensureFaultLayers(map, faultsRef.current);
      loadHazardGrid().then((g) => ensureHazardLayer(map, hazardRef.current, g.bounds)).catch(() => {});
      applyProvinceState(map, scoresRef.current, layerRef.current);
      setReady(true);
      // Gömülü düşük çözünürlüklü sınırlar ilk boyamayı verir; ayrıntılı kıyı/il sınırları gelince kaynaklar bir kez değiştirilir.
      loadTrGeometry()
        .then((g) => {
          if (disposed) return;
          map.getSource<GeoJSONSource>("provinces")?.setData(provinceCollection(g.provinces as unknown as GeoJSON.Feature[]));
          map.getSource<GeoJSONSource>("tr-border")?.setData({ type: "Feature", properties: {}, geometry: g.border });
          map.getSource<GeoJSONSource>("tr-mask")?.setData(maskFor(g.border));
        })
        .catch(() => undefined);
    });
    map.on("click", (e) => clickRef.current(e.lngLat.lat, e.lngLat.wrap().lng));
    map.on("zoom", () => {
      const z = map.getZoom() >= HOTSPOT_MIN_ZOOM;
      setZoomedIn((prev) => (prev === z ? prev : z));
    });
    // Hata ayıklama/e2e için kamera durumu DOM'da okunabilir (yalnızca moveend'de yazılır, maliyeti yok).
    map.on("moveend", () => {
      const el = containerRef.current;
      if (!el) return;
      const c = map.getCenter();
      el.dataset.lat = c.lat.toFixed(2);
      el.dataset.lon = c.lng.toFixed(2);
      el.dataset.zoom = map.getZoom().toFixed(2);
      el.dataset.pitch = map.getPitch().toFixed(1);
      el.dataset.bearing = map.getBearing().toFixed(1);
    });

    return () => {
      disposed = true;
      ro.disconnect();
      seqRef.current += 1;
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // 1b) Altlık: tema/uydu değişince katman görünürlüğü ve zemin rengi güncellenir (kalkanlar korunur).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    // Açık/koyu altlık her zaman yüklü kalır (karolar önceden iner) ve yalnızca opaklıkla değişir: geçiş gecikmesiz.
    for (const id of ["light", "dark"] as const) map.setPaintProperty(id, "raster-opacity", id === basemap ? 1 : 0);
    for (const id of ["sat", "labels"] as const) map.setLayoutProperty(id, "visibility", basemap === "sat" ? "visible" : "none");
    map.setPaintProperty("bg", "background-color", BG[basemap]);
    map.setPaintProperty("hill", "hillshade-exaggeration", basemap === "sat" ? 0.3 : 0.18);
    const shadow = basemap === "light" ? "#64748b" : "#000000";
    map.setPaintProperty("hill", "hillshade-shadow-color", shadow);
    map.setPaintProperty("hill", "hillshade-accent-color", shadow);
    map.setPaintProperty("tr-mask", "fill-color", MASK_PAINT[basemap].color);
    map.setPaintProperty("tr-mask", "fill-opacity", MASK_PAINT[basemap].opacity);
    map.setPaintProperty("tr-border", "line-color", BORDER_COLOR[basemap]);
    // 3D arazi açıkken MapLibre, üstüne giydirilen katmanları (altlık, maske) önbellekli dokudan çizer; görünürlük/renk
    // değişimi ve yeni altlığın karoları sonradan geldiğinde ekran bir etkileşime kadar eski kalabilir. Bu yüzden arazi
    // hemen, sonraki karede, yeni altlık karoları geldikçe ve harita boşa çıkınca (idle) yeniden kurulur.
    const refresh = () => {
      const t = map.getTerrain();
      if (t) {
        map.setTerrain(null);
        map.setTerrain(t);
      }
      map.triggerRepaint();
    };
    let quiet: number | undefined;
    const scheduleRefresh = () => {
      window.clearTimeout(quiet);
      quiet = window.setTimeout(refresh, 200);
    };
    const onSourceData = (e: { sourceId?: string; dataType?: string }) => {
      if (e.dataType === "source" && e.sourceId === basemap) scheduleRefresh();
    };
    refresh();
    const raf = requestAnimationFrame(refresh);
    map.on("sourcedata", onSourceData);
    map.once("idle", scheduleRefresh);
    const stop = window.setTimeout(() => map.off("sourcedata", onSourceData), 8000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(quiet);
      window.clearTimeout(stop);
      map.off("sourcedata", onSourceData);
    };
  }, [ready, basemap]);

  // 1c) Koroplet: skorlar ya da görünürlük değişince veri/katman güncellenir.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    applyProvinceState(map, provinceScores, provinceLayer);
  }, [ready, provinceScores, provinceLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of ["prov-fill", "prov-line"]) map.setLayoutProperty(id, "visibility", showProvinces ? "visible" : "none");
  }, [ready, showProvinces]);

  // 1c) AFAD deprem tehlike (PGA) görseli: aç/kapa ve altlık değişiminde yeniden ekleme
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let gone = false;
    const apply = () =>
      loadHazardGrid()
        .then((g) => !gone && ensureHazardLayer(map, hazardRef.current, g.bounds))
        .catch(() => {});
    apply();
    const restore = () => {
      if (!map.getLayer("pga-raster")) apply();
    };
    map.on("styledata", restore);
    return () => {
      gone = true;
      map.off("styledata", restore);
    };
  }, [ready, showHazard]);

  // 1c') Diri fay katmanı: aç/kapa, stil değişiminde yeniden yükleme ve fay balonu (üzerine gelince / tıklayınca)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    ensureFaultLayers(map, showFaults);
    // Altlık/stil değişse bile katman kaybolmaz: eksikse yeniden eklenir.
    const restore = () => {
      if (!map.getLayer("faults-hit")) ensureFaultLayers(map, faultsRef.current);
    };
    map.on("styledata", restore);

    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 8, className: "sur-popup", maxWidth: "240px" });
    const show = (e: { lngLat: { lng: number; lat: number }; features?: GeoJSON.Feature[] }) => {
      const p = e.features?.[0]?.properties;
      if (!p || !faultsRef.current) return closePopup(popup);
      const rate = Number(p.rate);
      const main = rate >= MAIN_FAULT_RATE;
      const name = String(p.fault_name ?? "").trim() || `${nearestProvince(e.lngLat.lng, e.lngLat.lat)} yakınları fay segmenti`;
      const rateText = p.net_slip_rate && p.net_slip_rate !== "None" ? `${rate.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} mm/yıl` : "belirsiz";
      openPopup(
        map,
        popup,
        [e.lngLat.lng, e.lngLat.lat],
        `<div class="text-xs"><div class="font-bold" style="color:color-mix(in srgb, ${main ? FAULT_MAIN_COLOR : FAULT_MINOR_COLOR} var(--pop-mix), #000)">${escapeHtml(name)}${main ? " · ana fay" : ""}</div>` +
          `<div>${escapeHtml(slipTypeTr(String(p.slip_type)))}</div><div class="opacity-80">Kayma hızı: ${escapeHtml(rateText)}</div>` +
          `<div class="opacity-60">${escapeHtml(String(p.catalog_id ?? ""))} · MTA / TUCBS</div></div>`,
      );
    };
    const onEnter = (e: MapLayerMouseEvent) => {
      overMarkerRef.current = true;
      map.getCanvas().style.cursor = "pointer";
      show(e);
    };
    const onLeave = () => {
      overMarkerRef.current = false;
      map.getCanvas().style.cursor = "crosshair";
      closePopup(popup);
    };
    map.on("mouseenter", "faults-hit", onEnter);
    map.on("mousemove", "faults-hit", show);
    map.on("mouseleave", "faults-hit", onLeave);
    map.on("click", "faults-hit", show);
    return () => {
      map.off("styledata", restore);
      map.off("mouseenter", "faults-hit", onEnter);
      map.off("mousemove", "faults-hit", show);
      map.off("mouseleave", "faults-hit", onLeave);
      map.off("click", "faults-hit", show);
      overMarkerRef.current = false;
      closePopup(popup);
    };
  }, [ready, showFaults, openPopup, closePopup]);

  // 1d) İl üzerine gelince ad + skor balonu
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 10, className: "sur-popup", maxWidth: "220px" });
    let grid: Awaited<ReturnType<typeof loadHazardGrid>> | null = null;
    loadHazardGrid().then((g) => (grid = g)).catch(() => {});
    const pgaLine = (lon: number, lat: number) => {
      const v = hazardRef.current && grid ? pgaAt(grid, lon, lat) : null;
      return v == null ? "" : `<div class="opacity-80">PGA ${escapeHtml(v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))} g · ${escapeHtml(hazardClass(v))}</div><div class="opacity-60" style="font-size:10px">475 yıl · %10 · AFAD</div>`;
    };
    const onMove = (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      const score = Number(f?.state?.score ?? -1);
      // İşaretçi üzerindeyken (fare olayları haritaya kabarcıklanır) il balonu açılmaz.
      if (!f || score < 0 || !showRef.current || overMarkerRef.current) return closePopup(popup);
      const color = String(f.state?.color ?? "#94a3b8");
      openPopup(
        map,
        popup,
        [e.lngLat.lng, e.lngLat.lat],
        `<div class="text-xs"><div class="font-bold">${escapeHtml(String(f.properties?.name))}</div><div style="color:color-mix(in srgb, ${color} var(--pop-mix), #000)">${escapeHtml(layerMetric(layerRef.current))} ${escapeHtml(layerValueText(layerRef.current, score))} · ${escapeHtml(String(f.state?.label ?? ""))}</div>${pgaLine(e.lngLat.lng, e.lngLat.lat)}</div>`,
      );
    };
    const onLeave = () => closePopup(popup);
    map.on("mousemove", "prov-fill", onMove);
    map.on("mouseleave", "prov-fill", onLeave);
    return () => {
      map.off("mousemove", "prov-fill", onMove);
      map.off("mouseleave", "prov-fill", onLeave);
      closePopup(popup);
    };
  }, [ready, openPopup, closePopup]);

  // 2) Savunma halkası: seçili şehre ve senaryo rengine göre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !selected) return;
    const color = scoreBand(selected.scenarios[scenario].score).color;
    map.getSource<GeoJSONSource>("zone")?.setData(zoneData(selected.lat, selected.lon, color));
  }, [ready, selected, scenario]);

  // 3) Şehir kalkanları
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const created: { marker: Marker; popup: Popup }[] = cities.map((c) => {
      const result = c.scenarios[scenario];
      const band = scoreBand(result.score);
      const el = shieldElement(c, result.score, c.id === selectedId, hasNeighbourBelow(c, cities));
      el.style.zIndex = c.id === selectedId ? "10" : "1";
      el.addEventListener("click", (ev) => {
        ev.stopPropagation(); // harita tıklaması (özel nokta analizi) tetiklenmesin
        selectRef.current(c.id);
      });
      const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 34, className: "sur-popup", maxWidth: "260px" });
      const html = `<div class="text-xs"><div class="font-bold">${escapeHtml(c.flag)} ${escapeHtml(c.name)}</div>
        <div style="color:color-mix(in srgb, ${band.color} var(--pop-mix), #000)">Dayanıklılık ${result.score}/100 · ${escapeHtml(band.label)}</div>
        <div class="text-[10px]" style="opacity:.7">${c.indicators.currentTemp.toFixed(1)}°C · ${c.indicators.elevation.toFixed(0)} m rakım</div></div>`;
      el.addEventListener("mouseenter", () => {
        overMarkerRef.current = true;
        openPopup(map, popup, [c.lon, c.lat], html);
      });
      el.addEventListener("mouseleave", () => {
        overMarkerRef.current = false;
        closePopup(popup);
      });
      return { marker: new Marker({ element: el }).setLngLat([c.lon, c.lat]).addTo(map), popup };
    });
    return () => {
      overMarkerRef.current = false;
      for (const { marker, popup } of created) {
        closePopup(popup);
        marker.remove();
      }
    };
  }, [ready, cities, scenario, selectedId, openPopup, closePopup]);

  // 4) Mikro bölge işaretçileri (yeterince yakınlaşınca)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !zoomedIn) return;
    const created = hotspots.map((h) => {
      const el = hotspotElement(h);
      el.style.zIndex = "15";
      el.addEventListener("click", (ev) => ev.stopPropagation());
      const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 14, className: "sur-popup", maxWidth: "260px" });
      const html = `<div class="text-xs"><div class="font-bold">#${h.rank} ${escapeHtml(h.name)}</div>
        <div style="color:color-mix(in srgb, ${RISK_META[h.risk].color} var(--pop-mix), #000)">${escapeHtml(RISK_META[h.risk].label)} · öncelik ${h.priority} · $${h.budgetM}M</div>
        <div class="text-[10px]" style="opacity:.7">${escapeHtml(h.intervention)}</div></div>`;
      el.addEventListener("mouseenter", () => {
        overMarkerRef.current = true;
        openPopup(map, popup, [h.lon, h.lat], html);
      });
      el.addEventListener("mouseleave", () => {
        overMarkerRef.current = false;
        closePopup(popup);
      });
      return { marker: new Marker({ element: el }).setLngLat([h.lon, h.lat]).addTo(map), popup };
    });
    return () => {
      overMarkerRef.current = false;
      for (const { marker, popup } of created) {
        closePopup(popup);
        marker.remove();
      }
    };
  }, [ready, zoomedIn, hotspots, selectedId, openPopup, closePopup]);

  // 5) Analiz bekleyen nokta
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !pendingPoint) return;
    const marker = new Marker({ element: pendingElement() }).setLngLat([pendingPoint.lon, pendingPoint.lat]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [ready, pendingPoint]);

  // 6) Kamera: Sky-Zoom sekansı ya da düz uçuş
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;
    const token = ++seqRef.current;
    map.stop();

    const setPhaseAll = (p: CameraPhase) => {
      setPhase(p);
      phaseCbRef.current?.(p);
    };

    if (!focus.dive) {
      setPhaseAll("idle");
      map.flyTo({ center: [focus.lon, focus.lat], zoom: Math.max(1, focus.zoom + LEGACY_ZOOM_OFFSET), pitch: 0, bearing: 0, duration: 1400, essential: true });
      return;
    }

    setHud({ label: focus.label ?? "", lat: focus.lat, lon: focus.lon });
    void runSkyZoom(
      map,
      { lat: focus.lat, lon: focus.lon },
      {
        isCancelled: () => seqRef.current !== token,
        onPhase: (p) => {
          if (seqRef.current !== token) return;
          setPhaseAll(p);
          if (!soundRef.current) return;
          if (p === "ascent") sfxWhoosh(1.0);
          else if (p === "pan") sfxWhoosh(1.3, 0.04);
          else if (p === "dive-1") sfxTick(660);
          else if (p === "dive-2") sfxTick(880);
          else if (p === "dive-3") sfxTick(1175, 0.09);
        },
      },
    ).then(() => {
      if (seqRef.current === token) setPhaseAll("idle");
    });
  }, [focus, ready]);

  if (error) {
    return (
      <div className="grid h-full w-full place-items-center bg-slate-950 p-6 text-center text-sm text-amber-300" role="alert">
        {error}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-slate-950" data-tone={basemap === "light" ? "light" : "dark"}>
      {/* MapLibre CSS'i .maplibregl-map için position: relative verir; absolute/inset-0 ezilir ve yükseklik 0 olur.
          Bu yüzden konteynere açık h-full/w-full veriyoruz. */}
      <div ref={containerRef} className="h-full w-full" />
      {showHazard && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 w-60 rounded-lg border border-slate-700/70 bg-slate-950/85 p-2 text-[10px] text-slate-200 shadow-lg backdrop-blur" role="img" aria-label={`${HAZARD_NOTE}. ${HAZARD_CREDIT}`}>
          <div className="font-semibold">Deprem Tehlikesi · PGA (g)</div>
          <div className="mt-1 h-2 rounded-full" style={{ background: HAZARD_GRADIENT }} />
          <div className="mt-0.5 flex justify-between tabular-nums text-slate-400">
            <span>0,0</span>
            <span>0,1</span>
            <span>0,2</span>
            <span>0,3</span>
            <span>0,4</span>
            <span>0,5+</span>
          </div>
          <div className="mt-0.5 flex justify-between text-slate-400">
            <span>Düşük</span>
            <span>Orta</span>
            <span>Yüksek</span>
          </div>
          <div className="mt-1 leading-tight text-slate-400">50 yılda aşılma olasılığı %10 (tekrarlanma periyodu 475 yıl)</div>
          <div className="leading-tight text-slate-500">{HAZARD_CREDIT}</div>
        </div>
      )}
      <TransitionHud phase={phase} label={hud.label} lat={hud.lat} lon={hud.lon} soundOn={soundOn} onToggleSound={() => setSoundOn((v) => !v)} />
    </div>
  );
}
