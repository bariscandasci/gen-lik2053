"use client";

import { Hourglass, Loader2, Satellite } from "lucide-react";
import { useMemo, useState } from "react";
import InfoTip from "@/components/InfoTip";
import { useChartColors } from "@/lib/theme";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import { WHO_PM25_GUIDELINE } from "@/lib/airQuality";
import { ERAS, TIMELINE_TICKS, posToYear, yearToPos, type TimelineResult } from "@/lib/timeline";
import type { CityAnalysis, CityHistory, HistoryEventKind, TimelinePoint } from "@/lib/types";

type Metric = "temp" | "rain" | "pm25" | "score";

interface Props {
  analysis: CityAnalysis;
  history: CityHistory;
  timeline: TimelineResult;
  loadingObserved: boolean;
  /** Zaman Makinesi'nde seçili yıl; grafikte dikey çizgiyle işaretlenir. */
  selectedYear?: number;
}

const METRICS: Record<Metric, { label: string; axis: string; unit: string; keys: [keyof TimelinePoint, keyof TimelinePoint, keyof TimelinePoint, keyof TimelinePoint]; domain?: [number | "auto", number | "auto"] }> = {
  temp: {
    label: "Sıcaklık",
    axis: "Sıcaklık anomalisi (°C, 1850–1900'e göre)",
    unit: "°C",
    keys: ["tempHist", "tempObs", "tempCrisis", "tempPlan"],
  },
  rain: {
    label: "Ekstrem Yağış",
    axis: "Ekstrem yağış endeksi (Rx1day, 1940–1970 = 100)",
    unit: "",
    keys: ["rainHist", "rainObs", "rainCrisis", "rainPlan"],
  },
  pm25: {
    label: "Hava Kirliliği",
    axis: "PM2.5 (µg/m³, kentsel yıllık ortalama)",
    unit: " µg/m³",
    keys: ["pmHist", "pmObs", "pmCrisis", "pmPlan"],
    domain: [0, "auto"],
  },
  score: {
    label: "Dayanıklılık",
    axis: "Dayanıklılık skoru (0–100)",
    unit: "",
    keys: ["scoreHist", "scoreObs", "scoreCrisis", "scorePlan"],
    domain: [0, 100],
  },
};

const seriesFor = (c: ReturnType<typeof useChartColors>) => [
  { name: "Tarihsel model", color: c.history, dash: undefined, width: 2 },
  { name: "Gözlem", color: c.observed, dash: undefined, width: 2.2 },
  { name: "SSP5-8.5 · Önlemsiz", color: "#dc2626", dash: "6 4", width: 2.5 },
  { name: "SurHattı + COP31 Uyum", color: c.plan, dash: undefined, width: 3 },
];

const EVENT_COLORS: Record<HistoryEventKind, string> = {
  infra: "#10b981",
  disaster: "#ef4444",
  pressure: "#f59e0b",
  marker: "#f5c451",
};

const EVENT_KIND_LABEL: Record<HistoryEventKind, string> = {
  infra: "Altyapı",
  disaster: "Afet",
  pressure: "Baskı",
  marker: "Dönüm noktası",
};

