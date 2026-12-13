"use client";

import { AlertTriangle, CheckCircle2, Info, Leaf } from "lucide-react";
import { COST_ITEMS } from "@/lib/costModel";
import type { CostEstimate } from "@/lib/costModel";
import { HORIZON_YEARS, SUSTAINABILITY, TREE_WATER_SOURCES, actionWater } from "@/data/sustainability";
import type { Effect } from "@/data/sustainability";
import { SOURCE_BY_ID } from "@/data/sources";
import type { PlanCheck } from "@/lib/planChecks";

const EFFECT_CLS: Record<Effect, string> = {
  iyi: "border-emerald-400/50 bg-emerald-400/10 text-emerald-200",
  dikkat: "border-amber-400/50 bg-amber-400/10 text-amber-200",
  notr: "border-slate-600 bg-slate-800/60 text-slate-300",
};
const m = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v < 10 ? 1 : 0 });

/** Eylem kartı: Su · Enerji · Karbon · Bakım yükü çipleri ve yan etki satırı (ekip değerlendirmesi). */
export function SustainabilityRow({ actionId, opexPct }: { actionId: string; opexPct?: number }) {
  const s = SUSTAINABILITY[actionId];
  if (!s) return null;
  const opex = opexPct ?? COST_ITEMS[actionId]?.opexPct;
  const upkeep: { effect: Effect; label: string; note: string } =
    opex === undefined
      ? { effect: "notr", label: "bakım: belirsiz", note: "Bu eylem için işletme-bakım oranı tanımlı değil." }
      : opex >= 10
        ? { effect: "dikkat", label: `bakım yükü yüksek (%${opex}/yıl)`, note: "Yıllık işletme-bakım, kurulum maliyetinin yüzdesidir (ekip varsayımı). Bakım fonu planlanmalıdır." }
        : { effect: opex === 0 ? "notr" : "iyi", label: opex === 0 ? "bakım maliyete dahil" : `bakım ≈ %${opex}/yıl`, note: "Yıllık işletme-bakım, kurulum maliyetinin yüzdesidir (ekip varsayımı)." };
  const tags: { k: string; effect: Effect; label: string; note: string }[] = [
    { k: "Su", ...s.water },
    { k: "Enerji", ...s.energy },
    { k: "Karbon", ...s.carbon },
    { k: "Bakım", ...upkeep },
  ];
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <Leaf className="h-3 w-3" /> Sürdürülebilirlik
        </span>
        {tags.map((t) => (
          <span key={t.k} title={t.note} className={`rounded border px-1.5 py-0.5 text-[10px] ${EFFECT_CLS[t.effect]}`}>
            <b>{t.k}:</b> {t.label}
          </span>
        ))}
      </div>
      <p className="mt-1 text-[10px] leading-snug text-slate-400">
        {s.sideEffect} <span className="text-slate-500">(Ekip değerlendirmesi; ölçülmüş rakam değildir.)</span>
      </p>
    </div>
  );
}

/** Eylemin su dengesi: depolama kapasitesi ve ağaç sulama ihtiyacı. */
export function WaterLine({ lines }: { lines: { name: string; unit: string; quantity: number }[] }) {
  const w = actionWater(lines);
  if (w.storageM3 <= 0 && w.irrigHighM3 <= 0) return null;
  return (
    <p className="mt-2 rounded-md border border-sky-400/25 bg-sky-400/5 px-2 py-1 text-[10px] leading-snug text-sky-100">
      <b>Su dengesi (tahmini):</b>{" "}
      {w.storageM3 > 0 && (
        <span>
          depolama/tutma kapasitesi ≈ <b>{m(w.storageM3)} m³</b> (tek seferlik hacim, yıllık verim değil)
        </span>
      )}
      {w.storageM3 > 0 && w.irrigHighM3 > 0 && "; "}
      {w.irrigHighM3 > 0 && (
        <span>
          ağaçların ilk yıllardaki sulama ihtiyacı ≈ <b>{m(w.irrigLowM3)}–{m(w.irrigHighM3)} m³/yıl</b> (kaynaklar arasında yaklaşık on kat fark var; kurak dönemde artar)
        </span>
      )}
      .{" "}
      {w.irrigHighM3 > 0 &&
        TREE_WATER_SOURCES.map((id, i) => (
          <span key={id}>
            {i > 0 && " · "}
            <a href={SOURCE_BY_ID[id].url} target="_blank" rel="noopener noreferrer" className="underline">
              {SOURCE_BY_ID[id].publisher}
            </a>
          </span>
        ))}
    </p>
  );
}

