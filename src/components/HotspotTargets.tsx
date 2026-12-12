"use client";

import { useInk } from "@/lib/theme";
import { Crosshair, LocateFixed, Users, Wrench } from "lucide-react";
import { RISK_META } from "@/lib/climateEngine";
import { PHASE1_SHARE } from "@/lib/hotspots";
import { BilgeBadge, BilgeStatusLine, useBilgeStrategy } from "@/components/BilgeUi";
import type { CityAnalysis, CityHistory } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  history: CityHistory;
  offline: boolean;
  onFocus: (lat: number, lon: number) => void;
}

export default function HotspotTargets({ analysis, history, offline, onFocus }: Props) {
  const strategy = useBilgeStrategy(analysis, history, !offline);
  const generic = !analysis.isPreset;
  const ink = useInk();

  return (
    <section className="panel p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="panel-title">
          <Crosshair className="h-4 w-4" /> Nokta Atışı Mikro Bölge Hedefleme
        </h2>
        <span className="chip border-emerald-400/40 text-emerald-300">Faz-1 · %{Math.round(PHASE1_SHARE * 100)} bütçe</span>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        Bütçenin ilk harcanması gereken 3 bölge. Öncelik = 2053 kriz riski × yerel şiddet.
        {generic && " Bu nokta için hazır havza verisi olmadığından risk profiline göre genel bölge şablonları kullanıldı."}
      </p>

      <div className="mt-3 rounded-xl border border-sky-400/25 bg-sky-950/20 p-3">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">Önceliklendirme gerekçesi</span>
          <BilgeBadge />
        </div>
        {strategy.parts.hotspots ? (
          <p className="text-xs leading-relaxed text-slate-200">{strategy.parts.hotspots}</p>
        ) : strategy.phase !== "loading" ? (
          <p className="text-xs leading-relaxed text-slate-300">
            Sıralama, 2053 kriz riski ile yerel şiddetin çarpımından (öncelik skoru) çıkar; Faz-1 bütçesi bu sırayla dağıtılır.
          </p>
        ) : null}
        <div className="mt-1.5">
          <BilgeStatusLine view={strategy} />
        </div>
      </div>

      <ol className="mt-3 space-y-2.5">
        {analysis.hotspots.map((h) => {
          const meta = RISK_META[h.risk];
          return (
            <li key={h.id} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
              <div className="flex items-start gap-3">
                <div
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-sm font-black text-[#020617]"
                  style={{ background: meta.color, boxShadow: `0 0 12px ${meta.color}80` }}
                >
                  {h.rank}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{h.name}</div>
                      <div className="text-[11px] text-slate-400">{h.area}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-black text-amber-200">${h.budgetM.toLocaleString("tr-TR")}M</div>
                      <div className="text-[9px] uppercase text-slate-500">Faz-1 fon</div>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="chip" style={{ borderColor: `${meta.color}80`, color: ink(meta.color) }}>
                      {meta.label}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${h.priority}%`, background: meta.color }} />
                    </div>
                    <span className="font-mono text-[10px] text-slate-300">öncelik {h.priority}</span>
                  </div>
                  <p className="mt-1.5 flex items-start gap-1 text-xs leading-relaxed text-slate-200">
                    <Wrench className="mt-0.5 h-3 w-3 shrink-0 text-emerald-300" />
                    {h.intervention}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 text-[10px] text-slate-500">
                      <Users className="h-3 w-3" /> {h.exposed}
                    </span>
                    <button
                      onClick={() => onFocus(h.lat, h.lon)}
                      className="flex shrink-0 items-center gap-1 rounded-md border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      <LocateFixed className="h-3 w-3" /> Haritada göster
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
