"use client";

import { BellRing, Castle, CheckCircle2, Download, Droplets, Globe2, Landmark, Leaf, Sparkles, Sprout, Waves, Zap } from "lucide-react";
import { GREEN_AI, RISK_META, greenAISavings } from "@/lib/climateEngine";
import { downloadPlanJson } from "@/lib/planExport";
import { PRESET_BY_ID } from "@/data/presetCities";
import { BilgeBadge, BilgeStatusLine, useBilgeStrategy } from "@/components/BilgeUi";
import type { CityAnalysis, CityHistory, DefenseAction, ScenarioKey, SdgTag, TimeState } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  history: CityHistory;
  offline: boolean;
  scenario: ScenarioKey;
  time: TimeState;
  onActivatePlan: () => void;
}

const TAG_STYLES: Record<SdgTag, string> = {
  "SKH 11": "border-amber-400/50 bg-amber-400/10 text-amber-200",
  "SKH 13": "border-emerald-400/50 bg-emerald-400/10 text-emerald-200",
  COP31: "border-sky-400/50 bg-sky-400/10 text-sky-200",
};

const ACTION_ICONS: Record<string, typeof Sprout> = {
  "cool-corridors": Sprout,
  "sponge-city": Waves,
  "digital-cistern": Droplets,
  "golden-horn-chain": Castle,
  "early-warning": BellRing,
};

