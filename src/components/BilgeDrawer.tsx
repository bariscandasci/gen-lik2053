"use client";

import { Bot, MapPin, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { BilgeAdvisor } from "@/components/BilgeUi";
import { QUICK_QUESTIONS } from "@/lib/bilgePrompt";
import type { CityAnalysis, CityHistory, PathKey } from "@/lib/types";

export type BilgeContext = "map" | "climate" | "plans" | "compare";

const CONTEXT_LABEL: Record<BilgeContext, string> = {
  map: "Harita",
  climate: "İklim ve Afet Analizi",
  plans: "Savunma Planları",
  compare: "Karşılaştırma",
};

/** Sekmeye göre hızlı sorular; ilk üçü kural tabanlı yedeği olan hazır sorulardır. */
function questionsFor(ctx: BilgeContext, city: string): string[] {
  switch (ctx) {
    case "climate":
      return [QUICK_QUESTIONS[1], `${city} için en kritik iklim riski hangisi ve neden?`, "Önümüzdeki 30 yılda skor nasıl değişir?"];
    case "plans":
      return [QUICK_QUESTIONS[0], QUICK_QUESTIONS[2], `${city} için proje teklifinde hangi altyapı yatırımı öne çıkmalı?`];
    case "compare":
      return [QUICK_QUESTIONS[1], `${city} komşu illere göre neden daha riskli ya da daha dirençli?`, QUICK_QUESTIONS[0]];
    default:
      return [...QUICK_QUESTIONS];
  }
}

interface Props {
  open: boolean;
  onClose: () => void;
  analysis: CityAnalysis;
  history: CityHistory;
  offline: boolean;
  context: BilgeContext;
  year: number;
  path: PathKey;
}

/** Sağdan açılan Bilge AI çekmecesi: her sekmede tek tıkla açılır; seçili şehir, yıl ve sekme bağlam olarak görünür. */
export default function BilgeDrawer({ open, onClose, analysis, history, offline, context, year, path }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <div className="fixed inset-0 z-[1090] bg-slate-950/40 backdrop-blur-[1px] lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        role="complementary"
        aria-label="Bilge AI asistanı"
        aria-hidden={!open}
        {...(open ? {} : ({ inert: "" } as object))}
        className={`fixed bottom-0 right-0 top-0 z-[1100] flex w-full max-w-[440px] flex-col border-l shadow-2xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
        style={{ background: "var(--card)", borderColor: "var(--line)" }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <h2 className="panel-title">
            <Bot className="h-4 w-4" /> Bilge AI
          </h2>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Bilge AI panelini kapat"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 px-4 py-2 text-[11px]" aria-label="Bağlam">
          <span className="flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-300">
            <MapPin className="h-3 w-3" /> {analysis.name}
          </span>
          <span className="rounded-full border border-slate-700 px-2 py-0.5 font-mono text-slate-300">{year}</span>
          <span className="rounded-full border border-slate-700 px-2 py-0.5 text-slate-300">{year > 2026 ? (path === "resilient" ? "SurHattı planı" : "Önlem yok") : "Gözlem / bugün"}</span>
          <span className="rounded-full border border-sky-500/40 px-2 py-0.5 text-sky-300">{CONTEXT_LABEL[context]}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <BilgeAdvisor analysis={analysis} history={history} offline={offline} questions={questionsFor(context, analysis.shortName)} bare />
        </div>
      </aside>
    </>
  );
}
