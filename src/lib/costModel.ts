import { PRESET_BY_ID } from "@/data/presetCities";
import type { SourceId } from "@/data/sources";
import type { CityAnalysis, HotspotTarget, RiskKey } from "@/lib/types";

/**
 * Önlem başına UYGULAMA MALİYETİ tahmini — tamamen kural/tablo tabanlı, YZ rakam üretmez.
 *
 * Kapsam, COP31 fon payından geri hesaplanmaz. Önce mikro bölge kaydındaki fiziksel büyüklük
 * okunur (km², km, m³, ağaç, nüfus). Kayıtta yoksa şehrin kendi iklim göstergelerine,
 * İstanbul'daki kayıtlı örneklere oranlanan bir formül uygulanır. Tutar = kapsam × birim fiyat
 * × maliyet endeksi. COP31 fon payı (`allocatedM`) ayrıdır; kaydırıcıdaki bütçenin o eyleme
 * düşen dilimidir.
 *
 * Birim maliyetler uluslararası referans fiyatlardır (İstanbul = 1.0 endeksi, USD, 2010–2025 karışık yıllar).
 * `basis`: "kaynak" = rakam doğrudan kaynakta; "turetme" = kaynak rakamlarından aritmetik; "varsayim" = ekip varsayımı.
 * Bu bir ön fizibilite tahminidir, proje bütçesi değildir.
 */
export type Basis = "kaynak" | "turetme" | "varsayim";

export interface CostItem {
  actionId: string;
  /** Kapsam birimi (çoğul gösterim için tekil ad). */
  unit: string;
  /** Gösterimde 1 birim = kaç gerçek birim (ör. 1 "bin ağaç" = 1000 ağaç). */
  unitSize: number;
  unitLabel: string;
  /** USD / gerçek birim (düşük, beklenen, yüksek). */
  usd: { low: number; base: number; high: number };
  /** Dijital katman/proje yönetimi vb. ek yük oranı (beklenen maliyete eklenir). */
  overheadPct: number;
  overheadBasis: Basis;
  /** Yıllık işletme-bakım, sermaye maliyetinin yüzdesi (0 = birim maliyet zaten yaşam döngüsünü içerir). */
  opexPct: number;
  opexBasis: Basis;
  basis: Basis;
  /** Rakamın nasıl bulunduğu, tek cümle. */
  derivation: string;
  sources: SourceId[];
}

