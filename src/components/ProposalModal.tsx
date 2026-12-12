"use client";

import { Check, Copy, FileText, Loader2, Printer, Sparkles, Square, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buildExecutiveSummaryPrompt, tidyModelText } from "@/lib/bilgePrompt";
import { BILGE_TIMEOUT_MS, bilgeKey, readBilgeCache, writeBilgeCache } from "@/lib/bilgeClient";
import { RISK_META, scoreBand } from "@/lib/climateEngine";
import type { CityAnalysis, CityHistory, GreenAIStats, TimelineSummary } from "@/lib/types";

interface Props {
  analysis: CityAnalysis;
  history: CityHistory;
  summary: TimelineSummary;
  green: GreenAIStats;
  perAnalysis: GreenAIStats;
  onClose: () => void;
}

const n = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number) => `${v >= 0 ? "+" : "−"}%${Math.abs(Math.round(v))}`;
const signed = (v: number, d = 2) => `${v >= 0 ? "+" : "−"}${n(Math.abs(v), d)}`;

function referenceNo(a: CityAnalysis) {
  const code = a.isPreset ? a.id.slice(0, 3).toUpperCase() : "PNT";
  return `SH2053-${code}-${a.finance.budgetM}M`;
}

type BilgeStatus = "checking" | "ready" | "loading" | "offline" | "not-configured";
type BilgePhase = "idle" | "writing" | "done" | "error";

