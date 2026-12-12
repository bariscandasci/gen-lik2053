"use client";

import { PROVINCE_LAYERS, type ProvinceLayer } from "@/lib/provinceScores";

interface Props {
  value: ProvinceLayer;
  onChange: (layer: ProvinceLayer) => void;
  /** compact: Odak modu HUD'u için küçük hap butonlar. */
  compact?: boolean;
}

/** İl renk katmanı seçici: toplam skor ya da tek bir alt risk. Tek seçimli hap butonlar. */
export default function LayerPicker({ value, onChange, compact }: Props) {
  return (
    <div role="radiogroup" aria-label="Harita katmanı" className="flex flex-wrap gap-1">
      {PROVINCE_LAYERS.map((l) => (
        <button
          key={l.key}
          role="radio"
          aria-checked={value === l.key}
          onClick={() => onChange(l.key)}
          title={l.label}
          className={`rounded-full border font-semibold transition ${compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"} ${
            value === l.key ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300" : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-white"
          }`}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