function ActionItem({ action, index, applied }: { action: DefenseAction; index: number; applied: boolean }) {
  const Icon = ACTION_ICONS[action.id] ?? Sparkles;
  return (
    <li
      className={`rounded-xl border p-3 transition-all duration-500 ${
        applied ? "border-emerald-400/40 bg-emerald-950/30 shadow-[0_0_20px_-8px_rgba(57,255,136,0.6)]" : "border-slate-700/60 bg-slate-900/50"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${applied ? "bg-emerald-400/20" : "bg-slate-800"}`}>
          <Icon className={`h-5 w-5 ${applied ? "text-emerald-300" : "text-slate-300"}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
                {index + 1}. {action.category}
              </div>
              <div className="text-sm font-bold text-white">{action.title}</div>
            </div>
            <div
              className={`shrink-0 rounded-lg px-2 py-1 text-center font-mono ${applied ? "bg-emerald-400 text-slate-950" : "bg-emerald-400/10 text-emerald-300"}`}
              title="Ayrılan bütçeyle 2053'te sağlanan dayanıklılık puanı artışı"
            >
              <div className="text-sm font-black leading-none">+{action.scoreGain}</div>
              <div className="text-[8px] font-bold uppercase">puan</div>
            </div>
          </div>
          <div className="mt-1 font-mono text-[11px] text-amber-200">
            Ayrılan bütçe: {action.amountM.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} M$
            {action.amountM === 0 && <span className="text-slate-500"> · bu bütçede öncelik dışı</span>}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{action.description}</p>
          <p className="mt-1.5 flex items-start gap-1 text-[11px] italic text-amber-200/70">
            <Landmark className="mt-0.5 h-3 w-3 shrink-0" />
            Tarihsel ilham: {action.historicInspiration}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {action.targetRisks.map((r) => (
              <span key={r} className="chip border-slate-600 text-slate-300" style={{ borderColor: `${RISK_META[r].color}80`, color: RISK_META[r].color }}>
                {RISK_META[r].short}
              </span>
            ))}
            {action.tags.map((t) => (
              <span key={t.tag} className={`chip ${TAG_STYLES[t.tag]}`} title={t.detail}>
                {t.tag} <span className="font-normal normal-case tracking-normal opacity-80">· {t.detail}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </li>
  );
}

export default function DefensePlanCard({ analysis, history, offline, scenario, time, onActivatePlan }: Props) {
  const strategy = useBilgeStrategy(analysis, history, !offline);
  const applied = time.year > 2026 && time.path === "resilient";
  const preset = PRESET_BY_ID[analysis.id];
  const plan = analysis.plan;
  const perAnalysis = greenAISavings(1);
  const crisis = analysis.scenarios["2053-crisis"].score;
  const resilient = analysis.scenarios["2053-resilient"].score;

  return (
    <section className="panel p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="panel-title">
          <Castle className="h-4 w-4" /> Tarihsel İlham + YZ Savunma Planı
        </h2>
        {applied ? (
          <span className="chip border-emerald-400/60 bg-emerald-400/10 text-emerald-300">
            <CheckCircle2 className="h-3 w-3" /> Plan uygulandı
          </span>
        ) : (
          <button
            onClick={onActivatePlan}
            className="chip border-amber-400/60 bg-amber-400/10 text-amber-200 transition hover:bg-amber-400/25"
          >
            <Sparkles className="h-3 w-3" /> Planı 2053&apos;te uygula
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <BilgeBadge />
        <BilgeStatusLine view={strategy} />
      </div>

      {(preset || strategy.parts.history) && (
        <div className="mt-3 rounded-xl border border-amber-400/20 bg-gradient-to-br from-amber-500/10 to-transparent p-3">
          <div className="text-xs font-bold text-amber-200">{preset?.historicDefense.title ?? "Tarihsel ilham"}</div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{strategy.parts.history ?? preset?.historicDefense.story}</p>
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{strategy.parts.plan ?? plan.summary}</p>

      <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-700/60 bg-slate-900/60 px-3 py-2 font-mono text-[11px]">
        <span className="text-red-300">Kriz {crisis}</span>
        <span className="text-slate-500">→</span>
        <span className="flex items-center gap-1 text-sky-300">
          <Globe2 className="h-3 w-3" /> Net Sıfır +{plan.netZeroGain}
        </span>
        {plan.actions.map((a) => (
          <span key={a.id} className="text-emerald-300">
            +{a.scoreGain}
          </span>
        ))}
        <span className="text-slate-500">=</span>
        <span className="font-bold text-emerald-300">{resilient}</span>
      </div>

      <ol className="mt-3 space-y-2.5">
        {plan.actions.map((a, i) => (
          <ActionItem key={a.id} action={a} index={i} applied={applied} />
        ))}
      </ol>

      <button
        onClick={() => downloadPlanJson(analysis, scenario, time)}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-200"
        title="Skor, plan ve SKH 11 / SKH 13 / COP31 uyum etiketlerini yapılandırılmış JSON olarak indirir"
      >
        <Download className="h-3.5 w-3.5" /> Planı JSON olarak indir (SKH 11 · SKH 13 · COP31)
      </button>

      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-emerald-400/20 bg-emerald-950/30 p-3">
        <div className="col-span-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
          <Leaf className="h-3 w-3" /> Bu analizin Yeşil YZ ayak izi (büyük LLM&apos;e kıyasla)
        </div>
        <div>
          <div className="flex items-center gap-1 font-mono text-sm font-bold text-sky-200">
            <Droplets className="h-3.5 w-3.5" />
            {perAnalysis.waterSavedMl.toFixed(1)} ml
          </div>
          <div className="text-[9px] uppercase text-slate-500">su tasarrufu</div>
        </div>
        <div>
          <div className="flex items-center gap-1 font-mono text-sm font-bold text-amber-200">
            <Zap className="h-3.5 w-3.5" />
            {perAnalysis.energySavedWh.toFixed(2)} Wh
          </div>
          <div className="text-[9px] uppercase text-slate-500">enerji tasarrufu</div>
        </div>
        <div>
          <div className="font-mono text-sm font-bold text-emerald-200">{perAnalysis.co2SavedG.toFixed(2)} g</div>
          <div className="text-[9px] uppercase text-slate-500">CO₂e önlendi</div>
        </div>
        <p className="col-span-3 text-[10px] leading-snug text-slate-500">
          Hibrit motor: {GREEN_AI.hybridWhPerAnalysis} Wh/analiz · Büyük LLM referansı: {GREEN_AI.llmWhPerAnalysis} Wh/analiz · Su yoğunluğu{" "}
          {GREEN_AI.waterLPerKWh} L/kWh (soğutma + elektrik üretimi).
        </p>
      </div>
    </section>
  );
}
