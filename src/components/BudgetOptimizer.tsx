"use client";

import { AlertTriangle, BadgeDollarSign, Droplets, Landmark, ShieldCheck, Trees } from "lucide-react";
import AnimatedNumber from "@/components/AnimatedNumber";
import { BUDGET_MAX_M, BUDGET_MIN_M } from "@/lib/climateEngine";
import type { CityAnalysis } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  budgetM: number;
  onBudgetChange: (v: number) => void;
}

const ALLOC_COLORS: Record<string, string> = {
  "sponge-city": "#38bdf8",
  "digital-cistern": "#f5c451",
  "cool-corridors": "#34d399",
  "golden-horn-chain": "#a78bfa",
  "early-warning": "#f97316",
  "flood-harvest": "#22d3ee",
  "clean-heating": "#fb7185",
  "clean-air-ring": "#94a3b8",
  "farm-irrigation": "#a3e635",
  "flood-plain": "#60a5fa",
  "wind-screen": "#c084fc",
  "wind-shield": "#c084fc",
  "port-shield": "#2dd4bf",
  "slope-guard": "#b45309",
};

const fmt = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });

export default function BudgetOptimizer({ analysis, budgetM, onBudgetChange }: Props) {
  const f = analysis.finance;
  const fill = ((budgetM - BUDGET_MIN_M) / (BUDGET_MAX_M - BUDGET_MIN_M)) * 100;
  const saturated = f.marginalRoi < 1.5;

  return (
    <section className="panel p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="panel-title">
          <Landmark className="h-4 w-4" /> İklim Uyum Proje Bütçesi
        </h2>
        <span className="chip border-amber-400/40 text-amber-200" title="Marjinal getiri eşitleme ile optimum dağıtım">
          ROI Motoru
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">{analysis.shortName} için ayrılan bütçe</div>
          <div className="font-mono text-3xl font-black text-white">
            $<AnimatedNumber value={budgetM} duration={300} />
            <span className="text-lg text-slate-400"> M</span>
          </div>
        </div>
        <div className="text-right font-mono text-[10px] text-slate-500">
          ${BUDGET_MIN_M}M – ${BUDGET_MAX_M}M
        </div>
      </div>
      <input
        type="range"
        min={BUDGET_MIN_M}
        max={BUDGET_MAX_M}
        step={5}
        value={budgetM}
        onChange={(e) => onBudgetChange(Number(e.target.value))}
        className="budget-range mt-2"
        style={{ ["--fill" as string]: `${fill}%` }}
        aria-label="İklim uyum proje bütçesi (milyon dolar)"
      />

      <div className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400">YZ optimum dağıtımı</div>
      <div className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-slate-800">
        {f.allocations.map((a) => (
          <div
            key={a.actionId}
            className="h-full transition-all duration-500"
            style={{ width: `${a.share * 100}%`, background: ALLOC_COLORS[a.actionId] ?? "#94a3b8" }}
            title={`${a.title}: ${fmt(a.share * 100)}%`}
          />
        ))}
      </div>
      <ul className="mt-2 space-y-1">
        {f.allocations.map((a) => (
          <li key={a.actionId} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1.5 text-slate-300">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: ALLOC_COLORS[a.actionId] }} />
              <span className="truncate">{a.title}</span>
            </span>
            <span className="shrink-0 font-mono text-slate-200">
              <span className="font-bold text-white">%{fmt(a.share * 100)}</span>
              <span className="text-slate-500"> · ${fmt(a.amountM, 1)}M · doygunluk %{fmt(a.saturation * 100)}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5">
          <BadgeDollarSign className="h-4 w-4 text-amber-300" />
          <div className="mt-1 font-mono text-lg font-black leading-tight text-white">
            $<AnimatedNumber value={f.avoidedDamageM} />M
          </div>
          <div className="text-[9px] uppercase leading-tight text-slate-400">2053&apos;e kadar önlenen hasar</div>
          <div className="mt-1 font-mono text-[11px] font-bold text-amber-200">
            1$ = <AnimatedNumber value={f.roi} decimals={1} />$ koruma
          </div>
        </div>
        <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-2.5">
          <div className="flex gap-1">
            <Droplets className="h-4 w-4 text-sky-300" />
            <Trees className="h-4 w-4 text-emerald-300" />
          </div>
          <div className="mt-1 font-mono text-sm font-black leading-tight text-white">
            <AnimatedNumber value={f.waterM3PerYear / 1000} decimals={0} />
            <span className="text-[10px] font-normal text-slate-400"> bin m³</span>
          </div>
          <div className="font-mono text-sm font-black leading-tight text-white">
            <AnimatedNumber value={f.co2TPerYear} />
            <span className="text-[10px] font-normal text-slate-400"> t CO₂</span>
          </div>
          <div className="text-[9px] uppercase leading-tight text-slate-400">yıllık tutulan su / emilen karbon</div>
        </div>
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2.5">
          <ShieldCheck className="h-4 w-4 text-emerald-300" />
          <div className="mt-1 font-mono text-lg font-black leading-tight text-emerald-300">
            +<AnimatedNumber value={f.investmentGain} />
          </div>
          <div className="text-[9px] uppercase leading-tight text-slate-400">yatırımla kazanılan puan</div>
          <div className="mt-1 font-mono text-[11px] text-slate-300">
            2053: {analysis.scenarios["2053-crisis"].score} → <span className="font-bold text-emerald-300">{analysis.scenarios["2053-resilient"].score}</span>
          </div>
        </div>
      </div>

      {saturated ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
          Doygunluk: bir sonraki 1$ yalnızca {fmt(f.marginalRoi, 1)}$ koruma sağlıyor. Ek fon, riski daha yüksek bir şehre aktarılırsa daha çok hasar önler.
        </p>
      ) : (
        <p className="mt-3 text-[10px] leading-snug text-slate-500">
          Optimizasyon: her eylemin fayda eğrisi azalan getirilidir (1 − e<sup>−bütçe/ölçek</sup>); fon, 0,5 M$&apos;lık dilimlerle marjinal getirisi en
          yüksek eyleme verilir. Sonraki 1$&apos;ın getirisi: {fmt(f.marginalRoi, 1)}$.
        </p>
      )}
    </section>
  );
}
