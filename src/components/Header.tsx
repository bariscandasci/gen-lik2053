"use client";

import { Bot, Leaf, LineChart, Map as MapIcon, MapPin, ShieldCheck, Swords, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import MapSearch from "@/components/MapSearch";
import type { PlaceResult } from "@/lib/search";
import ThemeToggle from "@/components/ThemeToggle";
import { greenAISavings, scoreBand } from "@/lib/climateEngine";
import { useInk } from "@/lib/theme";
import type { CityAnalysis } from "@/lib/types";

export type Section = "map" | "climate" | "plans" | "compare";

export const SECTIONS: { key: Section; label: string; short: string; Icon: LucideIcon }[] = [
  { key: "map", label: "Harita", short: "Harita", Icon: MapIcon },
  { key: "climate", label: "İklim ve Afet Analizi", short: "İklim", Icon: LineChart },
  { key: "plans", label: "Savunma Planları", short: "Planlar", Icon: ShieldCheck },
  { key: "compare", label: "Karşılaştırma", short: "Karşılaştır", Icon: Swords },
];

interface Props {
  analysisCount: number;
  section: Section;
  onSection: (s: Section) => void;
  /** Aktif il/bölge: göstergede ad ve skor. */
  selected: CityAnalysis;
  score: number;
  cities: CityAnalysis[];
  searchBusy: boolean;
  onPickCity: (id: string) => void;
  onPickPlace: (place: PlaceResult) => void;
  bilgeOpen: boolean;
  onToggleBilge: () => void;
}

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
        className="flex h-9 items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
        aria-label="Yeşil YZ"
      >
        <Leaf className="h-4 w-4" />
        <span className="hidden xl:inline">Yeşil YZ</span>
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

export default function Header({ analysisCount, section, onSection, selected, score, cities, searchBusy, onPickCity, onPickPlace, bilgeOpen, onToggleBilge }: Props) {
  const band = scoreBand(score);
  const ink = useInk();
  return (
    <>
      <header className="panel sticky top-2 z-[60] grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4 md:grid-cols-[auto_1fr_auto]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300" title="BCD Technologies">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/bcd-mark-light.png" alt="BCD Technologies logosu" className="h-8 w-8 object-contain dark:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/bcd-mark-dark.png" alt="" aria-hidden="true" className="hidden h-8 w-8 object-contain dark:block" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-black leading-tight tracking-tight text-white sm:text-lg">
              SurHattı <span className="text-emerald-300">2053</span>
            </h1>
            <p className="flex items-center gap-1 truncate text-[11px] font-medium text-slate-400" aria-live="polite">
              <MapPin className="h-3 w-3 shrink-0 text-emerald-400" />
              <span className="truncate">{selected.name}</span>
              <span className="rounded px-1 font-mono text-[10px] font-black text-[#020617]" style={{ background: band.color }} title={band.label}>
                {score}
              </span>
              <span className="sr-only" style={{ color: ink(band.color) }}>
                {band.label}
              </span>
            </p>
          </div>
        </div>

        <nav className="hidden justify-self-center md:block" aria-label="Ana bölümler">
          <div role="tablist" aria-label="Çalışma alanı" className="flex rounded-xl border border-slate-800 bg-slate-900/60 p-1">
            {SECTIONS.map(({ key, label, Icon }) => (
              <button
                key={key}
                role="tab"
                id={`section-tab-${key}`}
                aria-selected={section === key}
                aria-controls={`section-${key}`}
                onClick={() => onSection(key)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 lg:px-4 ${
                  section === key ? "seg-active" : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden lg:inline">{label}</span>
                <span className="lg:hidden">{SECTIONS.find((x) => x.key === key)?.short}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="flex items-center justify-end gap-2">
          <div className="relative hidden h-9 sm:block sm:w-[220px] lg:w-[280px]">
            <MapSearch cities={cities} busy={searchBusy} onPickCity={onPickCity} onPickPlace={onPickPlace} className="!left-0 !right-0 !top-0 !w-full" />
          </div>
          <GreenAIBadge analysisCount={analysisCount} />
          <button
            type="button"
            onClick={onToggleBilge}
            aria-pressed={bilgeOpen}
            aria-label="Bilge AI asistanını aç/kapat"
            className={`flex h-9 items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
              bilgeOpen ? "border-sky-400/70 bg-sky-400/20 text-sky-200" : "border-sky-400/40 bg-sky-400/10 text-sky-300 hover:bg-sky-400/20"
            }`}
          >
            <Bot className="h-4 w-4" />
            <span className="hidden lg:inline">Bilge AI</span>
          </button>
          <ThemeToggle />
        </div>

        <div className="relative col-span-2 h-9 sm:hidden">
          <MapSearch cities={cities} busy={searchBusy} onPickCity={onPickCity} onPickPlace={onPickPlace} className="!left-0 !right-0 !top-0 !w-full" />
        </div>
      </header>

      {/* Dar ekran: alt gezinti çubuğu */}
      <nav
        aria-label="Ana bölümler (mobil)"
        className="fixed inset-x-0 bottom-0 z-[70] border-t border-slate-800 bg-[color:var(--card)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div role="tablist" aria-label="Çalışma alanı" className="grid grid-cols-4">
          {SECTIONS.map(({ key, short, Icon }) => (
            <button
              key={key}
              role="tab"
              aria-selected={section === key}
              aria-controls={`section-${key}`}
              onClick={() => onSection(key)}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                section === key ? "text-emerald-400" : "text-slate-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              {short}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
