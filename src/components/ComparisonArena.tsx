"use client";

import { Swords, TrendingUp } from "lucide-react";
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
import type { CityAnalysis, ScenarioKey, TimeState } from "@/lib/types";

interface Props {
  options: CityAnalysis[];
  pair: [string, string];
  onPairChange: (pair: [string, string]) => void;
  scenario: ScenarioKey;
  time: TimeState;
}

function CitySelect({ value, onChange, options, color, exclude }: { value: string; onChange: (v: string) => void; options: CityAnalysis[]; color: string; exclude: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg border bg-slate-900 px-2 py-1.5 text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-emerald-400/40"
      style={{ borderColor: `${color}80` }}
      aria-label="Karşılaştırılacak şehir"
    >
      {options.map((o) => (
        <option key={o.id} value={o.id} disabled={o.id === exclude}>
          {o.flag} {o.name}
        </option>
      ))}
    </select>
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

export default function ComparisonArena({ options, pair, onPairChange, scenario, time }: Props) {
  const cc = useChartColors();
  const COLOR_A = cc.a;
  const COLOR_B = cc.b;
  const tooltipStyle = { background: cc.tooltipBg, border: `1px solid ${cc.tooltipBorder}`, borderRadius: 10, fontSize: 12, color: cc.tooltipText };
  const meta = scenarioMeta(scenario, time);
  const a = options.find((o) => o.id === pair[0]) ?? options[0];
  const b = options.find((o) => o.id === pair[1]) ?? options[1];

  const radarData = useMemo(
    () =>
      RISK_KEYS.map((k) => ({
        axis: RISK_META[k].label,
        A: a.scenarios[scenario].risks[k].value,
        B: b.scenarios[scenario].risks[k].value,
      })),
    [a, b, scenario],
  );

  const projection = useMemo(() => {
    const pa = projectTrajectory(a);
    const pb = projectTrajectory(b);
    return pa.map((p, i) => ({
      year: p.year,
      aCrisis: p.crisis,
      aPlan: p.resilient,
      bCrisis: pb[i].crisis,
      bPlan: pb[i].resilient,
    }));
  }, [a, b]);

  const emphasizePlan = time.year > 2026 && time.path === "resilient";
  const emphasizeCrisis = time.year > 2026 && time.path === "crisis";
  const planOpacity = emphasizeCrisis ? 0.25 : 1;
  const crisisOpacity = emphasizePlan ? 0.25 : 1;

  return (
    <section className="panel p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 className="panel-title">
          <Swords className="h-4 w-4" /> Şehir Karşılaştırma Arenası · VS Modu
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <CitySelect value={a.id} onChange={(v) => onPairChange([v, b.id])} options={options} color={COLOR_A} exclude={b.id} />
          <span className="rounded-md bg-gradient-to-r from-amber-400 to-cyan-400 px-2 py-0.5 text-xs font-black text-slate-950">VS</span>
          <CitySelect value={b.id} onChange={(v) => onPairChange([a.id, v])} options={options} color={COLOR_B} exclude={a.id} />
          <button
            onClick={() => onPairChange([b.id, a.id])}
            className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200"
          >
            ⇄ Yer değiştir
          </button>
        </div>
      </div>

      {(a.id === "custom" || b.id === "custom") && (
        <p className="mt-2 text-[10px] text-amber-300/80">
          Özel Nokta, haritada her yeni tıklamada güncellenir; karşılaştırma yeni noktayı yansıtır.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-white">
            {a.flag} {a.shortName}
          </span>
          <ScoreBadge city={a} scenario={scenario} color={COLOR_A} />
        </div>
        <div className="text-center font-mono text-[11px] text-slate-400">
          {meta.label} · {meta.sub}
          <div className="text-xs text-slate-200">
            Fark: <span className="font-bold text-white">{Math.abs(a.scenarios[scenario].score - b.scenarios[scenario].score)}</span> puan
          </div>
        </div>
        <div className="flex items-center gap-3">
          <ScoreBadge city={b} scenario={scenario} color={COLOR_B} />
          <span className="text-sm font-bold text-white">
            {b.flag} {b.shortName}
          </span>
        </div>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">5 Eksenli Risk Radarı (yüksek = kötü)</div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke={cc.polarGrid} />
                <PolarAngleAxis dataKey="axis" tick={{ fill: cc.polarTick, fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fill: cc.polarRadius, fontSize: 9 }} axisLine={false} tickCount={5} />
                <Radar name={a.shortName} dataKey="A" stroke={COLOR_A} fill={COLOR_A} fillOpacity={0.3} strokeWidth={2} isAnimationActive />
                <Radar name={b.shortName} dataKey="B" stroke={COLOR_B} fill={COLOR_B} fillOpacity={0.25} strokeWidth={2} isAnimationActive />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => v.toFixed(0)} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5" /> Dayanıklılık Projeksiyonu 2026 → 2053
            <span className="ml-2 font-normal normal-case tracking-normal text-slate-500">düz çizgi: YZ planı · kesikli: önlem yok</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_A} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={COLOR_A} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_B} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_B} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <ReferenceArea y1={0} y2={45} fill="#ef4444" fillOpacity={0.05} />
                <ReferenceArea y1={70} y2={100} fill="#10b981" fillOpacity={0.05} />
                <CartesianGrid stroke={cc.grid} strokeDasharray="3 3" />
                <XAxis dataKey="year" tick={{ fill: cc.tick, fontSize: 11 }} stroke={cc.axis} />
                <YAxis domain={[0, 100]} tick={{ fill: cc.tick, fontSize: 11 }} stroke={cc.axis} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: cc.tooltipText }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="aPlan"
                  name={`${a.shortName} · YZ Planı`}
                  stroke={COLOR_A}
                  strokeWidth={2.5}
                  fill="url(#gA)"
                  strokeOpacity={planOpacity}
                  fillOpacity={planOpacity}
                />
                <Area
                  type="monotone"
                  dataKey="bPlan"
                  name={`${b.shortName} · YZ Planı`}
                  stroke={COLOR_B}
                  strokeWidth={2.5}
                  fill="url(#gB)"
                  strokeOpacity={planOpacity}
                  fillOpacity={planOpacity}
                />
                <Area
                  type="monotone"
                  dataKey="aCrisis"
                  name={`${a.shortName} · Önlem yok`}
                  stroke={COLOR_A}
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  fill="none"
                  strokeOpacity={crisisOpacity}
                />
                <Area
                  type="monotone"
                  dataKey="bCrisis"
                  name={`${b.shortName} · Önlem yok`}
                  stroke={COLOR_B}
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  fill="none"
                  strokeOpacity={crisisOpacity}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
