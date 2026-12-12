"use client";

import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import InfoTip from "@/components/InfoTip";
import { TODAY_YEAR, YEAR_MAX, airEstimateFor } from "@/lib/climateEngine";
import {
  PM25_EU,
  PM25_FIRST_YEAR,
  PM25_PROVINCES,
  PM25_WHO,
  pm25Annual,
  pm25Band,
  pm25PeriodLabel,
  pm25Series,
  pm25Value,
  MONTH_NAMES,
  type Pm25Point,
} from "@/lib/pm25";
import { useChartColors, useInk } from "@/lib/theme";

interface Props {
  province: string;
  year: number;
  month: number;
  onProvince: (name: string) => void;
}

const fmt = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TICKS = Array.from({ length: 14 }, (_, i) => i * 12);

function Tip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Pm25Point;
  return (
    <div className="rounded-lg border border-emerald-500/40 bg-slate-950/95 px-3 py-2 text-xs shadow-neon">
      <div className="mb-1 font-mono font-bold text-white">{MONTH_NAMES[p.month - 1]} {p.year}</div>
      <div className="text-cyan-300">İl: <span className="font-mono font-bold">{fmt(p.value)} µg/m³</span></div>
      <div className="text-slate-400">Türkiye ort.: <span className="font-mono font-bold">{fmt(p.national)} µg/m³</span></div>
    </div>
  );
}

