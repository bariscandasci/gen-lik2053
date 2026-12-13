"use client";

import { HAZARD_GRADIENT } from "@/lib/hazard";

interface Props {
  checked: boolean;
  onChange: (on: boolean) => void;
  /** compact: Odak modu HUD'u için küçük anahtar. */
  compact?: boolean;
}

/** "Deprem Tehlikesi (PGA)" katmanı için aç/kapa anahtarı (AFAD Türkiye Deprem Tehlike Haritası). */
export default function HazardToggle({ checked, onChange, compact }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label="Deprem Tehlike Bölgeleri (AFAD PGA) katmanı"
      title="AFAD Türkiye Deprem Tehlike Haritası: PGA (g), 475 yıl, %10"
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold transition ${compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"} ${
        checked ? "border-orange-500/60 bg-orange-500/10 text-orange-300" : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-white"
      }`}
    >
      <span className={`relative inline-block h-3.5 w-6 shrink-0 rounded-full transition ${checked ? "" : "bg-slate-700"}`} style={checked ? { background: HAZARD_GRADIENT } : undefined}>
        <span className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${checked ? "left-3" : "left-0.5"}`} />
      </span>
      Deprem Tehlike Bölgeleri (AFAD PGA)
    </button>
  );
}
