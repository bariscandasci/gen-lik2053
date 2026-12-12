"use client";

import { Anchor, BellRing, Calculator, Castle, CheckCircle2, Download, Droplets, Factory, Flame, Globe2, Landmark, Leaf, Mountain, Sparkles, Sprout, Waves, Wheat, Wind, Zap } from "lucide-react";
import { useMemo } from "react";
import { GREEN_AI, RISK_META, greenAISavings } from "@/lib/climateEngine";
import { estimateCosts, workBreakdown } from "@/lib/costModel";
import type { CostLine, WorkLine } from "@/lib/costModel";
import { downloadPlanJson } from "@/lib/planExport";
import { PRESET_BY_ID } from "@/data/presetCities";
import CarbonCard from "@/components/CarbonCard";
import { profileFor } from "@/lib/planProfile";
import { LongTermCostCard, PlanChecksCard, SustainabilityRow, WaterLine } from "@/components/SustainabilityParts";
import { planChecks } from "@/lib/planChecks";
import { ACTION_CARBON_SOURCES, actionCarbon, parsePopulation } from "@/data/carbon";
import { SOURCE_BY_ID } from "@/data/sources";
import { ActionAsk, BilgeBadge, BilgeStatusLine, useBilgeStrategy } from "@/components/BilgeUi";
import type { ActionAskContext } from "@/lib/bilgePrompt";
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
  "Yeşil YZ": "border-sky-400/50 bg-sky-400/10 text-sky-200",
};

const ACTION_ICONS: Record<string, typeof Sprout> = {
  "cool-corridors": Sprout,
  "sponge-city": Waves,
  "digital-cistern": Droplets,
  "flood-harvest": Droplets,
  "golden-horn-chain": Castle,
  "wind-shield": Wind,
  "wind-screen": Wind,
  "clean-air-ring": Factory,
  "clean-heating": Flame,
  "farm-irrigation": Wheat,
  "flood-plain": Waves,
  "port-shield": Anchor,
  "early-warning": BellRing,
  "slope-guard": Mountain,
};

const money = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v < 10 ? 1 : 0 });
const fmtM = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v < 10 ? 2 : 1 });
const fmtQty = (v: number, unit: string) => {
  const digits = unit === "km" || unit.endsWith("-yıl") ? (v < 10 ? 2 : 1) : v >= 100 ? 0 : 1;
  return v.toLocaleString("tr-TR", { maximumFractionDigits: digits });
};
const fmtUsd = (v: number) => `${v.toLocaleString("tr-TR", { maximumFractionDigits: v >= 100 ? 0 : 2 })} $`;

const WORK_BASIS: Record<WorkLine["basis"], { text: string; cls: string; hint: string }> = {
  kaynak: { text: "kaynaktan", cls: "border-emerald-400/50 text-emerald-300", hint: "Birim fiyat bir kaynaktan alındı" },
  turetme: { text: "kaynaktan türetme", cls: "border-sky-400/50 text-sky-300", hint: "Birim fiyat kaynak rakamlarından hesaplandı" },
  varsayim: { text: "ekip varsayımı", cls: "border-amber-400/60 text-amber-300", hint: "Bu birim fiyat için kaynak bulunamadı; ekip varsayımıdır" },
};

