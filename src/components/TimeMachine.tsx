"use client";

import { ArrowDownRight, ArrowUpRight, History, Minus } from "lucide-react";
import { useState } from "react";
import { RISK_KEYS, RISK_META, TODAY_YEAR, YEAR_MAX, YEAR_MIN, dataQuality, eraOf, scoreBand, scoreForYear } from "@/lib/climateEngine";
import type { CityAnalysis, PathKey, TimeState } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  time: TimeState;
  onYearChange: (year: number) => void;
  /** Kaydırıcı bırakıldığında ya da bir hızlı yıl seçildiğinde: Yeşil YZ sayacı için tek analiz sayılır. */
  onYearCommit: () => void;
  onPathChange: (path: PathKey) => void;
}

const QUICK_YEARS = [1453, 1600, 1800, 1900, 1950, 2000, TODAY_YEAR, 2035, YEAR_MAX];
const COMPARE_YEARS = [1453, 1600, 1800, 1850, 1900, 1950, 2000];

function ScoreTile({ title, year, score, highlight }: { title: string; year: number; score: number; highlight?: boolean }) {
  const band = scoreBand(score);
  return (
    <div className={`rounded-xl border px-3 py-2 ${highlight ? "border-amber-300/50 bg-amber-300/5" : "border-slate-800 bg-slate-900/40"}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{title}</div>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-2xl font-black leading-none" style={{ color: band.color }}>
          {score}
        </span>
        <span className="font-mono text-xs text-slate-300">{year}</span>
      </div>
      <div className="text-[10px] text-slate-500">{band.label}</div>
    </div>
  );
}

/**
 * Yıl seçici: seçilen yıl harita, skor paneli, radar ve plan kartının tamamını değiştirir.
 * 1453 → 2053 eğri grafiği (ERA5 gözlemi, tarihsel olaylar) aşağıdaki "ClimateTimeline" panelindedir.
 */
export default function TimeMachine({ analysis, time, onYearChange, onYearCommit, onPathChange }: Props) {
  const [compareYear, setCompareYear] = useState(YEAR_MIN);

  const selected = scoreForYear(analysis, time.year, time.path);
  const compared = scoreForYear(analysis, compareYear, time.path);
  const today = scoreForYear(analysis, TODAY_YEAR, time.path);
  const quality = dataQuality(time.year);
  const isFuture = time.year > TODAY_YEAR;

  return (
    <section className="panel p-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <h2 className="panel-title">
          <History className="h-4 w-4" /> Zaman Makinesi · {YEAR_MIN} → {YEAR_MAX}
        </h2>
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
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <div className="font-mono text-5xl font-black leading-none text-white">{time.year}</div>
          <div className="mt-1 text-xs font-semibold text-amber-200">{eraOf(time.year)}</div>
        </div>

        <div className="min-w-[240px] flex-1">
          <input
            type="range"
            min={YEAR_MIN}
            max={YEAR_MAX}
            step={1}
            value={time.year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            onPointerUp={onYearCommit}
            onKeyUp={onYearCommit}
            aria-label="Yıl seç"
            className="h-2 w-full cursor-pointer accent-amber-300"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
            <span>{YEAR_MIN} · Fetih</span>
            <span>{TODAY_YEAR} · Bugün</span>
            <span>{YEAR_MAX} · Net Sıfır</span>
          </div>
        </div>

        <div role="radiogroup" aria-label="Gelecek yolu" className={`flex gap-1.5 ${isFuture ? "" : "pointer-events-none opacity-40"}`}>
          {(
            [
              { key: "crisis", label: "Önlem Alınmazsa", cls: "border-red-500/70 bg-red-500/15 text-red-100" },
              { key: "resilient", label: "SurHattı YZ Planı", cls: "border-emerald-400/70 bg-emerald-400/15 text-emerald-50" },
            ] as { key: PathKey; label: string; cls: string }[]
          ).map((p) => (
            <button
              key={p.key}
              role="radio"
              aria-checked={time.path === p.key}
              onClick={() => onPathChange(p.key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                time.path === p.key ? p.cls : "border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {QUICK_YEARS.map((y) => (
          <button
            key={y}
            onClick={() => {
              onYearChange(y);
              onYearCommit();
            }}
            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
              y === time.year ? "border-amber-300/70 bg-amber-300/10 text-amber-100" : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200"
            }`}
          >
            {y === TODAY_YEAR ? "Bugün" : y}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {analysis.flag} {analysis.shortName} · Geçmişle karşılaştır
            </span>
            <select
              value={compareYear}
              onChange={(e) => setCompareYear(Number(e.target.value))}
              aria-label="Karşılaştırma yılı"
              className="rounded-md border border-cyan-400/40 bg-slate-900 px-2 py-1 font-mono text-xs text-white outline-none focus:ring-2 focus:ring-cyan-400/40"
            >
              {COMPARE_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <ScoreTile title="Karşılaştırma" year={compareYear} score={compared.score} />
            <ScoreTile title="Bugün" year={TODAY_YEAR} score={today.score} />
            <ScoreTile title="Seçili yıl" year={time.year} score={selected.score} highlight />
          </div>
        </div>

        <ul className="space-y-1.5">
          {RISK_KEYS.map((k) => {
            const from = compared.risks[k].value;
            const to = selected.risks[k].value;
            const d = Math.round(to - from);
            const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
            return (
              <li key={k} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/40 px-2.5 py-1.5 text-xs">
                <span className="font-semibold" style={{ color: RISK_META[k].color }}>
                  {RISK_META[k].label}
                </span>
                <span className="flex items-center gap-2 font-mono text-slate-300">
                  {compareYear} · {from.toFixed(0)} → {time.year} · <span className="font-bold text-white">{to.toFixed(0)}</span>
                  <span className={`flex items-center ${d > 0 ? "text-red-400" : d < 0 ? "text-emerald-300" : "text-slate-500"}`}>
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

      <p className="mt-2 text-[10px] leading-snug text-slate-500">
        Risk değerleri 0–100 (yüksek = kötü). {YEAR_MIN}–{TODAY_YEAR} arası değerler ölçüm değil; bugünün hava sinyali üzerine küresel sıcaklık, deniz seviyesi ve nüfus
        eğilimlerinden türetilmiş şeffaf bir modeldir (iklim fiziği kayması). Aşağıdaki 600 yıllık eğri ise ERA5 gözlemi ve şehre özel tarihsel olay kayıtlarına dayanan
        farklı bir yöntemdir; geçmiş skorları iki panelde birebir aynı çıkmaz.
      </p>
    </section>
  );
}
