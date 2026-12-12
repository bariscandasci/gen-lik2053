"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { RISK_META, scoreBand } from "@/lib/climateEngine";
import type { CityAnalysis, HotspotTarget, ScenarioKey } from "@/lib/types";

export interface MapFocus {
  lat: number;
  lon: number;
  zoom: number;
  key: number;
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
}

const CARTO_KEY = process.env.NEXT_PUBLIC_CARTO_API_KEY;
const DATA_ATTRIBUTION = 'Veri: <a href="https://open-meteo.com">Open-Meteo</a>';

// CARTO Dark Matter artık API anahtarı istiyor; anahtar yoksa anahtarsız Esri Dark Gray Canvas kullanılır.
function BaseLayers() {
  if (CARTO_KEY) {
    return (
      <TileLayer
        attribution={`&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a> · ${DATA_ATTRIBUTION}`}
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_KEY)}`}
      />
    );
  }
  return (
    <>
      <TileLayer
        attribution={`Tiles &copy; <a href="https://www.esri.com">Esri</a> · ${DATA_ATTRIBUTION}`}
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        maxNativeZoom={16}
      />
      <TileLayer
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
        maxNativeZoom={16}
        opacity={0.8}
      />
    </>
  );
}

function hasNeighbourBelow(city: CityAnalysis, all: CityAnalysis[]) {
  return all.some((o) => o.id !== city.id && Math.abs(o.lon - city.lon) < 8 && o.lat < city.lat && city.lat - o.lat < 8);
}

function shieldIcon(city: CityAnalysis, score: number, selected: boolean, labelAbove: boolean) {
  const band = scoreBand(score);
  // Daha düşük skor → daha hızlı nabız (alarm hissi)
  const duration = band.tone === "red" ? 1.2 : band.tone === "orange" ? 2 : 3;
  return L.divIcon({
    className: "shield-icon",
    iconSize: [64, 64],
    iconAnchor: [32, 32],
    html: `
      <div class="shield ${selected ? "is-selected" : ""}" style="--c:${band.color};--d:${duration}s">
        <span class="ring"></span><span class="ring r2"></span><span class="ring r3"></span>
        <span class="core">${score}</span>
        <span class="shield-label${labelAbove ? " above" : ""}">${city.flag} ${city.shortName}</span>
      </div>`,
  });
}

const pendingIcon = L.divIcon({
  className: "shield-icon",
  iconSize: [64, 64],
  iconAnchor: [32, 32],
  html: `<div class="shield" style="--c:#f5c451;--d:0.9s"><span class="ring"></span><span class="ring r2"></span><span class="core">…</span></div>`,
});

function hotspotIcon(h: HotspotTarget) {
  return L.divIcon({
    className: "shield-icon",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div class="hotspot-pin" style="--c:${RISK_META[h.risk].color}"><span>${h.rank}</span></div>`,
  });
}

const HOTSPOT_MIN_ZOOM = 8;

function HotspotLayer({ hotspots, cityId }: { hotspots: HotspotTarget[]; cityId: string }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  if (zoom < HOTSPOT_MIN_ZOOM) return null;
  return (
    <>
      {hotspots.map((h) => (
        <Marker key={`${cityId}-${h.id}`} position={[h.lat, h.lon]} icon={hotspotIcon(h)} zIndexOffset={1500}>
          <Tooltip direction="top" offset={[0, -12]} className="sur-tooltip">
            <div className="max-w-[220px] text-xs">
              <div className="font-bold">
                #{h.rank} {h.name}
              </div>
              <div style={{ color: RISK_META[h.risk].color }}>
                {RISK_META[h.risk].label} · öncelik {h.priority} · ${h.budgetM}M
              </div>
              <div className="whitespace-normal text-[10px] text-slate-400">{h.intervention}</div>
            </div>
          </Tooltip>
        </Marker>
      ))}
    </>
  );
}

function FocusController({ focus }: { focus: MapFocus | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    map.flyTo([focus.lat, focus.lon], focus.zoom, { duration: 1.4 });
  }, [focus, map]);
  return null;
}

function ClickHandler({ onMapClick }: { onMapClick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e) {
      const lon = ((((e.latlng.lng + 180) % 360) + 360) % 360) - 180;
      onMapClick(e.latlng.lat, lon);
    },
  });
  return null;
}

export default function DefenseMap({ cities, selectedId, scenario, focus, pendingPoint, hotspots, onSelect, onMapClick }: Props) {
  const selected = cities.find((c) => c.id === selectedId);
  const icons = useMemo(
    () =>
      Object.fromEntries(
        cities.map((c) => [c.id, shieldIcon(c, c.scenarios[scenario].score, c.id === selectedId, hasNeighbourBelow(c, cities))]),
      ),
    [cities, scenario, selectedId],
  );

  return (
    <MapContainer
      center={[22, 30]}
      zoom={2}
      minZoom={2}
      maxZoom={12}
      worldCopyJump
      scrollWheelZoom
      className="h-full w-full"
      // Esri/CARTO karoları yüklenemezse harita beyaz/gri kalmasın; kalkanlar koyu zeminde görünür kalsın.
      style={{ background: "#020617" }}
    >
      <BaseLayers />
      <FocusController focus={focus} />
      <ClickHandler onMapClick={onMapClick} />

      {selected && (
        <Circle
          key={`${selected.id}-${scenario}`}
          center={[selected.lat, selected.lon]}
          radius={45000}
          pathOptions={{
            color: scoreBand(selected.scenarios[scenario].score).color,
            weight: 2,
            dashArray: "6 6",
            fillOpacity: 0.12,
            className: "shield-zone",
          }}
        />
      )}

      {cities.map((c) => {
        const result = c.scenarios[scenario];
        const band = scoreBand(result.score);
        return (
          <Marker
            key={c.id}
            position={[c.lat, c.lon]}
            icon={icons[c.id]}
            zIndexOffset={c.id === selectedId ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(c.id) }}
          >
            <Tooltip direction="top" offset={[0, -28]} className="sur-tooltip">
              <div className="text-xs">
                <div className="font-bold">
                  {c.flag} {c.name}
                </div>
                <div style={{ color: band.color }}>
                  Dayanıklılık {result.score}/100 · {band.label}
                </div>
                <div className="text-[10px] text-slate-400">
                  {c.indicators.currentTemp.toFixed(1)}°C · {c.indicators.elevation.toFixed(0)} m rakım
                </div>
              </div>
            </Tooltip>
          </Marker>
        );
      })}

      <HotspotLayer hotspots={hotspots} cityId={selectedId} />

      {pendingPoint && <Marker position={[pendingPoint.lat, pendingPoint.lon]} icon={pendingIcon} interactive={false} />}
    </MapContainer>
  );
}
