"use client";

import { TODAY_YEAR, YEAR_MAX, YEAR_MIN, dataQuality, eraOf } from "@/lib/climateEngine";
import type { PathKey, TimeState } from "@/lib/types";

interface Props {
  time: TimeState;
  onYearChange: (year: number) => void;
  /** Kaydırıcı bırakıldığında ya da hızlı yıl seçildiğinde bir analiz sayılır. */
  onYearCommit: () => void;
  onPathChange: (path: PathKey) => void;
}

const QUICK = [YEAR_MIN, 1900, 2000, TODAY_YEAR, 2035, YEAR_MAX];

/** Haritanın altında yüzen kompakt yıl seçici. Ayrıntılı karşılaştırma dock'taki "Zaman" sekmesinde. */
export default function TimeBar({ time, onYearChange, onYearCommit, onPathChange }: Props) {
  const quality = dataQuality(time.year);
  const future = time.year > TODAY_YEAR;
  return (
    <section aria-label="Zaman Makinesi" className="panel absolute bottom-16 left-3 z-20 flex w-[min(720px,calc(100vw-1.5rem))] flex-wrap lg:w-[min(720px,calc(100vw-424px))] items-center gap-x-4 gap-y-1 px-3 py-2">
      <div className="min-w-[88px]">
        <div className="font-mono text-2xl font-black leading-none text-white">{time.year}</div>
        <div className="mt-0.5 truncate text-[10px] text-amber-200">{eraOf(time.year)}</div>
      </div>

      <div className="min-w-[180px] flex-1">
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
          className="h-1.5 w-full cursor-pointer accent-amber-300"
        />
        <div className="mt-1 flex flex-wrap gap-1">
          {QUICK.map((y) => (
            <button
              key={y}
              onClick={() => {
                onYearChange(y);
                onYearCommit();
              }}
              className={`rounded border px-1.5 font-mono text-[10px] ${
                y === time.year ? "border-amber-300/70 text-amber-100" : "border-white/10 text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {y === TODAY_YEAR ? "Bugün" : y}
            </button>
          ))}
        </div>
      </div>

      <div role="radiogroup" aria-label="Gelecek yolu" className={`flex gap-1 ${future ? "" : "pointer-events-none opacity-40"}`}>
        {(
          [
            ["crisis", "Önlem yok", "border-red-500/70 text-red-100"],
            ["resilient", "SurHattı planı", "border-emerald-400/70 text-emerald-50"],
          ] as [PathKey, string, string][]
        ).map(([key, label, cls]) => (
          <button
            key={key}
            role="radio"
            aria-checked={time.path === key}
            onClick={() => onPathChange(key)}
            className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${time.path === key ? cls : "border-white/10 text-zinc-400 hover:text-zinc-100"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 text-[10px] text-zinc-500">
        <span>{quality.label}</span>
        <span className="flex items-center gap-3" aria-label="Sur Kalkanı renkleri">
          {[
            ["#ef4444", "< 45 kritik"],
            ["#f59e0b", "45–70 baskı"],
            ["#10b981", "> 70 sağlam"],
          ].map(([c, l]) => (
            <span key={l} className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ background: c }} />
              {l}
            </span>
          ))}
        </span>
      </div>
    </section>
  );
}