/** Seçili ilin 2013–2026 aylık PM2.5 serisi, Türkiye ortalaması ve DSÖ / AB eşikleriyle. */
export default function Pm25Panel({ province, year, month, onProvince }: Props) {
  const cc = useChartColors();
  const ink = useInk();
  const series = useMemo(() => pm25Series(province), [province]);
  const annual = useMemo(() => pm25Annual(province), [province]);
  const proj = useMemo(() => {
    const rows: { year: number; measured?: number; crisis?: number; resilient?: number }[] = [];
    for (let y = PM25_FIRST_YEAR; y <= YEAR_MAX; y++) {
      const row: { year: number; measured?: number; crisis?: number; resilient?: number } = { year: y };
      if (y <= TODAY_YEAR) row.measured = Math.round(airEstimateFor(province, y, "crisis").annual * 10) / 10;
      if (y >= TODAY_YEAR) {
        row.crisis = Math.round(airEstimateFor(province, y, "crisis").annual * 10) / 10;
        row.resilient = Math.round(airEstimateFor(province, y, "resilient").annual * 10) / 10;
      }
      rows.push(row);
    }
    return rows;
  }, [province]);
  const end = proj[proj.length - 1];
  const cur = annual.find((a) => a.year === year);
  const value = pm25Value(province, year, month) ?? 0;
  const band = pm25Band(value);
  const yearStart = (year - PM25_FIRST_YEAR) * 12;
  const yearMonths = series.slice(yearStart, yearStart + 12);
  const peak = yearMonths.reduce((a, b) => (b.value > a.value ? b : a), yearMonths[0]);
  const overEu = yearMonths.filter((p) => p.value > PM25_EU).length;
  const first = annual[0];
  const last = annual[annual.length - 1];
  const delta = last.value - first.value;

  const stats = [
    { l: pm25PeriodLabel(year, month), v: `${fmt(value)} µg/m³`, s: band.label, c: ink(band.color) },
    { l: `${year} yıllık ort.`, v: `${fmt(cur?.value ?? 0)} µg/m³`, s: `DSÖ rehberinin ${((cur?.value ?? 0) / PM25_WHO).toFixed(1)} katı`, c: undefined },
    { l: `En yüksek ay (${year})`, v: `${fmt(peak.value)} µg/m³`, s: `${MONTH_NAMES[peak.month - 1]} · ${overEu} ay AB sınırı (${PM25_EU}) üstü`, c: undefined },
    { l: `${first.year} → ${last.year} yıllık ort.`, v: `${delta > 0 ? "+" : ""}${fmt(delta)} µg/m³`, s: `Türkiye ort. ${fmt(last.national)} µg/m³ (${last.year})`, c: ink(delta > 0 ? "#ef4444" : "#10b981") },
  ];

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="panel-title flex items-center gap-1.5">
          Hava Kalitesi · PM2.5
          <InfoTip label="PM2.5 veri notu">
            İl bazlı aylık PM2.5 ortalaması (µg/m³), 2013–2026, 81 il. Kaynak: kullanıcının sağladığı aylık veri seti. Eşikler: DSÖ 2021 yıllık rehber değeri {PM25_WHO} µg/m³, AB yıllık sınır
            değeri {PM25_EU} µg/m³. Harita renkleri: ≤10 düşük, 10–20 orta, &gt;20 yüksek.
          </InfoTip>
        </h2>
        <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
          İl
          <select
            value={province}
            onChange={(e) => onProvince(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-900/70 px-2 py-1 text-[11px] font-semibold text-slate-200 outline-none hover:border-slate-500 focus-visible:ring-2 focus-visible:ring-emerald-400/60"
          >
            {[...PM25_PROVINCES].sort((a, b) => a.localeCompare(b, "tr")).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((x) => (
          <div key={x.l} className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">{x.l}</div>
            <div className="mt-1 font-mono text-lg font-black text-white" style={x.c ? { color: x.c } : undefined}>
              {x.v}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">{x.s}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={cc.b} strokeWidth="2.5" /></svg>
          {province}
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={cc.observed} strokeWidth="2" strokeDasharray="4 3" /></svg>
          Türkiye ortalaması (81 il)
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={cc.todayLine} strokeWidth="1.5" strokeDasharray="2 3" /></svg>
          DSÖ {PM25_WHO} · AB {PM25_EU}
        </span>
      </div>

      <div className="mt-2 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 3" />
            <ReferenceArea
              x1={month >= 1 ? yearStart + month - 1 : yearStart}
              x2={month >= 1 ? yearStart + month - 1 : yearStart + 11}
              fill={cc.yearLine}
              fillOpacity={month >= 1 ? 0.5 : 0.12}
              stroke={month >= 1 ? cc.yearLine : undefined}
            />
            <ReferenceLine y={PM25_WHO} stroke={cc.todayLine} strokeDasharray="2 3" />
            <ReferenceLine y={PM25_EU} stroke={cc.todayLine} strokeDasharray="2 3" />
            <XAxis
              dataKey="i"
              type="number"
              domain={[0, series.length - 1]}
              ticks={TICKS}
              tickFormatter={(i: number) => String(PM25_FIRST_YEAR + i / 12)}
              tick={{ fill: cc.tick, fontSize: 11 }}
              stroke={cc.axis}
            />
            <YAxis
              domain={[0, "auto"]}
              tick={{ fill: cc.tick, fontSize: 11 }}
              stroke={cc.axis}
              width={48}
              label={{ value: "µg/m³", angle: -90, position: "insideLeft", offset: 18, fill: cc.axisLabel, fontSize: 10, style: { textAnchor: "middle" } }}
            />
            <Tooltip content={<Tip />} />
            <Line dataKey="national" name="Türkiye ortalaması" stroke={cc.observed} strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
            <Line dataKey="value" name={province} stroke={cc.b} strokeWidth={2.2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-300">
        Yıllık ortalama · ölçüm ({PM25_FIRST_YEAR}–{TODAY_YEAR}) ve tahmin ({TODAY_YEAR + 1}–{YEAR_MAX})
      </h3>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={cc.b} strokeWidth="2.5" /></svg>
          Ölçüm (gerçek veri)
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke="#ef4444" strokeWidth="2.2" strokeDasharray="5 3" /></svg>
          Tahmin · önlem alınmazsa: {fmt(end.crisis ?? 0)} µg/m³ ({YEAR_MAX})
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke="#10b981" strokeWidth="2.2" strokeDasharray="5 3" /></svg>
          Tahmin · SurHattı planı: {fmt(end.resilient ?? 0)} µg/m³ ({YEAR_MAX})
        </span>
      </div>
      <div className="mt-2 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={proj} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 3" />
            <ReferenceLine y={PM25_WHO} stroke={cc.todayLine} strokeDasharray="2 3" />
            <ReferenceLine y={PM25_EU} stroke={cc.todayLine} strokeDasharray="2 3" />
            <ReferenceLine x={TODAY_YEAR} stroke={cc.todayLine} strokeDasharray="3 3" label={{ value: "Bugün", position: "top", fill: cc.todayLine, fontSize: 10 }} />
            <XAxis dataKey="year" type="number" domain={[PM25_FIRST_YEAR, YEAR_MAX]} ticks={[2013, 2020, 2026, 2035, 2045, 2053]} tick={{ fill: cc.tick, fontSize: 11 }} stroke={cc.axis} />
            <YAxis domain={[0, "auto"]} tick={{ fill: cc.tick, fontSize: 11 }} stroke={cc.axis} width={48} />
            <Tooltip
              formatter={(v: number, name: string) => [`${fmt(v)} µg/m³`, name]}
              labelFormatter={(y: number) => `${y}${y > TODAY_YEAR ? " · tahmin" : y === TODAY_YEAR ? "" : " · ölçüm"}`}
              contentStyle={{ background: cc.tooltipBg, border: `1px solid ${cc.tooltipBorder}`, borderRadius: 8, fontSize: 12 }}
              labelStyle={{ color: cc.tooltipText, fontWeight: 700 }}
              itemStyle={{ color: cc.tooltipText }}
            />
            <Line dataKey="measured" name="Ölçüm" stroke={cc.b} strokeWidth={2.4} dot={false} isAnimationActive={false} connectNulls />
            <Line dataKey="crisis" name="Tahmin · kriz" stroke="#ef4444" strokeWidth={2.2} strokeDasharray="5 3" dot={false} isAnimationActive={false} connectNulls />
            <Line dataKey="resilient" name="Tahmin · SurHattı planı" stroke="#10b981" strokeWidth={2.2} strokeDasharray="5 3" dot={false} isAnimationActive={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        {PM25_FIRST_YEAR}–{TODAY_YEAR} gerçek ölçümdür. Sonrası tahmindir: son 3 yılın ortalaması + doygunluğa giden il trendi, iklim cezası (+°C başına ~%5) ve kriz/plan yolu. {PM25_FIRST_YEAR} öncesi (Zaman Makinesi) tarihsel
        oranlarla geri tahmin edilir. Tahminler ölçüm değildir.
      </p>
    </section>
  );
}
