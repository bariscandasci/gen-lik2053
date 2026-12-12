import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Role = "system" | "user" | "assistant";
interface ChatMessage {
  role: Role;
  content: string;
}

const ROLES: Role[] = ["system", "user", "assistant"];
const MAX_MESSAGES = 40;
const MAX_CHARS = 16000;
// Bilge-9B, RTX 3050'de kısmen CPU'ya taşındığı için uzun yanıtlar dakikalar sürebilir.
const DEFAULT_TIMEOUT_MS = 90_000;
// RTX 3050 + CPU hibrit modda kısa yanıtlar: üretim uzunluğu 120 belirteçle sınırlıdır.
const MAX_NEW_TOKENS = 120;
const MAX_TIMEOUT_MS = 180_000;
// Sunum güvenliği: aynı istem (şehir + bütçe + soru) için yanıtlar sunucu belleğinde tutulur.
const CACHE_MAX = 300;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const serverCache = new Map<string, { at: number; value: Record<string, unknown> }>();

function cacheGet(key: string) {
  const hit = serverCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    serverCache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key: string, value: Record<string, unknown>) {
  if (serverCache.size >= CACHE_MAX) serverCache.delete(serverCache.keys().next().value as string);
  serverCache.set(key, { at: Date.now(), value });
}
// Akışta toplam süre sınırı yok; yalnızca sunucunun yanıt başlıklarını göndermesi beklenir.
const STREAM_CONNECT_MS = 90_000;

function config() {
  // Varsayılan: yerel Bilge-9B sunucusu (RTX 3050).
  const url = process.env.BILGEM_AI_API_URL || "http://127.0.0.1:8000/v1/chat/completions";
  return { url, key: process.env.BILGEM_AI_API_KEY ?? "local-bilge-9b", model: process.env.BILGEM_AI_MODEL ?? "bilge-9b" };
}

function healthUrl(apiUrl: string) {
  const u = new URL(apiUrl);
  return `${u.origin}/health`;
}

function parseMessages(input: unknown): ChatMessage[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_MESSAGES) return null;
  let total = 0;
  const out: ChatMessage[] = [];
  for (const m of input) {
    if (!m || typeof m !== "object") return null;
    const { role, content } = m as Record<string, unknown>;
    if (!ROLES.includes(role as Role) || typeof content !== "string") return null;
    total += content.length;
    out.push({ role: role as Role, content });
  }
  return total <= MAX_CHARS ? out : null;
}

const clampNum = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

const GEMINI_BASE = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta";
// GEMINI_MODEL tanımlıysa o kullanılır; yoksa varsayılan denenir, 404 (model yok/kaldırıldı) olursa ListModels ile güncel bir Flash modeli seçilir.
let geminiModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
let geminiModelResolved = false;
const GEMINI_TIMEOUT_MS = 10_000; // model başına; takılan modelde hızlıca yedeğe geçilir
const GEMINI_MAX_TOKENS = 400;
const GEMINI_HEDGE_MS = 4_000;
const noThinkingOff = new Set<string>();
const geminiKey = () => process.env.GEMINI_API_KEY || "";

/** Yerel Bilge-9B sunucusunun durumu (+ isteğe bağlı Gemini motorunun tanımlı olup olmadığı; anahtar asla döndürülmez). */
export async function GET(req: Request) {
  const gemini = Boolean(geminiKey());
  if (new URL(req.url).searchParams.get("probe") === "gemini") return probeGemini();
  const cfg = config();
  if (!cfg) return NextResponse.json({ configured: false, status: "not-configured", gemini });
  try {
    const res = await fetch(healthUrl(cfg.url), { cache: "no-store", signal: AbortSignal.timeout(3000) });
    const body = await res.json();
    return NextResponse.json({ configured: true, model: cfg.model, ...body, gemini });
  } catch {
    return NextResponse.json({ configured: true, model: cfg.model, status: "offline", gemini }, { status: 503 });
  }
}

const modelUrl = (model: string) => `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`;

