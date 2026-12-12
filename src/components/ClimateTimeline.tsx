"use client";

import { Hourglass, Loader2, Satellite } from "lucide-react";
import { useMemo, useState } from "react";
import { eventDetail } from "@/data/eventDetails";
import { HISTORY_SCOPE_NOTE } from "@/data/provinceHistory";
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
import { ERAS, TIMELINE_TICKS, posToYear, yearToPos, type TimelineResult } from "@/lib/timeline";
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
  { name: "ERA5 yeniden analiz", color: c.observed, dash: undefined, width: 2.2 },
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
  // Yerel/bölgesel olaylar numaralanır; küresel referanslar ayrı satırda ve numarasızdır.
  const localNo = useMemo(() => {
    let n = 0;
    return events.map((e) => (e.scope === "kuresel" ? 0 : ++n));
  }, [events]);
  const localCount = localNo.filter(Boolean).length;

  return (
    <section className="panel p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="panel-title">
            <Hourglass className="h-4 w-4" /> 600 Yıllık İklim & Dayanıklılık Eğrisi (1453–2053)
            <InfoTip label="Yöntem notu" align="left" width="w-96">
              1453–1940: PAGES 2k / Mann vd. Kuzey Yarımküre yeniden yapılandırması × bölgesel katsayı ({history.regionalFactor}); bu kesim ölçüm değil tarihsel yeniden yapılandırmadır. 1940–2025: ERA5 yeniden analizi (doğrudan il istasyonu ölçümü değil), yıllık ortalama ve Rx1day,
        9 yıllık hareketli ortalama. 2026–2053: SSP5-8.5 ve Net Sıfır parametreleri, yeşil skor eğrisi seçilen proje bütçesine göre. Tarihsel dayanıklılık
        endeksi, olay kayıtlarına dayanan anlatı tabanlı bir modeldir (olay etki değerleri ekip varsayımıdır) ve 2026&apos;da canlı skora sabitlenir. 2053 değerleri senaryo projeksiyonudur.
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
                  r={localNo[i] ? 7 : 4}
                  fill={localNo[i] ? EVENT_COLORS[e.kind] : "#94a3b8"}
                  stroke={cc.dotStroke}
                  strokeWidth={1.5}
                  label={localNo[i] ? { value: String(localNo[i]), fill: "#020617", fontSize: 8, fontWeight: 800 } : undefined}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-amber-400/20 bg-amber-500/5 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-amber-200/80">Küçük Buzul Çağı · 15.–19. yüzyıllar</div>
          <div className="text-xs font-semibold leading-snug text-white">Bölgesel soğuma ve iklim değişkenliği</div>
          <div className="text-[10px] text-slate-500">Tarihsel yeniden yapılandırma; tek yıl ya da sıcaklık değeri verilmez</div>
        </div>
        <div className="rounded-lg border border-slate-600/40 bg-slate-800/30 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">1453 → bugün / 1940 → bugün</div>
          <div className="font-mono text-sm font-bold text-white">
            ≈{signed(summary.warmingSince1453)}°C / {signed(summary.warmingSince1940)}°C
          </div>
          <div className="text-[10px] text-slate-500">
            1453 tabanlı değer tarihsel yeniden yapılandırmadır (kesin ölçüm değil); 1940 tabanlı değer ERA5 yeniden analizidir. Ekstrem yağış 1940&apos;tan beri {pct(summary.rainChangeSince1940)}
          </div>
        </div>
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-red-300/80">2053 · SSP5-8.5 önlemsiz (senaryo)</div>
          <div className="font-mono text-sm font-bold text-white">
            {signed(summary.crisis2053)}°C · skor {end.scoreCrisis}
          </div>
        </div>
        <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/5 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">2053 · SurHattı Planı (projeksiyon)</div>
          <div className="font-mono text-sm font-bold text-white">
            {signed(summary.plan2053)}°C · skor {end.scorePlan}
            <span className="text-emerald-300"> ({signed((end.scorePlan ?? s0) - s0, 0)})</span>
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">{history.profile}</p>
      {localCount === 0 && (
        <p className="mt-2 rounded-md border border-slate-700/70 bg-slate-900/50 px-2.5 py-1.5 text-[11px] text-slate-400">
          Bu il için yerel tarihsel olay henüz eklenmedi; yalnızca küresel referanslar gösterilir.
        </p>
      )}
      {(["yerel", "kuresel"] as const).map((group) => {
        const items = events.map((e, i) => ({ e, i })).filter(({ e }) => (group === "kuresel") === (e.scope === "kuresel"));
        if (items.length === 0) return null;
        return (
          <div key={group} className="mt-2">
            {group === "kuresel" && <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Küresel referanslar (yerel olay değildir)</div>}
            <ol className="flex flex-wrap gap-1.5">
              {items.map(({ e, i }) => {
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
                      {localNo[i] ? (
                        <span className="grid h-4 w-4 place-items-center rounded-full text-[9px] font-black text-[#020617]" style={{ background: EVENT_COLORS[e.kind] }}>
                          {localNo[i]}
                        </span>
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-slate-400" aria-hidden />
                      )}
                      <span className="font-mono text-slate-400">{e.when ?? e.year}</span> {e.title}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
      {openEvent !== null && events[openEvent] && (() => {
        const e = events[openEvent];
        const d = eventDetail(analysis.id, e.year);
        return (
          <div className="mt-2 rounded-lg border border-slate-700/70 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-300">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-white">
                <span className="font-mono text-slate-400">{e.when ?? e.year}</span> · {e.title}
                <span className="ml-2 text-[10px] font-normal text-slate-500">
                  {e.scope === "kuresel" ? "Küresel referans" : e.scope === "bolgesel" ? `Bölgesel · ${EVENT_KIND_LABEL[e.kind]}` : EVENT_KIND_LABEL[e.kind]}
                </span>
              </div>
              <button type="button" onClick={() => setOpenEvent(null)} className="text-[11px] text-slate-400 hover:text-white">
                Kapat
              </button>
            </div>
            {e.text && <p className="mt-2">{e.text}</p>}
            {e.note && <p className="mt-1 text-[11px] text-amber-200/80">Not: {e.note}</p>}
            {e.refs && e.refs.length > 0 && !(d && e.refs.every((ref) => !ref.u)) && (
              <p className="mt-1 text-[11px] text-slate-400">
                Kaynak:{" "}
                {e.refs.map((ref, k) => (
                  <span key={ref.l}>
                    {k > 0 && " · "}
                    {ref.u ? (
                      <a href={ref.u} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline-offset-2 hover:underline">
                        {ref.l}
                      </a>
                    ) : (
                      <span>{ref.l} <span className="text-slate-500">(bağlantı eklenecek)</span></span>
                    )}
                  </span>
                ))}
              </p>
            )}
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
            ) : !e.text ? (
              <p className="mt-2 text-slate-400">Bu olay için kaynaklı ayrıntı henüz eklenmedi.</p>
            ) : null}
          </div>
        );
      })()}
      <p className="mt-3 text-[10px] leading-relaxed text-slate-500">{HISTORY_SCOPE_NOTE}</p>
    </section>
  );
}
