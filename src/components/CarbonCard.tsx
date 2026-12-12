"use client";

import { Cloud } from "lucide-react";
import { useMemo } from "react";
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CARBON_END_YEAR, TR_GHG, carbonSeries, trendSlope } from "@/data/carbon";
import { SOURCE_BY_ID } from "@/data/sources";
import type { SourceId } from "@/data/sources";
import { useChartColors } from "@/lib/theme";

const f = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 0 });

/** Türkiye sera gazı emisyonu: 1990–2024 gözlem (TÜİK) ve 2053'e iki şematik çizgi. */
export default function CarbonCard() {
  const cc = useChartColors();
  const rows = useMemo(() => carbonSeries(), []);
  const slope = trendSlope();
  const last = TR_GHG[TR_GHG.length - 1];
  const bau2053 = rows[rows.length - 1].bau ?? 0;
  const srcIds = Array.from(new Set(TR_GHG.map((p) => p.src))).concat(["carbon-ndc", "carbon-cat"]) as SourceId[];

  return (
    <section className="mt-3 rounded-xl border border-slate-700/60 bg-slate-900/50 p-3" aria-label="Türkiye karbon ayak izi">
      <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
        <Cloud className="h-3.5 w-3.5" /> Karbon ayak izi · Türkiye (1990–{last.year} gözlem, 2053 senaryo)
      </h3>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        Karbon ayak izi, bir faaliyetin yol açtığı sera gazı salımının CO₂ eşdeğeri (CO₂e) toplamıdır; yaklaşık olarak faaliyet verisi × emisyon faktörüdür. Türkiye&apos;de toplam salım 1990&apos;da {f(TR_GHG[0].mt)} Mt iken {last.year}&apos;te{" "}
        {f(last.mt)} Mt CO₂e&apos;ye çıktı (TÜİK envanteri, LULUCF hariç). Şehir düzeyinde resmî envanter olmadığı için burada ulusal seri gösterilir.
      </p>
      <div className="mt-2 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
            <CartesianGrid stroke={cc.grid} strokeDasharray="3 3" />
            <XAxis dataKey="year" type="number" domain={[1990, CARBON_END_YEAR]} ticks={[1990, 2000, 2010, 2024, 2038, 2053]} tick={{ fill: cc.tick, fontSize: 10 }} stroke={cc.axis} />
            <YAxis tick={{ fill: cc.tick, fontSize: 10 }} stroke={cc.axis} unit=" Mt" width={56} />
            <ReferenceLine x={last.year} stroke={cc.axis} strokeDasharray="3 3" label={{ value: "son veri", position: "top", fill: cc.tick, fontSize: 10 }} />
            <Tooltip
              contentStyle={{ background: cc.tooltipBg, border: `1px solid ${cc.tooltipBorder}`, color: cc.tooltipText, fontSize: 11 }}
              formatter={(v: number, name: string) => [`${f(v)} Mt CO₂e`, name]}
              labelFormatter={(y) => `${y}`}
            />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Line type="linear" dataKey="gercek" name="Gözlem (TÜİK)" stroke="#38bdf8" strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
            <Line type="linear" dataKey="bau" name="Önlemsiz (eğilim devamı)" stroke="#f87171" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line type="linear" dataKey="hedef" name="2053 net sıfır yolu (şematik)" stroke="#39ff88" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-1.5 space-y-0.5 text-[10px] leading-snug text-slate-400">
        <li>
          <b className="text-slate-300">Gözlem:</b> yalnızca kaynakta bulunan yıllar nokta olarak gösterilir; noktalar arası düz çizgi doğrusal ara değerdir, ölçüm değildir. Envanter revizyonları nedeniyle farklı yayınlarda küçük farklar vardır.
        </li>
        <li>
          <b className="text-slate-300">Önlemsiz:</b> 2010–{last.year} gözlemlerinin eğilimi (≈ {slope.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} Mt/yıl) olduğu gibi sürerse 2053&apos;te ≈ {f(bau2053)} Mt. Bu bir ekip varsayımıdır, resmî tahmin değildir.
        </li>
        <li>
          <b className="text-slate-300">Net sıfır yolu:</b> Türkiye&apos;nin 2053 net sıfır hedefine {last.year} düzeyinden doğrusal çizgidir; resmî ara hedef değildir. Resmî 2030 hedefi LULUCF dahil ≈ 695 Mt&apos;dir (LULUCF hariç ≈ 765 Mt, Climate Action Tracker); tanımları farklı olduğu için bu seriyle doğrudan karşılaştırılmaz. Net sıfır, yutakları (orman vb.) sayar; brüt salım sıfırlanmaz.
        </li>
        <li>
          Kaynaklar:{" "}
          {srcIds.map((id, i) => (
            <span key={id}>
              {i > 0 && " · "}
              <a href={SOURCE_BY_ID[id].url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">
                {SOURCE_BY_ID[id].publisher}
              </a>
            </span>
          ))}{" "}
          · <a href="/kaynaklar" className="text-sky-300 hover:underline">tüm kaynaklar</a>
        </li>
      </ul>
    </section>
  );
}
