"use client";

import { ArrowDownRight, ArrowUpRight, ChevronDown, History, Minus, Pause, Play } from "lucide-react";
import { useState } from "react";
import InfoTip from "@/components/InfoTip";
import { useInk } from "@/lib/theme";
import { useYearPlayer } from "@/lib/useYearPlayer";
import { RISK_KEYS, RISK_META, TODAY_YEAR, YEAR_MAX, YEAR_MIN, dataQuality, eraOf, scoreBand, scoreForYear } from "@/lib/climateEngine";
import type { CityAnalysis, PathKey, TimeState } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  time: TimeState;
  onYearChange: (year: number) => void;
  /** Kaydırıcı bırakıldığında ya da bir hızlı yıl seçildiğinde: Yeşil YZ sayacı için tek analiz sayılır. */
  onYearCommit: () => void;
  onPathChange: (path: PathKey) => void;
  /** Kompakt şerit: küçük yıl, geçmiş karşılaştırması katlanmış (sekmeler arası ortak çubuk). */
  compact?: boolean;
}

const QUICK_YEARS = [1453, 1600, 1800, 1900, 1950, 2000, TODAY_YEAR, 2035, YEAR_MAX];
/** Karşılaştırma yılı: 1453–2053 arasındaki tüm yıllar. */
const COMPARE_YEARS = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, i) => YEAR_MIN + i);

function ScoreTile({ title, year, score, highlight }: { title: string; year: number; score: number; highlight?: boolean }) {
  const band = scoreBand(score);
  const ink = useInk();
  return (
    <div className={`rounded-xl border px-5 py-4 ${highlight ? "border-emerald-500/50 bg-emerald-500/5" : "border-slate-800 bg-slate-900/40"}`}>
      <div className="text-xs font-medium text-slate-400">{title}</div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-mono text-4xl font-black leading-none" style={{ color: ink(band.color) }}>
          {score}
        </span>
        <span className="font-mono text-sm text-slate-400">{year}</span>
      </div>
      <div className="mt-1.5 text-xs font-medium" style={{ color: ink(band.color) }}>
        {band.label}
      </div>
    </div>
  );
}

/**
 * Yıl seçici: seçilen yıl harita, skor paneli, radar ve plan kartının tamamını değiştirir.
 * 1453 → 2053 eğri grafiği (ERA5 yeniden analizi, tarihsel olaylar) aşağıdaki "ClimateTimeline" panelindedir.
 */
