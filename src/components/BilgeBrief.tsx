"use client";

import { Bot, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { RISK_KEYS, RISK_META, scenarioMeta } from "@/lib/climateEngine";
import type { CityAnalysis, ScenarioKey, TimeState } from "@/lib/types";

type Status = "checking" | "ready" | "unavailable";

interface Props {
  analysis: CityAnalysis;
  scenario: ScenarioKey;
  time: TimeState;
}

const CLIENT_TIMEOUT_MS = 120_000;

function buildMessages(a: CityAnalysis, scenario: ScenarioKey, time: TimeState) {
  const r = a.scenarios[scenario];
  const meta = scenarioMeta(scenario, time);
  const risks = RISK_KEYS.map((k) => `${RISK_META[k].label}: ${Math.round(r.risks[k].value)}/100`).join(", ");
  const actions = a.plan.actions.map((x) => `${x.title} (+${x.scoreGain} puan)`).join("; ");
  return [
    { role: "system", content: "Sen SurHattı iklim dayanıklılık analistisin. Yalnızca verilen sayıları kullan, uydurma. Türkçe yaz, en fazla 4 kısa cümle." },
    {
      role: "user",
      content: `${a.name} (${meta.label} · ${meta.sub}) dayanıklılık skoru ${r.score}/100. Alt riskler: ${risks}. Önerilen eylemler: ${actions}. Karar vericiler için kısa bir değerlendirme yaz.`,
    },
  ];
}

/**
 * İsteğe bağlı Bilge-9B yorumu. Sunucu tarafı köprü (/api/bilge) yoksa ya da model hazır değilse hiçbir şey
 * bozulmaz: kural tabanlı plan özeti zaten çekmecede gösterilir. Yanıt otomatik değil, düğmeyle istenir
 * (yerel model dakikalar sürebilir).
 */
export default function BilgeBrief({ analysis, scenario, time }: Props) {
  const [status, setStatus] = useState<Status>("checking");
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/bilge", { cache: "no-store", signal: AbortSignal.timeout(4000) })
      .then((r) => r.json())
      .then((d: { configured?: boolean; status?: string }) => alive && setStatus(d.configured && d.status === "ready" ? "ready" : "unavailable"))
      .catch(() => alive && setStatus("unavailable"));
    return () => {
      alive = false;
    };
  }, []);

  // Başka şehre/yıla geçince eski yorum yanıltmasın.
  const key = `${analysis.id}|${scenario}|${time.year}|${time.path}`;
  useEffect(() => {
    setText(null);
    setError(null);
  }, [key]);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/bilge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: buildMessages(analysis, scenario, time), max_tokens: 220, temperature: 0.4 }),
        signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
      });
      const data = (await res.json()) as { content?: string; error?: string };
      if (!res.ok || !data.content) throw new Error(data.error ?? `HTTP ${res.status}`);
      setText(data.content.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilge-9B yanıt vermedi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Bilge AI yorumu" className="rounded-lg border border-white/10 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
          <Bot className="h-3.5 w-3.5" /> Bilge AI yorumu
        </h3>
        {status === "ready" && (
          <button onClick={ask} disabled={busy} className="flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] text-zinc-200 hover:text-white disabled:opacity-50">
            {busy && <Loader2 className="h-3 w-3 animate-spin" />} {busy ? "Yorumlanıyor…" : text ? "Yeniden yorumla" : "Yorumla"}
          </button>
        )}
      </div>
      {text && <p className="mt-2 text-xs leading-relaxed text-zinc-200">{text}</p>}
      {error && <p className="mt-2 text-[11px] text-amber-300">Bilge-9B yanıt vermedi ({error}). Kural tabanlı plan özeti geçerli.</p>}
      {!text && !error && (
        <p className="mt-2 text-[11px] text-zinc-500">
          {status === "checking" ? "Bilge-9B durumu denetleniyor…" : status === "ready" ? "Bilge-9B hazır; isterseniz bu analizi yorumlatın." : "Bilge-9B bağlı değil · kural tabanlı analiz kullanılıyor."}
        </p>
      )}
    </section>
  );
}