function WorkList({ actionId, amountM, costIndex, intensity }: { actionId: string; amountM: number; costIndex: number; intensity?: DefenseAction["intensity"] }) {
  const bill = workBreakdown(actionId, amountM, costIndex, intensity);
  if (!bill) return null;
  return (
    <div className="mt-2 rounded-lg border border-slate-700/70 bg-slate-950/40 px-2.5 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Keşif dökümü · fonun karşılığı</div>
      <ul className="mt-1.5 space-y-2">
        {bill.lines.map((l) => (
          <li key={l.name}>
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="font-semibold text-slate-100">{l.name}</span>
              <span className="shrink-0 font-mono text-amber-200">{fmtM(l.amountM)} M$</span>
            </div>
            <p className="text-[10px] leading-snug text-slate-400">{l.spec}</p>
            <p className="font-mono text-[10px] text-slate-500">
              {fmtQty(l.quantity, l.unit)} {l.unit} × {fmtUsd(l.unitUsd)}
              <span
                className={`ml-1.5 rounded border px-1 py-px font-sans text-[9px] ${WORK_BASIS[l.basis].cls}`}
                title={[l.note, l.sources.length ? "Kaynaklar sayfasında: " + l.sources.join(", ") : ""].filter(Boolean).join(" · ") || WORK_BASIS[l.basis].hint}
              >
                {WORK_BASIS[l.basis].text}
              </span>
            </p>
            {l.note && <p className="text-[10px] leading-snug text-slate-500">{l.note}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[10px] leading-snug text-slate-500">{bill.basis}</p>
    </div>
  );
}

/** Hesaplanabilen kaynaklı karbon etkisi (ağaç tutumu, serin çatı, küçük türbin). Diğer satırlar için hesap yoktur. */
function CarbonLine({ lines }: { lines: WorkLine[] }) {
  const c = actionCarbon(lines);
  if (c.parts.length === 0) return null;
  const t = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v < 10 ? 1 : 0 });
  return (
    <p className="mt-2 rounded-md border border-emerald-400/25 bg-emerald-400/5 px-2 py-1 text-[10px] leading-snug text-emerald-100">
      <b>Karbon etkisi (tahmini):</b> yılda ≈ {t(c.lowT)}–{t(c.highT)} ton CO₂e önlenir/tutulur.{" "}
      {c.parts.map((p, i) => (
        <span key={p.name}>
          {i > 0 && "; "}
          {p.name} {t(p.lowT)}–{t(p.highT)} t{p.kind === "varsayim" ? " (ekip varsayımı)" : ""}
        </span>
      ))}
      . Ağaçlarda genç ağaçlar alt sınıra yakındır, tam etkiye yıllar sonra ulaşılır. Eylemin diğer kalemleri için karbon hesabı yoktur.{" "}
      {ACTION_CARBON_SOURCES.map((id, i) => (
        <span key={id}>
          {i > 0 && " · "}
          <a href={SOURCE_BY_ID[id].url} target="_blank" rel="noopener noreferrer" className="underline">{SOURCE_BY_ID[id].publisher}</a>
        </span>
      ))}
    </p>
  );
}

function ActionItem({
  action,
  index,
  applied,
  cost,
  costIndex,
  analysis,
  offline,
}: {
  analysis: CityAnalysis;
  offline: boolean;
  action: DefenseAction;
  index: number;
  applied: boolean;
  cost?: CostLine;
  costIndex: number;
}) {
  const Icon = ACTION_ICONS[action.id] ?? Sparkles;
  const bill = workBreakdown(action.id, action.amountM, costIndex, action.intensity);
  const askCtx: ActionAskContext = {
    title: action.title,
    category: action.category,
    reason: action.reason,
    description: action.description,
    amountM: action.amountM,
    scoreGain: action.scoreGain,
    baseM: cost?.baseM,
    lowM: cost?.lowM,
    highM: cost?.highM,
    lines: (bill?.lines ?? []).map((l) => `${l.name} ${fmtM(l.amountM)} M$ (${WORK_BASIS[l.basis].text})`),
    targetRisks: action.targetRisks.map((r) => RISK_META[r].label),
  };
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
              <div className="mt-0.5 text-[11px] leading-snug text-emerald-200/90">
                <span className="font-semibold text-emerald-300">Neden bu eylem?</span> {action.reason}
              </div>
            </div>
            <div
              className={`shrink-0 rounded-lg px-2 py-1 text-center font-mono ${applied ? "bg-emerald-400 text-slate-950" : "bg-emerald-400/10 text-emerald-300"}`}
              title="Ayrılan bütçeyle 2053'te sağlanan dayanıklılık puanı artışı"
            >
              <div className="text-sm font-black leading-none">+{action.scoreGain}</div>
              <div className="text-[8px] font-bold uppercase">puan</div>
            </div>
          </div>
          {cost ? (
            <div className="mt-1 font-mono text-[11px] leading-relaxed text-amber-200">
              <div>
                Tahmini maliyet: {money(cost.baseM)} M$
                <span className="text-slate-400"> · aralık {money(cost.lowM)}–{money(cost.highM)}</span>
              </div>
              <div className="text-slate-400">{cost.calcLabel}</div>
              <div className="text-slate-500">
                Ayrılan bütçe payı: {money(action.amountM)} M$
                {cost.baseM > 0 && <span> · tahminin %{money((action.amountM / cost.baseM) * 100)}</span>}
                {action.amountM === 0 && <span> · bu bütçede öncelik dışı</span>}
              </div>
            </div>
          ) : (
            <div className="mt-1 font-mono text-[11px] text-amber-200">
              Ayrılan bütçe: {action.amountM.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} M$
              {action.amountM === 0 && <span className="text-slate-500"> · bu bütçede öncelik dışı</span>}
            </div>
          )}
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{action.description}</p>
          <WorkList actionId={action.id} amountM={action.amountM} costIndex={costIndex} intensity={action.intensity} />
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
          <CarbonLine lines={bill?.lines ?? []} />
          <WaterLine lines={bill?.lines ?? []} />
          <SustainabilityRow actionId={action.id} />
          <ActionAsk analysis={analysis} ctx={askCtx} offline={offline} />
        </div>
      </div>
    </li>
  );
}

export default function DefensePlanCard({ analysis, history, offline, scenario, time, onActivatePlan }: Props) {
  const costs = useMemo(() => estimateCosts(analysis), [analysis]);
  const byAction = useMemo(() => Object.fromEntries(costs.lines.map((l) => [l.item.actionId, l])), [costs]);
  const strategy = useBilgeStrategy(analysis, history, !offline);
  const applied = time.year > 2026 && time.path === "resilient";
  const preset = PRESET_BY_ID[analysis.id];
  const plan = analysis.plan;
  const carbonPeople = (() => {
    const preset = analysis.isPreset ? parsePopulation(PRESET_BY_ID[analysis.id]?.population) : null;
    if (preset) return { people: preset, basis: "şehir nüfusu" };
    const prov = analysis.reference.air?.province ?? null;
    const prof = profileFor(prov);
    if (prof) return { people: prof.population, basis: `${prov} ili nüfusu` };
    return { people: null as number | null, basis: "" };
  })();
  const checks = useMemo(() => planChecks(analysis, costs), [analysis, costs]);
  const planCarbon = useMemo(() => {
    let lowT = 0;
    let highT = 0;
    for (const a of analysis.plan.actions) {
      const bill = workBreakdown(a.id, a.amountM, analysis.costIndex, a.intensity);
      const c = actionCarbon(bill?.lines ?? []);
      lowT += c.lowT;
      highT += c.highT;
    }
    return { lowT, highT };
  }, [analysis]);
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
          <ActionItem key={a.id} action={a} index={i} applied={applied} cost={byAction[a.id]} costIndex={analysis.costIndex} analysis={analysis} offline={offline} />
        ))}
      </ol>

      <PlanChecksCard checks={checks} />

      <CarbonCard cityId={analysis.isPreset ? analysis.id : undefined} cityName={analysis.name} people={carbonPeople.people} peopleBasis={carbonPeople.basis} province={analysis.reference.air?.province ?? null} planLowT={planCarbon.lowT} planHighT={planCarbon.highT} />

      <LongTermCostCard costs={costs} />

      <CostSummary lines={costs.lines} fundM={costs.fundM} totalLowM={costs.totalLowM} totalBaseM={costs.totalBaseM} totalHighM={costs.totalHighM} totalOpexM={costs.totalOpexM} costIndex={analysis.costIndex} />

      <button
        onClick={() => downloadPlanJson(analysis, scenario, time)}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-200"
        title="Skor, plan ve SKH 11 / SKH 13 / Yeşil YZ uyum etiketlerini yapılandırılmış JSON olarak indirir"
      >
        <Download className="h-3.5 w-3.5" /> Planı JSON olarak indir (SKH 11 · SKH 13 · Yeşil YZ)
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

