"use client";

import { Activity, BellRing, Building2, Mountain, ShieldAlert, Map as MapIcon } from "lucide-react";
import { useMemo } from "react";
import { quakeBand } from "@/data/earthquake";
import { SOURCE_BY_ID } from "@/data/sources";
import { ActionAsk } from "@/components/BilgeUi";
import { DISASTER_SOURCES, buildDisasterPlan, type DisasterAction } from "@/lib/disasterPlan";
import type { ActionAskContext } from "@/lib/bilgePrompt";
import type { CityAnalysis } from "@/lib/types";

const ICONS: Record<DisasterAction["id"], typeof Activity> = {
  "quake-retrofit": Building2,
  "quake-lifelines": ShieldAlert,
  "quake-zoning": MapIcon,
  "slope-stability": Mountain,
  "disaster-readiness": BellRing,
};

const TAG_STYLES: Record<string, string> = {
  "SKH 11": "border-amber-400/50 bg-amber-400/10 text-amber-200",
  "SKH 13": "border-emerald-400/50 bg-emerald-400/10 text-emerald-200",
  Sendai: "border-rose-400/50 bg-rose-400/10 text-rose-200",
};

export default function DisasterPlanCard({ analysis, offline }: { analysis: CityAnalysis; offline: boolean }) {
  const plan = useMemo(() => buildDisasterPlan(analysis), [analysis]);
  const qb = quakeBand(plan.quake);

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-rose-400/30 bg-rose-400/5 p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-rose-300">
          <Activity className="h-4 w-4" /> Afet Savunma Planı · deprem ve heyelan
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-200">{plan.summary}</p>
        <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
          <span className="rounded-full border px-2 py-0.5 font-semibold" style={{ borderColor: qb.color, color: qb.color }}>
            Deprem {Math.round(plan.quake)}/100 · {qb.label}
          </span>
          <span className="rounded-full border border-amber-700/60 px-2 py-0.5 font-semibold text-amber-300">Heyelan {Math.round(plan.landslide)}/100</span>
        </div>
      </div>

      {plan.actions.length === 0 ? (
        <p className="rounded-lg border border-slate-700 p-3 text-xs text-slate-300">Bu yer için deprem ve heyelan riski eşiğin altında; ayrı afet eylemi önerilmedi.</p>
      ) : (
        <ol className="space-y-2.5">
          {plan.actions.map((a, i) => {
            const Icon = ICONS[a.id];
            const askCtx: ActionAskContext = {
              title: a.title,
              category: a.category,
              reason: a.reason,
              description: a.description,
              amountM: 0,
              scoreGain: 0,
              lines: a.steps,
              targetRisks: a.targets.map((t) => (t === "quake" ? "Deprem" : "Heyelan")),
              note: `afet planı: bütçenin %${Math.round(a.share * 100)}'i bu eyleme ayrıldı; tutar ve skor katkısı hesaplanmaz (kaynaklı birim maliyet yok)`,
            };
            return (
              <li key={a.id} className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-500/10 text-rose-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-500">{i + 1}.</span>
                      <h3 className="text-sm font-bold text-white">{a.title}</h3>
                      <span className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-400">{a.category}</span>
                      <span className="ml-auto font-mono text-xs font-bold text-rose-300" title="Bütçe payı: risk puanlarından orantılı hesaplanan ekip varsayımı">
                        bütçe payı %{Math.round(a.share * 100)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">{a.reason}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{a.description}</p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
                      {a.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {a.tags.map((t) => (
                        <span key={t.tag + t.detail} className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${TAG_STYLES[t.tag]}`}>
                          {t.tag} · {t.detail}
                        </span>
                      ))}
                    </div>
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
        Deprem tehlikesi iklim senaryosuyla değişmez (AFAD kataloğu + MTA/TUCBS diri fay); plan tehlikeyi değil kaybı azaltır. Skor katkısı ve tutar hesaplanmaz: il bazında kaynaklı birim maliyet ve kayıp verisi yok. Bütçe payı, risk puanlarından orantılı hesaplanan ekip varsayımıdır; hazırlık kartı sabit %10&apos;dur. Heyelan iklim planında (yağış tetiklemeli yamaç drenajı) da yer alır; iki plan aynı bütçeden çift sayılmamalıdır. Kaynaklar:{" "}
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
