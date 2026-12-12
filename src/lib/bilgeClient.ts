"use client";

import { useEffect, useRef, useState } from "react";

/** Arayüzde görünen motor adı. */
export const BILGE_ENGINE_LABEL = "Motor: TÜBİTAK BİLGEM Bilge-9B (Yerel RTX 3050)";
/** Yerel RTX 3050 + CPU hibrit modda ilk belirteç/yanıt için azami bekleme. */
export const BILGE_TIMEOUT_MS = 90_000;

type Msg = { role: "system" | "user" | "assistant"; content: string };

const STORE_KEY = "surhatti:bilge:v1";
const MAX_STORED = 80;
const memory = new Map<string, string>();
let hydrated = false;

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, string>)) memory.set(k, v);
  } catch {
    /* bozuk önbellek: yok say */
  }
}

function persist() {
  try {
    const entries = [...memory.entries()].slice(-MAX_STORED);
    window.localStorage.setItem(STORE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* kota dolu / gizli pencere */
  }
}

export function readBilgeCache(key: string): string | null {
  hydrate();
  return memory.get(key) ?? null;
}

export function writeBilgeCache(key: string, text: string) {
  hydrate();
  memory.delete(key);
  memory.set(key, text);
  persist();
}

/** Şehir + bütçe (+ konum + soru) → önbellek anahtarı. */
export function bilgeKey(kind: string, a: { id: string; lat: number; lon: number; finance: { budgetM: number } }, extra = "") {
  const where = a.id === "custom" ? `${a.lat.toFixed(2)},${a.lon.toFixed(2)}` : a.id;
  return `${kind}|${where}|${Math.round(a.finance.budgetM)}${extra ? `|${extra.trim().toLowerCase()}` : ""}`;
}

export interface BilgeReply {
  text: string;
  cached: boolean;
  ms: number;
}

/** Tek seferlik Bilge-9B çağrısı; 90 sn aşımında ya da sunucu kapalıyken hata fırlatır. */
export async function askBilge(
  key: string,
  messages: Msg[],
  opts: { engine?: "gemini"; maxTokens?: number; temperature?: number; repetitionPenalty?: number; raw?: boolean; stop?: string[]; signal?: AbortSignal; clean?: (raw: string) => string } = {},
): Promise<BilgeReply> {
  const hit = readBilgeCache(key);
  if (hit) return { text: hit, cached: true, ms: 0 };

  const t0 = performance.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException("timeout", "TimeoutError")), BILGE_TIMEOUT_MS + 1500);
  const onAbort = () => ctrl.abort();
  opts.signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch("/api/bilge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages,
        max_tokens: opts.maxTokens ?? 360,
        temperature: opts.temperature ?? 0.4,
        repetition_penalty: opts.repetitionPenalty ?? 1.15,
        ...(opts.raw ? { raw: true } : {}),
        ...(opts.engine ? { engine: opts.engine } : {}),
        stop: opts.stop,
        timeout_ms: BILGE_TIMEOUT_MS,
        cache_key: key,
      }),
      signal: ctrl.signal,
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) throw new Error(body?.error ?? (opts.engine === "gemini" ? `Gemini isteği ${res.status} ile başarısız (sunucu yanıtı geçersiz; birkaç saniye sonra tekrar deneyin)` : `Bilge-9B ${res.status} döndürdü`));
    const text = (opts.clean ? opts.clean(String(body.content ?? "")) : String(body.content ?? "")).trim();
    if (!text) throw new Error("Bilge-9B boş yanıt döndürdü");
    writeBilgeCache(key, text);
    return { text, cached: Boolean(body.cached), ms: Math.round(performance.now() - t0) };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Akışlı (canlı yazan) Bilge-9B çağrısı. 90 sn sınırı TOPLAM süreye değil İLK BELİRTECE uygulanır:
 * yavaş GPU'da uzun yanıt, ilk kelime geldikten sonra kesilmez. Durdurma dizisi görülürse akış istemciden kesilir.
 */
