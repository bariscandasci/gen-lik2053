"use client";

import { ChevronDown, ChevronUp, MapPin } from "lucide-react";
import AnimatedNumber from "@/components/AnimatedNumber";
import { RISK_KEYS, RISK_META, scenarioMeta, scoreBand } from "@/lib/climateEngine";
import { CATALOG_CAVEAT, CATALOG_CAVEAT_SHORT, pgaText, quakeFor } from "@/data/earthquake";
import { useInk } from "@/lib/theme";
import type { CityAnalysis, ScenarioKey, TimeState } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  scenario: ScenarioKey;
  time: TimeState;
  loading: boolean;
  open: boolean;
  onToggle: () => void;
  onDetail: () => void;
}

/** Harita üzerinde daraltılabilir özet: seçili ilin direnç skoru ve bütün alt riskler. */
export default function MapSummaryCard({ analysis, scenario, time, loading, open, onToggle, onDetail }: Props) {
  const result = analysis.scenarios[scenario];
  const band = scoreBand(result.score);
  const meta = scenarioMeta(scenario, time);
  const ink = useInk();
  // Tüm riskler (deprem dahil), en yüksekten en düşüğe.
  const ranked = RISK_KEYS.map((k) => ({ k, v: result.risks[k].value })).sort((a, b) => b.v - a.v);
  const quake = quakeFor(analysis.reference.air?.province ?? null);

  return (
    <div className="pointer-events-auto absolute right-3 top-3 z-[600] w-[min(300px,calc(100%-1.5rem))] rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-100 shadow-lg backdrop-blur" role="region" aria-label="Seçili il özeti">
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 truncate text-sm font-bold text-white">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">{analysis.name}</span>
          </div>
          <div className="truncate text-[10px] text-slate-400">
            {meta.label} · {meta.sub}
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono text-2xl font-black leading-none" style={{ color: ink(band.color) }}>
            {loading ? "…" : <AnimatedNumber value={result.score} />}
          </div>
          <div className="text-[10px] font-semibold" style={{ color: ink(band.color) }}>
            {band.label}
          </div>
        </div>
        {open ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />}
      </button>
      {open && (
        <div className="border-t border-slate-800 px-3 pb-3 pt-2">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Riskler (yüksek = kötü)</div>
          <ul className="space-y-1">
            {ranked.map(({ k, v }) => (
              <li key={k} className="text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">{RISK_META[k].label}</span>
                  <span className="font-mono font-bold" style={{ color: ink(RISK_META[k].color) }}>
                    {Math.round(v)}
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--track)" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(2, Math.min(100, v))}%`, background: RISK_META[k].color }} />
                </div>
              </li>
            ))}
          </ul>
          {quake && (
            <div className="mt-2 text-[10px] leading-snug text-slate-400" title={CATALOG_CAVEAT}>
              {pgaText(quake)} · M≥4 deprem {quake.m4.toLocaleString("tr-TR")} · en büyük M{quake.maxMagnitude.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} <span className="opacity-80">({CATALOG_CAVEAT_SHORT})</span>
            </div>
          )}
          {analysis.id === "custom" && (
            <div className="mt-2 font-mono text-[10px] text-slate-400">
              {analysis.lat.toFixed(3)}, {analysis.lon.toFixed(3)}
            </div>
          )}
          <button onClick={onDetail} className="mt-2.5 w-full rounded-lg border border-emerald-500/50 bg-emerald-500/10 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20">
            Detaylı analiz →
          </button>
        </div>
      )}
    </div>
  );
}