function CostSummary({
  lines,
  fundM,
  totalLowM,
  totalBaseM,
  totalHighM,
  totalOpexM,
  costIndex,
}: {
  lines: CostLine[];
  fundM: number;
  totalLowM: number;
  totalBaseM: number;
  totalHighM: number;
  totalOpexM: number;
  costIndex: number;
}) {
  const cover = totalBaseM > 0 ? (fundM / totalBaseM) * 100 : 0;
  return (
    <div className="mt-3 rounded-xl border border-amber-400/30 bg-slate-900/50 p-3">
      <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
        <Calculator className="h-3.5 w-3.5" /> Tahmini hesap özeti
      </h3>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        Tutar, kapsam × birim fiyattır. Kapsam mikro bölge kaydından okunur; kayıtta sayı yoksa geçirimsizlik, ekstrem yağış, ısı adası, su stresi veya kıyı maruziyetinden
        İstanbul örneklerine oranlanır. Maliyet endeksi ×{costIndex.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} (İstanbul = 1). Ayrılan bütçe bu hesabın girdisi değildir.
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-[11px]">
          <thead className="text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="py-1 pr-2 font-semibold">Önlem</th>
              <th className="py-1 pr-2 font-semibold">Hesap</th>
              <th className="py-1 pr-2 text-right font-semibold">Düşük</th>
              <th className="py-1 pr-2 text-right font-semibold">Beklenen</th>
              <th className="py-1 pr-2 text-right font-semibold">Yüksek</th>
              <th className="py-1 text-right font-semibold">Fon payı</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.item.actionId} className="border-t border-slate-800 align-top">
                <td className="py-1.5 pr-2 font-semibold text-slate-100">
                  {l.title}
                  <div className="mt-0.5 font-normal text-[10px] leading-snug text-slate-500">{l.scopeNote}</div>
                </td>
                <td className="py-1.5 pr-2 font-mono text-slate-300">{l.calcLabel}</td>
                <td className="py-1.5 pr-2 text-right font-mono text-emerald-300">{money(l.lowM)}</td>
                <td className="py-1.5 pr-2 text-right font-mono font-bold text-amber-200">{money(l.baseM)}</td>
                <td className="py-1.5 pr-2 text-right font-mono text-red-300">{money(l.highM)}</td>
                <td className="py-1.5 text-right font-mono text-slate-400">{money(l.allocatedM)}</td>
              </tr>
            ))}
            <tr className="border-t border-slate-600 font-bold text-white">
              <td className="py-1.5 pr-2">Toplam</td>
              <td className="py-1.5 pr-2" />
              <td className="py-1.5 pr-2 text-right font-mono text-emerald-300">{money(totalLowM)}</td>
              <td className="py-1.5 pr-2 text-right font-mono text-amber-200">{money(totalBaseM)}</td>
              <td className="py-1.5 pr-2 text-right font-mono text-red-300">{money(totalHighM)}</td>
              <td className="py-1.5 text-right font-mono text-slate-300">{money(fundM)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
        Beklenen toplam <b className="text-amber-200">{money(totalBaseM)} M$</b>
        <span className="text-slate-400"> (aralık {money(totalLowM)}–{money(totalHighM)} M$)</span>. Ayrılan bütçe {money(fundM)} M$, bu tahminin %{money(cover)} kadarı.
        {totalOpexM > 0 && <span> Yıllık işletme-bakım yaklaşık {money(totalOpexM)} M$ (varsayılan oran).</span>}
      </p>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">
        Ön fizibilite tahminidir; kamulaştırma, enflasyon ve yerel keşif dahil değildir. Birim fiyatların kaynağı bütçe sekmesindeki maliyet panelindedir.
      </p>
    </div>
  );
}
