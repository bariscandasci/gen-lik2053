"use client";

import { Plus, Swords, TrendingUp, X } from "lucide-react";
import { useMemo } from "react";
import { useChartColors, useInk } from "@/lib/theme";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RISK_KEYS, RISK_META, projectTrajectory, scenarioMeta, scoreBand } from "@/lib/climateEngine";
import { CATALOG_CAVEAT_SHORT, quakeFor } from "@/data/earthquake";
import type { CityAnalysis, ScenarioKey, TimeState } from "@/lib/types";

export const ARENA_MIN = 2;
export const ARENA_MAX = 3;

interface Props {
  options: CityAnalysis[];
  /** Karşılaştırılan şehir kimlikleri (2–3). */
  ids: string[];
  onIdsChange: (ids: string[]) => void;
  scenario: ScenarioKey;
  time: TimeState;
}

function CitySelect({ value, onChange, options, color, taken, onRemove }: { value: string; onChange: (v: string) => void; options: CityAnalysis[]; color: string; taken: string[]; onRemove?: () => void }) {
  return (
    <span className="flex items-center gap-1">
      <span className="h-6 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border bg-slate-900 px-2 py-1.5 text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-emerald-400/40"
        style={{ borderColor: `${color}80` }}
        aria-label="Karşılaştırılacak şehir"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.id !== value && taken.includes(o.id)}>
            {o.flag} {o.name}
          </option>
        ))}
      </select>
      {onRemove && (
        <button onClick={onRemove} aria-label="Şehri karşılaştırmadan çıkar" className="rounded p-1 text-slate-500 transition hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
}

function ScoreBadge({ city, scenario, color }: { city: CityAnalysis; scenario: ScenarioKey; color: string }) {
  const s = city.scenarios[scenario].score;
  const band = scoreBand(s);
  const ink = useInk();
  return (
    <div className="flex items-center gap-2">
      <div className="h-8 w-1.5 rounded-full" style={{ background: color }} />
      <div>
        <div className="font-mono text-2xl font-black leading-none" style={{ color: ink(band.color) }}>
          {s}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-slate-400">{band.label}</div>
      </div>
    </div>
  );
}

export default function ComparisonArena({ options, ids, onIdsChange, scenario, time }: Props) {
  const cc = useChartColors();
  const ink = useInk();
  const colors = [cc.a, cc.b, cc.c];
  const tooltipStyle = { background: cc.tooltipBg, border: `1px solid ${cc.tooltipBorder}`, borderRadius: 10, fontSize: 12, color: cc.tooltipText };
  const meta = scenarioMeta(scenario, time);

  // Geçersiz/eksik kimlikler (ör. özel nokta henüz yok) ilk uygun şehirle tamamlanır.
  const cities = useMemo(() => {
    const out: CityAnalysis[] = [];
    for (const id of ids.slice(0, ARENA_MAX)) {
      const c = options.find((o) => o.id === id) ?? options.find((o) => !out.includes(o) && !ids.includes(o.id));
      if (c && !out.includes(c)) out.push(c);
    }
    for (const o of options) if (out.length < ARENA_MIN && !out.includes(o)) out.push(o);
    return out;
  }, [ids, options]);
  const idList = cities.map((c) => c.id);

  const setAt = (i: number, v: string) => onIdsChange(idList.map((x, j) => (j === i ? v : x)));
  const remove = (i: number) => onIdsChange(idList.filter((_, j) => j !== i));
  const addCity = () => {
    const next = options.find((o) => !idList.includes(o.id));
    if (next) onIdsChange([...idList, next.id]);
  };

  const radarData = useMemo(
    () =>
      RISK_KEYS.map((k) => ({
        axis: RISK_META[k].label,
        ...Object.fromEntries(cities.map((c, i) => [`v${i}`, c.scenarios[scenario].risks[k].value])),
      })),
    [cities, scenario],
  );

  const projection = useMemo(() => {
    const tr = cities.map((c) => projectTrajectory(c));
    return tr[0].map((p, i) => ({
      year: p.year,
      ...Object.fromEntries(tr.flatMap((t, j) => [[`plan${j}`, t[i].resilient], [`crisis${j}`, t[i].crisis]])),
    }));
  }, [cities]);

  const emphasizePlan = time.year > 2026 && time.path === "resilient";
  const emphasizeCrisis = time.year > 2026 && time.path === "crisis";
  const planOpacity = emphasizeCrisis ? 0.25 : 1;
  const crisisOpacity = emphasizePlan ? 0.25 : 1;

  const quakes = cities.map((c) => quakeFor(c.reference.air?.province ?? null));

  // Karşılaştırma tablosu: satır başına en iyi hücre vurgulanır (skorda yüksek, riskte düşük iyi).
  const rows: { label: string; values: number[]; better: "high" | "low"; unit?: string; sub?: string }[] = [
    { label: `Dayanıklılık skoru`, sub: meta.label, values: cities.map((c) => c.scenarios[scenario].score), better: "high" },
    ...RISK_KEYS.map((k) => ({ label: RISK_META[k].label, values: cities.map((c) => Math.round(c.scenarios[scenario].risks[k].value)), better: "low" as const })),
    ...(quakes.every((q) => q)
      ? [
          { label: "Deprem tehlikesi (PGA)", values: quakes.map((q) => q!.pgaNufus), better: "low" as const, unit: " g", sub: "AFAD, yerleşim ağırlıklı · 50 yılda %10" },
          { label: "M≥4 deprem sayısı", values: quakes.map((q) => q!.m4), better: "low" as const, sub: "AFAD kataloğu" },
          { label: "En büyük deprem", values: quakes.map((q) => q!.maxMagnitude), better: "low" as const, unit: " M", sub: `AFAD kataloğu · ${CATALOG_CAVEAT_SHORT}` },
        ]
      : []),
    { label: "2053 · önlem yok", values: cities.map((c) => c.scenarios["2053-crisis"].score), better: "high" },
    { label: "2053 · SurHattı planı", values: cities.map((c) => c.scenarios["2053-resilient"].score), better: "high" },
    { label: "Plan kazancı (hazırlık)", values: cities.map((c) => c.scenarios["2053-resilient"].score - c.scenarios["2053-crisis"].score), better: "high", unit: " puan" },
  ];

  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 className="panel-title">
          <Swords className="h-4 w-4" /> Şehir Karşılaştırma Arenası · {cities.length} şehir
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {cities.map((c, i) => (
            <CitySelect key={i} value={c.id} onChange={(v) => setAt(i, v)} options={options} color={colors[i]} taken={idList} onRemove={cities.length > ARENA_MIN ? () => remove(i) : undefined} />
          ))}
          {cities.length < ARENA_MAX && options.length > cities.length && (
            <button onClick={addCity} className="flex items-center gap-1 rounded-lg border border-dashed border-slate-600 px-2 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-emerald-400/60 hover:text-emerald-300">
              <Plus className="h-3.5 w-3.5" /> Şehir ekle
            </button>
          )}
          {cities.length === 2 && (
            <button onClick={() => onIdsChange([idList[1], idList[0]])} className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200">
              ⇄ Yer değiştir
            </button>
          )}
        </div>
      </div>

      {cities.some((c) => c.id === "custom") && (
        <p className="mt-2 text-[10px] text-amber-300/80">Özel Nokta, haritada her yeni tıklamada güncellenir; karşılaştırma yeni noktayı yansıtır.</p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cities.map((c, i) => (
          <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3">
            <span className="min-w-0 truncate text-sm font-bold text-white">
              {c.flag} {c.shortName}
            </span>
            <ScoreBadge city={c} scenario={scenario} color={colors[i]} />
          </div>
        ))}
      </div>
      <p className="mt-2 text-center font-mono text-[11px] text-slate-400">
        {meta.label} · {meta.sub}
      </p>

      <div className="mt-4 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">5 Eksenli Risk Radarı (yüksek = kötü)</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke={cc.polarGrid} />
                <PolarAngleAxis dataKey="axis" tick={{ fill: cc.polarTick, fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fill: cc.polarRadius, fontSize: 9 }} axisLine={false} tickCount={5} />
                {cities.map((c, i) => (
                  <Radar key={c.id} name={c.shortName} dataKey={`v${i}`} stroke={colors[i]} fill={colors[i]} fillOpacity={0.22} strokeWidth={2} isAnimationActive />
                ))}
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => v.toFixed(0)} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="mb-1 flex flex-wrap items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5" /> Dayanıklılık Projeksiyonu 2026 → 2053
            <span className="ml-2 font-normal normal-case tracking-normal text-slate-500">düz çizgi: YZ planı · kesikli: önlem yok</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                <ReferenceArea y1={0} y2={45} fill="#ef4444" fillOpacity={0.05} />
                <ReferenceArea y1={70} y2={100} fill="#10b981" fillOpacity={0.05} />
                <CartesianGrid stroke={cc.grid} strokeDasharray="3 3" />
                <XAxis dataKey="year" tick={{ fill: cc.tick, fontSize: 11 }} stroke={cc.axis} />
                <YAxis domain={[0, 100]} tick={{ fill: cc.tick, fontSize: 11 }} stroke={cc.axis} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: cc.tooltipText }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {cities.map((c, i) => (
                  <Area key={`p${c.id}`} type="monotone" dataKey={`plan${i}`} name={`${c.shortName} · YZ Planı`} stroke={colors[i]} strokeWidth={2.5} fill={colors[i]} fillOpacity={0.08 * planOpacity} strokeOpacity={planOpacity} />
                ))}
                {cities.map((c, i) => (
                  <Area key={`c${c.id}`} type="monotone" dataKey={`crisis${i}`} name={`${c.shortName} · Önlem yok`} stroke={colors[i]} strokeDasharray="6 4" strokeWidth={2} fill="none" strokeOpacity={crisisOpacity} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full min-w-[480px] text-left text-sm">
          <caption className="sr-only">Şehirlerin direnç skorları, risk düzeyleri ve hazırlık karşılaştırması</caption>
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/50 text-[11px] uppercase tracking-wider text-slate-400">
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Gösterge
              </th>
              {cities.map((c, i) => (
                <th key={c.id} scope="col" className="px-4 py-2.5 font-semibold">
                  <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: colors[i] }} />
                  {c.shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const best = r.better === "high" ? Math.max(...r.values) : Math.min(...r.values);
              const tie = r.values.every((v) => v === r.values[0]);
              return (
                <tr key={r.label} className="border-b border-slate-800/70 last:border-0">
                  <th scope="row" className="px-4 py-2 text-xs font-medium text-slate-300">
                    {r.label}
                    {r.sub && <span className="block text-[10px] font-normal text-slate-500">{r.sub}</span>}
                  </th>
                  {r.values.map((v, i) => {
                    const isBest = !tie && v === best;
                    const col = r.label === "Dayanıklılık skoru" || r.label.startsWith("2053") ? ink(scoreBand(v).color) : undefined;
                    return (
                      <td key={cities[i].id} className={`px-4 py-2 font-mono ${isBest ? "font-black text-emerald-400" : "text-slate-200"}`} style={!isBest && col ? { color: col } : undefined}>
                        {v > 0 && r.unit ? "+" : ""}
                        {v}
                        {r.unit}
                        {isBest && <span className="ml-1 text-[10px]" aria-label="en iyi">●</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[10px] text-slate-500">● satırdaki en iyi değer (skorda en yüksek, riskte en düşük). Riskler 0–100, yüksek = kötü.</p>
    </section>
  );
}
