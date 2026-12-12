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

export interface WorkLine {
  name: string;
  /** Ne inşa edildiği, tek cümle. */
  spec: string;
  quantity: number;
  unit: string;
  /** Maliyet endeksi uygulanmış birim fiyat (USD). */
  unitUsd: number;
  amountM: number;
}

export interface WorkBreakdown {
  lines: WorkLine[];
  basis: string;
}

interface SharePart {
  name: string;
  spec: string;
  share: number;
  unitUsd: number;
  unit: string;
}

interface DensityPart {
  name: string;
  spec: string;
  /** 1 km² müdahale alanındaki miktar. */
  perKm2: number;
  unitUsd: number;
  unit: string;
}

const SPONGE_PER_KM2: DensityPart[] = [
  {
    name: "Geçirgen kaplama",
    spec: "Araç yolu ve otoparkta geçirimli beton; altında kırmataş drenaj tabakası ve taşma borusu.",
    perKm2: 50_000,
    unitUsd: 160,
    unit: "m²",
  },
  {
    name: "Biyo-hendek",
    spec: "1,5 m genişlikte bitkili hendek, şev eğimi 1:3, tabanda delikli dren borusu.",
    perKm2: 10,
    unitUsd: 350_000,
    unit: "km",
  },
  {
    name: "Yağmur bahçesi",
    spec: "Yaklaşık 250 m²'lik bahçeler: geçirimli toprak, taşma savağı ve en az 30 cm su tutma.",
    perKm2: 25_000,
    unitUsd: 120,
    unit: "m²",
  },
  {
    name: "Dere yatağı rehabilitasyonu",
    spec: "Beton kanalın doğal yatak ve taşkın sekisine dönüştürülmesi, şev bitkilendirmesi.",
    perKm2: 2,
    unitUsd: 2_500_000,
    unit: "km",
  },
  {
    name: "Yeşil tutma hacmi",
    spec: "Yağmur göleti ve bahçe depolaması; dip savak ve 24 saatte boşalma.",
    perKm2: 20_000,
    unitUsd: 75,
    unit: "m³",
  },
  {
    name: "Drenaj dijital ikizi",
    spec: "Yağış ve su seviyesi istasyonu, havza hidrolik modeli, tutma hacmini kritik alt havzaya yönlendiren senaryo.",
    perKm2: 40,
    unitUsd: 25_000,
    unit: "istasyon",
  },
];

