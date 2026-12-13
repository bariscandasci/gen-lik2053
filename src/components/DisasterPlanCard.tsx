"use client";

import { Activity, Anchor, BellRing, Building2, Home, Landmark, Mountain, ShieldAlert, Factory, Waves, Map as MapIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { DISASTER_RECIPES, disasterWorkBreakdown } from "@/data/disasterCosts";
import { quakeBand } from "@/data/earthquake";
import { SOURCE_BY_ID } from "@/data/sources";
import { ActionAsk } from "@/components/BilgeUi";
import { SustainabilityRow } from "@/components/SustainabilityParts";
import { DISASTER_BUDGET, DISASTER_SOURCES, buildDisasterPlan, type DisasterAction } from "@/lib/disasterPlan";
import type { ActionAskContext } from "@/lib/bilgePrompt";
import type { Basis } from "@/lib/costModel";
import type { CityAnalysis } from "@/lib/types";

const ICONS: Record<DisasterAction["id"], typeof Activity> = {
  "quake-retrofit": Building2,
  "quake-lifelines": ShieldAlert,
  "quake-zoning": MapIcon,
  "quake-industry": Factory,
  "quake-rural": Home,
  "quake-tsunami": Waves,
  "slope-stability": Mountain,
  "disaster-readiness": BellRing,
};

const TAG_STYLES: Record<string, string> = {
  "SKH 11": "border-amber-400/50 bg-amber-400/10 text-amber-200",
  "SKH 13": "border-emerald-400/50 bg-emerald-400/10 text-emerald-200",
  Sendai: "border-rose-400/50 bg-rose-400/10 text-rose-200",
};

const BASIS: Record<Basis, { text: string; cls: string; hint: string }> = {
  kaynak: { text: "kaynaktan", cls: "border-emerald-400/50 text-emerald-300", hint: "Birim fiyat doğrudan kaynakta" },
  turetme: { text: "kaynaktan türetme", cls: "border-sky-400/50 text-sky-300", hint: "Birim fiyat kaynak rakamlarından hesaplandı" },
  varsayim: { text: "ekip varsayımı", cls: "border-amber-400/60 text-amber-300", hint: "Bu birim fiyat için kaynak bulunamadı; ekip varsayımıdır" },
};

const fmtM = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v < 10 ? 2 : 1 });
const fmtQty = (v: number, unit: string) => v.toLocaleString("tr-TR", { maximumFractionDigits: unit === "km" || unit === "km²" ? (v < 10 ? 2 : 1) : v >= 100 ? 0 : 1 });
const fmtUsd = (v: number) => `${v.toLocaleString("tr-TR", { maximumFractionDigits: v >= 100 ? 0 : 2 })} $`;

