"use client";

import { Cloud } from "lucide-react";
import { useMemo } from "react";
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { actionCarbon, carbonSeries, cityEmissionsMt, parsePopulation, trendSlope, CARBON_END_YEAR, CITY_CARBON_INTENSITY, NATIONAL_CARBON_INTENSITY, TR_GHG } from "@/data/carbon";
import { PRESET_BY_ID } from "@/data/presetCities";
import { SOURCE_BY_ID } from "@/data/sources";
import type { SourceId } from "@/data/sources";
import { carbonPriorities, CARBON_PRIORITY_SOURCES } from "@/lib/carbonPriorities";
import { workBreakdown } from "@/lib/costModel";
import { profileFor } from "@/lib/planProfile";
import { useChartColors } from "@/lib/theme";
import type { CityAnalysis } from "@/lib/types";

const f = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 0 });

/** Türkiye sera gazı emisyonu: 1990–2024 gözlem (TÜİK) ve 2053'e iki şematik çizgi. */
export default function CarbonCard({ cityId, cityName, people, peopleBasis, province, planLowT, planHighT, className = "mt-3" }: { cityId?: string; cityName: string; peopleBasis?: string; province?: string | null; people: number | null; planLowT: number; planHighT: number; className?: string }) {
  const cc = useChartColors();
  const rows = useMemo(() => carbonSeries(), []);
  const slope = trendSlope();
  const last = TR_GHG[TR_GHG.length - 1];
  const bau2053 = rows[rows.length - 1].bau ?? 0;
  const srcIds = Array.from(new Set(TR_GHG.map((p) => p.src))).concat(["carbon-ndc", "carbon-cat", "carbon-adnks-2024", "carbon-tepav-atlas", "carbon-ef", "carbon-lbnl-coolroof"]) as SourceId[];
  const city2024 = people ? cityEmissionsMt(people, last.mt) : null;
  const city2053 = people ? cityEmissionsMt(people, bau2053) : null;
  const intensity = cityId ? CITY_CARBON_INTENSITY[cityId] : undefined;
  const priorities = carbonPriorities(province, cityId);
  const planMidT = (planLowT + planHighT) / 2;
  const planPct = city2024 && planMidT > 0 ? ((planMidT / 1e6) / city2024) * 100 : null;
  const tt = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v < 10 ? 1 : 0 });

  return (
    <section className={`${className} rounded-xl border border-slate-700/60 bg-slate-900/50 p-3`} aria-label="Türkiye karbon ayak izi">
      <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
        <Cloud className="h-3.5 w-3.5" /> Karbon ayak izi · Türkiye (1990–{last.year} gözlem, 2053 senaryo)
      </h3>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        Karbon ayak izi, bir faaliyetin yol açtığı sera gazı salımının CO₂ eşdeğeri (CO₂e) toplamıdır; yaklaşık olarak faaliyet verisi × emisyon faktörüdür. Türkiye&apos;de toplam salım 1990&apos;da {f(TR_GHG[0].mt)} Mt iken {last.year}&apos;te{" "}
        {f(last.mt)} Mt CO₂e&apos;ye çıktı (TÜİK envanteri, LULUCF hariç). Şehir düzeyinde resmî envanter olmadığı için burada ulusal seri gösterilir.
      </p>
      <div className="mt-2 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 22, right: 12, left: -8, bottom: 0 }}>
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
      {(
        <div className="mt-2 rounded-lg border border-sky-400/25 bg-sky-400/5 p-2 text-[11px] leading-relaxed text-slate-200">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">{cityName} için tahmini karbon ayak izi</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {city2024 === null || city2053 === null ? (
              <li>Bu yer için nüfus kaydı bulunamadığından nüfus payı tahmini hesaplanamadı.</li>
            ) : (
            <li>
              Nüfus payına göre ({peopleBasis ? peopleBasis + " " : ""}{people!.toLocaleString("tr-TR")} kişi, Türkiye nüfusunun %{((people! / 85_664_944) * 100).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}&apos;i):{" "}
              <b className="text-sky-200">{city2024.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} Mt CO₂e/yıl</b> ({last.year}), kişi başı ≈ {((last.mt * 1e6) / 85_664_944).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} t.
            </li>
            )}
            <li>
              Üretim yoğunluğu (TEPAV/Climate TRACE, 2023):{" "}
              {intensity !== undefined ? (
                <>
                  <b className="text-sky-200">{intensity.toLocaleString("tr-TR")} kg CO₂/USD GSYH</b>, Türkiye ortalamasının (≈ {NATIONAL_CARBON_INTENSITY.toLocaleString("tr-TR")}) {intensity >= NATIONAL_CARBON_INTENSITY ? (intensity / NATIONAL_CARBON_INTENSITY).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " katı" : "%" + Math.round((intensity / NATIONAL_CARBON_INTENSITY) * 100) + "'i"}
                  {intensity >= 0.5 ? ": ağır sanayi ve enerji üretimi nedeniyle, nüfus payı tahmini bu şehirde salımı belirgin eksik gösterir." : ": hizmet ağırlıklı ekonomi."}
                </>
              ) : (
                <b>bu il için kaynaklı il düzeyinde veri bulunamadı</b>
              )}
              .
            </li>
            {city2053 !== null && (
              <li>
                2053 önlemsiz (ulusal eğilimle aynı oranda): ≈ <b className="text-red-300">{city2053.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} Mt</b>; net sıfır yolunda 0.
              </li>
            )}
            <li>
              Seçilen planın hesaplanabilen karbon etkisi:{" "}
              {planMidT > 0 ? (
                <>
                  <b className="text-emerald-300">≈ {tt(planLowT)}–{tt(planHighT)} ton CO₂e/yıl</b>
                  {planPct !== null && <> (şehir salımının yaklaşık %{planPct.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}&apos;i)</>}
                </>
              ) : (
                <b>bu planda hesaplanabilen karbon kalemi yok</b>
              )}
              .
            </li>
          </ul>
          <p className="mt-1 text-[10px] text-slate-400">
            Bu tahmindir: il bazında resmî envanter yok, nüfus payı sanayi yoğun şehirlerde (ör. Karabük, Kocaeli) gerçek salımı eksik gösterir. Planın etkisi yalnızca ağaç tutumu, serin çatı ve küçük rüzgâr türbini için hesaplanır; sel, kuraklık, hava ve erken uyarı eylemlerinin karbon etkisi hesaplanmadı. Uyum eylemleri karbon çözümü değildir, karbon etkisi yan faydadır; asıl azaltım enerji, ulaşım ve sanayi dönüşümünden gelir.
          </p>
        </div>
      )}
      {priorities.length > 0 && (
        <div className="mt-2 rounded-lg border border-emerald-400/25 bg-emerald-400/5 p-2 text-[11px] leading-relaxed text-slate-200">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">{cityName}: karbon azaltımında öncelikli alanlar</div>
          <ol className="mt-1 list-decimal space-y-1 pl-4">
            {priorities.map((p) => (
              <li key={p.id}>
                <b className="text-emerald-200">{p.title}.</b> <span className="text-slate-300">Neden: {p.why}</span>
                <div className="text-[10px] text-slate-400">Yön: {p.direction}</div>
              </li>
            ))}
          </ol>
          <p className="mt-1 text-[10px] text-slate-400">
            Kural tabanlı sıralamadır (il profili: nüfus, ekonomik yapı, liman, rakım, rüzgâr); eşikler ekip varsayımıdır ve yapay zekâ kullanılmaz. Ne kadar ton azalacağı hesaplanmaz, çünkü il bazında kaynaklı sektör verisi yok. Türkiye&apos;de salımın yaklaşık %74&apos;ü enerji kaynaklıdır (TÜİK 2023), bu yüzden enerji, bina ve ulaşım hep ön plandadır. Kaynaklar:{" "}
            {CARBON_PRIORITY_SOURCES.map((id, i) => (
              <span key={id}>
                {i > 0 && " · "}
                <a href={SOURCE_BY_ID[id].url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline">
                  {SOURCE_BY_ID[id].publisher}
                </a>
              </span>
            ))}
            .
          </p>
        </div>
      )}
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

/** Savunma planından ayrı duran karbon ayak izi bölümü. */
export function CarbonSection({ analysis }: { analysis: CityAnalysis }) {
  const carbonPeople = useMemo(() => {
    // Nüfus tabanı tek kaynak: il nüfusu (ADNKS yoğunluğu × il alanı), maliyet modeliyle aynı. Hazır şehir metni yalnızca yedek.
    const prov = analysis.reference.air?.province ?? null;
    const prof = profileFor(prov);
    if (prof) return { people: prof.population, basis: `${prov} ili nüfusu` };
    const preset = analysis.isPreset ? parsePopulation(PRESET_BY_ID[analysis.id]?.population) : null;
    if (preset) return { people: preset, basis: "şehir nüfusu" };
    return { people: null as number | null, basis: "" };
  }, [analysis]);
  const planCarbon = useMemo(() => {
    let lowT = 0;
    let highT = 0;
    for (const a of analysis.plan.actions) {
      const bill = workBreakdown(a.id, a.amountM, analysis.costIndex, a.intensity);
      const c = actionCarbon(bill?.lines ?? []);
      lowT += c.lowT;
      highT += c.highT;
    }
    return { lowT, highT };
  }, [analysis]);
  return (
    <CarbonCard
      className="mt-0"
      cityId={analysis.isPreset ? analysis.id : undefined}
      cityName={analysis.name}
      people={carbonPeople.people}
      peopleBasis={carbonPeople.basis}
      province={analysis.reference.air?.province ?? null}
      planLowT={planCarbon.lowT}
      planHighT={planCarbon.highT}
    />
  );
}
