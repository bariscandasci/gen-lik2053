"use client";

import { Bot, ChevronDown, Cpu, Loader2, MessageCircleQuestion, Send, Zap } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACTION_QUICK_QUESTIONS, BILGE_STOP, QA_REPETITION_PENALTY, QA_STOP, QUICK_QUESTIONS, buildActionChatMessages, buildActionQaPrompt, buildChatMessages, buildQaPrompt, buildStrategyPrompt, cleanAnswer, parseStrategy, tidyModelText } from "@/lib/bilgePrompt";
import type { ActionAskContext, StrategyParts } from "@/lib/bilgePrompt";
import { BILGE_ENGINE_LABEL, askBilge, bilgeBackgroundBusy, bilgeKey, fetchEngines, readBilgeCache, streamBilge, useBilgeJob } from "@/lib/bilgeClient";
import { RISK_META } from "@/lib/climateEngine";
import type { CityAnalysis, CityHistory } from "@/lib/types";

const n = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });

export function BilgeBadge({ className = "", label = BILGE_ENGINE_LABEL, title }: { className?: string; label?: string; title?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-400/10 px-2 py-0.5 text-[10px] font-bold text-sky-200 ${className}`}
      title={title ?? "Tüm YZ önerileri yerel GPU'daki Bilge-9B modelinden gelir; sunucu kapalıysa kural tabanlı motor devreye girer"}
    >
      <Cpu className="h-3 w-3" /> {label}
    </span>
  );
}

/** "Bilge-9B yerel GPU üzerinde analiz üretiyor..." animasyonu (geçen süreyle). */
export function BilgeThinking({ label = "Bilge-9B yerel GPU üzerinde analiz üretiyor..." }: { label?: string }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" className="relative overflow-hidden rounded-lg border border-sky-400/30 bg-sky-950/30 px-3 py-2.5 text-[11px] text-sky-200">
      <div className="absolute inset-x-0 top-0 h-px animate-pulse bg-gradient-to-r from-transparent via-sky-300 to-transparent" />
      <div className="flex items-center gap-2">
        <span className="flex gap-0.5">
          {[0, 150, 300].map((d) => (
            <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300" style={{ animationDelay: `${d}ms` }} />
          ))}
        </span>
        <span className="font-semibold">{label}</span>
        <span className="ml-auto font-mono text-[10px] text-sky-300/70">{sec} sn</span>
      </div>
    </div>
  );
}

export interface StrategyView {
  phase: "idle" | "loading" | "done" | "fallback";
  parts: StrategyParts;
  cached: boolean;
  ms: number;
  reason: string;
  retry: () => void;
}

/** Seçili şehir + bütçe için Bilge-9B stratejisi (Tarihsel İlham, YZ Savunma Planı, mikro-bölge gerekçesi). */
export function useBilgeStrategy(analysis: CityAnalysis, history: CityHistory, enabled: boolean): StrategyView {
  const key = bilgeKey("strategy", analysis);
  const job = useBilgeJob({
    key,
    enabled,
    // Şehir seçimi GPU'yu meşgul etmez: Bilge yalnızca danışman ve teklif özetinde çalışır.
    manual: true,
    build: () => buildStrategyPrompt(analysis, history),
    maxTokens: 420,
    stop: BILGE_STOP,
    // Temiz JSON olarak önbelleğe alınır; en az 2 bölüm ayrıştırılamazsa yanıt kullanılmaz (fallback).
    clean: (raw) => {
      const p = parseStrategy(raw);
      return Object.keys(p).length >= 2 ? JSON.stringify(p) : "";
    },
  });
  const parts = useMemo<StrategyParts>(() => {
    if (job.phase !== "done") return {};
    try {
      return JSON.parse(job.text) as StrategyParts;
    } catch {
      return {};
    }
  }, [job.phase, job.text]);
  const phase = job.phase === "done" && !Object.keys(parts).length ? "fallback" : job.phase;
  return { phase, parts, cached: job.cached, ms: job.ms, reason: job.reason, retry: job.retry };
}

export function BilgeStatusLine({ view }: { view: StrategyView }) {
  if (view.phase === "loading") return <BilgeThinking />;
  if (view.phase === "done")
    return (
      <div className="flex items-center gap-1.5 text-[10px] text-sky-300/80">
        <Zap className="h-3 w-3" /> Bilge-9B yanıtı · {view.cached ? "önbellekten (anında)" : `${(view.ms / 1000).toFixed(1)} sn`}
      </div>
    );
  if (view.phase === "fallback")
    return (
      <div className="flex items-center gap-1.5 text-[10px] text-amber-300/80">
        Kural tabanlı yedek motor · {view.reason || "Bilge-9B kullanılamadı"}
        <button onClick={view.retry} className="underline hover:text-amber-200">
          Yeniden dene
        </button>
      </div>
    );
  return <div className="text-[10px] text-slate-500">Hızlı kural tabanlı motor · Bilge-9B yalnızca Strateji Danışmanı ve Teklif Özeti&apos;nde çalışır</div>;
}

// ───────────────────────── Canlı Strateji Danışmanı ─────────────────────────

/** Yalnızca 3 hazır soru için kural tabanlı yedek yanıt; serbest sorulara uydurma yanıt verilmez. */
function ruleAnswer(a: CityAnalysis, q: string): string | null {
  const f = a.finance;
  const now = a.scenarios["2026"];
  const crisis = a.scenarios["2053-crisis"].score;
  const res = a.scenarios["2053-resilient"].score;
  const top = (Object.keys(RISK_META) as (keyof typeof RISK_META)[])
    .map((k) => ({ k, v: now.risks[k].value }))
    .sort((x, y) => y.v - x.v)[0];
  const actions = [...a.plan.actions].filter((x) => x.amountM > 0).sort((x, y) => y.amountM - x.amountM).slice(0, 3);
  const idx = QUICK_QUESTIONS.indexOf(q);
  if (idx === 0)
    return `${a.name} için ${f.budgetM} M$ bütçeyle ilk 12 ayda öncelik sırası: ${actions.map((x) => `${x.title} (${n(x.amountM, 1)} M$, +${x.scoreGain} puan)`).join("; ")}. Faz-1 mikro bölgeler: ${a.hotspots.slice(0, 3).map((h) => h.name).join(", ")}.`;
  if (idx === 1)
    return `${a.name} için en yüksek risk ${RISK_META[top.k].label} (${n(top.v)}/100). Önlem alınmazsa 2053 skoru ${crisis}/100'e düşer; plan ve Net Sıfır ile ${res}/100 olur.`;
  if (idx === 2)
    return `1) Her 1 $ yatırım ${n(f.roi, 1)} $ koruma sağlar; 2) 2026–2053 arasında ${n(f.avoidedDamageM)} M$ afet hasarı önlenir; 3) Skor ${crisis}'den ${res}'e çıkar ve yıllık ${n(f.waterM3PerYear)} m³ su tutulur.`;
  return null;
}

interface QA {
  id: number;
  city: string;
  q: string;
  a: string;
  source: "bilge" | "gemini" | "fallback" | "error";
  cached: boolean;
  ms: number;
  /** Bilge'nin neden yanıt vermediği (fallback/error). */
  reason?: string;
}

export function BilgeAdvisor({
  analysis,
  history,
  offline,
  questions = QUICK_QUESTIONS,
  bare = false,
}: {
  analysis: CityAnalysis;
  history: CityHistory;
  offline: boolean;
  /** Hızlı soru önerileri; varsayılan 3 hazır strateji sorusu (kural tabanlı yedek yalnızca bunlar için vardır). */
  questions?: readonly string[];
  /** Çekmece içinde kart çerçevesi olmadan göster. */
  bare?: boolean;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<QA[]>([]);
  const seq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);
  /** Sunucuda GEMINI_API_KEY tanımlıysa danışman önce hızlı Gemini'yi dener; olmazsa yerel Bilge-9B'ye düşer. */
  const [gemini, setGemini] = useState(false);
  useEffect(() => {
    void fetchEngines().then((e) => setGemini(e.gemini));
  }, []);

  const [live, setLive] = useState<{ q: string; text: string; queued?: boolean } | null>(null);

  const ask = async (question: string) => {
    const q = question.trim().slice(0, 400);
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    setLive({ q, text: "", queued: bilgeBackgroundBusy() });
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const id = ++seq.current;
    const city = analysis.name;
    const key = bilgeKey("qa2", analysis, q);
    const gKey = bilgeKey("qa-gemini", analysis, q);
    let item: QA;
    let geminiNote = "";
    try {
      if (gemini && (!offline || readBilgeCache(gKey))) {
        try {
          const g = await askBilge(gKey, buildChatMessages(analysis, q), {
            engine: "gemini",
            maxTokens: 120,
            temperature: 0.5,
            signal: ctrl.signal,
            clean: tidyModelText,
          });
          item = { id, city, q, a: g.text, source: "gemini", cached: g.cached, ms: g.ms };
          setItems((prev) => [item, ...prev].slice(0, 6));
          return;
        } catch (ge) {
          if (ctrl.signal.aborted) return;
          geminiNote = ge instanceof Error ? `Gemini: ${ge.message} → ` : "Gemini kullanılamadı → ";
        }
      }
      // Demo Modu: yalnızca önbellekteki yanıt kullanılır, ağ çağrısı yapılmaz.
      if (offline && !readBilgeCache(key)) throw new Error("Demo Modu açık: Bilge-9B çağrılmadı");
      const r = await streamBilge(key, buildQaPrompt(analysis, history, q), {
        maxTokens: 120,
        temperature: 0.5,
        stop: QA_STOP,
        repetitionPenalty: QA_REPETITION_PENALTY,
        raw: true,
        signal: ctrl.signal,
        clean: (raw) => cleanAnswer(raw, q),
        onText: (text) => setLive({ q, text }),
      });
      item = { id, city, q, a: r.text, source: "bilge", cached: r.cached, ms: r.ms };
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const reason = geminiNote + (e instanceof Error ? e.message : "Bilge-9B'ye ulaşılamadı");
      const rule = ruleAnswer(analysis, q);
      item = rule
        ? { id, city, q, a: rule, source: "fallback", cached: false, ms: 0, reason }
        : { id, city, q, a: "Bilge-9B bu soruya yanıt üretemedi; serbest sorular için yedek motor yoktur. Aşağıdaki nedeni kontrol edip tekrar deneyin.", source: "error", cached: false, ms: 0, reason };
    } finally {
      setBusy(false);
      setLive(null);
    }
    setItems((prev) => [item, ...prev].slice(0, 6));
  };

  return (
    <section className={bare ? "p-1" : "panel p-4"} aria-label="TÜBİTAK BİLGEM AI Canlı Strateji Danışmanı">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="panel-title">
          <Bot className="h-4 w-4" /> TÜBİTAK BİLGEM AI — Canlı Strateji Danışmanı
        </h2>
        {gemini ? (
          <BilgeBadge label="Motor: Google Gemini (bulut) · yedek: Bilge-9B (yerel)" title="Hızlı yanıt için Gemini kullanılır; ulaşılamazsa yerel Bilge-9B devreye girer" />
        ) : (
          <BilgeBadge />
        )}
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        {analysis.name} · {analysis.finance.budgetM} M$ bağlamında veya genel konularda istediğin her soruyu sor; yanıtı {gemini ? "Google Gemini (yedek: yerel Bilge-9B)" : "yerel Bilge-9B"} üretir.
      </p>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {questions.map((q) => (
          <button
            key={q}
            disabled={busy}
            onClick={() => void ask(q)}
            className="rounded-lg border border-sky-400/30 bg-sky-400/5 px-2 py-1 text-left text-[11px] text-sky-100 transition hover:bg-sky-400/15 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        className="mt-2.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={400}
          placeholder="Özel strateji sorunu yaz…"
          aria-label="Strateji sorusu"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="flex items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-400/20 disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Sor
        </button>
      </form>

      <div className="mt-3 space-y-2.5">
        {busy && !live?.text && <BilgeThinking label={live?.queued ? "GPU başka bir Bilge analizini bitiriyor; sorun sıraya alındı..." : undefined} />}
        {busy && live?.text && (
          <article className="rounded-lg border border-sky-400/40 bg-slate-900/50 p-3">
            <div className="text-[11px] font-semibold text-amber-200">{live.q}</div>
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-200">
              {live.text}
              <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-sky-300 align-middle" />
            </p>
            <div className="mt-1.5 text-[10px] text-sky-300/80">Bilge-9B yazıyor…</div>
          </article>
        )}
        {items.map((it) => (
          <article key={it.id} className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3">
            <div className="text-[11px] font-semibold text-amber-200">
              {it.city} · {it.q}
            </div>
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-200">{it.a}</p>
            <div className={`mt-1.5 text-[10px] ${it.source === "bilge" || it.source === "gemini" ? "text-sky-300/80" : "text-amber-300/80"}`}>
              {it.source === "bilge" || it.source === "gemini"
                ? `${it.source === "gemini" ? "Google Gemini" : "Bilge-9B"} · ${it.cached ? "önbellekten (anında)" : `${(it.ms / 1000).toFixed(1)} sn`}`
                : `${it.source === "fallback" ? "Kural tabanlı yedek motor" : "Yanıt yok"} · ${it.reason ?? "Bilge-9B kullanılamadı"}`}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/**
 * Eylem kartının altındaki katlanabilir soru-cevap kutusu. Yanıt yalnızca kullanıcı sorunca üretilir (otomatik çağrı yok).
 * Gemini tanımlıysa önce o, değilse/başarısızsa yerel Bilge-9B; Demo Modu'nda yalnızca önbellek.
 */
export function ActionAsk({ analysis, ctx, offline }: { analysis: CityAnalysis; ctx: ActionAskContext; offline: boolean }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState("");
  const [items, setItems] = useState<{ id: number; q: string; a: string; src: string; err?: boolean }[]>([]);
  const [gemini, setGemini] = useState(false);
  const seq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    if (open) void fetchEngines().then((e) => setGemini(e.gemini));
  }, [open]);

  const ask = async (question: string) => {
    const q = question.trim().slice(0, 300);
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    setLive("");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const id = ++seq.current;
    const extra = `${ctx.title}|${ctx.amountM}|${q}`;
    const gKey = bilgeKey("act-gemini", analysis, extra);
    const bKey = bilgeKey("act-bilge", analysis, extra);
    let notes = "";
    try {
      if (gemini && (!offline || readBilgeCache(gKey))) {
        try {
          const g = await askBilge(gKey, buildActionChatMessages(analysis, ctx, q), { engine: "gemini", maxTokens: 240, temperature: 0.4, signal: ctrl.signal, clean: tidyModelText });
          setItems((p) => [{ id, q, a: g.text, src: `Google Gemini · ${g.cached ? "önbellekten" : (g.ms / 1000).toFixed(1) + " sn"}` }, ...p].slice(0, 4));
          return;
        } catch (ge) {
          if (ctrl.signal.aborted) return;
          notes = ge instanceof Error ? `Gemini: ${ge.message} → ` : "";
        }
      }
      if (offline && !readBilgeCache(bKey)) throw new Error("Demo Modu açık: yapay zekâ çağrılmadı");
      const r = await streamBilge(bKey, buildActionQaPrompt(analysis, ctx, q), {
        maxTokens: 160,
        temperature: 0.5,
        stop: QA_STOP,
        repetitionPenalty: QA_REPETITION_PENALTY,
        raw: true,
        signal: ctrl.signal,
        clean: (raw) => cleanAnswer(raw, q),
        onText: setLive,
      });
      setItems((p) => [{ id, q, a: r.text, src: `Bilge-9B · ${r.cached ? "önbellekten" : (r.ms / 1000).toFixed(1) + " sn"}` }, ...p].slice(0, 4));
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setItems((p) => [{ id, q, a: "Yanıt üretilemedi.", src: notes + (e instanceof Error ? e.message : "Bilge-9B'ye ulaşılamadı"), err: true }, ...p].slice(0, 4));
    } finally {
      setBusy(false);
      setLive("");
    }
  };

  return (
    <div className="mt-2 rounded-lg border border-sky-400/25 bg-sky-400/5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-[11px] font-semibold text-sky-200 hover:text-sky-100"
      >
        <MessageCircleQuestion className="h-3.5 w-3.5" /> Bu eylem hakkında yapay zekâya sor
        <ChevronDown className={`ml-auto h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-sky-400/20 px-2.5 pb-2.5 pt-2">
          <p className="text-[10px] text-slate-400">
            Yanıt bu eylemin verisine (maliyet, bütçe payı, gerekçe, keşif dökümü) dayanır; yalnızca sorduğunda üretilir. Rakamları kaynaklarla doğrulayın.
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ACTION_QUICK_QUESTIONS.map((q) => (
              <button key={q} disabled={busy} onClick={() => void ask(q)} className="rounded-md border border-sky-400/30 px-1.5 py-0.5 text-left text-[10px] text-sky-100 hover:bg-sky-400/15 disabled:opacity-50">
                {q}
              </button>
            ))}
          </div>
          <form
            className="mt-1.5 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={300}
              placeholder="Bu eylemle ilgili sorunu yaz…"
              aria-label={`${ctx.title} hakkında soru`}
              className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="flex items-center gap-1 rounded-md border border-sky-400/50 bg-sky-400/10 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-400/20 disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />} Sor
            </button>
          </form>
          <div className="mt-2 space-y-1.5">
            {busy && <p className="text-[11px] text-slate-300">{live ? live : <span className="text-slate-500">Yanıt hazırlanıyor…</span>}</p>}
            {items.map((it) => (
              <article key={it.id} className="rounded-md border border-slate-700/60 bg-slate-900/50 p-2">
                <div className="text-[10px] font-semibold text-amber-200">{it.q}</div>
                <p className="mt-0.5 whitespace-pre-line text-[11px] leading-relaxed text-slate-200">{it.a}</p>
                <div className={`mt-1 text-[9px] ${it.err ? "text-amber-300/80" : "text-sky-300/80"}`}>{it.src}</div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
