"use client";

import { Globe2, Leaf, Loader2, ShieldHalf, Wifi, WifiOff } from "lucide-react";
import MapSearch from "@/components/MapSearch";
import { greenAISavings, scoreBand } from "@/lib/climateEngine";
import type { PlaceResult } from "@/lib/search";
import type { CityAnalysis, ScenarioKey } from "@/lib/types";

interface Props {
  cities: CityAnalysis[];
  selectedId: string;
  scenario: ScenarioKey;
  loading: Record<string, boolean>;
  analysisCount: number;
  demoMode: boolean;
  anyLoading: boolean;
  onSelect: (id: string) => void;
  onPickCountry: (place: PlaceResult) => void;
  onToggleDemo: () => void;
  onGlobal: () => void;
}

const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(3)}°${v >= 0 ? pos : neg}`;

/** Üst bar: logo, seçili nokta, hızlı şehir geçişi, arama ve küçük durum düğmeleri. */
export default function TopBar({ cities, selectedId, scenario, loading, analysisCount, demoMode, anyLoading, onSelect, onPickCountry, onToggleDemo, onGlobal }: Props) {
  const selected = cities.find((c) => c.id === selectedId);
  const green = greenAISavings(analysisCount);

  return (
    <header className="pointer-events-none absolute inset-x-3 top-3 z-30 flex flex-wrap items-stretch gap-2">
      <div className="panel pointer-events-auto flex items-center gap-3 px-3 py-2">
        <ShieldHalf className="h-5 w-5 text-amber-300" aria-hidden />
        <div className="leading-tight">
          <h1 className="text-sm font-black tracking-[0.22em] text-white">SURHATTI</h1>
          {selected && (
            <p className="font-mono text-[10px] text-zinc-400">
              {selected.flag} {selected.shortName} · {coord(selected.lat, "N", "S")} {coord(selected.lon, "E", "W")}
            </p>
          )}
        </div>
      </div>

      <nav aria-label="Hızlı şehir geçişi" className="panel pointer-events-auto flex min-w-0 max-w-full items-center gap-1 overflow-x-auto px-1.5 py-1.5">
        {cities.map((c) => {
          const s = c.scenarios[scenario].score;
          const active = c.id === selectedId;
          return (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              aria-current={active}
              className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                active ? "border-amber-300/60 bg-amber-300/10 text-white" : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
              }`}
            >
              <span>{c.flag}</span>
              <span>{c.shortName}</span>
              <span className="rounded px-1 font-mono text-[10px] font-black text-zinc-950" style={{ background: scoreBand(s).color }}>
                {loading[c.id] ? "…" : s}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="pointer-events-auto w-[260px] sm:w-[300px]">
        <MapSearch inline cities={cities} busy={Boolean(loading.custom)} onPickCity={onSelect} onPickCountry={onPickCountry} />
      </div>

      <div className="pointer-events-auto ml-auto flex items-center gap-1.5">
        <div
          className="panel hidden items-center gap-1.5 px-2.5 py-2 font-mono text-[10px] text-zinc-300 lg:flex"
          title="Yeşil YZ: büyük bir LLM yerine hafif hibrit motor kullanıldığı için tasarruf edilen kaynak (COP31 Antalya taahhüdü)"
        >
          {anyLoading ? <Loader2 className="h-3 w-3 animate-spin text-amber-300" /> : <Leaf className="h-3 w-3 text-emerald-300" />}
          {green.waterSavedMl.toFixed(1)} ml · {green.energySavedWh.toFixed(2)} Wh
        </div>
        <button
          onClick={onToggleDemo}
          aria-pressed={demoMode}
          title="Demo Modu: ağ çağrısı yapmaz; önbellek ve yedek veriyle çalışır (sunumda internet sorununa karşı)"
          className={`panel flex items-center gap-1 px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider ${demoMode ? "!border-amber-400/70 text-amber-200" : "text-zinc-300 hover:text-white"}`}
        >
          {demoMode ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />} Demo
        </button>
        <button onClick={onGlobal} title="Küresel görünüm" aria-label="Küresel görünüm" className="panel px-2.5 py-2 text-zinc-300 hover:text-white">
          <Globe2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