/** Anahtarın erişebildiği modeller arasından, generateContent destekleyen en yeni kararlı Flash modelini seçer. */
let geminiCandidates: string[] = [];
async function discoverGeminiModels(key: string): Promise<string[]> {
  try {
    const res = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    const data = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(data?.models)) return [];
    const candidates = (data.models as { name?: string; supportedGenerationMethods?: string[] }[])
      .filter((m) => m.name && m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => (m.name as string).replace(/^models\//, ""))
      .filter((n) => /flash/i.test(n) && !/(image|tts|live|audio|embedding|exp|preview|thinking|robotics|computer)/i.test(n));
    const version = (n: string) => Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
    const rank = (n: string) => version(n) * 10 - (/lite/i.test(n) ? 1 : 0);
    candidates.sort((a, b) => rank(b) - rank(a));
    return candidates;
  } catch {
    return [];
  }
}

/** Tanı: erişilebilir Gemini modellerinin gerçek yanıt süresini ölçer (anahtar döndürülmez). Kullanım: GET /api/bilge?probe=gemini */
async function probeGemini() {
  const key = geminiKey();
  if (!key) return NextResponse.json({ error: "GEMINI_API_KEY tanımlı değil" }, { status: 503 });
  const models = await discoverGeminiModels(key);
  const out: { model: string; status: number | string; ms: number; thoughtTokens?: number }[] = [];
  for (const m of models.slice(0, 6)) {
    const t0 = Date.now();
    try {
      const r = await fetch(modelUrl(m), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Merhaba de." }] }], generationConfig: { maxOutputTokens: 20 } }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      const d = await r.json().catch(() => null);
      out.push({ model: m, status: r.status, ms: Date.now() - t0, thoughtTokens: d?.usageMetadata?.thoughtsTokenCount });
    } catch {
      out.push({ model: m, status: "zaman aşımı/ağ", ms: Date.now() - t0 });
    }
  }
  return NextResponse.json({ current: geminiModel, results: out });
}

/** Google Gemini (ücretsiz AI Studio API) ile hızlı yanıt. Anahtar yalnızca sunucuda, `x-goog-api-key` başlığında. */
async function geminiCompletion(messages: ChatMessage[], payload: Record<string, unknown>) {
  const key = geminiKey();
  if (!key) return NextResponse.json({ error: "GEMINI_API_KEY tanımlı değil (.env.local)" }, { status: 503 });

  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const cacheKey = typeof payload.cache_key === "string" && payload.cache_key ? `gemini|${payload.cache_key}` : null;
  const cached = cacheKey ? cacheGet(cacheKey) : null;
  if (cached) return NextResponse.json({ ...cached, cached: true });

  const generationConfig = {
    maxOutputTokens: Math.round(clampNum(payload.max_tokens, 1, GEMINI_MAX_TOKENS, 300)),
    temperature: clampNum(payload.temperature, 0, 1.5, 0.5),
  };
  const t0 = Date.now();
  const call = (model: string, thinkingOff: boolean) =>
    fetch(modelUrl(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        // Kısa yanıt için "düşünme" belirteçleri kapatılır (desteklemeyen modellerde 400 dönerse o çağrı bunsuz tekrarlanır).
        generationConfig: thinkingOff ? { ...generationConfig, thinkingConfig: { thinkingBudget: 0 } } : generationConfig,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });

  try {
    let res: Response | null = null;
    // Birincil model HEDGE_MS içinde yanıt vermezse yedek model paralel başlatılır; ilk başarılı yanıt kullanılır.
    const attempt = async (m: string): Promise<Response | null> => {
      try {
        let r = await call(m, !noThinkingOff.has(m));
        if (r.status === 400 && !noThinkingOff.has(m)) {
          noThinkingOff.add(m); // bu model thinkingBudget:0'ı kabul etmiyor; bir daha deneme
          r = await call(m, false);
        }
        return r;
      } catch {
        return null;
      }
    };
    const primary = attempt(geminiModel);
    const first = await Promise.race([primary, new Promise<"hedge">((r) => setTimeout(() => r("hedge"), GEMINI_HEDGE_MS))]);
    if (first !== "hedge") {
      res = first;
    } else {
      if (!geminiCandidates.length) geminiCandidates = await discoverGeminiModels(key);
      const alt = geminiCandidates.find((m) => m !== geminiModel);
      if (!alt) {
        res = await primary;
      } else {
        const runs = [
          primary.then((r) => ({ r, m: geminiModel })),
          attempt(alt).then((r) => ({ r, m: alt })),
        ];
        try {
          const w = await Promise.any(
            runs.map((p) =>
              p.then((x) => {
                if (!x.r?.ok) throw x;
                return x;
              }),
            ),
          );
          if (w.m !== geminiModel) console.warn(`[bilge] Gemini ${geminiModel} ${GEMINI_HEDGE_MS / 1000} sn içinde yanıt vermedi; ${w.m} kullanıldı`);
          res = w.r;
          geminiModel = w.m;
        } catch {
          res = (await Promise.all(runs)).find((x) => x.r)?.r ?? null;
        }
      }
    }
    if (res && res.status === 404 && !geminiModelResolved) {
      geminiModelResolved = true; // yalnızca bir kez keşfet
      geminiCandidates = await discoverGeminiModels(key);
      const found = geminiCandidates[0];
      if (found && found !== geminiModel) {
        console.warn(`[bilge] Gemini modeli bulunamadı (${geminiModel}); ${found} kullanılacak`);
        geminiModel = found;
        res = await call(geminiModel, true);
        if (res.status === 400) res = await call(geminiModel, false);
      }
    }
    // Model geçici olarak yoğun/kotada/yanıtsız (503/429/500/zaman aşımı) ise listedeki diğer Flash modellerini sırayla dene.
    if (!res || [429, 500, 503].includes(res.status)) {
      if (!geminiCandidates.length) geminiCandidates = await discoverGeminiModels(key);
      const failed = res ? String(res.status) : "zaman aşımı";
      for (const alt of geminiCandidates.filter((m) => m !== geminiModel).slice(0, 3)) {
        try {
          let r2 = await call(alt, true);
          if (r2.status === 400) r2 = await call(alt, false);
          if (r2.ok) {
            console.warn(`[bilge] Gemini ${failed} (${geminiModel}); geçici olarak ${alt} kullanıldı`);
            res = r2;
            geminiModel = alt;
            break;
          }
        } catch {
          /* sıradaki modeli dene */
        }
      }
      if (!res) throw Object.assign(new Error("timeout"), { name: "TimeoutError" });
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      const detail: string = String(data?.error?.message ?? "").slice(0, 160);
      console.error(`[bilge] Gemini ${res.status} (${geminiModel}): ${detail}`);
      const msg =
        res.status === 429
          ? "Gemini ücretsiz kotası doldu (biraz bekleyin)"
          : res.status === 400 || res.status === 401 || res.status === 403
            ? "Gemini anahtarı geçersiz ya da bu API için izinli değil"
            : `Gemini ${res.status} döndürdü`;
      return NextResponse.json({ error: detail ? `${msg} — ${detail}` : msg }, { status: 502 });
    }
    console.log(`[bilge] Gemini ${geminiModel} ${Date.now() - t0} ms, çıktı ${data.usageMetadata?.candidatesTokenCount ?? "?"} belirteç, düşünme ${data.usageMetadata?.thoughtsTokenCount ?? 0}`);
    const parts: { text?: string }[] = data.candidates?.[0]?.content?.parts ?? [];
    const content = parts.map((p) => p.text ?? "").join("").trim();
    if (!content) return NextResponse.json({ error: "Gemini boş yanıt döndürdü (içerik filtresi olabilir)" }, { status: 502 });
    const result = { model: geminiModel, engine: "gemini", content, finishReason: data.candidates?.[0]?.finishReason ?? null, usage: data.usageMetadata ?? null };
    if (cacheKey) cacheSet(cacheKey, result);
    return NextResponse.json({ ...result, cached: false });
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json({ error: timeout ? "Gemini yanıtı zaman aşımına uğradı" : "Gemini'ye ulaşılamadı" }, { status: timeout ? 504 : 503 });
  }
}

/** OpenAI uyumlu sohbet isteğini anahtarı tarayıcıya göstermeden yerel Bilge-9B'ye iletir (90 sn zaman aşımı, 120 belirteç sınırı, sunucu önbelleği). */
export async function POST(req: Request) {
  const cfg = config();

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON" }, { status: 400 });
  }
  const messages = parseMessages(payload.messages);
  if (!messages) {
    return NextResponse.json({ error: `messages: 1–${MAX_MESSAGES} mesaj, rol system/user/assistant, toplam en fazla ${MAX_CHARS} karakter` }, { status: 400 });
  }

  if (payload.engine === "gemini") return geminiCompletion(messages, payload);
  if (!cfg) return NextResponse.json({ error: "BILGEM_AI_API_URL tanımlı değil (.env.local)" }, { status: 503 });

  const stop = Array.isArray(payload.stop) ? payload.stop.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 8) : undefined;
  // raw: few-shot tamamlama istemi; sunucu rol etiketi (### Kullanıcı:) eklemeden metni olduğu gibi devam ettirir.
  const raw = payload.raw === true;
  const upstreamBody = {
    model: cfg.model,
    messages,
    ...(stop?.length ? { stop } : {}),
    ...(raw ? { raw: true } : {}),
    max_tokens: Math.round(clampNum(payload.max_tokens, 1, MAX_NEW_TOKENS, MAX_NEW_TOKENS)),
    temperature: clampNum(payload.temperature, 0, 1.5, 0.6),
    ...(typeof payload.repetition_penalty === "number" ? { repetition_penalty: clampNum(payload.repetition_penalty, 1, 2, 1.18) } : {}),
  };
  const headers = { "Content-Type": "application/json", ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) };

  const timeoutMs = Math.round(clampNum(payload.timeout_ms, 1000, MAX_TIMEOUT_MS, DEFAULT_TIMEOUT_MS));
  const cacheKey = typeof payload.cache_key === "string" && payload.cache_key ? `${payload.cache_key}|${JSON.stringify(upstreamBody)}` : null;

  if (payload.stream === true) return streamCompletion(req, cfg.url, headers, upstreamBody);

  const cached = cacheKey ? cacheGet(cacheKey) : null;
  if (cached) return NextResponse.json({ ...cached, cached: true });

  try {
    const res = await fetch(cfg.url, {
      method: "POST",
      headers,
      body: JSON.stringify(upstreamBody),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      return NextResponse.json({ error: data?.detail ?? `Bilge-9B sunucusu ${res.status} döndürdü` }, { status: 502 });
    }
    // Sunucu eski sürümse durdurma dizilerini uygulamamış olabilir: yanıtı burada da kırp.
    let content: string = data.choices?.[0]?.message?.content ?? "";
    let finishReason: string | null = data.choices?.[0]?.finish_reason ?? null;
    for (const s of stop ?? []) {
      const i = content.indexOf(s);
      if (i !== -1) {
        content = content.slice(0, i);
        finishReason = "stop";
      }
    }
    const result = {
      model: cfg.model,
      content,
      finishReason,
      usage: data.usage ?? null,
    };
    if (cacheKey && result.content.trim()) cacheSet(cacheKey, result);
    return NextResponse.json({ ...result, cached: false });
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "Bilge-9B yanıtı zaman aşımına uğradı" : "Bilge-9B sunucusuna ulaşılamadı (python server.py çalışıyor mu?)" },
      { status: timeout ? 504 : 503 },
    );
  }
}