function buildPlainText(
  a: CityAnalysis,
  history: CityHistory,
  s: TimelineSummary,
  green: GreenAIStats,
  per: GreenAIStats,
  date: string,
  aiSummary?: string,
) {
  const f = a.finance;
  const s0 = a.scenarios["2026"].score;
  const sc = a.scenarios["2053-crisis"].score;
  const sr = a.scenarios["2053-resilient"].score;
  const lines = [
    "COP31 İKLİM UYUM FONU – TEKLİF ÖZETİ",
    `SurHattı 2053 · Referans: ${referenceNo(a)} · Tarih: ${date}`,
    "",
    `Başvuran şehir: ${a.name} (${a.country})`,
    `Talep edilen fon: ${f.budgetM} milyon $`,
    "",
    "1. YÖNETİCİ ÖZETİ",
    ...(aiSummary ? [aiSummary, "(Bilge-9B · TÜBİTAK BİLGEM, yerelde üretilmiş YZ taslağı)", ""] : []),
    `${a.name} için 2026 Dayanıklılık Skoru ${s0}/100 (${scoreBand(s0).label}). Önlem alınmazsa 2053 skoru ${sc}; ${f.budgetM} M$'lık COP31 uyum paketi ve Net Sıfır yolu ile ${sr}. Önlenen hasar ${n(f.avoidedDamageM)} M$ (1$ = ${n(f.roi, 1)}$ koruma).`,
    "",
    "2. MEVCUT RİSK PROFİLİ (2026)",
    ...(Object.keys(RISK_META) as (keyof typeof RISK_META)[]).map((k) => `- ${RISK_META[k].label}: ${n(a.scenarios["2026"].risks[k].value)}/100`),
    "",
    "3. 600 YILLIK TREND ANALİZİ (1453–2053)",
    `- Küçük Buzul Çağı dibi: ${s.liaMin.year}, ${signed(s.liaMin.value)}°C (1850–1900'e göre)`,
    `- 1453'ten bugüne ısınma: ${signed(s.warmingSince1453)}°C; 1940'tan bugüne: ${signed(s.warmingSince1940)}°C (${s.source === "era5" ? "ERA5 gözlemi" : "trend modeli"})`,
    `- Ekstrem yağış endeksi 1940'tan beri ${pct(s.rainChangeSince1940)}`,
    ...(s.pm25
      ? [
          `- Hava kirliliği (WHO GHO PM2.5, ${s.pm25.iso3 ?? "küresel kentsel"}): son ölçüm ${n(s.pm25.v2023, 1)} µg/m³ — WHO kılavuzu 5 µg/m³'ün ${n(s.pm25.v2023 / s.pm25.guideline, 1)} katı; 2053 önlemsiz ${n(s.pm25.crisis2053, 1)}, SurHattı + COP31 ${n(s.pm25.plan2053, 1)} µg/m³`,
        ]
      : []),
    `- 2053: SSP5-8.5 ${signed(s.crisis2053)}°C, Net Sıfır ${signed(s.plan2053)}°C`,
    `- ${history.profile}`,
    "",
    "4. BÜTÇE DAĞILIMI (YZ ROI OPTİMİZASYONU)",
    ...f.allocations.map((x) => `- ${x.title} (${x.category}): ${n(x.amountM, 1)} M$ · %${n(x.share * 100)}`),
    "",
    "5. ÖNCELİKLİ MİKRO BÖLGELER (FAZ-1)",
    ...a.hotspots.map((h) => `${h.rank}. ${h.name} – ${RISK_META[h.risk].label}, öncelik ${h.priority}, ${n(h.budgetM, 1)} M$\n   Müdahale: ${h.intervention}`),
    "",
    "6. BEKLENEN ETKİLER (2053)",
    `- Dayanıklılık skoru: ${sc} → ${sr} (yatırımla +${f.investmentGain}, Net Sıfır ile +${a.plan.netZeroGain})`,
    `- 2026–2053 önlenen afet hasarı: ${n(f.avoidedDamageM)} M$ · ROI ${n(f.roi, 1)}x`,
    `- Yıllık tutulan su: ${n(f.waterM3PerYear)} m³ · Yıllık emilen/önlenen karbon: ${n(f.co2TPerYear)} t CO₂`,
    "",
    "7. SKH VE COP31 UYUMU",
    "- SKH 11: 11.5 afet kayıplarının azaltılması, 11.6 kaynak verimliliği, 11.7 yeşil alan, 11.b entegre risk planı",
    "- SKH 13: 13.1 dirençlilik ve uyum kapasitesi, 13.2 politika entegrasyonu, 13.3 erken uyarı",
    "- COP31 Antalya YZ Taahhüdü: düşük su ve enerji ayak izli açıklanabilir YZ",
    "",
    "8. YEŞİL YZ METRİKLERİ",
    `- Bu analiz: ${n(per.waterSavedMl, 1)} ml su, ${n(per.energySavedWh, 2)} Wh enerji tasarrufu (büyük LLM'e göre)`,
    `- Oturum toplamı: ${n(green.analyses)} analiz, ${n(green.waterSavedMl, 1)} ml su, ${n(green.energySavedWh, 2)} Wh enerji`,
    "",
    "Varsayımlar: Fayda/maliyet oranları GCA \"Adapt Now\" (2019) aralıklarıyla uyumlu temsili değerlerdir; skor formülleri SurHattı README'sinde açıktır. Bu özet ön fizibilite niteliğindedir.",
  ];
  return lines.join("\n");
}

function Section({ no, title, children }: { no: number; title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid border-t border-slate-700/60 pt-3">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.15em] text-emerald-300">
        {no}. {title}
      </h3>
      {children}
    </section>
  );
}

