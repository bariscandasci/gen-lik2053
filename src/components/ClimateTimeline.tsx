"use client";

import { Hourglass, Loader2, Satellite } from "lucide-react";
import { useMemo, useState } from "react";
import { eventDetail } from "@/data/eventDetails";
import { SOURCE_BY_ID } from "@/data/sources";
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
import { CLIMATE_MILESTONES, ERAS, REFERENCE_PERIOD, TIMELINE_TICKS, posToYear, yearToPos, type ClimateMilestone, type TimelineResult } from "@/lib/timeline";
import type { CityAnalysis, CityHistory, HistoryEventKind, TimelinePoint } from "@/lib/types";

type Metric = "temp" | "rain" | "score";

interface Props {
  analysis: CityAnalysis;
  history: CityHistory;
  timeline: TimelineResult;
  loadingObserved: boolean;
  /** Zaman Makinesi'nde seçili yıl; grafikte dikey çizgiyle işaretlenir. */
  selectedYear?: number;
}

const METRICS: Record<Metric, { label: string; axis: string; unit: string; keys: [keyof TimelinePoint, keyof TimelinePoint, keyof TimelinePoint, keyof TimelinePoint]; domain?: [number, number] }> = {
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
  { name: "SurHattı Uyum Planı", color: c.plan, dash: undefined, width: 3 },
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

/** Küresel iklim işaretlerinin grafik çizgi renkleri. */
const MILESTONE_COLORS: Record<ClimateMilestone["kind"], string> = {
  data: "#38bdf8",
  gas: "#f59e0b",
  policy: "#a78bfa",
};

const pct = (v: number) => `${v >= 0 ? "+" : "−"}%${Math.abs(Math.round(v))}`;
const signed = (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("tr-TR", { maximumFractionDigits: d, minimumFractionDigits: d })}`;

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
  const [openEvent, setOpenEvent] = useState<number | null>(null);
  const cc = useChartColors();
  const SERIES = useMemo(() => seriesFor(cc), [cc]);
  const cfg = METRICS[metric];
  const { points, events, summary } = timeline;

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
            <Hourglass className="h-4 w-4" /> 600 Yıllık İklim & Dayanıklılık Eğrisi (1453–2053)
            <InfoTip label="Yöntem notu" align="left" width="w-96">
              1453–1940: PAGES 2k / Mann vd. Kuzey Yarımküre yeniden yapılandırması × bölgesel katsayı ({history.regionalFactor}). 1940–2025: ERA5 yıllık ortalama ve Rx1day,
        9 yıllık hareketli ortalama. 2026–2053: SSP5-8.5 ve Net Sıfır parametreleri, yeşil skor eğrisi seçilen proje bütçesine göre. Tarihsel dayanıklılık
        endeksi, olay kayıtlarına dayanan anlatı tabanlı bir modeldir ve 2026&apos;da canlı skora sabitlenir.
        <br /><br />
        Sıcaklık anomalisinin baz aralığı <strong>1850–1900</strong>&apos;dür (IPCC AR6); bu tek bir &quot;sanayi devrimi&quot; olayı değil, 50 yıllık bir referans dönemidir.
        IPCC &quot;sanayi öncesi&quot; dönemi yaklaşık 1750 öncesi olarak tanımlar. Grafikteki küresel işaretler: <strong>1940</strong> ERA5 yeniden analizinin başlangıcı
        (doğrudan istasyon gözlemi değil, gözlem + model asimilasyonu), <strong>1958</strong> Mauna Loa&apos;da sürekli CO₂ ölçümlerinin başlangıcı (NOAA),
        <strong>1988</strong> IPCC&apos;nin kuruluşu ve <strong>2015</strong> Paris Anlaşması (UNFCCC).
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

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-slate-800 bg-slate-900/40 px-2 py-1.5 text-[10px] text-slate-400">
        <span className="font-semibold uppercase tracking-[0.14em] text-slate-500">Zaman işaretleri</span>
        <span className="flex items-center gap-1.5" title={REFERENCE_PERIOD.description}>
          <span className="h-2.5 w-3.5 rounded-sm border border-dashed border-[#c8a46a]/80 bg-[#c8a46a]/20" />
          {REFERENCE_PERIOD.from}–{REFERENCE_PERIOD.to} referans dönemi
        </span>
        {CLIMATE_MILESTONES.map((m) => (
          <span key={m.year} className="flex items-center gap-1.5" title={m.description}>
            <svg width="10" height="8" aria-hidden>
              <line x1="5" y1="0" x2="5" y2="8" stroke={MILESTONE_COLORS[m.kind]} strokeWidth="2" strokeDasharray="2 2" />
            </svg>
            {m.year} {m.short}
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
            {/* IPCC AR6: sıcaklık anomalisinin baz çizgisi = 1850–1900 referans aralığı (tek bir olay değil) */}
            <ReferenceArea
              x1={yearToPos(REFERENCE_PERIOD.from)}
              x2={yearToPos(REFERENCE_PERIOD.to)}
              fill={cc.history}
              fillOpacity={0.16}
              stroke={cc.history}
              strokeOpacity={0.55}
              strokeDasharray="3 3"
              label={{ value: REFERENCE_PERIOD.label, position: "insideTop", fill: cc.history, fontSize: 9 }}
            />
            {CLIMATE_MILESTONES.map((m) => (
              <ReferenceLine
                key={`milestone-${m.year}`}
                x={yearToPos(m.year)}
                stroke={MILESTONE_COLORS[m.kind]}
                strokeDasharray="2 4"
                strokeOpacity={0.6}
              />
            ))}
            <ReferenceLine x={yearToPos(2026)} stroke={cc.todayLine} strokeDasharray="3 3" label={{ value: "Bugün", position: "top", fill: cc.todayLine, fontSize: 10 }} />
            {selectedYear !== undefined && selectedYear !== 2026 && (
              <ReferenceLine x={yearToPos(selectedYear)} stroke={cc.yearLine} strokeWidth={2} label={{ value: String(selectedYear), position: "top", fill: cc.yearLine, fontSize: 10 }} />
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
          <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">2053 · SurHattı Planı</div>
          <div className="font-mono text-sm font-bold text-white">
            {signed(summary.plan2053)}°C · skor {end.scorePlan}
            <span className="text-emerald-300"> ({signed((end.scorePlan ?? s0) - s0, 0)})</span>
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{history.profile}</p>
      {events.length > 0 ? (
      <ol className="mt-2 flex flex-wrap gap-1.5">
        {events.map((e, i) => {
          const active = openEvent === i;
          return (
            <li key={`${e.year}-${e.title}`}>
              <button
                type="button"
                aria-expanded={active}
                onClick={() => setOpenEvent(active ? null : i)}
                title={`${EVENT_KIND_LABEL[e.kind]} — ayrıntı için tıklayın`}
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                  active ? "border-emerald-400/60 bg-emerald-500/10 text-white" : "border-slate-700/70 bg-slate-900/60 text-slate-300 hover:border-slate-500"
                }`}
              >
                <span className="grid h-4 w-4 place-items-center rounded-full text-[9px] font-black text-[#020617]" style={{ background: EVENT_COLORS[e.kind] }}>
                  {i + 1}
                </span>
                <span className="font-mono text-slate-400">{e.year}</span> {e.title}
              </button>
            </li>
          );
        })}
      </ol>
      ) : (
        <p className="mt-2 text-[11px] text-slate-500">
          Bu nokta için tarihsel afet kaydı yok. Yukarıdaki küresel zaman işaretleri tüm konumlar için geçerlidir.
        </p>
      )}
      {openEvent !== null && events[openEvent] && (() => {
        const e = events[openEvent];
        const d = eventDetail(analysis.id, e.year);
        return (
          <div className="mt-2 rounded-lg border border-slate-700/70 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-300">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-white">
                <span className="font-mono text-slate-400">{e.year}</span> · {e.title}
                <span className="ml-2 text-[10px] font-normal text-slate-500">{EVENT_KIND_LABEL[e.kind]}</span>
              </div>
              <button type="button" onClick={() => setOpenEvent(null)} className="text-[11px] text-slate-400 hover:text-white">
                Kapat
              </button>
            </div>
            {d ? (
              <div className="mt-2 grid gap-2 md:grid-cols-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">Neden oldu</div>
                  <p>{d.cause}</p>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300/90">Ne için yapıldı / ne oldu</div>
                  <p>{d.purpose}</p>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/90">Gereksinimler ve ihtiyaçlar</div>
                  <ul className="list-disc pl-4">
                    {d.needs.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </div>
                {d.image && (
                  <figure className="md:col-span-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(d.image.file)}?width=480`}
                      alt={d.image.caption}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="max-h-44 w-auto rounded-md border border-slate-700/70 object-contain"
                    />
                    <figcaption className="text-[11px] text-slate-400">
                      {d.image.caption}. {d.image.license} · {d.image.credit} ·{" "}
                      <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(d.image.file.replace(/ /g, "_"))}`} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">
                        dosya sayfası
                      </a>
                    </figcaption>
                  </figure>
                )}
                {d.caveat && <p className="md:col-span-3 text-[11px] text-amber-200/80">Not: {d.caveat}</p>}
                <p className="md:col-span-3 text-[11px] text-slate-400">
                  Kaynaklar:{" "}
                  {d.sources.map((id, k) => {
                    const src = SOURCE_BY_ID[id];
                    return (
                      <span key={id}>
                        {k > 0 && " · "}
                        <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline-offset-2 hover:underline">
                          {src.publisher}
                        </a>
                      </span>
                    );
                  })}{" "}
                  · <a href="/kaynaklar" className="text-sky-300 underline-offset-2 hover:underline">tüm kaynaklar</a>. Kaynaklar arama özetlerinden derlendi; birincil metinle doğrulanmalıdır.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-slate-400">Bu olay için kaynaklı ayrıntı henüz eklenmedi.</p>
            )}
          </div>
        );
      })()}
    </section>
  );
}