export const COST_ITEMS: Record<string, CostItem> = {
  "sponge-city": {
    actionId: "sponge-city",
    unit: "km²",
    unitSize: 1,
    unitLabel: "km² sünger şehir alanı",
    usd: { low: 15e6, base: 22e6, high: 30e6 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 2,
    opexBasis: "varsayim",
    basis: "turetme",
    derivation:
      "Alt sınır: 100–150 M RMB/km² ≈ 15–22 M$/km². Üst sınır: pilot programda ≈12 mlr $ ÷ ≈450 km² ≈ 27 M$/km²; 30 M$ yuvarlanmıştır. Beklenen = 22 M$.",
    sources: ["sponge-city-china-cost", "sponge-city-china-total"],
  },
  "cool-corridors": {
    actionId: "cool-corridors",
    unit: "bin ağaç",
    unitSize: 1000,
    unitLabel: "bin ağaç eşdeğeri (40 yıllık yaşam döngüsü)",
    usd: { low: 142, base: 760, high: 1440 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 0,
    opexBasis: "varsayim",
    basis: "turetme",
    derivation:
      "Alt: Tshwane'de ağaç başına 40 yıllık toplam ≈142 $. Beklenen: Los Angeles yıllık ≈19 $ × 40 yıl = 760 $. Üst: ABD kamusal büyük ağaç ≈36 $/yıl × 40 yıl = 1.440 $. Birim maliyet bakımı içerdiğinden ayrıca işletme eklenmez.",
    sources: ["iisd-tshwane-trees", "treepeople-la-trees", "usfs-urban-tree-costs"],
  },
  "digital-cistern": {
    actionId: "digital-cistern",
    unit: "bin m³",
    unitSize: 1000,
    unitLabel: "bin m³ depolama hacmi",
    usd: { low: 120, base: 265, high: 1060 },
    overheadPct: 25,
    overheadBasis: "varsayim",
    opexPct: 3,
    opexBasis: "varsayim",
    basis: "turetme",
    derivation:
      "Küçük tank 0,45–1,00 $/galon ≈ 120–265 $/m³ (galon başına ≈3,785 L'den biz çevirdik); büyük beton tank 1,25 $/galon ≈ 330 $/m³; tüketici üst sınırı ≈4 $/galon ≈ 1.060 $/m³. IoT sayaç/kaçak tespiti için %25 ek yük EKİP VARSAYIMIDIR (kaynak bulunamadı).",
    sources: ["uw-cistern-cost", "angi-cistern-cost"],
  },
  "golden-horn-chain": {
    actionId: "golden-horn-chain",
    unit: "km",
    unitSize: 1,
    unitLabel: "km kıyı şeridi (hibrit doğa temelli + kapak)",
    usd: { low: 0.94e6, base: 2.35e6, high: 4.7e6 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 2,
    opexBasis: "varsayim",
    basis: "turetme",
    derivation:
      "Deniz duvarı ≈4,7 M$/km (İngiltere ve Galler). Doğa temelli çözümler deniz duvarının 1/5–1/2'si maliyetinde (Narayan ve ark.): alt 0,94, beklenen 2,35 M$/km; üst sınır tam deniz duvarı 4,7 M$/km. Kaynakta dikey duvar aralığı 0,4–27,5 M$/km'dir; yer ve yükseklikle çok değişir.",
    sources: ["ipcc-ar4-coastal-costs", "unep-ccc-sea-walls", "narayan-nbs-cost"],
  },
  "early-warning": {
    actionId: "early-warning",
    unit: "100 bin kişi",
    unitSize: 100_000,
    unitLabel: "100 bin kişiye erken uyarı kapsaması",
    usd: { low: 2.5, base: 6, high: 15 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 15,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation:
      "Alt sınır: BM Early Warnings for All, kişi başı yılda ≈0,5 $ × 5 yıl = 2,5 $ (düşük gelirli ülke ortalaması). Beklenen 6 $ ve üst 15 $, mahalle ölçekli çok tehlikeli kentsel sistem için EKİP VARSAYIMIDIR (alt sınırın 2,4–6 katı); kaynakta kentsel kırılım yoktur.",
    sources: ["un-ew4all", "wmo-ew4all"],
  },
  "clean-air-ring": {
    actionId: "clean-air-ring",
    unit: "bin ağaç",
    unitSize: 1000,
    unitLabel: "bin ağaç eşdeğeri yeşil kuşak",
    usd: { low: 142, base: 760, high: 1440 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 0,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation:
      "Düşük emisyon bölgesi için ayrı bir birim fiyat tabloda yok. Yeşil kuşak, serin koridor ile aynı 40 yıllık ağaç yaşam döngüsü fiyatından türetilir.",
    sources: ["iisd-tshwane-trees", "treepeople-la-trees", "usfs-urban-tree-costs"],
  },
};

export interface CostLine {
  item: CostItem;
  title: string;
  /** COP31 fonundan bu eyleme ayrılan pay (M$). Tahmini maliyet değildir. */
  allocatedM: number;
  /** Kapsam, `item.unit` cinsinden (ör. "bin ağaç"). */
  scope: number;
  /** "41 km² × 22 M$/km²" — kartta ve özette görünen çarpım. */
  calcLabel: string;
  /** Kapsamın nereden geldiği, tek cümle. */
  scopeNote: string;
  /** "kayit": mikro bölge veya nüfus metninden. "gosterge": iklim göstergesinden oranlanan formül. */
  scopeFrom: "kayit" | "gosterge";
  /** Maliyet endeksi ve ek yük uygulanmış birim fiyat. */
  unitPrice: string;
  lowM: number;
  baseM: number;
  highM: number;
  /** Yıllık işletme-bakım (M$, beklenen tutar üzerinden). */
  opexM: number;
}

export interface CostEstimate {
  lines: CostLine[];
  totalLowM: number;
  totalBaseM: number;
  totalHighM: number;
  totalOpexM: number;
  /** Kaydırıcıdaki COP31 fonu (M$). */
  fundM: number;
}

const SCALE: Record<string, number> = { bin: 1e3, milyon: 1e6, milyar: 1e9 };

/** İstanbul'daki kayıtlı örneklere kilitli gösterge formülleri. Kayıtta sayı yoksa kullanılır. */
const SPONGE_REF_KM2 = 40;
const SPONGE_REF_IMP = 0.8;
const SPONGE_REF_RX = 90;
const TREES_PER_KM2 = 800;
const TREE_REF = 12_000;
const TREE_REF_UHI = 0.85;
const TREE_REF_TMAX = 29;
const COAST_KM_AT_FULL = 12;
const CISTERN_M3_AT_MAX_STRESS = 200_000;
const PEOPLE_REF = 400_000;

function trFloat(raw: string): number {
  const t = raw.trim();
  if (t.includes(",") && /,\d{1,2}$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ""));
  return Number(t.replace(",", "."));
}

function scaled(raw: string, word?: string): number {
  const n = trFloat(raw);
  if (!Number.isFinite(n)) return 0;
  return n * (word ? (SCALE[word.toLowerCase()] ?? 1) : 1);
}

function sumPattern(text: string, re: RegExp): number {
  let s = 0;
  for (const m of text.matchAll(re)) s += scaled(m[1], m[2]);
  return s;
}

function sumM3(text: string): number {
  const adet = /(\d+(?:[.,]\d+)?)\s*adet\s+(\d+(?:[.,]\d+)?)\s*(bin|milyon|milyar)?\s*m³/gi;
  let s = 0;
  const rest = text.replace(adet, (_, count: string, n: string, word?: string) => {
    s += trFloat(count) * scaled(n, word);
    return " ";
  });
  return s + sumPattern(rest, /(\d+(?:[.,]\d+)?)\s*(bin|milyon|milyar)?\s*m³/gi);
}

const qty = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: v >= 100 || Number.isInteger(v) ? 0 : 1 });
const dec = (v: number, d = 1) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });

