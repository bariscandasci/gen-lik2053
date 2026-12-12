import Link from "next/link";
import { CATEGORY_LABEL, SOURCES } from "@/data/sources";
import type { Source, SourceCategory } from "@/data/sources";
import { COST_ITEMS } from "@/lib/costModel";
import { DB_TABLES } from "@/data/dbSources";
import { EXCLUDED_EVENTS, GLOBAL_EVENTS, HISTORY_SCOPE_NOTE, PROVINCE_HISTORY } from "@/data/provinceHistory";

export const metadata = { title: "Kaynaklar · SurHattı 2053" };

const ORDER: SourceCategory[] = ["veri", "harita", "cerceve", "maliyet"];
const SOURCE_BY_ID = new Map((SOURCES as readonly Source[]).map((s) => [s.id, s]));
const BASIS = { kaynak: "kaynaktan", turetme: "kaynaktan türetme", varsayim: "ekip varsayımı" } as const;

const HISTORY_SOURCES = (() => {
  const map = new Map<string, { l: string; u?: string; where: Set<string> }>();
  const add = (label: string, url: string | undefined, where: string) => {
    const key = url ?? `ad:${label}`;
    const e = map.get(key) ?? { l: label, u: url, where: new Set<string>() };
    e.where.add(where);
    map.set(key, e);
  };
  for (const e of GLOBAL_EVENTS) e.refs?.forEach((r) => add(r.l, r.u, "Küresel"));
  for (const [prov, h] of Object.entries(PROVINCE_HISTORY)) h.events.forEach((e) => e.refs?.forEach((r) => add(r.l, r.u, prov)));
  return [...map.values()].sort((a, b) => a.l.localeCompare(b.l, "tr"));
})();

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
        <h2 className="panel-title">Veritabanı (Supabase): tablolar, sütunlar ve kaynakları</h2>
        <p className="mt-1 text-xs text-slate-400">
          Uygulama veriyi Supabase&apos;den okur; erişilemezse gömülü yedeğe düşer. Tablolar <code className="font-mono">supabase/01_schema.sql</code> içindedir; bu liste{" "}
          <code className="font-mono">src/data/dbSources.ts</code> dosyasından üretilir ve şemayla uyumu testle denetlenir.
        </p>
        <div className="mt-3 space-y-5">
          {DB_TABLES.map((t) => (
            <div key={t.name} className="text-xs text-slate-300">
              <div className="font-mono text-sm font-semibold text-white">public.{t.name}</div>
              <div className="text-slate-400">{t.rows}</div>
              <div className="mt-1">{t.purpose}</div>
              {t.views && <div className="text-slate-400">Görünüm: {t.views.join(", ")}</div>}
              <div className="text-slate-400">Erişim: {t.access}</div>
              <ul className="mt-2 space-y-2 border-l border-slate-700 pl-3">
                {t.columns.map((c) => (
                  <li key={c.name}>
                    <div>
                      <span className="font-mono font-semibold text-emerald-300">{c.name}</span> <span className="font-mono text-slate-500">{c.type}</span> · {c.meaning}
                    </div>
                    <div className="text-slate-400">Gerçek veri aralığı: {c.observed}</div>
                    {c.assumption && <div className="italic text-slate-400">Varsayım: {c.assumption}</div>}
                    {c.sourceIds.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Kaynak:{" "}
                        {c.sourceIds.map((id, i) => {
                          const src = SOURCE_BY_ID.get(id);
                          return (
                            <span key={id}>
                              {i > 0 && " · "}
                              {src ? (
                                <a href={src.url} target="_blank" rel="noreferrer" className="text-emerald-300 hover:underline">
                                  {src.title}
                                </a>
                              ) : (
                                id
                              )}
                              {src?.check && <span className="text-amber-300"> (özgün kurum doğrulanmalı)</span>}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="panel-title">600 yıllık eğri: tarihsel olay kaynakları ({HISTORY_SOURCES.length})</h2>
        <p className="mt-1 text-xs text-slate-400">
          {HISTORY_SCOPE_NOTE} Olayların etki değerleri (infra/afet/baskı) anlatı tabanlı dayanıklılık endeksi için ekip varsayımıdır. Bağlantısı olmayan kayıtlar henüz birincil metinle doğrulanmamıştır.
        </p>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-xs text-slate-300 md:grid-cols-2">
          {HISTORY_SOURCES.map((r) => (
            <li key={r.u ?? r.l}>
              {r.u ? (
                <a href={r.u} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline-offset-2 hover:underline">
                  {r.l}
                </a>
              ) : (
                <span>
                  {r.l} <span className="text-amber-300">(bağlantı eklenecek)</span>
                </span>
              )}
              <span className="text-slate-500"> · {[...r.where].join(", ")}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-white">Bilerek eklenmeyen kartlar</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-400">
          {EXCLUDED_EVENTS.map((x) => (
            <li key={x.place + x.event}>
              <span className="text-slate-300">{x.place}: {x.event}</span> — {x.reason}
            </li>
          ))}
        </ul>
      </section>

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
