"use client";

import { X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

export interface DockTab {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Yalnızca sekme açıkken render edilir. */
  content: ReactNode;
}

interface Props {
  tabs: DockTab[];
  /** Panele sığmayan eylem (örn. teklif özeti penceresi): sekme gibi görünür ama doğrudan çalışır. */
  actions?: { key: string; label: string; icon: LucideIcon; onClick: () => void }[];
}

/** Sol altta ince sekmeli dock: ana ekranı kalabalıklaştırmadan ayrıntılı panelleri açar. */
export default function Dock({ tabs, actions = [] }: Props) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const active = tabs.find((t) => t.key === openKey);

  useEffect(() => {
    if (!openKey) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenKey(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openKey]);

  const btn = "flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors";

  return (
    <>
      {active && (
        <section
          role="dialog"
          aria-label={active.label}
          className="panel absolute bottom-[3.75rem] left-3 top-[7.25rem] z-20 flex w-[min(880px,calc(100vw-1.5rem))] flex-col overflow-hidden lg:w-[min(880px,calc(100vw-424px))]"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
            <h2 className="panel-title">
              <active.icon className="h-4 w-4" /> {active.label}
            </h2>
            <button onClick={() => setOpenKey(null)} aria-label="Paneli kapat" className="rounded p-1 text-zinc-400 hover:bg-white/5 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3">{active.content}</div>
        </section>
      )}

      <nav aria-label="Ayrıntılı paneller" className="panel absolute bottom-3 left-3 z-30 flex max-w-[calc(100vw-1.5rem)] items-center gap-1 overflow-x-auto px-1.5 py-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setOpenKey(openKey === t.key ? null : t.key)}
            aria-pressed={openKey === t.key}
            className={`${btn} shrink-0 ${openKey === t.key ? "border-amber-300/60 bg-amber-300/10 text-white" : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"}`}
          >
            <t.icon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
        {actions.map((a) => (
          <button key={a.key} onClick={a.onClick} className={`${btn} shrink-0 border-transparent text-amber-200 hover:bg-amber-300/10`}>
            <a.icon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{a.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
