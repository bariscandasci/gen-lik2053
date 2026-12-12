import type { SourceId } from "@/data/sources";
import type { CityAnalysis } from "@/lib/types";

/**
 * Önlem başına UYGULAMA MALİYETİ tahmini — tamamen kural/tablo tabanlı, YZ rakam üretmez.
 *
 * Yöntem: Bütçe optimizatörünün bir eyleme ayırdığı tutar, şehrin maliyet endeksiyle ölçeklenmiş
 * "beklenen" birim maliyete bölünür → ne kadar KAPSAM (km², ağaç, m³, km kıyı, kişi) satın alındığı.
 * Aynı kapsamın düşük/yüksek birim maliyetle fiyatı → maliyet aralığı.
 * Beklenen maliyet tanım gereği ayrılan tutara eşittir; aralık, birim maliyet belirsizliğini gösterir.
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
};

export interface CostLine {
  item: CostItem;
  title: string;
  allocatedM: number;
  /** Satın alınan kapsam, `item.unit` cinsinden. */
  scope: number;
  lowM: number;
  baseM: number;
  highM: number;
  /** Yıllık işletme-bakım (M$, beklenen). */
  opexM: number;
}

export interface CostEstimate {
  lines: CostLine[];
  totalLowM: number;
  totalBaseM: number;
  totalHighM: number;
  totalOpexM: number;
}

/** Bütçe dağılımından maliyet aralığı ve kapsam tahmini üretir. */
export function estimateCosts(a: CityAnalysis): CostEstimate {
  const lines: CostLine[] = [];
  for (const al of a.finance.allocations) {
    const item = COST_ITEMS[al.actionId];
    if (!item || al.amountM <= 0) continue;
    const factor = a.costIndex * (1 + item.overheadPct / 100);
    const unitBaseM = (item.usd.base * item.unitSize * factor) / 1e6;
    const scope = al.amountM / unitBaseM;
    const priced = (usd: number) => scope * ((usd * item.unitSize * factor) / 1e6);
    lines.push({
      item,
      title: al.title,
      allocatedM: al.amountM,
      scope,
      lowM: priced(item.usd.low),
      baseM: al.amountM,
      highM: priced(item.usd.high),
      opexM: (al.amountM * item.opexPct) / 100,
    });
  }
  const sum = (f: (l: CostLine) => number) => lines.reduce((s, l) => s + f(l), 0);
  return { lines, totalLowM: sum((l) => l.lowM), totalBaseM: sum((l) => l.baseM), totalHighM: sum((l) => l.highM), totalOpexM: sum((l) => l.opexM) };
}
