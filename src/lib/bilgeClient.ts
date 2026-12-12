"use client";

import { useEffect, useRef, useState } from "react";

/** Arayüzde görünen motor adı. */
export const BILGE_ENGINE_LABEL = "Motor: TÜBİTAK BİLGEM Bilge-9B (Yerel RTX 3050)";
export const BILGE_TIMEOUT_MS = 25_000;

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

/** Tek seferlik Bilge-9B çağrısı; 25 sn aşımında ya da sunucu kapalıyken hata fırlatır. */
export async function askBilge(
  key: string,
  messages: Msg[],
  opts: { maxTokens?: number; temperature?: number; repetitionPenalty?: number; raw?: boolean; stop?: string[]; signal?: AbortSignal; clean?: (raw: string) => string } = {},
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
        stop: opts.stop,
        timeout_ms: BILGE_TIMEOUT_MS,
        cache_key: key,
      }),
      signal: ctrl.signal,
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) throw new Error(body?.error ?? `Bilge-9B ${res.status} döndürdü`);
    const text = (opts.clean ? opts.clean(String(body.content ?? "")) : String(body.content ?? "")).trim();
    if (!text) throw new Error("Bilge-9B boş yanıt döndürdü");
    writeBilgeCache(key, text);
    return { text, cached: Boolean(body.cached), ms: Math.round(performance.now() - t0) };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

// Sunucu kapalıyken/yavaşken her şehir tıklamasında 25 sn beklememek için kısa süreli devre kesici.
let autoBlockedUntil = 0;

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
}): BilgeJob & { retry: () => void } {
  const [job, setJob] = useState<BilgeJob>(IDLE);
  const [nonce, setNonce] = useState(0);
  const buildRef = useRef(opts.build);
  buildRef.current = opts.build;
  const cleanRef = useRef(opts.clean);
  cleanRef.current = opts.clean;
  const { key, enabled, maxTokens, stop } = opts;

  useEffect(() => {
    const cached = readBilgeCache(key);
    if (cached) {
      setJob({ phase: "done", text: cached, cached: true, ms: 0, reason: "" });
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
    const wait = setTimeout(() => {
      askBilge(key, buildRef.current(), { maxTokens, stop, signal: ctrl.signal, clean: cleanRef.current })
        .then((r) => !ctrl.signal.aborted && setJob({ phase: "done", text: r.text, cached: r.cached, ms: r.ms, reason: "" }))
        .catch((e: unknown) => {
          if (ctrl.signal.aborted) return;
          autoBlockedUntil = Date.now() + 60_000;
          setJob({ ...IDLE, phase: "fallback", reason: e instanceof Error ? e.message : "Bilge-9B'ye ulaşılamadı" });
        });
    }, 700); // bütçe kaydırıcısı / hızlı şehir geçişleri için debounce
    return () => {
      clearTimeout(wait);
      ctrl.abort();
    };
  }, [key, enabled, maxTokens, stop, nonce]);

  return {
    ...job,
    retry: () => {
      autoBlockedUntil = 0;
      setNonce((n) => n + 1);
    },
  };
}
