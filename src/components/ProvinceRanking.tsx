"use client";

import { useMemo, useState } from "react";
import { PROVINCE_LAYERS, PROVINCE_SITES, layerBand, layerValueText, type ProvinceInputs, type ProvinceLayer } from "@/lib/provinceScores";
import { useInk } from "@/lib/theme";

interface Props {
  scores: Record<string, number> | null;
  layer: ProvinceLayer;
  inputs: ProvinceInputs | null;
  /** PM2.5 katmanında dönem etiketi (ör. "2026 yıllık ortalama"). */
  periodLabel?: string;
  onPick: (place: { name: string; lat: number; lon: number; kind: "province" }) => void;
}

/** 81 ilin dayanıklılık sıralaması (en kritik üstte). Satıra tıklayınca haritada ile uçar ve analiz edilir. */
export default function ProvinceRanking({ scores, layer, inputs, periodLabel, onPick }: Props) {
  const ink = useInk();
  const [asc, setAsc] = useState(true);
  const rows = useMemo(() => {
    if (!scores) return [];
    return PROVINCE_SITES.map((s) => ({ ...s, score: scores[s.name] ?? 0 })).sort((a, b) => (asc === (layer === "score") ? a.score - b.score : b.score - a.score));
  }, [scores, asc, layer]);
  const layerLabel = PROVINCE_LAYERS.find((l) => l.key === layer)?.label ?? "";
  const live = inputs ? Object.values(inputs).filter((i) => i.source === "live").length : 0;

  return (
    <section>
      <div className="flex items-start justify-between gap-2">
        <h2 className="panel-title">İl Sıralaması · {layerLabel}</h2>
        <button onClick={() => setAsc((v) => !v)} className="btn-quiet !py-1">
          {asc ? "En kritik önce" : layer === "score" ? "En dirençli önce" : "En düşük risk önce"}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        {layer === "pm25"
          ? `${periodLabel ?? ""} · aylık PM2.5 veri setinden (µg/m³). DSÖ rehber değeri 5, AB sınırı 25.`
          : `${live > 0 ? `${live}/81 il Open-Meteo arşivi (son tam yıl) verisiyle` : "Tahmini (en yakın hazır şehre göre)"} hesaplandı. Hazır şehirlerde canlı analiz skoru kullanılır.`}
      </p>
      <ol className="mt-3 space-y-1">
        {rows.map((r, i) => {
          const band = layerBand(layer, r.score);
          return (
            <li key={r.name}>
              <button
                onClick={() => onPick({ name: r.name, lat: r.lat, lon: r.lon, kind: "province" })}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 px-2.5 py-1.5 text-left text-xs transition hover:border-slate-600"
              >
                <span className="w-5 shrink-0 text-right font-mono text-[10px] text-slate-500">{i + 1}</span>
                <span className="flex-1 font-semibold text-white">{r.name}</span>
                <span className="text-[10px]" style={{ color: ink(band.color) }}>
                  {band.label}
                </span>
                <span className="w-16 shrink-0">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <span className="block h-full rounded-full" style={{ width: `${layer === "pm25" ? Math.min(100, (r.score / 40) * 100) : r.score}%`, background: band.color }} />
                  </span>
                </span>
                <span className={`${layer === "pm25" ? "w-10" : "w-7"} shrink-0 text-right font-mono text-sm font-black`} style={{ color: ink(band.color) }} title={layerValueText(layer, r.score)}>
                  {layer === "pm25" ? r.score.toFixed(1) : r.score}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
