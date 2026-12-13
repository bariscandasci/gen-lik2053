"use client";

import { Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { CATEGORY_LABEL, SOURCES } from "@/data/sources";
import type { Source, SourceCategory } from "@/data/sources";
import { PRESET_BY_ID } from "@/data/presetCities";
import { loadCachedAnalyses } from "@/lib/cache";
import { isInTurkey } from "@/lib/inTurkey";
import {
  DEFAULT_BUDGET_M,
  RISK_KEYS,
  RISK_META,
  RISK_WEIGHTS,
  TODAY_YEAR,
  YEAR_MAX,
  YEAR_MIN,
  airEstimateFor,
  analyzeLocation,
  analyzePresetOffline,
  droughtEstimate,
  floodEstimate,
  heatEstimate,
  projectTrajectory,
  scoreBand,
  scoreForYear,
  withBudget,
} from "@/lib/climateEngine";
import { estimateCosts } from "@/lib/costModel";
import { PM25_WHO, pm25Annual } from "@/lib/pm25";
import { CATALOG_CAVEAT_SHORT, QUAKE_META, pgaText, quakeFor } from "@/data/earthquake";
import DataUnavailable from "@/components/DataUnavailable";
import { useRemoteStatus } from "@/lib/remoteData";
import { estimateWind } from "@/lib/wind";
import { landslideCount } from "@/lib/landslide";
import type { CityAnalysis, PathKey, RiskKey } from "@/lib/types";

const n = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${n(Math.abs(v), d)}`;

/** Skoru besleyen veri kaynakları; tarihsel olay ve çizelge atıfları /kaynaklar sayfasında kalır. */
const SCORE_SOURCE_IDS = new Set(["open-meteo", "era5", "era5-temp-il", "chirps-spi12-il", "sel-kayit-il", "pm25-il", "who-aqg-2021", "ruzgar-il", "afad-deprem", "afad-tehlike", "cem-heyelan-2016", "afad-demir-2016", "kapsam-heyelan-2019", "nasa-glc", "wri-aqueduct", "wmo-normals", "ipcc-ar6"]);

const KIND_LABEL: Record<string, string> = {
  measured: "Ölçüm",
  backcast: "Geri tahmin",
  estimate: "Tahmin",
  now: "Güncel düzey",
  projected: "Senaryo tahmini",
};

/** Raporda kullanılan renkler: tema ne olursa olsun açık zeminde yüksek kontrast. */
const C = { ink: "#0f172a", muted: "#475569", grid: "#cbd5e1", crisis: "#dc2626", plan: "#059669", year: "#2563eb", base: "#94a3b8" };
const BAND_COLOR = (score: number) => (score < 45 ? "#dc2626" : score <= 70 ? "#d97706" : "#059669");

interface Query {
  cityId: string | null;
  lat: number | null;
  lon: number | null;
  label: string | undefined;
  year: number;
  path: PathKey;
  budgetM: number;
  demo: boolean;
  print: boolean;
}

function readQuery(): Query {
  const q = new URLSearchParams(window.location.search);
  const city = q.get("city");
  const pt = q.get("pt")?.split(",").map(Number);
  const hasPt = !!pt && pt.length === 2 && pt.every(Number.isFinite) && isInTurkey(pt[0], pt[1]);
  const year = Number(q.get("year"));
  const budget = Number(q.get("budget"));
  return {
    cityId: city && PRESET_BY_ID[city] ? city : hasPt ? null : "istanbul",
    lat: !(city && PRESET_BY_ID[city]) && hasPt ? pt![0] : null,
    lon: !(city && PRESET_BY_ID[city]) && hasPt ? pt![1] : null,
    label: q.get("label") ?? undefined,
    year: Number.isFinite(year) && year >= YEAR_MIN && year <= YEAR_MAX ? Math.round(year) : TODAY_YEAR,
    path: q.get("path") === "resilient" ? "resilient" : "crisis",
    budgetM: Number.isFinite(budget) && budget >= 5 && budget <= 500 ? Math.round(budget) : DEFAULT_BUDGET_M,
    demo: q.get("demo") === "1",
    print: q.get("print") === "1",
  };
}

function Section({ no, title, children }: { no: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rp-section">
      <h2 className="rp-h2">
        <span className="rp-no">{no}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function ReportPage() {
  const status = useRemoteStatus();
  const ready = status === "ready";
  const [query, setQuery] = useState<Query | null>(null);
  const [base, setBase] = useState<CityAnalysis | null>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    setQuery(readQuery());
  }, []);

  useEffect(() => {
    if (!query || !ready) return;
    let alive = true;
    const preset = query.cityId ? PRESET_BY_ID[query.cityId] : undefined;
    // Önce anında: önbellek ya da çevrimdışı referans; sonra (demo değilse) canlı veri.
    if (preset) setBase(loadCachedAnalyses()[preset.id] ?? analyzePresetOffline(preset));
    const done = () => alive && setSettled(true);
    if (preset && query.demo) {
      done();
    } else {
      const lat = preset ? preset.lat : query.lat!;
      const lon = preset ? preset.lon : query.lon!;
      const timeout = new Promise<null>((r) => setTimeout(() => r(null), 6000));
      void Promise.race([analyzeLocation({ lat, lon, preset, offline: query.demo, label: query.label }), timeout])
        .then((res) => {
          if (alive && res) setBase(res);
        })
        .catch(() => undefined)
        .finally(done);
    }
    return () => {
      alive = false;
    };
  }, [query, ready]);

  const a = useMemo(() => (base && query ? withBudget(base, query.budgetM) : null), [base, query]);

  // ?print=1: veri ve grafikler yerleştikten sonra yazdırma penceresini aç.
  useEffect(() => {
    if (!settled || !a || !query?.print) return;
    const t = setTimeout(() => window.print(), 900);
    return () => clearTimeout(t);
  }, [settled, a, query?.print]);

  if (status === "unavailable") return <DataUnavailable />;

  if (!query || !a) {
    return (
      <main className="rp-page" data-ready="false">
        <p className="rp-muted">Rapor hazırlanıyor…</p>
      </main>
    );
  }

  return <Report a={a} q={query} ready={settled} />;
}

function Report({ a, q, ready }: { a: CityAnalysis; q: Query; ready: boolean }) {
  const { year, path, budgetM } = q;
  const today = new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });
  const province = a.reference.air?.province ?? null;
  const sel = scoreForYear(a, year, path);
  const s0 = a.scenarios["2026"];
  const sc = a.scenarios["2053-crisis"];
  const sr = a.scenarios["2053-resilient"];
  const band = scoreBand(sel.score);
  const f = a.finance;
  const cost = useMemo(() => estimateCosts(a), [a]);
  const traj = useMemo(() => projectTrajectory(a), [a]);
  const pathLabel = path === "resilient" ? "SurHattı YZ planı (dirençli)" : "Önlem alınmazsa (kriz)";
  const refNo = `SH2053-RPR-${a.isPreset ? a.id.slice(0, 3).toUpperCase() : "PNT"}-${year}-${budgetM}M`;

  const heat = heatEstimate(a.reference, year, path);
  const flood = floodEstimate(a.reference, year);
  const drought = droughtEstimate(a.reference, year);
  const wind = estimateWind(province, year);
  const air = airEstimateFor(province, year, path);

  const quake = quakeFor(province);
  const quakeNote = {
    text: quake
      ? `${pgaText(quake)} · M≥4 deprem ${n(quake.m4)} · en büyük deprem M${n(quake.maxMagnitude, 1)} (AFAD ${QUAKE_META.katalogYillari[0]}–${QUAKE_META.katalogYillari[1]}; ${CATALOG_CAVEAT_SHORT})`
      : "İl bilinmiyor; Türkiye ortancası kullanıldı",
    kind: quake ? "measured" : "estimate",
  };

  const detail: Record<RiskKey, { text: string; kind: string }> = {
    heat: { text: `Yıllık ortalama ${n(heat.annualMean, 1)} °C · güncel düzeye göre ${signed(heat.dT)} °C`, kind: heat.kind },
    flood: { text: flood.records === null ? "Kayıt verisi yok; ilin ortalama düzeyi" : `${n(flood.records)} kayıtlı sel olayı (2007–2020 ort. ${n(flood.base, 1)}; kayıt kapsamı %${n(flood.coverage * 100)})`, kind: flood.kind },
    drought: { text: drought.months === null ? "Veri yok; iklim normali" : `${n(drought.months)} ay şiddetli kuraklık (SPI-12) · güncel ort. ${n(drought.base, 1)}`, kind: drought.kind },
    wind: { text: `Ortalama ${n(wind.mean, 1)} m/s · en yüksek aylık maksimum ${n(wind.peak, 1)} m/s`, kind: wind.kind },
    quake: quakeNote,
    air: { text: `PM2.5 yıllık ${n(air.annual, 1)} µg/m³ (DSÖ rehberi ${PM25_WHO}) · kış tepe ayı ${n(air.peak, 1)}`, kind: air.kind },
    landslide: { text: `1959–2013 AFAD kaydı ${n(landslideCount(province))} heyelan · risk 100 × √(sayı / 409)`, kind: "measured" },
  };

  const radar = RISK_KEYS.map((k) => ({ risk: RISK_META[k].short, today: Math.round(s0.risks[k].value), selected: Math.round(sel.risks[k].value) }));
  const pm = province ? pm25Annual(province) : null;
  const topHotspots = a.hotspots.slice(0, 5);
  const costLines = cost.lines.filter((l) => l.baseM > 0);
  const sourceGroups = (["veri", "harita", "cerceve"] as SourceCategory[]).map((cat) => ({
    cat,
    list: (SOURCES as readonly Source[]).filter((s) => s.category === cat && (cat !== "veri" || SCORE_SOURCE_IDS.has(s.id))),
  }));

  return (
    <main className="rp-page" data-ready={ready ? "true" : "false"}>
      <div className="rp-toolbar no-print">
        <Link href="/" className="rp-link">
          ← Komuta merkezine dön
        </Link>
        <button onClick={() => window.print()} className="rp-btn">
          <Printer size={16} /> PDF olarak kaydet / Yazdır
        </button>
        <span className="rp-muted">Yazdırma penceresinde “Hedef: PDF olarak kaydet” seçin; arka plan grafiklerini açık bırakın.</span>
      </div>

      <header className="rp-head">
        <div>
          <p className="rp-kicker">SurHattı 2053 · İklim Dayanıklılık Raporu</p>
          <h1 className="rp-h1">
            {a.flag} {a.name}
          </h1>
          <p className="rp-muted">
            {a.country} · {n(a.lat, 3)}°K, {n(a.lon, 3)}°D{province ? ` · İl: ${province}` : ""}
          </p>
        </div>
        <dl className="rp-meta">
          <div>
            <dt>Rapor tarihi</dt>
            <dd>{today}</dd>
          </div>
          <div>
            <dt>Referans</dt>
            <dd>{refNo}</dd>
          </div>
          <div>
            <dt>Seçili yıl · yol</dt>
            <dd>
              {year} · {pathLabel}
            </dd>
          </div>
          <div>
            <dt>Proje bütçesi</dt>
            <dd>{n(budgetM)} M$</dd>
          </div>
          <div>
            <dt>Veri kaynağı</dt>
            <dd>{a.sourceNote}</dd>
          </div>
        </dl>
      </header>

      <Section no={1} title="Özet">
        <div className="rp-grid4">
          <div className="rp-card rp-score" style={{ borderColor: BAND_COLOR(sel.score) }}>
            <span className="rp-label">Dayanıklılık skoru · {year}</span>
            <strong style={{ color: BAND_COLOR(sel.score) }}>{sel.score}</strong>
            <span style={{ color: BAND_COLOR(sel.score) }}>{band.label}</span>
          </div>
          {[
            { l: "2026 · Mevcut durum", v: s0.score },
            { l: "2053 · Önlem alınmazsa", v: sc.score },
            { l: "2053 · SurHattı planı", v: sr.score },
          ].map((x) => (
            <div key={x.l} className="rp-card rp-score">
              <span className="rp-label">{x.l}</span>
              <strong style={{ color: BAND_COLOR(x.v) }}>{x.v}</strong>
              <span style={{ color: BAND_COLOR(x.v) }}>{scoreBand(x.v).label}</span>
            </div>
          ))}
        </div>
        <p className="rp-p">{a.plan.summary}</p>
        <ul className="rp-facts">
          <li>
            Plan kazancı (2053): <b>{signed(sr.score - sc.score, 0)} puan</b> ({sc.score} → {sr.score}); Net Sıfır yolunun payı {signed(a.plan.netZeroGain, 0)} puan.
          </li>
          <li>
            {n(budgetM)} M$ bütçeyle önlenen hasar: <b>{n(f.avoidedDamageM)} M$</b> (1$ yatırım ≈ {n(f.roi, 1)}$ koruma).
          </li>
          <li>
            Öncelikli riskler: <b>{a.plan.topRisks.map((k) => RISK_META[k].label).join(", ") || "—"}</b>.
          </li>
        </ul>
      </Section>

      <Section no={2} title={`Risk dökümü · ${year}`}>
        <table className="rp-table">
          <thead>
            <tr>
              <th>Risk</th>
              <th className="r">Risk (0–100)</th>
              <th className="r">2026</th>
              <th className="r">Ağırlık</th>
              <th className="r">Skora katkı</th>
              <th>Veri ve nitelik</th>
            </tr>
          </thead>
          <tbody>
            {RISK_KEYS.map((k) => (
              <tr key={k}>
                <td>
                  <b>{RISK_META[k].label}</b>
                </td>
                <td className="r">{n(sel.risks[k].value)}</td>
                <td className="r">{n(s0.risks[k].value)}</td>
                <td className="r">%{n(RISK_WEIGHTS[k] * 100)}</td>
                <td className="r">−{n(sel.contributions[k], 1)}</td>
                <td>
                  {detail[k].text} <span className={`rp-tag ${detail[k].kind === "measured" ? "ok" : ""}`}>{KIND_LABEL[detail[k].kind] ?? detail[k].kind}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="rp-note">Skor = 100 − Σ (ağırlık × risk). “Skora katkı”, her riskin skordan düşürdüğü puandır. “Ölçüm” dışındaki yıllar model tahminidir.</p>
      </Section>

      <Section no={3} title="Projeksiyon ve profil">
        <div className="rp-charts">
          <figure className="rp-fig">
            <figcaption>Dayanıklılık skoru 2026 → 2053</figcaption>
            <LineChart width={340} height={210} data={traj} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
              <CartesianGrid stroke={C.grid} strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={{ fontSize: 10, fill: C.muted }} stroke={C.grid} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: C.muted }} stroke={C.grid} />
              <ReferenceLine y={45} stroke={C.crisis} strokeDasharray="4 3" />
              <ReferenceLine y={70} stroke={C.plan} strokeDasharray="4 3" />
              {year >= TODAY_YEAR && <ReferenceLine x={Math.min(year, 2053)} stroke={C.year} />}
              <Line type="monotone" dataKey="crisis" name="Önlem yok" stroke={C.crisis} strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="resilient" name="SurHattı planı" stroke={C.plan} strokeWidth={2} dot={false} isAnimationActive={false} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </LineChart>
          </figure>
          <figure className="rp-fig">
            <figcaption>Risk profili: 2026 ve {year}</figcaption>
            <RadarChart width={340} height={210} data={radar} outerRadius={70}>
              <PolarGrid stroke={C.grid} />
              <PolarAngleAxis dataKey="risk" tick={{ fontSize: 10, fill: C.ink }} />
              <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 8, fill: C.muted }} axisLine={false} />
              <Radar name="2026" dataKey="today" stroke={C.base} fill={C.base} fillOpacity={0.25} isAnimationActive={false} />
              <Radar name={String(year)} dataKey="selected" stroke={C.year} fill={C.year} fillOpacity={0.3} isAnimationActive={false} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </RadarChart>
          </figure>
        </div>
        {pm && (
          <figure className="rp-fig rp-wide">
            <figcaption>
              {province} · yıllık ortalama PM2.5 (µg/m³) ve DSÖ rehber değeri ({PM25_WHO})
            </figcaption>
            <BarChart width={700} height={170} data={pm} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
              <CartesianGrid stroke={C.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 10, fill: C.muted }} stroke={C.grid} />
              <YAxis tick={{ fontSize: 10, fill: C.muted }} stroke={C.grid} />
              <ReferenceLine y={PM25_WHO} stroke={C.plan} strokeDasharray="4 3" />
              <Bar dataKey="value" name={province ?? "İl"} fill={C.year} isAnimationActive={false} />
              <Bar dataKey="national" name="Türkiye ortalaması" fill={C.base} isAnimationActive={false} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </BarChart>
          </figure>
        )}
      </Section>

      <Section no={4} title="İklim savunma planı">
        <table className="rp-table">
          <thead>
            <tr>
              <th>Eylem</th>
              <th className="r">Pay (M$)</th>
              <th className="r">Skor kazancı</th>
              <th>Hedef risk</th>
              <th>Uyum</th>
            </tr>
          </thead>
          <tbody>
            {a.plan.actions.map((act) => {
              const alloc = f.allocations.find((x) => x.actionId === act.id);
              return (
                <tr key={act.id}>
                  <td>
                    <b>{act.title}</b>
                    <div className="rp-sub">{act.historicInspiration}</div>
                  </td>
                  <td className="r">{n(alloc?.amountM ?? 0, 1)}</td>
                  <td className="r">{signed(act.scoreGain, 1)}</td>
                  <td>{act.targetRisks.map((k) => RISK_META[k].short).join(", ")}</td>
                  <td>{Array.from(new Set(act.tags.map((t) => t.tag))).join(" · ") || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {topHotspots.length > 0 && (
          <>
            <h3 className="rp-h3">Öncelikli mikro bölgeler</h3>
            <table className="rp-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Bölge</th>
                  <th>Müdahale</th>
                  <th className="r">Bütçe (M$)</th>
                </tr>
              </thead>
              <tbody>
                {topHotspots.map((h) => (
                  <tr key={h.name}>
                    <td>{h.rank}</td>
                    <td>
                      <b>{h.name}</b>
                    </td>
                    <td>{h.intervention}</td>
                    <td className="r">{n(h.budgetM, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Section>

      <Section no={5} title="Maliyet tahmini">
        {costLines.length === 0 ? (
          <p className="rp-p">Bu bütçede maliyetlendirilecek eylem yok.</p>
        ) : (
          <table className="rp-table">
            <thead>
              <tr>
                <th>Önlem</th>
                <th>Kapsam × birim fiyat</th>
                <th className="r">Düşük</th>
                <th className="r">Beklenen</th>
                <th className="r">Yüksek</th>
              </tr>
            </thead>
            <tbody>
              {costLines.map((l) => (
                <tr key={l.item.actionId}>
                  <td>
                    <b>{l.title}</b>
                  </td>
                  <td>{l.calcLabel}</td>
                  <td className="r">{n(l.lowM, 1)}</td>
                  <td className="r">{n(l.baseM, 1)}</td>
                  <td className="r">{n(l.highM, 1)}</td>
                </tr>
              ))}
              <tr className="rp-total">
                <td colSpan={2}>
                  <b>Toplam (M$)</b> · yıllık işletme-bakım {n(cost.totalOpexM, 1)} M$
                </td>
                <td className="r">{n(cost.totalLowM, 1)}</td>
                <td className="r">{n(cost.totalBaseM, 1)}</td>
                <td className="r">{n(cost.totalHighM, 1)}</td>
              </tr>
            </tbody>
          </table>
        )}
        <p className="rp-note">Tutarlar proje bütçesinden ({n(cost.fundM)} M$) ayrı bir tahmindir; kapsam ve birim fiyat varsayımları /kaynaklar sayfasındadır.</p>
      </Section>

      <Section no={6} title="Yöntem, sınırlamalar ve kaynaklar">
        <p className="rp-p">
          Skor, beş alt riskin ağırlıklı toplamıdır (sıcak %22, sel %25, kuraklık %18, rüzgâr %20, hava kirliliği %15). 1980–2025 arası yıllar il bazlı ölçüm verisine dayanır; bu aralığın dışındaki yıllar geri tahmin
          veya senaryo tahminidir ve raporda “Tahmin” olarak işaretlidir. 2027 sonrası kriz ve Net Sıfır senaryoları IPCC AR6 parametrelerine göre ölçeklenmiştir. Sonuçlar karar destek amaçlıdır; mühendislik
          projesi, sigorta ya da resmî risk değerlendirmesi yerine geçmez.
        </p>
        <div className="rp-sources">
          {sourceGroups.map(({ cat, list }) => (
            <div key={cat}>
              <h3 className="rp-h3">{CATEGORY_LABEL[cat]}</h3>
              <ul>
                {list.map((s) => (
                  <li key={s.id}>
                    {s.title} — {s.publisher}
                    {s.year ? ` (${s.year})` : ""}
                    {s.check ? " · kaynak doğrulanmalı" : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="rp-note">Tarihsel olay atıfları, maliyet ve fayda referansları ve tüm varsayımlar: /kaynaklar sayfasında.</p>
      </Section>

      <footer className="rp-foot">
        SurHattı 2053 · {refNo} · {today}
      </footer>
    </main>
  );
}