function hotspotText(list: HotspotTarget[]) {
  return list.map((h) => `${h.name}: ${h.area}. ${h.exposed}. ${h.intervention}`).join("\n");
}

interface ScopeHit {
  raw: number;
  from: "kayit" | "gosterge";
  note: string;
}

function spongeScope(a: CityAnalysis): ScopeHit {
  const text = hotspotText(a.hotspots.filter((h) => h.risk === "flood"));
  const km2 = sumPattern(text, /(\d+(?:[.,]\d+)?)\s*km²/gi);
  if (km2 > 0) return { raw: km2, from: "kayit", note: `Taşkın mikro bölgesi kaydındaki ${qty(km2)} km²` };
  const imp = a.reference.imperviousness;
  const rx = a.reference.rx1day;
  const raw = Math.max(0.5, SPONGE_REF_KM2 * (imp / SPONGE_REF_IMP) * (rx / SPONGE_REF_RX));
  return {
    raw,
    from: "gosterge",
    note: `Kayıtta km² yok. İstanbul Ayamama referansı (${SPONGE_REF_KM2} km²; %${Math.round(SPONGE_REF_IMP * 100)} geçirimsiz, ${SPONGE_REF_RX} mm/gün) bu noktanın geçirimsizliğine (%${Math.round(imp * 100)}) ve ekstrem yağışına (${Math.round(rx)} mm/gün) oranlandı`,
  };
}

function treeScope(a: CityAnalysis, risk: RiskKey): ScopeHit {
  const text = hotspotText(a.hotspots.filter((h) => h.risk === risk));
  const trees = sumPattern(text, /(\d+(?:[.,]\d+)?)\s*(bin|milyon|milyar)?\s*ağaç/gi);
  if (trees > 0) return { raw: trees, from: "kayit", note: `Mikro bölge kaydındaki ${qty(trees)} ağaç` };
  const km2 = sumPattern(text, /(\d+(?:[.,]\d+)?)\s*km²/gi);
  if (km2 > 0) return { raw: km2 * TREES_PER_KM2, from: "kayit", note: `${qty(km2)} km² × ${TREES_PER_KM2} ağaç/km² (Tarihi Yarımada: 15 km² → 12 bin ağaç)` };
  const uhi = a.reference.urbanHeatIsland;
  const tmax = a.reference.summerTmaxNormal;
  const raw = TREE_REF * (uhi / TREE_REF_UHI) * Math.min(1.6, Math.max(0.4, tmax / TREE_REF_TMAX));
  return {
    raw,
    from: "gosterge",
    note: `Kayıtta ağaç veya km² yok. ${qty(TREE_REF)} ağaçlık İstanbul referansı, ısı adasına (${dec(uhi, 2)}) ve yaz maksimumuna (${dec(tmax)}°C) oranlandı`,
  };
}

function cisternScope(a: CityAnalysis): ScopeHit {
  const m3 = sumM3(hotspotText(a.hotspots.filter((h) => h.risk === "drought")));
  if (m3 > 0) return { raw: m3, from: "kayit", note: `Kuraklık mikro bölgesi kaydındaki ${qty(m3)} m³ depolama` };
  const stress = Math.min(5, Math.max(0, a.reference.waterStress));
  const raw = Math.max(20_000, (stress / 5) * CISTERN_M3_AT_MAX_STRESS);
  return {
    raw,
    from: "gosterge",
    note: `Kayıtta hacim yok. Su stresi ${dec(stress)}/5 × ${qty(CISTERN_M3_AT_MAX_STRESS)} m³ (stres tavanı varsayımı)`,
  };
}

