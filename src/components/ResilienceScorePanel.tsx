"use client";

import { Activity, Droplets, Flame, Gauge, Mountain, Tornado, Waves, Wifi, WifiOff, Wind } from "lucide-react";
import AnimatedNumber from "@/components/AnimatedNumber";
import InfoTip from "@/components/InfoTip";
import { useInk } from "@/lib/theme";
import { BASELINE_WEIGHT, LIVE_WEIGHT, RISK_KEYS, RISK_META, RISK_WEIGHTS, airEstimate, droughtEstimate, floodEstimate, heatEstimate, scenarioMeta, scoreBand } from "@/lib/climateEngine";
import { estimateWind } from "@/lib/wind";
import { QUAKE_META, pgaText, quakeFor } from "@/data/earthquake";
import { PM25_EU, PM25_WHO } from "@/lib/pm25";
import { landslideCount } from "@/lib/landslide";
import type { CityAnalysis, RiskKey, ScenarioKey, TimeState } from "@/lib/types";

const RISK_ICONS: Record<RiskKey, typeof Flame> = {
  heat: Flame,
  flood: Waves,
  drought: Droplets,
  wind: Tornado,
  air: Wind,
  landslide: Mountain,
  quake: Activity,
};

const RISK_LETTER: Record<RiskKey, string> = { heat: "H", flood: "S", drought: "K", wind: "R", air: "A", landslide: "L", quake: "D" };

interface Props {
  analysis: CityAnalysis;
  scenario: ScenarioKey;
  time: TimeState;
  loading: boolean;
}

