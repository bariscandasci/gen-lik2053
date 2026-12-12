"use client";

import { Cpu, Droplets, Leaf, ShieldHalf, Zap } from "lucide-react";
import AnimatedNumber from "@/components/AnimatedNumber";
import { PRESET_SCENARIOS, SCENARIO_META, YEAR_MIN, eraOf, greenAISavings, type PresetScenarioKey } from "@/lib/climateEngine";
import type { ScenarioKey } from "@/lib/types";

interface Props {
  scenario: ScenarioKey;
  onScenarioChange: (s: ScenarioKey) => void;
  /** Zaman Makinesi'nde seçili yıl; "1453" kısayolunun etkin olup olmadığını belirler. */
  year: number;
  onYearPick: (year: number) => void;
  analysisCount: number;
}

const SCENARIO_STYLES: Record<PresetScenarioKey, string> = {
  "2026": "border-sky-400/60 bg-sky-400/15 text-sky-100 shadow-[0_0_18px_rgba(56,189,248,0.35)]",
  "2053-crisis": "border-red-500/70 bg-red-500/15 text-red-100 shadow-[0_0_18px_rgba(239,68,68,0.45)]",
  "2053-resilient": "border-emerald-400/70 bg-emerald-400/15 text-emerald-50 shadow-neon",
};

export default function Header({ scenario, onScenarioChange, year, onYearPick, analysisCount }: Props) {
  const stats = greenAISavings(analysisCount);

  return (
    <header className="panel flex flex-col gap-4 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex items-center gap-3">
        <div className="relative grid h-12 w-12 place-items-center rounded-xl border border-amber-300/40 bg-gradient-to-br from-emerald-500/30 to-amber-400/20 shadow-gold">
          <ShieldHalf className="h-7 w-7 text-amber-300" />
          <span className="absolute -bottom-1 -right-1 rounded bg-emerald-400 px-1 text-[9px] font-black text-slate-950">YZ</span>
        </div>
        <div>
          <h1 className="text-xl font-black tracking-tight text-white sm:text-2xl">
            SurHattı <span className="bg-gradient-to-r from-amber-300 to-emerald-300 bg-clip-text text-transparent">2053</span>
          </h1>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-emerald-200/70">
            1453&apos;ten 2053&apos;e Küresel İklim Kalkanı
          </p>
        </div>
      </div>

      <div role="radiogroup" aria-label="Zaman ve senaryo simülatörü" className="flex flex-wrap gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 p-1.5">
        <button
          role="radio"
          aria-checked={year === YEAR_MIN}
          onClick={() => onYearPick(YEAR_MIN)}
          title="Zaman Makinesi: İstanbul'un fethi yılına git (1453 → 2053 arası herhangi bir yıl için aşağıdaki kaydırıcıyı kullanın)"
          className={`flex flex-col items-start rounded-lg border px-3 py-1.5 text-left transition-all duration-300 ${
            year === YEAR_MIN
              ? "border-amber-300/70 bg-amber-300/15 text-amber-100 shadow-gold"
              : "border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
          }`}
        >
          <span className="font-mono text-sm font-bold leading-tight">{YEAR_MIN}</span>
          <span className="text-[10px] font-medium leading-tight">Fetih · {eraOf(YEAR_MIN)}</span>
        </button>
        {PRESET_SCENARIOS.map((key) => {
          const meta = SCENARIO_META[key];
          const active = key === scenario;
          return (
            <button
              key={key}
              role="radio"
              aria-checked={active}
              onClick={() => onScenarioChange(key)}
              className={`flex flex-col items-start rounded-lg border px-3 py-1.5 text-left transition-all duration-300 ${
                active ? SCENARIO_STYLES[key] : "border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <span className="font-mono text-sm font-bold leading-tight">{meta.label}</span>
              <span className="text-[10px] font-medium leading-tight">{meta.sub}</span>
            </button>
          );
        })}
      </div>

      <div
        className="flex items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-950/40 px-3 py-2"
        title="Her analizde büyük bir LLM yerine fizik-temelli göstergeler + hafif kural tabanlı uzman sistem kullanılır. Varsayımlar: LLM 2,9 Wh/analiz, hibrit motor 0,04 Wh/analiz, 4,5 L/kWh su yoğunluğu."
      >
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-400/15">
          <Leaf className="h-5 w-5 text-emerald-300" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
            <Cpu className="h-3 w-3" /> Yeşil YZ · COP31 Antalya Taahhüdü
          </div>
          <div className="mt-0.5 flex items-center gap-3 font-mono text-sm text-white">
            <span className="flex items-center gap-1">
              <Droplets className="h-3.5 w-3.5 text-sky-300" />
              <AnimatedNumber value={stats.waterSavedMl} decimals={1} /> ml
            </span>
            <span className="flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              <AnimatedNumber value={stats.energySavedWh} decimals={2} /> Wh
            </span>
          </div>
          <div className="text-[10px] text-slate-400">
            <AnimatedNumber value={analysisCount} /> analiz · LLM&apos;e göre %99 daha az enerji
          </div>
        </div>
      </div>
    </header>
  );
}