export default function TimeMachine({ analysis, time, onYearChange, onYearCommit, onPathChange, compact = false }: Props) {
  const [compareYear, setCompareYear] = useState(YEAR_MIN);
  const [detailOpen, setDetailOpen] = useState(false);
  const showDetail = !compact || detailOpen;
  const ink = useInk();
  const player = useYearPlayer(time.year, onYearChange, onYearCommit);

  const selected = scoreForYear(analysis, time.year, time.path);
  const compared = scoreForYear(analysis, compareYear, time.path);
  const today = scoreForYear(analysis, TODAY_YEAR, time.path);
  const quality = dataQuality(time.year);
  const isFuture = time.year > TODAY_YEAR;

  return (
    <section className={`panel ${compact ? "p-3 sm:p-4" : "p-5 sm:p-6"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="panel-title">
          <History className="h-4 w-4" /> Zaman Makinesi
          <InfoTip label="Zaman Makinesi hakkında" align="left" width="w-80">
            Yıl seçimi harita, skor paneli, plan ve karşılaştırma grafiklerinin tamamını günceller. {YEAR_MIN}–{TODAY_YEAR} arası değerler ölçüm değil; bugünün hava
            sinyali üzerine küresel sıcaklık, deniz seviyesi ve nüfus eğilimlerinden türetilmiş şeffaf bir modeldir. Aşağıdaki 600 yıllık eğri ERA5 yeniden analizi ve şehre özel
            tarihsel olay kayıtlarına dayanır; bu yüzden geçmiş skorları iki panelde birebir aynı çıkmaz. Risk değerleri 0–100 (yüksek = kötü).
          </InfoTip>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {compact && (
            <button
              onClick={() => setDetailOpen((v) => !v)}
              aria-expanded={detailOpen}
              className="flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-400 transition hover:border-slate-600 hover:text-white"
            >
              Geçmişle karşılaştır <ChevronDown className={`h-3 w-3 transition-transform ${detailOpen ? "rotate-180" : ""}`} />
            </button>
          )}
          <span
            className={`chip ${
              quality.tone === "past"
                ? "border-amber-400/40 text-amber-300"
                : quality.tone === "now"
                  ? "border-emerald-400/40 text-emerald-300"
                  : "border-sky-400/40 text-sky-300"
            }`}
          >
            {quality.label}
          </span>
          <div role="radiogroup" aria-label="Gelecek yolu" className={`flex rounded-lg border border-slate-800 bg-slate-900/60 p-0.5 ${isFuture ? "" : "pointer-events-none opacity-40"}`}>
            {(
              [
                { key: "crisis", label: "Önlem Alınmazsa" },
                { key: "resilient", label: "SurHattı YZ Planı" },
              ] as { key: PathKey; label: string }[]
            ).map((p) => (
              <button
                key={p.key}
                role="radio"
                aria-checked={time.path === p.key}
                onClick={() => onPathChange(p.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  time.path === p.key ? (p.key === "crisis" ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300") : "text-slate-400 hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tek kontrol satırı: yıl · kaydırıcı · hızlı yıllar */}
      <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 ${compact ? "mt-3" : "mt-5"}`}>
        <button
          onClick={player.toggle}
          aria-label={player.playing ? "Animasyonu durdur" : "Yılları oynat"}
          title={player.playing ? "Durdur" : "Yılları oynat"}
          className={`flex shrink-0 items-center justify-center rounded-full border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 transition hover:bg-emerald-500/20 ${compact ? "h-9 w-9" : "h-11 w-11"}`}
        >
          {player.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <div className="min-w-[96px]">
          <div className={`font-mono font-black leading-none text-white ${compact ? "text-3xl" : "text-5xl"}`}>{time.year}</div>
          <div className="mt-1 text-xs font-semibold text-amber-300">{eraOf(time.year)}</div>
        </div>

        <div className="min-w-[240px] flex-1">
          <input
            type="range"
            min={YEAR_MIN}
            max={YEAR_MAX}
            step={1}
            value={time.year}
            onChange={(e) => {
              player.stop();
              onYearChange(Number(e.target.value));
            }}
            onPointerUp={onYearCommit}
            onKeyUp={onYearCommit}
            aria-label="Yıl seç"
            className="h-2 w-full cursor-pointer accent-emerald-600"
          />
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
            <span>{YEAR_MIN}</span>
            <span>{TODAY_YEAR}</span>
            <span>{YEAR_MAX}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Hızlı yıl seçimi">
          {QUICK_YEARS.map((y) => (
            <button
              key={y}
              onClick={() => {
                player.stop();
                onYearChange(y);
                onYearCommit();
              }}
              aria-pressed={y === time.year}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] font-semibold transition ${
                y === time.year ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300" : "border-slate-800 text-slate-400 hover:border-slate-600 hover:text-white"
              }`}
            >
              {y === TODAY_YEAR ? "Bugün" : y}
            </button>
          ))}
        </div>
      </div>

      {showDetail && (
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white">
              {analysis.flag} {analysis.shortName} · Geçmişle karşılaştır
            </span>
            <select
              value={compareYear}
              onChange={(e) => setCompareYear(Number(e.target.value))}
              aria-label="Karşılaştırma yılı"
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white outline-none focus:ring-2 focus:ring-emerald-400/40"
            >
              {COMPARE_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <ScoreTile title="Karşılaştırma" year={compareYear} score={compared.score} />
            <ScoreTile title="Bugün" year={TODAY_YEAR} score={today.score} />
            <ScoreTile title="Seçili yıl" year={time.year} score={selected.score} highlight />
          </div>
        </div>

        <ul className="space-y-2 self-end">
          {RISK_KEYS.map((k) => {
            const from = compared.risks[k].value;
            const to = selected.risks[k].value;
            const d = Math.round(to - from);
            const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
            return (
              <li key={k} className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs">
                <span className="font-semibold" style={{ color: ink(RISK_META[k].color) }}>
                  {RISK_META[k].label}
                </span>
                <span className="flex items-center gap-2 font-mono text-slate-400">
                  {from.toFixed(0)} → <span className="font-bold text-white">{to.toFixed(0)}</span>
                  <span className={`flex w-10 items-center justify-end ${d > 0 ? "text-red-400" : d < 0 ? "text-emerald-300" : "text-slate-500"}`}>
                    <Icon className="h-3 w-3" />
                    {d > 0 ? "+" : ""}
                    {d}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      )}
    </section>
  );
}
