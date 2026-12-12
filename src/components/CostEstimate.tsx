"use client";

import { BadgeDollarSign, ChevronDown, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BilgeBadge, BilgeThinking } from "@/components/BilgeUi";
import { SOURCE_BY_ID } from "@/data/sources";
import { bilgeKey, useBilgeJob } from "@/lib/bilgeClient";
import { BILGE_STOP, buildCostPrompt, validateCostText } from "@/lib/bilgePrompt";
import { estimateCosts } from "@/lib/costModel";
import type { Basis, CostLine } from "@/lib/costModel";
import type { CityAnalysis } from "@/lib/types";

const fmt = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const money = (v: number) => fmt(v, v < 10 ? 1 : 0);
const BASIS_LABEL: Record<Basis, { text: string; cls: string }> = {
  kaynak: { text: "kaynaktan", cls: "border-emerald-400/50 text-emerald-300" },
  turetme: { text: "kaynaktan türetme", cls: "border-sky-400/50 text-sky-300" },
  varsayim: { text: "ekip varsayımı", cls: "border-amber-400/60 text-amber-300" },
};

function Row({ l }: { l: CostLine }) {
  const [open, setOpen] = useState(false);
  const b = BASIS_LABEL[l.item.basis];
  return (
    <li className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-sm font-bold text-white">{l.title}</div>
          <div className="font-mono text-[11px] text-slate-300">{l.calcLabel}</div>
          <div className="text-[11px] text-slate-400">{l.scopeNote}</div>
        </div>
        <div className="text-right font-mono">
          <div className="text-sm font-black text-amber-200">{money(l.baseM)} M$</div>
          <div className="text-[10px] text-slate-400">
            aralık {money(l.lowM)}–{money(l.highM)} M$
          </div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
        <span className={`chip ${b.cls}`}>{b.text}</span>
        <span className="text-slate-400">Bütçe payı {money(l.allocatedM)} M$</span>
        {l.opexM > 0 && (
          <span className="text-slate-400">
            işletme ≈ {money(l.opexM)} M$/yıl <span className="text-amber-300/80">(varsayım %{l.item.opexPct})</span>
          </span>
        )}
        <button onClick={() => setOpen((o) => !o)} className="ml-auto flex items-center gap-1 text-slate-300 hover:text-white" aria-expanded={open}>
          Hesap ve kaynaklar <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="mt-2 space-y-1.5 border-t border-slate-700/60 pt-2 text-[11px] leading-relaxed text-slate-300">
          <p>{l.item.derivation}</p>
          <ul className="space-y-0.5">
            {l.item.sources.map((id) => {
              const s = SOURCE_BY_ID[id];
              return (
                <li key={id}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-300 hover:underline">
                    {s.publisher}{s.year ? ` (${s.year})` : ""} <ExternalLink className="h-3 w-3" />
                  </a>
                  {s.check && <span className="ml-1 text-amber-300/80">· birincil metin doğrulanmalı</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
}

export default function CostEstimate({ analysis, offline }: { analysis: CityAnalysis; offline: boolean }) {
  const est = useMemo(() => estimateCosts(analysis), [analysis]);
  const messages = useMemo(() => buildCostPrompt(analysis, est), [analysis, est]);
  const job = useBilgeJob({
    key: bilgeKey("cost", analysis),
    enabled: !offline,
    manual: true, // maliyet gerekçesi GPU'yu meşgul etmez; yalnızca önbellekteki Bilge metni gösterilir
    build: () => messages,
    maxTokens: 220,
    stop: BILGE_STOP,
    clean: (raw) => validateCostText(raw, messages),
  });

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="panel-title">
          <BadgeDollarSign className="h-4 w-4" /> Tahmini Uygulama Maliyeti
        </h2>
        <BilgeBadge />
      </div>
      <p className="mt-1 text-[11px] text-slate-400">
        Kapsam, mikro bölge kaydından ya da {analysis.shortName} iklim göstergelerinden gelir; tutar birim fiyat × maliyet endeksidir (×{fmt(analysis.costIndex, 2)}). Ayrılan
        bütçe payı ayrıdır. Rakamları YZ üretmez; Bilge-9B yalnızca gerekçelendirir.
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          { l: "Düşük", v: est.totalLowM, c: "text-emerald-300" },
          { l: "Beklenen", v: est.totalBaseM, c: "text-amber-200" },
          { l: "Yüksek", v: est.totalHighM, c: "text-red-300" },
        ].map((k) => (
          <div key={k.l} className="rounded-lg border border-slate-700/60 bg-slate-900/50 py-2">
            <div className="text-[10px] uppercase text-slate-500">{k.l}</div>
            <div className={`font-mono text-lg font-black ${k.c}`}>{money(k.v)} M$</div>
          </div>
        ))}
      </div>

      <ul className="mt-3 grid gap-2.5 lg:grid-cols-2">
        {est.lines.map((l) => (
          <Row key={l.item.actionId} l={l} />
        ))}
      </ul>

      <div className="mt-3 rounded-xl border border-sky-400/25 bg-sky-950/20 p-3">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300">Maliyet gerekçesi</div>
        {job.phase === "loading" && <BilgeThinking />}
        {job.phase === "done" && (
          <>
            <p className="text-xs leading-relaxed text-slate-200">{job.text}</p>
            <div className="mt-1 text-[10px] text-sky-300/80">Bilge-9B · {job.cached ? "önbellekten (anında)" : `${(job.ms / 1000).toFixed(1)} sn`} · rakamlar tabloyla doğrulandı</div>
          </>
        )}
        {(job.phase === "fallback" || job.phase === "idle") && (
          <p className="text-xs leading-relaxed text-slate-300">
            Beklenen tutar, kapsamın birim fiyatla çarpımıdır; aralık, birim maliyetteki kaynak farkını gösterir. Ayrılan bütçe bu tutarın yalnızca bir dilimini karşılayabilir. Bu bir ön
            fizibilite tahminidir; kesin proje bütçesi değildir.
          </p>
        )}
      </div>

      <p className="mt-2 text-[10px] leading-snug text-slate-500">
        Toplam yıllık işletme-bakım ≈ {money(est.totalOpexM)} M$ (varsayım). Birim maliyetler uluslararası referans fiyatlardır; yerel keşif, kamulaştırma ve enflasyon dahil değildir.{" "}
        <Link href="/kaynaklar" className="text-emerald-300 hover:underline">
          Tüm kaynaklar ve varsayımlar →
        </Link>
      </p>
    </section>
  );
}