const SHARE_RECIPES: Record<string, { basis: string; parts: SharePart[] }> = {
  "cool-corridors": {
    basis: "Fon beş işe bölünür. Ağaç birim fiyatı 40 yıllık dikim ve bakımdır (760 $). Diğer birim fiyatlar ve paylar ekip varsayımıdır.",
    parts: [
      { name: "Koridor ağaçlandırması", spec: "En sıcak mahallelerde sokak ağacı: kök hacmi, sulama çukuru ve ilk yıl destek.", share: 0.5, unitUsd: 760, unit: "ağaç" },
      { name: "Serin çatı", spec: "Yüksek yansıtıcılıklı kaplama. Çatı yüzey sıcaklığını düşürmek için açık renk, nefes alan katman.", share: 0.3, unitUsd: 28, unit: "m²" },
      { name: "Gölgeli yaya aksı", spec: "Pergola veya sık ağaç hizası, yaya genişliğinde gölge. Direk aralığı yaklaşık 4 m.", share: 0.15, unitUsd: 520, unit: "m" },
      { name: "Yer termal istasyonu", spec: "Yüzey sıcaklığı ölçer. Uydu haritasındaki öncelik sırasını mevsimsel olarak günceller.", share: 0.05, unitUsd: 4_500, unit: "istasyon" },
    ],
  },
  "digital-cistern": {
    basis: "Fon dört işe bölünür. Depolama birim fiyatı 265 $/m³ tanka %25 sayaç ve kaçak tespiti eklenerek 331 $/m³ alınır. Paylar ekip varsayımıdır.",
    parts: [
      { name: "Yağmur suyu deposu", spec: "Çatı toplama, ilk yıkama ayırıcı, taşma borusu ve kapalı tank.", share: 0.55, unitUsd: 331, unit: "m³" },
      { name: "Gri su geri kazanımı", spec: "Lavabo ve duş suyunu rezervuara alan hat, kaba filtre ve bahçe/rezervuar vanası.", share: 0.25, unitUsd: 1_400, unit: "bağlantı" },
      { name: "Akıllı sayaç", spec: "Abone ve depo çıkışında tüketim ölçer. Gece debisi eşiğiyle kaçak bayrağı.", share: 0.15, unitUsd: 220, unit: "sayaç" },
      { name: "Talep tahmin modeli", spec: "Baraj doluluk ve tüketim serisinden 6 aylık kuraklık uyarısı. Tek kurulum.", share: 0.05, unitUsd: 45_000, unit: "kurulum" },
    ],
  },
  "early-warning": {
    basis: "Fon dört işe bölünür. Kişi başı 6 $ referansı sistemin genel ölçeğidir. Aşağıdaki adetler bu fonun saha kurulumu olarak bölünmesidir. Paylar ekip varsayımıdır.",
    parts: [
      { name: "Ölçüm istasyonu", spec: "Yağış, su seviyesi ve sıcaklık. 15 dakika kayıt, dere ve mazgal kotuna montaj.", share: 0.4, unitUsd: 2_800, unit: "istasyon" },
      { name: "Mahalle uyarı düğümü", spec: "Eşik aşılınca siren ve hücre yayını. 72 saatlik uyarıyı mahalle ölçeğinde iletir.", share: 0.25, unitUsd: 7_500, unit: "düğüm" },
      { name: "Eşik kalibrasyonu", spec: "Alt havza başına yağış-seviye eğrisi. Sel, sıcak dalgası ve fırtına eşikleri ayrı ayrı.", share: 0.2, unitUsd: 35_000, unit: "havza" },
      { name: "Beş yıl işletme", spec: "İletişim hattı, pil ve sensör kalibrasyonu. İstasyon başına yıllık tutar, beş yılla çarpılmış bütçe.", share: 0.15, unitUsd: 420, unit: "istasyon-yıl" },
    ],
  },
  "wind-shield": {
    basis: "Fon dört işe bölünür. Ağaç sırasının birim fiyatı, 4 m aralıklı çift sıra ve 760 $/ağaç yaşam döngüsünden türetilir (380 $/m). Paylar ekip varsayımıdır.",
    parts: [
      { name: "Rüzgâr perdesi", spec: "Hakim rüzgara dik çift ağaç sırası. Sıra yüksekliği bina saçağını geçecek tür seçimi.", share: 0.45, unitUsd: 380, unit: "m" },
      { name: "Çatı ve cephe sabitleme", spec: "Çatı kaplaması, baca ve sundurma bağlantılarının fırtına kontrolü ve sıkılaştırma.", share: 0.3, unitUsd: 1_800, unit: "yapı" },
      { name: "Anemometre istasyonu", spec: "10 m rüzgar hızı ve yönü. Fırtına eşiğini mahalle uyarı ağına verir.", share: 0.15, unitUsd: 4_200, unit: "istasyon" },
      { name: "Perde bakımı, beş yıl", spec: "Kayıp fidanın yenilenmesi ve ilk yılların sulaması. Metre başına yıllık tutar.", share: 0.1, unitUsd: 12, unit: "m-yıl" },
    ],
  },
  "clean-air-ring": {
    basis: "Fon dört işe bölünür. Ağaç birim fiyatı serin koridor ile aynı 760 $'dır. Kamera, ısı pompası desteği ve sensör fiyatları ile paylar ekip varsayımıdır.",
    parts: [
      { name: "Düşük emisyon denetimi", spec: "Kuşak girişinde plaka okuma ve egzoz denetim kamerası. Kışın tepe saatte ağır taşıtı sınırlar.", share: 0.25, unitUsd: 8_000, unit: "kamera" },
      { name: "Isı pompası dönüşümü", spec: "Kömür veya odun sobasının yerine ısı pompası için hane başı destek. Tam cihaz bedeli değildir.", share: 0.4, unitUsd: 4_500, unit: "hane" },
      { name: "Yeşil kuşak", spec: "Rüzgar koridorunu kapatmayan ağaç sırası. Kış inversiyonunda sokak kanyonunu havalandıracak aralık.", share: 0.25, unitUsd: 760, unit: "ağaç" },
      { name: "Mahalle hava sensörü", spec: "PM2.5 ölçer. Kış tepe saatini öğrenip mahalle uyarısını üretir.", share: 0.1, unitUsd: 3_200, unit: "sensör" },
    ],
  },
  "golden-horn-chain": {
    basis: "Fon üç işe bölünür. Hibrit kıyı referansı 2,35 M$/km'dir. Doğa temelli kuşak bunun alt sınıcına, kapak ve rıhtım deniz duvarı fiyatına yakındır. Paylar ekip varsayımıdır.",
    parts: [
      { name: "Yaşayan kıyı kuşağı", spec: "Tuz bataklığı veya kumul tamponu. Dalga enerjisini sert duvardan önce söndürür.", share: 0.4, unitUsd: 1_200_000, unit: "km" },
      { name: "Taşkın kapağı ve rıhtım", spec: "Hareketli kapak ve yaklaşık 2 m yükseltilmiş rıhtım. Fırtına kabarmasında kapanır.", share: 0.45, unitUsd: 3_800_000, unit: "km" },
      { name: "Gelgit seviye sensörü", spec: "Su kotu ve dalga. Kapak kapanma saatini modele bağlar.", share: 0.15, unitUsd: 12_000, unit: "sensör" },
    ],
  },
};