export default function ProposalModal({ analysis: a, history, summary, green, perAnalysis, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const date = new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "long", year: "numeric" });
  const f = a.finance;
  const s0 = a.scenarios["2026"].score;
  const sc = a.scenarios["2053-crisis"].score;
  const sr = a.scenarios["2053-resilient"].score;

  const [bilgeStatus, setBilgeStatus] = useState<BilgeStatus>("checking");
  const [bilgePhase, setBilgePhase] = useState<BilgePhase>("idle");
  const [bilgeText, setBilgeText] = useState("");
  const [bilgeError, setBilgeError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      let next: BilgeStatus = "offline";
      try {
        const res = await fetch("/api/bilge", { cache: "no-store" });
        const body = await res.json();
        next = body.status === "ready" ? "ready" : body.status === "loading" ? "loading" : body.status === "not-configured" ? "not-configured" : "offline";
      } catch {
        next = "offline";
      }
      if (cancelled) return;
      setBilgeStatus(next);
      if (next === "offline" || next === "loading") timer = setTimeout(check, 15_000);
    };
    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (bilgePhase !== "writing") return;
    const t0 = Date.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [bilgePhase]);

  const writeWithBilge = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBilgeText("");
    setBilgeError("");
    const cacheKey = bilgeKey("proposal", a);
    const hit = readBilgeCache(cacheKey);
    if (hit) {
      // Aynı şehir + bütçe: anında göster.
      setBilgeText(hit);
      setBilgePhase("done");
      return;
    }
    setBilgePhase("writing");
    // İlk belirteç 25 sn içinde gelmezse akışı kes; kural tabanlı özet zaten altta duruyor.
    let firstToken = false;
    const guard = setTimeout(() => !firstToken && ctrl.abort(new DOMException("timeout", "TimeoutError")), BILGE_TIMEOUT_MS);
    try {
      const res = await fetch("/api/bilge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: buildExecutiveSummaryPrompt(a, history, summary),
          max_tokens: 320,
          temperature: 0.4,
          repetition_penalty: 1.15,
          stream: true,
        }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Bilge ${res.status} döndürdü`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let raw = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        firstToken = true;
        raw += decoder.decode(value, { stream: true });
        setBilgeText(tidyModelText(raw));
      }
      if (!tidyModelText(raw)) throw new Error("Bilge boş yanıt döndürdü");
      writeBilgeCache(cacheKey, tidyModelText(raw));
      setBilgePhase("done");
    } catch (e) {
      if (ctrl.signal.aborted && !firstToken && ctrl.signal.reason instanceof DOMException && ctrl.signal.reason.name === "TimeoutError") {
        setBilgeError("Bilge-9B 25 sn içinde yanıt vermedi; kural tabanlı özet kullanılıyor.");
        setBilgePhase("error");
        return;
      }
      if (ctrl.signal.aborted) {
        setBilgePhase((p) => (p === "writing" ? "idle" : p));
        return;
      }
      setBilgeError(e instanceof Error ? e.message : "Bilge'ye ulaşılamadı");
      setBilgePhase("error");
    } finally {
      clearTimeout(guard);
      if (abortRef.current === ctrl) abortRef.current = null;
    }
  }, [a, history, summary]);

  const stopBilge = () => abortRef.current?.abort();

  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const copy = async () => {
    const text = buildPlainText(a, history, summary, green, perAnalysis, date, bilgePhase === "done" || bilgePhase === "idle" ? bilgeText || undefined : undefined);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!mounted) return null;

  return createPortal(
    <div
      className="print-overlay fixed inset-0 z-[2000] flex items-start justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proposal-title"
      onClick={onClose}
    >
      <article
        className="print-area relative my-6 w-full max-w-3xl rounded-2xl border border-emerald-500/30 bg-slate-950 p-6 shadow-[0_0_60px_-10px_rgba(16,185,129,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print absolute right-4 top-4 flex gap-2">
          <button
            onClick={copy}
            className="flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/20"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Kopyalandı" : "Panoya kopyala"}
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/20"
          >
            <Printer className="h-3.5 w-3.5" /> Yazdır / PDF
          </button>
          <button onClick={onClose} aria-label="Kapat" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <header className="pr-56">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
            <FileText className="h-3.5 w-3.5" /> COP31 İklim Uyum Fonu · Teklif Özeti
          </div>
          <h2 id="proposal-title" className="mt-1 text-2xl font-black text-white">
            {a.flag} {a.name} İklim Dayanıklılık Yatırım Programı
          </h2>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            Referans {referenceNo(a)} · {date} · Hazırlayan: SurHattı 2053 Zaman İkizi
          </div>
        </header>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { l: "2026 skoru", v: `${s0}/100`, c: scoreBand(s0).color },
            { l: "Talep edilen fon", v: `${f.budgetM} M$`, c: "#f5c451" },
            { l: "Beklenen 2053 skoru", v: `${sr}/100`, c: scoreBand(sr).color },
            { l: "Yatırım getirisi", v: `1$ = ${n(f.roi, 1)}$`, c: "#39ff88" },
          ].map((k) => (
            <div key={k.l} className="rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">{k.l}</div>
              <div className="font-mono text-lg font-black" style={{ color: k.c }}>
                {k.v}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-4 text-sm text-slate-300">
          <Section no={1} title="Yönetici Özeti">
            {bilgeStatus !== "not-configured" && (
              <BilgePanel
                status={bilgeStatus}
                phase={bilgePhase}
                text={bilgeText}
                error={bilgeError}
                elapsed={elapsed}
                onWrite={writeWithBilge}
                onStop={stopBilge}
              />
            )}
            <p className="leading-relaxed">
              {a.name} bugün <b className="text-white">{s0}/100</b> dayanıklılık skoruyla &quot;{scoreBand(s0).label}&quot; bandındadır. Önlem alınmazsa (SSP5-8.5) skor
              2053&apos;te <b className="text-red-300">{sc}</b> seviyesine düşer. Talep edilen <b className="text-white">{f.budgetM} milyon $</b>&apos;lık COP31 uyum paketi Net Sıfır
              yoluyla birlikte skoru <b className="text-emerald-300">{sr}</b>&apos;e taşır ve 2053&apos;e kadar <b className="text-white">{n(f.avoidedDamageM)} milyon $</b> afet
              hasarını önler.
            </p>
          </Section>

          <Section no={2} title="Mevcut Risk Profili (2026)">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(RISK_META) as (keyof typeof RISK_META)[]).map((k) => (
                <div key={k} className="rounded-lg border border-slate-700/70 px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">{RISK_META[k].label}</div>
                  <div className="font-mono font-bold" style={{ color: RISK_META[k].color }}>
                    {n(a.scenarios["2026"].risks[k].value)}/100
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">Veri: {a.sourceNote}</p>
          </Section>

          <Section no={3} title="600 Yıllık Trend Analizi (1453–2053)">
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Küçük Buzul Çağı dibi {summary.liaMin.year} yılında {signed(summary.liaMin.value)}°C (1850–1900 ortalamasına göre).
              </li>
              <li>
                1453&apos;ten bugüne {signed(summary.warmingSince1453)}°C; 1940&apos;tan bugüne {signed(summary.warmingSince1940)}°C ısınma (
                {summary.source === "era5" ? "ERA5 gözlemi" : "trend modeli"}). Ekstrem yağış endeksi {pct(summary.rainChangeSince1940)}.
              </li>
              <li>
                2053 projeksiyonu: SSP5-8.5 ile {signed(summary.crisis2053)}°C, Net Sıfır yolunda {signed(summary.plan2053)}°C.
              </li>
              {summary.pm25 && (
                <li>
                  Hava kirliliği (WHO GHO PM2.5, {summary.pm25.iso3 ?? "küresel kentsel"}): son ölçüm {n(summary.pm25.v2023, 1)} µg/m³ —
                  WHO kılavuzu 5 µg/m³&apos;ün {n(summary.pm25.v2023 / summary.pm25.guideline, 1)} katı. 2053: önlemsiz{" "}
                  {n(summary.pm25.crisis2053, 1)}, SurHattı + COP31 {n(summary.pm25.plan2053, 1)} µg/m³.
                </li>
              )}
            </ul>
            <p className="mt-1.5 text-xs italic text-slate-400">{history.profile}</p>
          </Section>

          <Section no={4} title="Bütçe Dağılımı (YZ ROI Optimizasyonu)">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="py-1">Bileşen</th>
                  <th className="py-1 text-right">Tutar</th>
                  <th className="py-1 text-right">Pay</th>
                </tr>
              </thead>
              <tbody>
                {f.allocations.map((x) => (
                  <tr key={x.actionId} className="border-t border-slate-800">
                    <td className="py-1.5">
                      <div className="font-semibold text-slate-100">{x.title}</div>
                      <div className="text-[10px] text-slate-500">{x.category}</div>
                    </td>
                    <td className="py-1.5 text-right font-mono">{n(x.amountM, 1)} M$</td>
                    <td className="py-1.5 text-right font-mono">%{n(x.share * 100)}</td>
                  </tr>
                ))}
                <tr className="border-t border-slate-600 font-bold text-white">
                  <td className="py-1.5">Toplam</td>
                  <td className="py-1.5 text-right font-mono">{f.budgetM} M$</td>
                  <td className="py-1.5 text-right font-mono">%100</td>
                </tr>
              </tbody>
            </table>
          </Section>

          <Section no={5} title="Öncelikli Mikro Bölgeler (Faz-1)">
            <ol className="space-y-2">
              {a.hotspots.map((h) => (
                <li key={h.id} className="rounded-lg border border-slate-700/70 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {h.rank}. {h.name}
                    </span>
                    <span className="font-mono text-xs text-amber-200">{n(h.budgetM, 1)} M$</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {RISK_META[h.risk].label} · öncelik {h.priority} · {h.area} · {h.exposed}
                  </div>
                  <div className="mt-0.5 text-xs">{h.intervention}</div>
                </li>
              ))}
            </ol>
          </Section>

          <Section no={6} title="Beklenen Etkiler (2053)">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-emerald-500/30 px-3 py-2">
                <div className="text-[10px] uppercase text-slate-400">Dayanıklılık skoru</div>
                <div className="font-mono font-bold text-white">
                  {sc} → {sr}
                </div>
                <div className="text-[10px] text-slate-500">
                  Yatırım +{f.investmentGain} · Net Sıfır +{a.plan.netZeroGain}
                </div>
              </div>
              <div className="rounded-lg border border-amber-500/30 px-3 py-2">
                <div className="text-[10px] uppercase text-slate-400">Önlenen hasar (2026–2053)</div>
                <div className="font-mono font-bold text-white">{n(f.avoidedDamageM)} M$</div>
                <div className="text-[10px] text-slate-500">ROI {n(f.roi, 1)}x</div>
              </div>
              <div className="rounded-lg border border-sky-500/30 px-3 py-2">
                <div className="text-[10px] uppercase text-slate-400">Yıllık su / karbon</div>
                <div className="font-mono font-bold text-white">{n(f.waterM3PerYear)} m³</div>
                <div className="text-[10px] text-slate-500">{n(f.co2TPerYear)} t CO₂</div>
              </div>
            </div>
          </Section>

          <Section no={7} title="SKH ve COP31 Uyumu">
            <ul className="space-y-1 text-xs">
              <li>
                <b className="text-amber-200">SKH 11:</b> 11.5 afet kayıplarının azaltılması · 11.6 kaynak verimliliği · 11.7 yeşil alan · 11.b entegre risk planı
              </li>
              <li>
                <b className="text-emerald-200">SKH 13:</b> 13.1 dirençlilik ve uyum kapasitesi · 13.2 politika entegrasyonu · 13.3 erken uyarı
              </li>
              <li>
                <b className="text-sky-200">COP31 Antalya YZ Taahhüdü:</b> düşük su ve enerji ayak izli, açıklanabilir yapay zekâ
              </li>
            </ul>
          </Section>

          <Section no={8} title="Yeşil YZ Metrikleri">
            <p className="text-xs">
              Bu analiz büyük bir LLM yerine hafif hibrit motorla üretildi: <b className="text-white">{n(perAnalysis.waterSavedMl, 1)} ml su</b> ve{" "}
              <b className="text-white">{n(perAnalysis.energySavedWh, 2)} Wh enerji</b> tasarrufu. Oturum toplamı: {n(green.analyses)} analiz,{" "}
              {n(green.waterSavedMl, 1)} ml su, {n(green.energySavedWh, 2)} Wh enerji.
            </p>
          </Section>

          <p className="border-t border-slate-700/60 pt-3 text-[10px] leading-snug text-slate-500">
            Varsayımlar: Fayda/maliyet oranları GCA &quot;Adapt Now&quot; (2019) aralıklarıyla uyumlu temsili değerlerdir; skor ve finansman formülleri SurHattı
            README&apos;sinde açıktır. Bu özet ön fizibilite niteliğindedir ve resmî mühendislik etüdünün yerini tutmaz.
          </p>
        </div>
      </article>
    </div>,
    document.body,
  );
}

function BilgePanel({
  status,
  phase,
  text,
  error,
  elapsed,
  onWrite,
  onStop,
}: {
  status: BilgeStatus;
  phase: BilgePhase;
  text: string;
  error: string;
  elapsed: number;
  onWrite: () => void;
  onStop: () => void;
}) {
  const writing = phase === "writing";
  const statusLabel: Record<BilgeStatus, string> = {
    checking: "kontrol ediliyor",
    ready: "hazır",
    loading: "model yükleniyor",
    offline: "çevrimdışı",
    "not-configured": "",
  };
  const dot = status === "ready" ? "bg-emerald-400" : status === "offline" ? "bg-red-400" : "bg-amber-400";

  return (
    <div className={`mb-3 ${text ? "" : "no-print"}`}>
      <div className="no-print flex flex-wrap items-center gap-2">
        {writing ? (
          <button
            onClick={onStop}
            className="flex items-center gap-1.5 rounded-lg border border-red-400/50 bg-red-400/10 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-400/20"
          >
            <Square className="h-3 w-3 fill-current" /> Durdur
          </button>
        ) : (
          <button
            onClick={onWrite}
            disabled={status !== "ready"}
            title={status === "offline" ? "Bilgisayarınızda python server.py çalışmıyor" : undefined}
            className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {status === "offline" ? "Bilge çevrimdışı" : text && phase !== "error" ? "Bilge ile yeniden yaz" : "Bilge ile Yönetici Özeti Yaz"}
          </button>
        )}
        <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          Bilge-9B (TÜBİTAK BİLGEM, yerel) · {statusLabel[status]}
        </span>
        {writing && (
          <span className="flex items-center gap-1 font-mono text-[11px] text-sky-200">
            <Loader2 className="h-3 w-3 animate-spin" />
            {text ? "yazıyor" : "düşünüyor"} · {elapsed} sn
          </span>
        )}
      </div>
      {writing && !text && (
        <p className="no-print mt-1.5 text-[11px] text-slate-500">
          Model kısmen CPU&apos;da çalıştığı için ilk kelimeler bir-iki dakika sürebilir; metin geldikçe burada belirecek.
        </p>
      )}
      {phase === "error" && <p className="no-print mt-1.5 text-xs text-red-300">{error}</p>}
      {text && (
        <div className="mt-2 rounded-xl border border-sky-400/40 bg-sky-400/5 px-4 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
            <Sparkles className="h-3 w-3" /> Bilge-9B yönetici özeti · yerelde üretildi
          </div>
          <div className="space-y-2 leading-relaxed text-slate-100" aria-live="polite">
            {text.split(/\n{2,}/).map((para, i, all) => (
              <p key={i}>
                {para}
                {writing && i === all.length - 1 && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-sky-300 align-middle" />}
              </p>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            {phase === "idle" ? "Yarıda durduruldu. " : ""}YZ taslağıdır; rakamları aşağıdaki motor çıktılarıyla karşılaştırarak kullanın.
          </p>
        </div>
      )}
    </div>
  );
}