export async function streamBilge(
  key: string,
  messages: Msg[],
  opts: {
    maxTokens?: number;
    temperature?: number;
    repetitionPenalty?: number;
    raw?: boolean;
    stop?: string[];
    signal?: AbortSignal;
    clean: (raw: string) => string;
    onText: (text: string) => void;
  },
): Promise<BilgeReply> {
  const hit = readBilgeCache(key);
  if (hit) {
    opts.onText(hit);
    return { text: hit, cached: true, ms: 0 };
  }
  const t0 = performance.now();
  const ctrl = new AbortController();
  let gotToken = false;
  let stoppedByUs = false;
  const first = setTimeout(() => !gotToken && ctrl.abort(new DOMException("first-token", "TimeoutError")), BILGE_TIMEOUT_MS);
  const hardCap = setTimeout(() => ctrl.abort(new DOMException("cap", "TimeoutError")), 180_000);
  const onAbort = () => ctrl.abort();
  opts.signal?.addEventListener("abort", onAbort);
  let raw = "";
  try {
    const res = await fetch("/api/bilge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages,
        max_tokens: opts.maxTokens ?? 200,
        temperature: opts.temperature ?? 0.5,
        repetition_penalty: opts.repetitionPenalty ?? 1.18,
        ...(opts.raw ? { raw: true } : {}),
        stop: opts.stop,
        stream: true,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? `Bilge-9B ${res.status} döndürdü`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const piece = decoder.decode(value, { stream: true });
        if (piece) gotToken = true;
        raw += piece;
        opts.onText(opts.clean(raw));
        // Baştaki boşluk durdurma dizisi sayılmaz (ör. cevap " \n" ile başlayabilir).
        const probe = raw.replace(/^\s+/, "");
        if (opts.stop?.some((st) => probe.includes(st))) {
          stoppedByUs = true;
          ctrl.abort(); // sunucu üretimi durdurur, GPU serbest kalır
          break;
        }
      }
    } catch (e) {
      if (!stoppedByUs) throw e;
    }
    const text = opts.clean(raw).trim();
    if (!text) throw new Error("Bilge-9B boş yanıt döndürdü");
    writeBilgeCache(key, text);
    return { text, cached: false, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    if (stoppedByUs) {
      const text = opts.clean(raw).trim();
      if (text) {
        writeBilgeCache(key, text);
        return { text, cached: false, ms: Math.round(performance.now() - t0) };
      }
    }
    if (e instanceof DOMException && e.name === "TimeoutError") {
      throw new Error(gotToken ? "Bilge-9B yanıtı tamamlayamadı (zaman aşımı)" : `Bilge-9B ${BILGE_TIMEOUT_MS / 1000} sn içinde yanıt başlatamadı (GPU yoğun ya da model hâlâ yükleniyor)`);
    }
    throw e;
  } finally {
    clearTimeout(first);
    clearTimeout(hardCap);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

// Sunucu kapalıyken/yavaşken tekrarlı çağrılarda 90 sn beklememek için kısa süreli devre kesici.
let autoBlockedUntil = 0;
/** Otomatik (arka plan) strateji üretimlerinin sayısı: GPU tek istek işler, soru bunların arkasında bekler. */
let backgroundJobs = 0;
export const bilgeBackgroundBusy = () => backgroundJobs > 0;

export type BilgeJobPhase = "idle" | "loading" | "done" | "fallback";
export interface BilgeJob {
  phase: BilgeJobPhase;
  text: string;
  cached: boolean;
  ms: number;
  reason: string;
}

const IDLE: BilgeJob = { phase: "idle", text: "", cached: false, ms: 0, reason: "" };

/**
 * Anahtar değiştikçe (şehir/bütçe) Bilge-9B'den otomatik üretim yapar.
 * Önbellekte varsa anında döner; sunucu yoksa/aşımda `fallback` fazına düşer (kural tabanlı metin gösterilir).
 */
export function useBilgeJob(opts: {
  key: string;
  enabled: boolean;
  build: () => Msg[];
  maxTokens?: number;
  stop?: string[];
  /** Ham metin → kullanılabilir metin; boş dönerse fallback sayılır. */
  clean?: (raw: string) => string;
  /** true: ağa HİÇ çıkılmaz; yalnızca önbellekteki Bilge yanıtı gösterilir (GPU'yu meşgul etmez). */
  manual?: boolean;
}): BilgeJob & { retry: () => void } {
  const [job, setJob] = useState<BilgeJob>(IDLE);
  const [nonce, setNonce] = useState(0);
  const buildRef = useRef(opts.build);
  buildRef.current = opts.build;
  const cleanRef = useRef(opts.clean);
  cleanRef.current = opts.clean;
  const { key, enabled, maxTokens, stop, manual } = opts;

  useEffect(() => {
    const cached = readBilgeCache(key);
    if (cached) {
      setJob({ phase: "done", text: cached, cached: true, ms: 0, reason: "" });
      return;
    }
    if (manual) {
      setJob(IDLE);
      return;
    }
    if (!enabled) {
      setJob({ ...IDLE, phase: "fallback", reason: "Demo Modu: Bilge-9B çağrılmadı" });
      return;
    }
    if (nonce === 0 && Date.now() < autoBlockedUntil) {
      setJob({ ...IDLE, phase: "fallback", reason: "Bilge-9B yanıt vermedi; kural tabanlı motor kullanılıyor" });
      return;
    }
    const ctrl = new AbortController();
    setJob({ ...IDLE, phase: "loading" });
    let counted = false;
    const finish = () => {
      if (counted) {
        counted = false;
        backgroundJobs = Math.max(0, backgroundJobs - 1);
      }
    };
    const wait = setTimeout(() => {
      counted = true;
      backgroundJobs += 1;
      askBilge(key, buildRef.current(), { maxTokens, stop, signal: ctrl.signal, clean: cleanRef.current })
        .then((r) => !ctrl.signal.aborted && setJob({ phase: "done", text: r.text, cached: r.cached, ms: r.ms, reason: "" }))
        .catch((e: unknown) => {
          if (ctrl.signal.aborted) return;
          autoBlockedUntil = Date.now() + 60_000;
          setJob({ ...IDLE, phase: "fallback", reason: e instanceof Error ? e.message : "Bilge-9B'ye ulaşılamadı" });
        })
        .finally(finish);
    }, 700); // bütçe kaydırıcısı / hızlı şehir geçişleri için debounce
    return () => {
      clearTimeout(wait);
      ctrl.abort();
      finish();
    };
  }, [key, enabled, maxTokens, stop, nonce, manual]);

  return {
    ...job,
    retry: () => {
      autoBlockedUntil = 0;
      setNonce((n) => n + 1);
    },
  };
}

/** Sunucuda isteğe bağlı Gemini anahtarı tanımlı mı? (anahtarın kendisi tarayıcıya gelmez) */
export async function fetchEngines(): Promise<{ gemini: boolean }> {
  try {
    const res = await fetch("/api/bilge", { cache: "no-store" });
    const body = await res.json();
    return { gemini: body?.gemini === true };
  } catch {
    return { gemini: false };
  }
}
