"use client";

import { Activity, Check, FileText, Gauge, GitCompareArrows, Hourglass, Landmark, Layers, ListOrdered, Minimize2, Crosshair, Pause, Play, Share2, ShieldCheck, Wind, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import LayerPicker from "@/components/LayerPicker";
import FaultToggle from "@/components/FaultToggle";
import HazardToggle from "@/components/HazardToggle";
import ThemeToggle from "@/components/ThemeToggle";
import { layerLegend, type ProvinceLayer } from "@/lib/provinceScores";
import { useYearPlayer } from "@/lib/useYearPlayer";
import { TODAY_YEAR, YEAR_MAX, YEAR_MIN, eraOf, scoreBand } from "@/lib/climateEngine";
import type { CityAnalysis, PathKey, ScenarioKey } from "@/lib/types";

export type DrawerKey = "provinces" | "pm25" | "xai" | "plan" | "budget" | "hotspot" | "timeline" | "compare";

interface Props {
  cities: CityAnalysis[];
  selectedId: string;
  scenario: ScenarioKey;
  loading: Record<string, boolean>;
  customId: string;
  year: number;
  path: PathKey;
  onYearChange: (y: number) => void;
  onYearCommit: () => void;
  onPathChange: (p: PathKey) => void;
  onSelect: (id: string) => void;
  onProposal: () => void;
  onExit: () => void;
  onShare: () => void;
  shared: boolean;
  showProvinces: boolean;
  provinceLayer: ProvinceLayer;
  onLayerChange: (l: ProvinceLayer) => void;
  onToggleProvinces: () => void;
  showFaults: boolean;
  onFaultsChange: (on: boolean) => void;
  showHazard: boolean;
  onHazardChange: (on: boolean) => void;
  /** PM2.5 katmanı seçiliyken yıl/ay seçici. */
  pm25Controls?: ReactNode;
  renderDrawer: (key: DrawerKey) => ReactNode;
}

const QUICK_YEARS = [1453, 1900, 2000, TODAY_YEAR, 2035, YEAR_MAX];

const DOCK: { key: DrawerKey; label: string; Icon: typeof Gauge }[] = [
  { key: "provinces", label: "İller", Icon: ListOrdered },
  { key: "pm25", label: "Hava", Icon: Wind },
  { key: "xai", label: "XAI skor", Icon: Gauge },
  { key: "plan", label: "Plan", Icon: ShieldCheck },
  { key: "budget", label: "Bütçe", Icon: Landmark },
  { key: "hotspot", label: "Mikro bölge", Icon: Crosshair },
  { key: "timeline", label: "600 Yıl", Icon: Hourglass },
  { key: "compare", label: "Karşılaştır", Icon: GitCompareArrows },
];

const WIDE: DrawerKey[] = ["timeline", "compare", "pm25"];
const hud = "bg-slate-950/85 backdrop-blur-md border border-slate-700/70 shadow-lg";

/** Haritaya Odaklan modu: tam ekran harita üzerinde şeffaf kontrol katmanı (şehirler, zaman, dock, yan çekmece). */
export default function MapFocusHud(p: Props) {
  const [open, setOpen] = useState<DrawerKey | null>(null);
  const player = useYearPlayer(p.year, p.onYearChange, p.onYearCommit);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Arama kutusu / yazı alanlarında Esc kendi davranışını korusun.
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      if (open) setOpen(null);
      else p.onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, p]);

  const wide = open ? WIDE.includes(open) : false;

  return (
    <>
      {/* Üst sol: marka + şehirler */}
      <div className={`absolute left-3 top-3 z-[800] flex max-w-[calc(100%-7.5rem)] items-center gap-2 rounded-xl p-1.5 pr-2 lg:max-w-[calc(100%-35rem)] ${hud}`}>
        <div className="hidden shrink-0 pl-2 pr-1 sm:block">
          <div className="text-[11px] font-black uppercase tracking-[0.2em] text-white">SurHattı</div>
        </div>
        <div className="flex min-w-0 gap-1 overflow-x-auto" role="tablist" aria-label="Şehir seçimi">
          {p.cities.map((c) => {
            const s = c.scenarios[p.scenario].score;
            const band = scoreBand(s);
            const active = c.id === p.selectedId;
            return (
              <button
                key={c.id}
                role="tab"
                aria-selected={active}
                onClick={() => p.onSelect(c.id)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                  active ? "border-emerald-500/70 bg-emerald-500/10 text-white" : "border-transparent text-slate-300 hover:bg-slate-800/60"
                }`}
              >
                <span>{c.flag}</span>
                <span>{c.id === p.customId ? c.shortName : c.name}</span>
                <span className="rounded px-1.5 font-mono text-[10px] font-black text-[#020617]" style={{ background: band.color }}>
                  {p.loading[c.id] ? "…" : s}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Üst sağ: tema + çıkış */}
      <div className="absolute right-3 top-3 z-[950] flex items-center gap-2">
        <ThemeToggle />
        <button
          onClick={p.onShare}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition hover:border-emerald-400/60 ${hud}`}
          title="Bağlantıyı kopyala"
        >
          {p.shared ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
          <span className="hidden sm:inline">{p.shared ? "Kopyalandı" : "Paylaş"}</span>
        </button>
        <button
          onClick={p.onExit}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition hover:border-emerald-400/60 ${hud}`}
          title="Odak modundan çık (Esc)"
        >
          <Minimize2 className="h-4 w-4" /> Çık
        </button>
      </div>

      {/* Alt sol: zaman paneli + dock */}
      <div className="absolute bottom-3 left-3 z-[800] flex w-[min(640px,calc(100%-1.5rem))] flex-col gap-2">
        <div className={`rounded-xl p-3 ${hud}`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              onClick={player.toggle}
              aria-label={player.playing ? "Animasyonu durdur" : "Yılları oynat"}
              title={player.playing ? "Durdur" : "Yılları oynat"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 transition hover:bg-emerald-500/20"
            >
              {player.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <div className="min-w-[84px]">
              <div className="font-mono text-2xl font-black leading-none text-white">{p.year}</div>
              <div className="mt-0.5 truncate text-[10px] font-semibold text-amber-300">{eraOf(p.year)}</div>
            </div>
            <div className="min-w-[160px] flex-1">
              <input
                type="range"
                min={YEAR_MIN}
                max={YEAR_MAX}
                step={1}
                value={p.year}
                onChange={(e) => {
                  player.stop();
                  p.onYearChange(Number(e.target.value));
                }}
                onPointerUp={p.onYearCommit}
                onKeyUp={p.onYearCommit}
                aria-label="Yıl seç"
                className="h-2 w-full cursor-pointer accent-emerald-600"
              />
              <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Hızlı yıl seçimi">
                {QUICK_YEARS.map((y) => (
                  <button
                    key={y}
                    onClick={() => {
                      player.stop();
                      p.onYearChange(y);
                      p.onYearCommit();
                    }}
                    aria-pressed={y === p.year}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                      y === p.year ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300" : "border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {y === TODAY_YEAR ? "Bugün" : y}
                  </button>
                ))}
              </div>
            </div>
            <div role="radiogroup" aria-label="Gelecek yolu" className={`flex gap-1 ${p.year > TODAY_YEAR ? "" : "pointer-events-none opacity-40"}`}>
              {(
                [
                  { key: "crisis", label: "Önlem yok", on: "border-red-500/60 bg-red-500/10 text-red-300" },
                  { key: "resilient", label: "SurHattı planı", on: "border-emerald-500/60 bg-emerald-500/10 text-emerald-300" },
                ] as { key: PathKey; label: string; on: string }[]
              ).map((x) => (
                <button
                  key={x.key}
                  role="radio"
                  aria-checked={p.path === x.key}
                  onClick={() => p.onPathChange(x.key)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${p.path === x.key ? x.on : "border-slate-700 text-slate-400"}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
          </div>
          <div className={`mt-2 ${p.showProvinces ? "" : "hidden"}`}>
            <LayerPicker value={p.provinceLayer} onChange={p.onLayerChange} compact />
            {p.provinceLayer === "pm25" && <div className="mt-1.5">{p.pm25Controls}</div>}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <FaultToggle checked={p.showFaults} onChange={p.onFaultsChange} compact />
            <HazardToggle checked={p.showHazard} onChange={p.onHazardChange} compact />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
            <Activity className="h-3 w-3" />
            {layerLegend(p.provinceLayer).map((x) => (
              <span key={x.l} className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ background: x.c }} />
                {x.l}
              </span>
            ))}
          </div>
        </div>

        <nav aria-label="Odak modu panelleri" className={`flex gap-1 overflow-x-auto rounded-xl p-1.5 ${hud}`}>
          {DOCK.map(({ key, label, Icon }) => (
            <button
              key={key}
              onClick={() => setOpen((cur) => (cur === key ? null : key))}
              aria-pressed={open === key}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                open === key ? "seg-active" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
          <button
            onClick={p.onToggleProvinces}
            aria-pressed={p.showProvinces}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              p.showProvinces ? "text-emerald-300" : "text-slate-400 hover:text-white"
            } hover:bg-slate-800/60`}
            title="İl skor renklerini göster/gizle"
          >
            <Layers className="h-3.5 w-3.5" /> İl renkleri
          </button>
          <button
            onClick={p.onProposal}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/10"
          >
            <FileText className="h-3.5 w-3.5" /> Teklif
          </button>
        </nav>
      </div>

      {/* Sağ çekmece */}
      {open && (
        <aside
          role="dialog"
          aria-label={DOCK.find((d) => d.key === open)?.label}
          className={`tab-body absolute bottom-3 right-3 top-[60px] z-[850] overflow-y-auto rounded-xl p-4 pt-11 ${hud} ${
            wide ? "w-[min(760px,calc(100%-1.5rem))]" : "w-[min(440px,calc(100%-1.5rem))]"
          }`}
        >
          <button onClick={() => setOpen(null)} aria-label="Paneli kapat" className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
          {p.renderDrawer(open)}
        </aside>
      )}
    </>
  );
}