function WorkList({ action, costIndex }: { action: DisasterAction; costIndex: number }) {
  const bill = disasterWorkBreakdown(action.id, action.amountM, costIndex, action.intensity);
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
                className={`ml-1.5 rounded border px-1 py-px font-sans text-[9px] ${BASIS[l.basis].cls}`}
                title={[l.note, l.sources.length ? "Kaynaklar sayfasında: " + l.sources.join(", ") : ""].filter(Boolean).join(" · ") || BASIS[l.basis].hint}
              >
                {BASIS[l.basis].text}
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

export default function DisasterPlanCard({ analysis, offline }: { analysis: CityAnalysis; offline: boolean }) {
  const [budgetM, setBudgetM] = useState<number>(DISASTER_BUDGET.default);
  const plan = useMemo(() => buildDisasterPlan(analysis, budgetM), [analysis, budgetM]);
  const qb = quakeBand(plan.quake);
  const gain = plan.scoreAfter - plan.scoreBefore;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-rose-400/30 bg-rose-400/5 p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
          <Activity className="h-4 w-4" /> Afet Savunma Planı · deprem ve heyelan
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-200">{plan.summary}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full border px-2 py-0.5 font-semibold" style={{ borderColor: qb.color, color: qb.color }}>
            Deprem {Math.round(plan.quake)}/100 · {qb.label}
          </span>
          <span className="rounded-full border border-amber-700/60 px-2 py-0.5 font-semibold text-amber-300">Heyelan {Math.round(plan.landslide)}/100</span>
          {plan.actions.length > 0 && (
            <span className="rounded-full border border-emerald-400/50 px-2 py-0.5 font-semibold text-emerald-300" title="Ekip varsayımıyla kayıp azaltma: ölçüm değil">
              Afet dayanıklılık puanı {plan.scoreBefore} → {plan.scoreAfter} (+{gain})
            </span>
          )}
        </div>
        <label className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="font-semibold">Afet bütçesi</span>
          <input
            type="range"
            min={DISASTER_BUDGET.min}
            max={DISASTER_BUDGET.max}
            step={DISASTER_BUDGET.step}
            value={budgetM}
            onChange={(e) => setBudgetM(Number(e.target.value))}
            className="h-1.5 w-48 accent-rose-400"
            aria-label="Afet bütçesi (milyon dolar)"
          />
          <span className="font-mono font-bold text-rose-200">{budgetM} M$</span>
          <span className="text-[10px] text-slate-500">İklim planı bütçesinden ayrıdır; çift sayılmaz.</span>
        </label>
      </div>

      {plan.history.length > 0 && (
        <div className="rounded-lg border border-slate-700/70 bg-slate-900/40 p-2.5 text-[11px] leading-relaxed text-slate-300">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Bu ilin kayıtlı deprem geçmişi (zaman çizelgesi)</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {plan.history.map((h) => (
              <li key={h.when + h.title}>
                <b className="text-slate-100">{h.when}:</b> {h.title}
                {h.url && (
                  <>
                    {" "}
                    <a href={h.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">
                      ({h.refLabel ?? "kaynak"})
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[10px] text-slate-500">Tarihsel olay; bugünkü riskin ölçüsü değil, yapı ve altyapı kırılganlığına örnektir.</p>
        </div>
      )}

      {plan.actions.length === 0 ? (
        <p className="rounded-lg border border-slate-700 p-3 text-xs text-slate-300">Bu yer için deprem ve heyelan riski eşiğin altında; ayrı afet eylemi önerilmedi.</p>
      ) : (
        <ol className="space-y-2.5">
          {plan.actions.map((a, i) => {
            const Icon = ICONS[a.id] ?? Landmark;
            const recipe = DISASTER_RECIPES[a.id];
            const bill = disasterWorkBreakdown(a.id, a.amountM, analysis.costIndex, a.intensity);
            const askCtx: ActionAskContext = {
              title: a.title,
              category: a.category,
              reason: a.reason,
              description: a.description,
              amountM: a.amountM,
              scoreGain: a.scoreGain,
              lines: (bill?.lines ?? []).map((l) => `${l.name} ${fmtM(l.amountM)} M$ (${BASIS[l.basis].text})`),
              targetRisks: a.targets.map((t) => (t === "quake" ? "Deprem" : "Heyelan")),
              note: `afet planı: ${fmtM(a.amountM)} M$ ayrıldı (bütçenin %${Math.round(a.share * 100)}'i); afet dayanıklılık puanına katkı +${a.scoreGain} (ekip varsayımı, ölçüm değil)`,
            };
            return (
              <li key={a.id} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-500/10">
                    <Icon className="h-5 w-5 text-rose-300" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-300/80">
                          {i + 1}. {a.category}
                        </div>
                        <div className="text-sm font-bold text-white">{a.title}</div>
                        <div className="mt-0.5 text-[11px] leading-snug text-emerald-200/90">
                          <span className="font-semibold text-emerald-300">Neden bu eylem?</span> {a.reason}
                        </div>
                      </div>
                      <div className="shrink-0 rounded-lg bg-emerald-400/10 px-2 py-1 text-center font-mono text-emerald-300" title="Afet dayanıklılık puanına katkı (ekip varsayımı, ölçüm değil)">
                        <div className="text-sm font-black leading-none">+{a.scoreGain}</div>
                        <div className="text-[8px] font-bold uppercase">puan</div>
                      </div>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-amber-200">
                      Ayrılan bütçe: {fmtM(a.amountM)} M$ <span className="text-slate-500">· bütçenin %{Math.round(a.share * 100)}&apos;i</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{a.description}</p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
                      {a.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <WorkList action={a} costIndex={analysis.costIndex} />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {a.targets.map((t) => (
                        <span key={t} className="chip border-slate-600 text-slate-300">
                          {t === "quake" ? "Deprem" : "Heyelan"}
                        </span>
                      ))}
                      {a.tags.map((t) => (
                        <span key={t.tag + t.detail} className={`chip ${TAG_STYLES[t.tag]}`} title={t.detail}>
                          {t.tag} <span className="font-normal normal-case tracking-normal opacity-80">· {t.detail}</span>
                        </span>
                      ))}
                    </div>
                    <SustainabilityRow actionId={a.id} opexPct={recipe?.opexPct} />
                    <p className="mt-1.5 text-[10px] text-slate-500">
                      Dayanak:{" "}
                      {a.sources.map((id, k) => (
                        <span key={id}>
                          {k > 0 && " · "}
                          <a href={SOURCE_BY_ID[id].url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">
                            {SOURCE_BY_ID[id].publisher}
                          </a>
                        </span>
                      ))}
                    </p>
                    <ActionAsk analysis={analysis} ctx={askCtx} offline={offline} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className="text-[10px] leading-snug text-slate-500">
        <Anchor className="mr-1 inline h-3 w-3" />
        Deprem tehlikesi iklim senaryosuyla değişmez (AFAD tehlike haritası ve deprem kataloğu); eylemler tehlikeyi değil kaybı azaltır. Afet dayanıklılık puanı, deprem ve heyelan riskinin ana skordaki ağırlıklarıyla hesaplanır (100 − ağırlıklı risk); eylemlerin kayıp azaltma üst sınırları ve doyma ölçekleri ekip varsayımıdır, ölçülmüş değildir. Birim fiyatların çoğu ekip varsayımıdır (her satırda etiketli); Türkiye&apos;ye ait yayımlanmış birim fiyat bulunamadı. Tutarlar ön fizibilite büyüklüğüdür. Heyelan iklim planında (yağış tetiklemeli yamaç drenajı) da yer alır; iki plan aynı bütçeden çift sayılmamalıdır. Kaynaklar:{" "}
        {DISASTER_SOURCES.map((id, i) => (
          <span key={id}>
            {i > 0 && " · "}
            <a href={SOURCE_BY_ID[id].url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">
              {SOURCE_BY_ID[id].publisher}
            </a>
          </span>
        ))}
        . <a href="/kaynaklar" className="text-sky-300 hover:underline">tüm kaynaklar</a>
      </p>
    </div>
  );
}