const pct = (v: number) => `${v >= 0 ? "+" : "−"}%${Math.abs(Math.round(v))}`;
const signed = (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("tr-TR", { maximumFractionDigits: d, minimumFractionDigits: d })}`;
const pmFmt = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function TimelineTooltip({ active, payload, metric }: TooltipProps<number, string> & { metric: Metric }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as TimelinePoint;
  const unit = METRICS[metric].unit;
  const seen = new Set<string>();
  return (
    <div className="rounded-lg border border-emerald-500/40 bg-slate-950/95 px-3 py-2 text-xs shadow-neon">
      <div className="mb-1 font-mono font-bold text-white">{point.year}</div>
      {payload.map((p) => {
        if (p.value === undefined || seen.has(String(p.name))) return null;
        seen.add(String(p.name));
        return (
          <div key={String(p.dataKey)} className="flex items-center gap-1.5" style={{ color: p.color }}>
            <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            {p.name}: <span className="font-mono font-bold">{Number(p.value).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}{unit}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function ClimateTimeline({ analysis, history, timeline, loadingObserved, selectedYear }: Props) {
  const [metric, setMetric] = useState<Metric>("temp");
  const cc = useChartColors();
  const SERIES = useMemo(() => seriesFor(cc), [cc]);
  const cfg = METRICS[metric];
  const { points, events, summary } = timeline;
  const pm = summary.pm25;

  const eventValues = useMemo(() => {
    const byYear = new Map(points.map((p) => [p.year, p]));
    return events.map((e) => {
      if (metric === "score") return e.score;
      const p = byYear.get(e.year) ?? points.reduce((best, q) => (Math.abs(q.year - e.year) < Math.abs(best.year - e.year) ? q : best));
      return (p[cfg.keys[0]] ?? p[cfg.keys[1]] ?? p[cfg.keys[2]]) as number | undefined;
    });
  }, [events, points, metric, cfg.keys]);

  const end = points[points.length - 1];
  const s0 = analysis.scenarios["2026"].score;

  return (
    <section className="panel p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="panel-title">
            <Hourglass className="h-4 w-4" /> 600 Yıllık İklim, Hava Kirliliği & Dayanıklılık Eğrisi (1453–2053)
            <InfoTip label="Yöntem notu" align="left" width="w-96">
              1453–1940: PAGES 2k / Mann vd. Kuzey Yarımküre yeniden yapılandırması × bölgesel katsayı ({history.regionalFactor}). 1940–2025: ERA5
              yıllık ortalama ve Rx1day, 9 yıllık hareketli ortalama. 2026–2053: SSP5-8.5 ve Net Sıfır parametreleri, yeşil skor eğrisi seçilen COP31
              bütçesine göre. Tarihsel dayanıklılık endeksi, olay kayıtlarına dayanan anlatı tabanlı bir modeldir ve 2026&apos;da canlı skora sabitlenir.
              Hava kirliliği sekmesi: 2010–güncel WHO GHO SDGPM25 kentsel PM2.5 ölçümü, 1453–2009 literatüre dayalı yeniden yapılandırma.
            </InfoTip>
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {analysis.flag} <span className="font-semibold text-slate-200">{analysis.name}</span> · Zaman İkizi
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`chip ${
              loadingObserved ? "border-amber-400/40 text-amber-200" : summary.source === "era5" ? "border-emerald-400/40 text-emerald-300" : "border-slate-500 text-slate-300"
            }`}
          >
            {loadingObserved ? <Loader2 className="h-3 w-3 animate-spin" /> : <Satellite className="h-3 w-3" />}
            {loadingObserved ? "ERA5 yükleniyor" : summary.source === "era5" ? "ERA5 · Open-Meteo geçmiş veri" : "Trend modeli (yedek)"}
          </span>
          {metric === "pm25" && (
            <span
              className="chip border-sky-400/40 text-sky-200"
              title="WHO Global Health Observatory · SDGPM25 kentsel PM2.5 (2010–güncel)"
            >
              WHO GHO · {pm?.iso3 ?? "küresel kentsel"}
            </span>
          )}
          <div role="tablist" className="flex rounded-lg border border-slate-700 bg-slate-900/60 p-0.5">
            {(Object.keys(METRICS) as Metric[]).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={metric === m}
                onClick={() => setMetric(m)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  metric === m ? "bg-emerald-400/15 text-emerald-200 shadow-neon" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {METRICS[m].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
        {SERIES.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5 text-slate-300">
            <svg width="22" height="6">
              <line x1="0" y1="3" x2="22" y2="3" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash} />
            </svg>
            {s.name}
          </span>
        ))}
      </div>

      <div className="mt-2 h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 22, right: 12, left: -8, bottom: 0 }}>
            {ERAS.map((era, i) => (
              <ReferenceArea
                key={era.label}
                x1={yearToPos(era.from)}
                x2={yearToPos(era.to)}
                fill={cc.eraFill[i]}
                fillOpacity={0.07}
                label={{ value: era.label, position: "insideTop", fill: cc.tick, fontSize: 11 }}
              />
            ))}
            <ReferenceLine x={yearToPos(1940)} stroke={cc.axis} />
            <ReferenceLine x={yearToPos(2026)} stroke={cc.todayLine} strokeDasharray="3 3" label={{ value: "Bugün", position: "top", fill: cc.todayLine, fontSize: 10 }} />
            {selectedYear !== undefined && selectedYear !== 2026 && (
              <ReferenceLine x={yearToPos(selectedYear)} stroke={cc.yearLine} strokeWidth={2} label={{ value: String(selectedYear), position: "top", fill: cc.yearLine, fontSize: 10 }} />
            )}
            {metric === "pm25" && (
              <>
                <ReferenceLine
                  y={WHO_PM25_GUIDELINE}
                  stroke="#38bdf8"
                  strokeDasharray="4 3"
                  label={{ value: `WHO ${WHO_PM25_GUIDELINE}`, position: "insideTopRight", fill: "#38bdf8", fontSize: 10 }}
                />
                <ReferenceLine
                  y={15}
                  stroke="#0ea5e9"
                  strokeOpacity={0.55}
                  strokeDasharray="2 4"
                  label={{ value: "WHO IT-3 · 15", position: "insideTopRight", fill: "#0ea5e9", fontSize: 9 }}
                />
                <ReferenceLine
                  y={25}
                  stroke="#0284c7"
                  strokeOpacity={0.4}
                  strokeDasharray="2 4"
                  label={{ value: "WHO IT-2 · 25", position: "insideTopRight", fill: "#0284c7", fontSize: 9 }}
                />
              </>
            )}
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 3" />
            <XAxis
              dataKey="pos"
              type="number"
              domain={[0, 100]}
              ticks={TIMELINE_TICKS}
              tickFormatter={(p: number) => String(posToYear(p))}
              tick={{ fill: cc.tick, fontSize: 11 }}
              stroke={cc.axis}
            />
            <YAxis
              domain={cfg.domain ?? ["auto", "auto"]}
              tick={{ fill: cc.tick, fontSize: 11 }}
              stroke={cc.axis}
              width={48}
              label={{ value: cfg.axis, angle: -90, position: "insideLeft", offset: 18, fill: cc.axisLabel, fontSize: 10, style: { textAnchor: "middle" } }}
            />
            <Tooltip content={<TimelineTooltip metric={metric} />} />
            {cfg.keys.map((k, i) => (
              <Line
                key={k}
                dataKey={k}
                name={SERIES[i].name}
                type="monotone"
                stroke={SERIES[i].color}
                strokeWidth={SERIES[i].width}
                strokeDasharray={SERIES[i].dash}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
            {events.map((e, i) =>
              eventValues[i] === undefined ? null : (
                <ReferenceDot
                  key={`${e.year}-${e.title}`}
                  x={e.pos}
                  y={eventValues[i]}
                  r={7}
                  fill={EVENT_COLORS[e.kind]}
                  stroke={cc.dotStroke}
                  strokeWidth={1.5}
                  label={{ value: String(i + 1), fill: "#020617", fontSize: 8, fontWeight: 800 }}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {metric === "pm25" && pm ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-sky-400/30 bg-sky-500/5 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-sky-200/80">
              WHO son ölçüm · {pm.iso3 ? `kentsel ${pm.iso3}` : "küresel kentsel"}
            </div>
            <div className="font-mono text-sm font-bold text-white">
              {pmFmt(pm.v2023)} µg/m³
              <span className="ml-1 text-sky-300">
                ({pmFmt(pm.v2023 / pm.guideline)}× kılavuz)
              </span>
            </div>
            <div className="text-[10px] text-slate-500">
              {pm.sampleYears} yılın {pm.yearsOverGuideline}&apos;i WHO kılavuzunun üstünde
            </div>
          </div>
          <div className="rounded-lg border border-slate-600/40 bg-slate-800/30 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">1453 → bugün / 2010 → bugün</div>
            <div className="font-mono text-sm font-bold text-white">
              {pct(pm.changeSince1453)} / {pct(pm.changeSince2010)}
            </div>
            <div className="text-[10px] text-slate-500">2010 öncesi yeniden yapılandırma, sonrası WHO ölçümü</div>
          </div>
          <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-red-300/80">2053 · SSP5-8.5 önlemsiz</div>
            <div className="font-mono text-sm font-bold text-white">
              {pmFmt(pm.crisis2053)} µg/m³ ·{" "}
              {pmFmt(pm.crisis2053 / pm.guideline)}× kılavuz
            </div>
          </div>
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/5 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">2053 · SurHattı + COP31</div>
            <div className="font-mono text-sm font-bold text-white">
              {pmFmt(pm.plan2053)} µg/m³
              <span className="text-emerald-300">
                {" "}
                · {pm.guidelineYear ? `${pm.guidelineYear}'de WHO hedefi` : `kılavuzun ${pmFmt(pm.plan2053 / pm.guideline)} katı`}
              </span>
            </div>
          </div>
        </div>
      ) : (
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-amber-400/20 bg-amber-500/5 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-amber-200/80">Küçük Buzul Çağı dibi</div>
          <div className="font-mono text-sm font-bold text-white">
            {summary.liaMin.year} · {signed(summary.liaMin.value)}°C
          </div>
        </div>
        <div className="rounded-lg border border-slate-600/40 bg-slate-800/30 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">1453 → bugün / 1940 → bugün</div>
          <div className="font-mono text-sm font-bold text-white">
            {signed(summary.warmingSince1453)}°C / {signed(summary.warmingSince1940)}°C
          </div>
          <div className="text-[10px] text-slate-500">Ekstrem yağış 1940&apos;tan beri {pct(summary.rainChangeSince1940)}</div>
        </div>
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-red-300/80">2053 · SSP5-8.5 önlemsiz</div>
          <div className="font-mono text-sm font-bold text-white">
            {signed(summary.crisis2053)}°C · skor {end.scoreCrisis}
          </div>
        </div>
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/5 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">2053 · SurHattı + COP31</div>
          <div className="font-mono text-sm font-bold text-white">
            {signed(summary.plan2053)}°C · skor {end.scorePlan}
            <span className="text-emerald-300"> ({signed((end.scorePlan ?? s0) - s0, 0)})</span>
          </div>
        </div>
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{history.profile}</p>
      <ol className="mt-2 flex flex-wrap gap-1.5">
        {events.map((e, i) => (
          <li
            key={`${e.year}-${e.title}`}
            className="flex items-center gap-1.5 rounded-md border border-slate-700/70 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-300"
            title={EVENT_KIND_LABEL[e.kind]}
          >
            <span className="grid h-4 w-4 place-items-center rounded-full text-[9px] font-black text-[#020617]" style={{ background: EVENT_COLORS[e.kind] }}>
              {i + 1}
            </span>
            <span className="font-mono text-slate-400">{e.year}</span> {e.title}
          </li>
        ))}
      </ol>
      {metric === "pm25" && (
        <p className="mt-2 text-[10px] leading-snug text-slate-500">
          PM2.5 kentsel yıllık ortalama: 2010–güncel değerler WHO Global Health Observatory SDGPM25 (residence area = urban) gerçek
          verisidir. 1453–2009 eğrisi ölçüm değil; kentsel kömür/biyokütle dumanı ve temiz hava mevzuatı literatürüne dayalı yeniden
          yapılandırmadır (sanayi öncesi ≈10 µg/m³, 20. yüzyıl kömür zirvesi). 2026–2053: SSP5-8.5 önlemsiz +%28, SurHattı + COP31 −%68
          ve WHO 5 µg/m³ kılavuz tabanına yakınsama. WHO 2021 ara hedefleri: IT-1 35 · IT-2 25 · IT-3 15 · IT-4 10 µg/m³.
        </p>
      )}
    </section>
  );
}