const LEVEL = {
  uyari: { icon: AlertTriangle, cls: "border-amber-400/40 bg-amber-400/5 text-amber-100", head: "text-amber-300" },
  bilgi: { icon: Info, cls: "border-sky-400/30 bg-sky-400/5 text-sky-100", head: "text-sky-300" },
  iyi: { icon: CheckCircle2, cls: "border-emerald-400/30 bg-emerald-400/5 text-emerald-100", head: "text-emerald-300" },
} as const;

/** Plan tutarlılık kontrolü: eylemler arası çelişki ve eksikler. */
export function PlanChecksCard({ checks }: { checks: PlanCheck[] }) {
  return (
    <section className="mt-3 rounded-xl border border-slate-700/60 bg-slate-900/50 p-3" aria-label="Plan tutarlılık kontrolü">
      <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200">
        <Leaf className="h-3.5 w-3.5" /> Plan tutarlılık kontrolü
      </h3>
      <ul className="mt-2 space-y-1.5">
        {checks.map((c) => {
          const L = LEVEL[c.level];
          const Icon = L.icon;
          return (
            <li key={c.title} className={`flex gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${L.cls}`}>
              <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${L.head}`} />
              <span>
                <b className={L.head}>{c.title}.</b> {c.text}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-[10px] text-slate-500">Kural tabanlı kontroldür; planın eylem verilerine ve 2053 kriz risklerine bakar, yapay zekâ kullanmaz.</p>
    </section>
  );
}

/** 2053'e kadar sahip olma maliyeti: kurulum + yıllık işletme × yıl (indirimsiz, yenileme hariç). */
export function LongTermCostCard({ costs }: { costs: CostEstimate }) {
  if (costs.lines.length === 0) return null;
  const rows = costs.lines.map((l) => ({ title: l.title, capex: l.baseM, opex: l.opexM, total: l.baseM + l.opexM * HORIZON_YEARS }));
  const totalCapex = rows.reduce((s, r) => s + r.capex, 0);
  const totalOpex = rows.reduce((s, r) => s + r.opex, 0);
  const grand = totalCapex + totalOpex * HORIZON_YEARS;
  const opexShare = grand > 0 ? ((totalOpex * HORIZON_YEARS) / grand) * 100 : 0;
  return (
    <section className="mt-3 rounded-xl border border-slate-700/60 bg-slate-900/50 p-3" aria-label="2053'e kadar sahip olma maliyeti">
      <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-200">2053&apos;e kadar sahip olma maliyeti (kurulum + bakım)</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[30rem] text-left text-[11px]">
          <thead className="text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="py-1 pr-2 font-semibold">Önlem</th>
              <th className="py-1 pr-2 text-right font-semibold">Kurulum</th>
              <th className="py-1 pr-2 text-right font-semibold">Bakım/yıl</th>
              <th className="py-1 text-right font-semibold">{HORIZON_YEARS} yıl toplam</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.title} className="border-t border-slate-800">
                <td className="py-1 pr-2 text-slate-100">{r.title}</td>
                <td className="py-1 pr-2 text-right font-mono text-slate-300">{m(r.capex)}</td>
                <td className="py-1 pr-2 text-right font-mono text-slate-300">{m(r.opex)}</td>
                <td className="py-1 text-right font-mono font-bold text-amber-200">{m(r.total)}</td>
              </tr>
            ))}
            <tr className="border-t border-slate-600 font-bold text-white">
              <td className="py-1 pr-2">Toplam (M$)</td>
              <td className="py-1 pr-2 text-right font-mono">{m(totalCapex)}</td>
              <td className="py-1 pr-2 text-right font-mono">{m(totalOpex)}</td>
              <td className="py-1 text-right font-mono text-amber-200">{m(grand)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
        Bakım, {HORIZON_YEARS} yılda toplam maliyetin yaklaşık <b className="text-amber-200">%{m(opexShare)}</b>&apos;ini oluşturur; yani kurulum bütçesi kadar bakım fonu da planlanmalıdır.
      </p>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">
        Tutarlar M$ ve tam kapsamlı uygulama içindir (ayrılan bütçeden bağımsız). Yıllık bakım oranları ekip varsayımıdır; hesap indirimsizdir, ekipman yenileme ve enflasyon dahil değildir. 2026–2053 arası {HORIZON_YEARS} yıl alınmıştır.
      </p>
    </section>
  );
}
