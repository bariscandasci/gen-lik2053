"use client";

import { Leaf, ShieldHalf } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import ThemeToggle from "@/components/ThemeToggle";
import { TODAY_YEAR, YEAR_MAX, YEAR_MIN, greenAISavings } from "@/lib/climateEngine";

interface Props {
  /** Zaman Makinesi'nde seçili yıl; dönem seçici ona göre vurgulanır. */
  year: number;
  onYearPick: (year: number) => void;
  analysisCount: number;
}

const PERIODS = [YEAR_MIN, TODAY_YEAR, YEAR_MAX];

function GreenAIBadge({ analysisCount }: { analysisCount: number }) {
  const stats = greenAISavings(analysisCount);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex h-9 items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
      >
        <Leaf className="h-4 w-4" />
        <span>Yeşil YZ</span>
        <span className="hidden text-emerald-300/60 sm:inline">·</span>
        <span className="hidden sm:inline">Yeşil YZ</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Yeşil YZ ayrıntıları" className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-slate-700 bg-slate-950 p-3 shadow-xl">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Yeşil YZ · düşük su ve enerji ayak izi</div>
          <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-sm text-white">
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2">
              <AnimatedNumber value={stats.waterSavedMl} decimals={1} /> <span className="text-xs text-slate-400">ml su</span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2">
              <AnimatedNumber value={stats.energySavedWh} decimals={2} /> <span className="text-xs text-slate-400">Wh</span>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
            <AnimatedNumber value={analysisCount} /> analiz · LLM&apos;e göre %99 daha az enerji. Her analizde büyük bir LLM yerine fizik-temelli göstergeler ve hafif kural tabanlı
            uzman sistem kullanılır. Varsayımlar: LLM 2,9 Wh/analiz, hibrit motor 0,04 Wh/analiz, 4,5 L/kWh su yoğunluğu.
          </p>
        </div>
      )}
    </div>
  );
}

export default function Header({ year, onYearPick, analysisCount }: Props) {
  return (
    <header className="panel grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-3 px-4 py-3 lg:grid-cols-[1fr_auto_1fr]">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
          <ShieldHalf className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-black leading-tight tracking-tight text-white sm:text-xl">
            SurHattı <span className="text-emerald-300">2053</span>
          </h1>
          <p className="truncate text-[11px] font-medium text-slate-400">1453&apos;ten 2053&apos;e Küresel İklim Kalkanı</p>
        </div>
      </div>

      <div className="col-span-2 row-start-2 justify-self-center lg:col-span-1 lg:col-start-2 lg:row-start-1">
        <div role="radiogroup" aria-label="Dönem seçici" className="flex rounded-xl border border-slate-800 bg-slate-900/60 p-1">
          {PERIODS.map((y) => {
            const active = y === year;
            return (
              <button
                key={y}
                role="radio"
                aria-checked={active}
                onClick={() => onYearPick(y)}
                className={`min-w-[72px] rounded-lg px-4 py-1.5 font-mono text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  active ? "seg-active" : "text-slate-400 hover:text-white"
                }`}
              >
                {y}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 lg:col-start-3">
        <GreenAIBadge analysisCount={analysisCount} />
        <ThemeToggle />
      </div>
    </header>
  );
}
