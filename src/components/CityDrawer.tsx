"use client";

import { ChevronLeft, ChevronRight, Download, FileText, X } from "lucide-react";
import BilgeBrief from "@/components/BilgeBrief";
import { ScoreGauge } from "@/components/ResilienceScorePanel";
import { RISK_KEYS, RISK_META, RISK_WEIGHTS, scenarioMeta, scoreBand } from "@/lib/climateEngine";
import { downloadPlanJson } from "@/lib/planExport";
import type { CityAnalysis, ScenarioKey, SdgTag, TimeState } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  scenario: ScenarioKey;
  time: TimeState;
  loading: boolean;
  /** Kullanıcı çekmeceyi açık istiyor mu. */
  open: boolean;
  /** Kamera sekansı sürerken çekmece geçici gizlenir; kilitlenince kayarak geri gelir. */
  hidden: boolean;
  onToggle: () => void;
  onActivatePlan: () => void;
  onProposal: () => void;
}

const TAG_CLS: Record<SdgTag, string> = {
  "SKH 11": "border-amber-400/40 text-amber-200",
  "SKH 13": "border-emerald-400/40 text-emerald-200",
  COP31: "border-sky-400/40 text-sky-200",
};

/** Sağdan kayan sade detay çekmecesi: skor, aktif tehditler, savunma planı + SKH/COP31 eşleşmesi. */
export default function CityDrawer({ analysis, scenario, time, loading, open, hidden, onToggle, onActivatePlan, onProposal }: Props) {
  const result = analysis.scenarios[scenario];
  const base = analysis.scenarios["2026"].score;
  const delta = result.score - base;
  const meta = scenarioMeta(scenario, time);
  const band = scoreBand(result.score);
  const applied = time.year > 2026 && time.path === "resilient";
  const visible = open && !hidden;

  return (
    <>
      {/* Kapalıyken kenarda küçük açma düğmesi */}
      {!visible && !hidden && (
        <button
          onClick={onToggle}
          aria-label="Analiz çekmecesini aç"
          className="panel absolute right-3 top-[4.75rem] z-20 flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-zinc-200 hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Analiz
          <span className="rounded px-1 font-mono text-[10px] font-black text-zinc-950" style={{ background: band.color }}>
            {result.score}
          </span>
        </button>
      )}

      <aside
        aria-label="SurHattı analiz paneli"
        aria-hidden={!visible}
        className={`panel absolute bottom-[11.5rem] right-3 top-[4.75rem] z-20 flex w-[min(400px,calc(100vw-1.5rem))] lg:bottom-9 flex-col overflow-hidden transition-transform duration-500 ease-out ${
          visible ? "translate-x-0" : "pointer-events-none translate-x-[110%]"
        }`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-white">
              {analysis.flag} {analysis.name}
            </h2>
            <p className="truncate font-mono text-[10px] text-zinc-400">
              {meta.label} · {meta.sub}
            </p>
          </div>
          <button onClick={onToggle} aria-label="Çekmeceyi kapat" className="rounded p-1 text-zinc-400 hover:bg-white/5 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {/* 1) Dayanıklılık skoru */}
          <section aria-label="Dayanıklılık skoru" className="flex items-center gap-4">
            <ScoreGauge score={result.score} />
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Dayanıklılık skoru</div>
              {scenario !== "2026" && (
                <div className={`mt-1 font-mono text-sm font-bold ${delta >= 0 ? "text-emerald-300" : "text-red-400"}`}>
                  {delta >= 0 ? "▲ +" : "▼ "}
                  {delta} <span className="text-[10px] font-normal text-zinc-500">bugüne göre ({base})</span>
                </div>
              )}
              <div className="mt-1 text-[10px] text-zinc-500">{loading ? "Canlı veri çekiliyor…" : analysis.sourceNote}</div>
            </div>
          </section>

          {/* 2) Aktif iklim tehditleri */}
          <section aria-label="Aktif iklim tehditleri">
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Aktif iklim tehditleri</h3>
            <ul className="space-y-2.5">
              {RISK_KEYS.map((k) => {
                const v = result.risks[k].value;
                return (
                  <li key={k}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-200">{RISK_META[k].label}</span>
                      <span className="font-mono text-zinc-300">
                        {v.toFixed(0)} <span className="text-[10px] text-zinc-500">× {RISK_WEIGHTS[k]}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${v}%`, background: RISK_META[k].color }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 3) SurHattı savunma planı + SKH/COP31 eşleşmesi */}
          <section aria-label="SurHattı savunma planı">
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Savunma planı · SKH / COP31</h3>
            <p className="mb-2 text-[11px] leading-snug text-zinc-400">{analysis.plan.summary}</p>
            <ol className="space-y-2">
              {analysis.plan.actions.map((a) => (
                <li key={a.id} className="rounded-lg border border-white/10 px-3 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{a.title}</span>
                    <span className="shrink-0 font-mono text-xs font-bold text-emerald-300">+{a.scoreGain}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {a.tags.map((t) => (
                      <span key={t.tag} title={t.detail} className={`rounded border px-1.5 py-px font-mono text-[9px] ${TAG_CLS[t.tag]}`}>
                        {t.tag} · {t.detail.split(" ")[0]}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex flex-wrap gap-2">
              {!applied && (
                <button onClick={onActivatePlan} className="rounded-md border border-emerald-400/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-400/10">
                  Planı 2053&apos;te uygula
                </button>
              )}
              <button onClick={onProposal} className="flex items-center gap-1 rounded-md border border-amber-300/50 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-300/10">
                <FileText className="h-3 w-3" /> Teklif özeti
              </button>
              <button onClick={() => downloadPlanJson(analysis, scenario, time)} className="flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white">
                <Download className="h-3 w-3" /> JSON
              </button>
            </div>
          </section>

          <BilgeBrief analysis={analysis} scenario={scenario} time={time} />
        </div>

        <div className="flex items-center justify-end border-t border-white/10 px-4 py-2 text-[10px] text-zinc-500">
          Ayrıntılar için alttaki dock <ChevronRight className="ml-0.5 h-3 w-3 rotate-90" />
        </div>
      </aside>
    </>
  );
}
