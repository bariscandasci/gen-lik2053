"use client";

import { FAULT_MAIN_COLOR } from "@/lib/faults";

interface Props {
  checked: boolean;
  onChange: (on: boolean) => void;
  /** compact: Odak modu HUD'u için küçük anahtar. */
  compact?: boolean;
}

/** "Diri Fay Hatları" katmanı için aç/kapa anahtarı (TUCBS / MTA). */
export default function FaultToggle({ checked, onChange, compact }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label="Diri Fay Hatları katmanı"
      title="Türkiye Diri Fay Haritası (MTA / TUCBS)"
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold transition ${compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"} ${
        checked ? "border-red-500/60 bg-red-500/10 text-red-300" : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-white"
      }`}
    >
      <span className={`relative inline-block h-3.5 w-6 shrink-0 rounded-full transition ${checked ? "" : "bg-slate-700"}`} style={checked ? { background: FAULT_MAIN_COLOR } : undefined}>
        <span className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${checked ? "left-3" : "left-0.5"}`} />
      </span>
      Diri Fay Hatları
    </button>
  );
}