function indexLabel(costIndex: number) {
  return costIndex === 1 ? "" : ` Birim fiyatlara maliyet endeksi ${costIndex.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} uygulanır.`;
}

function withRemainder(amountM: number, lines: WorkLine[]): WorkLine[] {
  if (lines.length === 0) return lines;
  const drift = amountM - lines.reduce((s, l) => s + l.amountM, 0);
  const last = lines[lines.length - 1];
  last.amountM += drift;
  last.quantity = last.unitUsd > 0 ? (last.amountM * 1e6) / last.unitUsd : 0;
  return lines;
}

function fromShares(amountM: number, costIndex: number, parts: SharePart[]): WorkLine[] {
  return withRemainder(
    amountM,
    parts.map((p) => {
      const unitUsd = p.unitUsd * costIndex;
      const lineAmount = amountM * p.share;
      return {
        name: p.name,
        spec: p.spec,
        unit: p.unit,
        unitUsd,
        amountM: lineAmount,
        quantity: unitUsd > 0 ? (lineAmount * 1e6) / unitUsd : 0,
      };
    }),
  );
}

/**
 * Karttaki fonun iş kalemleri. Tutarlar paylarla fonu böler ve toplama eşit olur.
 * Sünger şehirde miktarlar, 22 M$/km² referansının altı işe ayrılmasından gelir.
 */
export function workBreakdown(actionId: string, amountM: number, costIndex: number): WorkBreakdown | null {
  if (amountM <= 0 || costIndex <= 0) return null;
  if (actionId === "sponge-city") {
    const km2 = (amountM * 1e6) / (22e6 * costIndex);
    const lines = withRemainder(
      amountM,
      SPONGE_PER_KM2.map((p) => {
        const unitUsd = p.unitUsd * costIndex;
        const quantity = p.perKm2 * km2;
        return { name: p.name, spec: p.spec, unit: p.unit, unitUsd, quantity, amountM: (quantity * unitUsd) / 1e6 };
      }),
    );
    const kmLabel = km2.toLocaleString("tr-TR", { maximumFractionDigits: km2 < 10 ? 2 : 1 });
    return {
      lines,
      basis: `Bu fon ${kmLabel} km² sünger şehir alanı alır (22 M$/km²). Altı işin kilometrekareye düşen miktarı ekip varsayımıdır ve toplamı bu referansa eşittir.${indexLabel(costIndex)}`,
    };
  }
  const recipe = SHARE_RECIPES[actionId];
  if (!recipe) return null;
  return { lines: fromShares(amountM, costIndex, recipe.parts), basis: recipe.basis + indexLabel(costIndex) };
}
