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
const TIMEOUT_MS = 180_000;

function config() {
  const url = process.env.BILGEM_AI_API_URL;
  if (!url) return null;
  return { url, key: process.env.BILGEM_AI_API_KEY ?? "", model: process.env.BILGEM_AI_MODEL ?? "bilge-9b" };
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

/** Yerel Bilge-9B sunucusunun durumu. */
export async function GET() {
  const cfg = config();
  if (!cfg) return NextResponse.json({ configured: false, status: "not-configured" });
  try {
    const res = await fetch(healthUrl(cfg.url), { cache: "no-store", signal: AbortSignal.timeout(3000) });
    const body = await res.json();
    return NextResponse.json({ configured: true, model: cfg.model, ...body });
  } catch {
    return NextResponse.json({ configured: true, model: cfg.model, status: "offline" }, { status: 503 });
  }
}

/** OpenAI uyumlu sohbet isteğini anahtarı tarayıcıya göstermeden yerel Bilge-9B'ye iletir. */
export async function POST(req: Request) {
  const cfg = config();
  if (!cfg) return NextResponse.json({ error: "BILGEM_AI_API_URL tanımlı değil (.env.local)" }, { status: 503 });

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

  try {
    const res = await fetch(cfg.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        max_tokens: Math.round(clampNum(payload.max_tokens, 1, 1024, 400)),
        temperature: clampNum(payload.temperature, 0, 1.5, 0.6),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      return NextResponse.json({ error: data?.detail ?? `Bilge-9B sunucusu ${res.status} döndürdü` }, { status: 502 });
    }
    return NextResponse.json({
      model: cfg.model,
      content: data.choices?.[0]?.message?.content ?? "",
      finishReason: data.choices?.[0]?.finish_reason ?? null,
      usage: data.usage ?? null,
    });
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "Bilge-9B yanıtı zaman aşımına uğradı" : "Bilge-9B sunucusuna ulaşılamadı (python server.py çalışıyor mu?)" },
      { status: timeout ? 504 : 503 },
    );
  }
}