/**
 * Bilge-9B'nin SSE akışını tarayıcıya düz metin (text/plain) olarak aktarır.
 * Tarayıcı isteği iptal ederse yukarı akış da kesilir ve sunucu üretimi durdurur.
 */
async function streamCompletion(req: Request, url: string, headers: Record<string, string>, body: Record<string, unknown>) {
  const upstream = new AbortController();
  req.signal.addEventListener("abort", () => upstream.abort());
  const connectTimer = setTimeout(() => upstream.abort(new DOMException("connect timeout", "TimeoutError")), STREAM_CONNECT_MS);

  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers, body: JSON.stringify({ ...body, stream: true }), cache: "no-store", signal: upstream.signal });
  } catch (e) {
    const timeout = e instanceof DOMException && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "Bilge-9B sunucusu yanıt vermedi" : "Bilge-9B sunucusuna ulaşılamadı (python server.py çalışıyor mu?)" },
      { status: timeout ? 504 : 503 },
    );
  } finally {
    clearTimeout(connectTimer);
  }

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    const detail: string = data?.detail ?? `Bilge-9B sunucusu ${res.status} döndürdü`;
    const outdated = /stream/i.test(detail);
    return NextResponse.json(
      { error: outdated ? "Bilge-9B sunucusu eski sürüm; setup-windows.ps1 -SkipInstall ile server.py'yi güncelleyip yeniden başlatın" : detail },
      { status: 502 },
    );
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = "";
  const toText = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      pending += decoder.decode(chunk, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
        try {
          const content = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content;
          if (content) controller.enqueue(encoder.encode(content));
        } catch {
          // Yarım ya da bozuk satır: atla.
        }
      }
    },
  });

  return new Response(res.body.pipeThrough(toText), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Bilge-Model": String(body.model) },
  });
}