function coastScope(a: CityAnalysis): ScopeHit {
  const km = sumPattern(hotspotText(a.hotspots.filter((h) => h.risk === "coastal")), /(\d+(?:[.,]\d+)?)\s*km(?!²)/gi);
  if (km > 0) return { raw: km, from: "kayit", note: `Kıyı mikro bölgesi kaydındaki ${qty(km)} km` };
  const ex = a.reference.coastalExposure;
  if (ex <= 0) return { raw: 0, from: "gosterge", note: "Kıyı maruziyeti yok; kapsam 0 km" };
  return {
    raw: ex * COAST_KM_AT_FULL,
    from: "gosterge",
    note: `Kayıtta km yok. Kıyı maruziyeti ${dec(ex, 2)} × ${COAST_KM_AT_FULL} km (İstanbul Haliç: 0,60 → yaklaşık 7 km)`,
  };
}

function peopleScope(a: CityAnalysis): ScopeHit {
  const preset = a.isPreset ? PRESET_BY_ID[a.id] : undefined;
  if (preset) {
    const people = sumPattern(preset.population, /(\d+(?:[.,]\d+)?)\s*(bin|milyon|milyar)/gi);
    if (people > 0) return { raw: people, from: "kayit", note: `Şehir nüfusu ${preset.population}` };
  }
  const exposed = sumPattern(hotspotText(a.hotspots), /(\d+(?:[.,]\d+)?)\s*(bin|milyon|milyar)?\s*kişi/gi);
  if (exposed > 0) return { raw: exposed, from: "kayit", note: `Mikro bölgelerde kayıtlı ${qty(exposed)} kişi` };
  const raw = PEOPLE_REF * a.reference.imperviousness * (0.6 + a.reference.urbanHeatIsland);
  return {
    raw,
    from: "gosterge",
    note: `Nüfus kaydı yok. ${qty(PEOPLE_REF)} kişilik ilçe referansı × geçirimsizlik ${dec(a.reference.imperviousness, 2)} × (0,60 + ısı adası ${dec(a.reference.urbanHeatIsland, 2)})`,
  };
}

const SCOPE_OF: Record<string, (a: CityAnalysis) => ScopeHit> = {
  "sponge-city": spongeScope,
  "cool-corridors": (a) => treeScope(a, "heat"),
  "digital-cistern": cisternScope,
  "golden-horn-chain": coastScope,
  "early-warning": peopleScope,
  "clean-air-ring": (a) => treeScope(a, "air"),
};

const REAL_UNIT: Record<string, string> = {
  "sponge-city": "km²",
  "cool-corridors": "ağaç",
  "digital-cistern": "m³",
  "golden-horn-chain": "km",
  "early-warning": "kişi",
  "clean-air-ring": "ağaç",
};

function formatUsd(usd: number): string {
  if (usd >= 1_000_000) {
    const m = usd / 1e6;
    return `${m.toLocaleString("tr-TR", { maximumFractionDigits: m < 10 ? 2 : 1 })} M$`;
  }
  const digits = usd >= 10 ? 0 : 1;
  return `${usd.toLocaleString("tr-TR", { maximumFractionDigits: digits })} $`;
}

/** Plandaki her önlemin kapsamını ve tutarını üretir. Fon payı ayrı alanda durur. */
export function estimateCosts(a: CityAnalysis): CostEstimate {
  const lines: CostLine[] = [];
  for (const al of a.finance.allocations) {
    const item = COST_ITEMS[al.actionId];
    const resolve = SCOPE_OF[al.actionId];
    if (!item || !resolve) continue;
    const hit = resolve(a);
    const overhead = 1 + item.overheadPct / 100;
    const factor = a.costIndex * overhead;
    const effectiveUsd = item.usd.base * factor;
    const priced = (usd: number) => (hit.raw * usd * factor) / 1e6;
    const parts = [formatUsd(item.usd.base)];
    if (item.overheadPct > 0) parts.push(`× ${overhead.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ek yük`);
    if (a.costIndex !== 1) parts.push(`× endeks ${a.costIndex.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`);
    const unitPrice = parts.length === 1 ? formatUsd(effectiveUsd) : `${formatUsd(effectiveUsd)} (${parts.join(" ")})`;
    lines.push({
      item,
      title: al.title,
      allocatedM: al.amountM,
      scope: item.unitSize > 0 ? hit.raw / item.unitSize : hit.raw,
      calcLabel: `${qty(hit.raw)} ${REAL_UNIT[al.actionId] ?? item.unit} × ${unitPrice}`,
      scopeNote: hit.note,
      scopeFrom: hit.from,
      unitPrice,
      lowM: priced(item.usd.low),
      baseM: priced(item.usd.base),
      highM: priced(item.usd.high),
      opexM: (priced(item.usd.base) * item.opexPct) / 100,
    });
  }
  const sum = (f: (l: CostLine) => number) => lines.reduce((s, l) => s + f(l), 0);
  return {
    lines,
    totalLowM: sum((l) => l.lowM),
    totalBaseM: sum((l) => l.baseM),
    totalHighM: sum((l) => l.highM),
    totalOpexM: sum((l) => l.opexM),
    fundM: a.finance.budgetM,
  };
}