function ScoreGauge({ score }: { score: number }) {
  const band = scoreBand(score);
  const ink = useInk();
  const r = 52;
  const circ = 2 * Math.PI * r;
  const arc = circ * 0.75;
  const filled = arc * (score / 100);
  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-[225deg]">
        <circle cx="64" cy="64" r={r} fill="none" stroke="var(--track)" strokeWidth="10" strokeDasharray={`${arc} ${circ}`} strokeLinecap="round" />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke={band.color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circ}`}
          style={{ transition: "stroke-dasharray 0.8s ease, stroke 0.5s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedNumber value={score} className="font-mono text-4xl font-black text-white" />
        <span className="text-[10px] uppercase tracking-widest text-slate-400">/ 100</span>
        <span className="mt-1 text-[11px] font-bold" style={{ color: ink(band.color) }}>
          {band.label}
        </span>
      </div>
    </div>
  );
}

export default function ResilienceScorePanel({ analysis, scenario, time, loading }: Props) {
  const result = analysis.scenarios[scenario];
  const meta = scenarioMeta(scenario, time);
  const base = analysis.scenarios["2026"].score;
  const delta = result.score - base;
  const ind = analysis.indicators;
  const live = analysis.source === "live" || analysis.source === "partial";
  const ink = useInk();
  const airPath = scenario === "2053-resilient" ? "resilient" : scenario === "2053-crisis" ? "crisis" : time.path;
  const air = airEstimate(analysis.reference, meta.year, airPath);
  const heat = heatEstimate(analysis.reference, meta.year, airPath);
  const heatKind = heat.kind === "measured" ? "ERA5 ölçümü" : heat.kind === "backcast" ? "geri tahmin" : heat.kind === "now" ? "güncel düzey" : "senaryo tahmini";
  const dr = droughtEstimate(analysis.reference, meta.year);
  const drKind = dr.kind === "measured" ? "CHIRPS ölçümü" : dr.kind === "backcast" ? "iklim normali (tahmin)" : dr.kind === "now" ? "güncel düzey" : "senaryo tahmini";
  const fl = floodEstimate(analysis.reference, meta.year);
  const flKind = fl.kind === "measured" ? "kayıtlı olay" : fl.kind === "backcast" ? "geri tahmin" : fl.kind === "estimate" ? "kayıt yok, referans düzey (tahmin)" : fl.kind === "now" ? "güncel düzey" : "senaryo tahmini";
  const wind = estimateWind(analysis.reference.air?.province ?? null, meta.year);
  const windKind = wind.kind === "measured" ? "ölçüm" : wind.kind === "backcast" ? "geri tahmin" : "tahmin";
  const airKind = air.kind === "measured" ? "ölçüm" : air.kind === "backcast" ? "geri tahmin" : "tahmin";
  const province = analysis.reference.air?.province ?? null;
  const airPlace = province ?? "Türkiye ortalaması";
  const quake = quakeFor(province);

  return (
    <section className="panel p-5">
      <div className="scan-line" />
      <div className="flex items-start justify-between gap-2">
        <h2 className="panel-title">
          <Gauge className="h-4 w-4" /> Bilgem AI Dayanıklılık Skor Motoru
          <InfoTip label="Skor formülü" align="left" width="w-80">
            <div className="font-mono text-[11px] text-slate-200">
              <span className="text-amber-300">Skor</span> = 100 − (
              {RISK_KEYS.map((k, i) => (
                <span key={k}>
                  {RISK_WEIGHTS[k].toFixed(2)}·<span style={{ color: ink(RISK_META[k].color) }}>{RISK_LETTER[k]}</span>
                  {i < RISK_KEYS.length - 1 ? " + " : ""}
                </span>
              ))}
              ) = 100 − {(100 - result.score).toFixed(0)} = <span className="font-bold text-white">{result.score}</span>
            </div>
            <p className="mt-1.5 text-slate-400">
              Tüm alt riskler 0–100 ölçeğindedir (yüksek = kötü). Sıcak/sel/kuraklık: iklim normali ×{BASELINE_WEIGHT} + canlı sinyal ×{LIVE_WEIGHT}. Formüller ve katsayılar
              README&apos;de açıkça belgelenmiştir; kara kutu yoktur.
            </p>
          </InfoTip>
        </h2>
        <span className={`chip ${live ? "border-emerald-400/40 text-emerald-300" : "border-amber-400/40 text-amber-300"}`} title={analysis.sourceNote}>
          {live ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {analysis.source === "live" ? "Canlı" : analysis.source === "partial" ? "Kısmi" : analysis.source === "cached" ? "Önbellek" : "Yedek"}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-5">
        <ScoreGauge score={result.score} />
        <div className="min-w-0 flex-1">
          <div className="text-xl font-bold text-white">
            {analysis.flag} {analysis.name}
          </div>
          <div className="text-sm text-slate-400">{analysis.country}</div>
          <div className="mt-2 text-xs font-medium text-slate-300">
            {meta.label} · {meta.sub}
          </div>
          {scenario !== "2026" && (
            <div className={`mt-1 font-mono text-sm font-bold ${delta >= 0 ? "text-emerald-300" : "text-red-400"}`}>
              {delta >= 0 ? "▲ +" : "▼ "}
              {delta} puan <span className="text-[10px] font-normal text-slate-400">(bugün: {base})</span>
            </div>
          )}
          <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-500">
            <Activity className={`h-3 w-3 shrink-0 ${loading ? "animate-pulse text-amber-300" : ""}`} />
            <span className="truncate">{loading ? "Open-Meteo'dan canlı veri çekiliyor…" : analysis.sourceNote}</span>
          </div>
        </div>
      </div>

      <ul className="mt-6 space-y-4">
        {RISK_KEYS.map((k) => {
          const Icon = RISK_ICONS[k];
          const r = result.risks[k];
          const rm = RISK_META[k];
          return (
            <li key={k}>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Icon className="h-4 w-4" style={{ color: ink(rm.color) }} />
                  {rm.label}
                  {((k === "air" && air.kind !== "measured") || (k === "heat" && heat.kind !== "measured") || (k === "drought" && dr.kind !== "measured") || (k === "flood" && fl.kind !== "measured") || (k === "wind" && wind.kind !== "measured") || (k === "landslide" && !province)) && (
                    <span className="rounded border border-amber-400/40 px-1 text-[9px] font-semibold uppercase text-amber-300" title="Bu yıl için ölçüm verisi yok; tahmin kullanılıyor">
                      tahmin
                    </span>
                  )}
                  <InfoTip label={`${rm.label} ayrıntısı`} align="left" width="w-64">
                    {k === "wind"
                      ? `${airPlace} · ${meta.year}: yıllık ort. 10 m rüzgar ${wind.mean.toFixed(1)} m/s (${(wind.mean * 3.6).toFixed(0)} km/s) · yıl içi en yüksek aylık maksimum ${wind.peak.toFixed(0)} m/s (${windKind}). Ortalama rüzgar: ${r.baseline.toFixed(0)} (×${BASELINE_WEIGHT}) · tepe rüzgar: ${r.live.toFixed(0)} (×${LIVE_WEIGHT}). 1980–2026 il verisi gerçek; öncesi ilin 1980–1999 ortalamasına, sonrası son 10 yılın ortalamasına dayalı tahmindir (rüzgar için senaryo trendi yoktur).`
                      : k === "heat"
                        ? `${airPlace} · ${meta.year}: yıllık ort. sıcaklık ${heat.annualMean.toFixed(1)} °C (${heatKind}) · 2021–2025 düzeyine göre ${heat.dT >= 0 ? "+" : ""}${heat.dT.toFixed(1)} °C. İklim normali: ${r.baseline.toFixed(0)} (×${BASELINE_WEIGHT}) · canlı sinyal: ${r.live.toFixed(0)} (×${LIVE_WEIGHT}). 1980–2025 ERA5 il ortalaması gerçek veri; diğer yıllar tahmindir (2026 tamamlanmamış yıl, "bugün" kabul edilir).`
                      : k === "flood"
                        ? `${airPlace} · ${meta.year}: ${fl.records === null ? "kayıt yok" : `${fl.records.toFixed(fl.records % 1 ? 1 : 0)} kayıtlı sel/taşkın`} (${flKind}) · 2007–2020 ortalaması ${fl.base.toFixed(1)}/yıl · o yılın kayıt kapsamı %${Math.round(fl.coverage * 100)} (kapsama göre beklenen ${fl.expected.toFixed(1)}). İklim normali: ${r.baseline.toFixed(0)} (×${BASELINE_WEIGHT}) · canlı sinyal: ${r.live.toFixed(0)} (×${LIVE_WEIGHT}). 1980–2020 il bazlı kayıtlar gerçek (2021–2026 kayıt yok). Kayıt sayısı raporlama kapsamıyla birlikte değiştiği için sapma, kapsama göre beklenen sayıya kıyasla hesaplanır: kapsamın düşük olduğu yıllarda kayıt yokluğu riski düşürmez.`
                      : k === "drought"
                        ? `${airPlace} · ${meta.year}: ${dr.months === null ? "senaryo parametresi (aşağıdaki ay sayısı kullanılmaz)" : `şiddetli kuraklık ${dr.months.toFixed(dr.months % 1 ? 1 : 0)} ay`} (${drKind}) · 2021–2025 ortalaması ${dr.base.toFixed(1)} ay. İklim normali: ${r.baseline.toFixed(0)} (×${BASELINE_WEIGHT}) · canlı sinyal: ${r.live.toFixed(0)} (×${LIVE_WEIGHT}). 1982–2025 CHIRPS SPI-12 il verisi gerçek; öncesi iklim normaline, sonrası senaryoya dayalı tahmindir.`
                      : k === "air"
                        ? `${airPlace} · ${meta.year}: yıllık PM2.5 ${air.annual.toFixed(1)} µg/m³ (${airKind}) · kış tepe ayı ${air.peak.toFixed(0)} µg/m³. Yıllık ortalama: ${r.baseline.toFixed(0)} (×${BASELINE_WEIGHT}) · tepe ay: ${r.live.toFixed(0)} (×${LIVE_WEIGHT}). DSÖ rehberi ${PM25_WHO}, AB sınırı ${PM25_EU} µg/m³. 2013–2026 gerçek ölçüm, diğer yıllar tahmindir.`
                      : k === "quake"
                        ? quake
                          ? `${airPlace}: ${pgaText(quake)} · Risk = yerleşim ağırlıklı PGA ×0,6 + il içi maksimum PGA ×0,4 üzerinden eğri (0,1 g → 24, 0,2 g → 40, 0,3 g → 62, 0,4 g → 82, 0,5 g → 98). Baskın PGA riski: ${r.baseline.toFixed(0)} · maksimum PGA riski: ${r.live.toFixed(0)}. AFAD kataloğu ${QUAKE_META.katalogYillari[0]}–${QUAKE_META.katalogYillari[1]} (bilgi, skora girmez): M≥4 ${quake.m4.toLocaleString("tr-TR")}, M≥5 ${quake.m5.toLocaleString("tr-TR")} deprem, en büyük M${quake.maxMagnitude.toFixed(1)}. Bağıl indekstir; tektonik tehlike iklim senaryosuna göre değişmez, plan eylemleriyle azaltılmaz.`
                          : "İl bilinmiyor: Türkiye ortancası kullanıldı. Tektonik tehlike iklim senaryosuna göre değişmez."
                      : k === "landslide"
                        ? `${airPlace} · 1959–2013 AFAD kaydı ${landslideCount(province)} heyelan. Risk = 100 × √(sayı / 409); Trabzon 100. Grafikte seçilemeyen kısa çubuklar 0 yazıldı. Bu yıllık bir seri değildir; her yıl aynı envanter kullanılır. Yağış senaryosu riski sınırlı büyütür.`
                        : `İklim normali: ${r.baseline.toFixed(0)} (×${BASELINE_WEIGHT}) · canlı sinyal: ${r.live.toFixed(0)} (×${LIVE_WEIGHT})`}
                    <div className="mt-1 font-mono text-slate-400">
                      {r.value.toFixed(0)} × {RISK_WEIGHTS[k]} = −{result.contributions[k].toFixed(1)} puan
                    </div>
                  </InfoTip>
                </span>
                <span className="font-mono font-bold text-white">{r.value.toFixed(0)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${r.value}%`, background: rm.color }} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 grid grid-cols-5 gap-2 text-center">
        {[
          { l: "Anlık", v: `${ind.currentTemp.toFixed(1)}°C`, t: "Anlık sıcaklık" },
          { l: "Zirve", v: `${ind.peakTmax.toFixed(1)}°C`, t: "Pencere içindeki en yüksek Tmax" },
          { l: `Yağış`, v: `${ind.totalPrecip.toFixed(0)} mm`, t: `Son ${ind.windowDays} gün toplam · maks. günlük ${ind.maxDailyPrecip.toFixed(0)} mm` },
          { l: "Rüzgâr", v: `${ind.maxWind.toFixed(0)} km/s`, t: "Maksimum rüzgâr" },
          { l: "Rakım", v: `${ind.elevation.toFixed(0)} m`, t: "Deniz seviyesinden yükseklik" },
        ].map((x) => (
          <div key={x.l} title={x.t} className="rounded-lg border border-slate-800 bg-slate-900/50 px-1 py-2.5">
            <div className="font-mono text-xs font-bold text-emerald-300 sm:text-sm">{x.v}</div>
            <div className="mt-0.5 text-[10px] font-medium text-slate-500">{x.l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
