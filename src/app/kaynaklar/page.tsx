import Link from "next/link";
import { CATEGORY_LABEL, SOURCES } from "@/data/sources";
import type { Source, SourceCategory } from "@/data/sources";
import { COST_ITEMS } from "@/lib/costModel";

export const metadata = { title: "Kaynaklar · SurHattı 2053" };

const ORDER: SourceCategory[] = ["veri", "harita", "cerceve", "maliyet"];
const BASIS = { kaynak: "kaynaktan", turetme: "kaynaktan türetme", varsayim: "ekip varsayımı" } as const;

export default function SourcesPage() {
  const usedIn = (id: string) => Object.values(COST_ITEMS).filter((c) => (c.sources as string[]).includes(id)).map((c) => c.actionId);
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <Link href="/" className="text-sm text-emerald-400 hover:underline">
        ← Komuta merkezine dön
      </Link>
      <header>
        <h1 className="text-2xl font-black text-white">Kaynaklar ve Varsayımlar</h1>
        <p className="mt-1 text-sm text-slate-400">
          Bu liste <code className="font-mono">src/data/sources.ts</code> dosyasından otomatik üretilir; ekipten biri oraya kaynak eklediğinde burada görünür ({SOURCES.length} kaynak).
        </p>
      </header>

      {ORDER.map((cat) => {
        const list = (SOURCES as readonly Source[]).filter((s) => s.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat} className="panel p-4">
            <h2 className="panel-title">{CATEGORY_LABEL[cat]}</h2>
            <ul className="mt-3 space-y-3">
              {list.map((s) => (
                <li key={s.id} className="text-sm">
                  <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold text-emerald-300 hover:underline">
                    {s.title}
                  </a>
                  <div className="text-xs text-slate-400">
                    {s.publisher}
                    {s.year ? ` · ${s.year}` : ""}
                  </div>
                  <div className="text-xs text-slate-300">Kullanım: {s.usedFor}</div>
                  {s.note && <div className="text-xs italic text-slate-400">{s.note}</div>}
                  {s.check && <div className="text-[11px] text-amber-300">Rakam arama özetinden/ikincil aktarımdan alındı; birincil metin doğrulanmalı.</div>}
                  {s.addedBy && <div className="text-[11px] text-slate-500">Ekleyen: {s.addedBy}</div>}
                  {cat === "maliyet" && usedIn(s.id).length > 0 && <div className="text-[11px] text-slate-500">Maliyet modelinde: {usedIn(s.id).join(", ")}</div>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="panel p-4">
        <h2 className="panel-title">Maliyet modeli varsayımları</h2>
        <p className="mt-1 text-xs text-slate-400">
          Birim maliyetler (USD, beklenen / düşük–yüksek), maliyet endeksi (İstanbul = 1) ile ölçeklenir. &quot;Ekip varsayımı&quot; kaynağı olmayan değerlerdir; ön fizibilite niteliğindedir.
        </p>
        <ul className="mt-3 space-y-3 text-xs text-slate-300">
          {Object.values(COST_ITEMS).map((c) => (
            <li key={c.actionId}>
              <div className="font-semibold text-white">
                {c.actionId} · {c.unitLabel}
              </div>
              <div className="font-mono text-slate-200">
                {c.usd.base.toLocaleString("tr-TR")} $ ({c.usd.low.toLocaleString("tr-TR")}–{c.usd.high.toLocaleString("tr-TR")}) / {c.unitSize > 1 ? `${c.unitSize.toLocaleString("tr-TR")} ` : ""}
                {c.unit.replace(/^(bin|100 bin) /, "")} · ek yük %{c.overheadPct} ({BASIS[c.overheadBasis]}) · işletme %{c.opexPct}/yıl ({BASIS[c.opexBasis]}) · genel dayanak: {BASIS[c.basis]}
              </div>
              <div className="text-slate-400">{c.derivation}</div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
