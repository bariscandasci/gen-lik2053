import { PRESET_BY_ID } from "@/data/presetCities";
import { landslideCount } from "@/lib/landslide";
import { profileFor, populationLabel } from "@/lib/planProfile";
import type { SourceId } from "@/data/sources";
import type { CityAnalysis, HotspotTarget, PlanIntensity, RiskKey } from "@/lib/types";

/**
 * Önlem başına UYGULAMA MALİYETİ tahmini — tamamen kural/tablo tabanlı, YZ rakam üretmez.
 *
 * Kapsam, bütçe payından geri hesaplanmaz. Önce mikro bölge kaydındaki fiziksel büyüklük
 * okunur (km², km, m³, ağaç, nüfus). Kayıtta yoksa şehrin kendi iklim göstergelerine,
 * İstanbul'daki kayıtlı örneklere oranlanan bir formül uygulanır. Tutar = kapsam × birim fiyat
 * × maliyet endeksi. Bütçe payı (`allocatedM`) ayrıdır; kaydırıcıdaki bütçenin o eyleme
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
  "flood-harvest": {
    actionId: "flood-harvest",
    unit: "bin m³",
    unitSize: 1000,
    unitLabel: "bin m³ taşkın tutma ve kuraklık deposu",
    usd: { low: 120, base: 265, high: 1060 },
    overheadPct: 25,
    overheadBasis: "varsayim",
    opexPct: 3,
    opexBasis: "varsayim",
    basis: "turetme",
    derivation:
      "Depolama birim fiyatı sarnıç ile aynıdır (120–1.060 $/m³). Çökeltme ve arıtma için %25 ek yük ekip varsayımıdır. Tutulan su içme suyu değildir.",
    sources: ["uw-cistern-cost", "angi-cistern-cost"],
  },
  "clean-air-ring": {
    actionId: "clean-air-ring",
    unit: "baca",
    unitSize: 1,
    unitLabel: "baca filtresi",
    usd: { low: 40_000, base: 80_000, high: 200_000 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 5,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation:
      "Küçük tesis torba filtresi için ekip varsayımı: 40–200 bin $, beklenen 80 bin $. Türkiye sanayi bacası için kaynak fiyatı yok.",
    sources: [],
  },
  "clean-heating": {
    actionId: "clean-heating",
    unit: "bin hane",
    unitSize: 1000,
    unitLabel: "bin hanede yalıtım ve verimli ısıtma",
    usd: { low: 3_000, base: 5_700, high: 9_000 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 2,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation: "Ekip varsayımı: hane başına bina kabuğu yalıtımı 3.500 $ + verimli ısıtma dönüşümü 2.200 $ = 5.700 $. Türkiye için kaynaklı birim fiyat bulunamadı; yerel fiyatla teyit edilmelidir.",
    sources: [],
  },
  "farm-irrigation": {
    actionId: "farm-irrigation",
    unit: "ha",
    unitSize: 1,
    unitLabel: "hektar damla sulama",
    usd: { low: 1_500, base: 2_500, high: 4_000 },
    overheadPct: 15,
    overheadBasis: "varsayim",
    opexPct: 3,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation: "Ekip varsayımı: hektar başına damla sulama hattı 2.500 $ (1.500–4.000 $), sayaç ve kayıp-kaçak için %15 ek yük. Kaynaklı birim fiyat yok; yerel teyit gerekir.",
    sources: [],
  },
  "flood-plain": {
    actionId: "flood-plain",
    unit: "km",
    unitSize: 1,
    unitLabel: "km dere yatağı ve taşkın ovası",
    usd: { low: 1.5e6, base: 2.5e6, high: 4e6 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 2,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation: "Ekip varsayımı: dere yatağı rehabilitasyonu 2,5 M$/km (sünger şehirdeki aynı kalem); alt ve üst uç ±%40–60. Kaynaklı birim fiyat yok.",
    sources: [],
  },
  "wind-screen": {
    actionId: "wind-screen",
    unit: "km",
    unitSize: 1,
    unitLabel: "km rüzgâr perdesi (çift ağaç sırası)",
    usd: { low: 71_000, base: 380_000, high: 720_000 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 0,
    opexBasis: "varsayim",
    basis: "turetme",
    derivation: "Ağaç başına 40 yıllık maliyet: alt 142 $ (Tshwane), beklenen 760 $ (Los Angeles), üst 1.440 $ (ABD). Çift sıra, 4 m aralık = 0,5 ağaç/m olduğundan 380 $/m beklenen; km başına 380.000 $.",
    sources: ["iisd-tshwane-trees", "treepeople-la-trees", "usfs-urban-tree-costs"],
  },
  "port-shield": {
    actionId: "port-shield",
    unit: "km rıhtım",
    unitSize: 1,
    unitLabel: "km rıhtım ve drenaj yükseltme",
    usd: { low: 2e6, base: 3.8e6, high: 6e6 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 2,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation: "Ekip varsayımı: yükseltilmiş rıhtım ve taşkın kapağı 3,8 M$/km (Haliç kıyı hattındaki aynı kalem). Liman sahası ve yapı tipine göre çok değişir; kaynaklı birim fiyat yok.",
    sources: [],
  },
  "slope-guard": {
    actionId: "slope-guard",
    unit: "seki",
    unitSize: 1,
    unitLabel: "ıslah sekisi",
    usd: { low: 8_000, base: 18_000, high: 40_000 },
    overheadPct: 0,
    overheadBasis: "varsayim",
    opexPct: 2,
    opexBasis: "varsayim",
    basis: "varsayim",
    derivation: "Birim fiyat ekip varsayımıdır. ÇEM kitapçığı çevirme hendeği ve ıslah sekisini yöntem olarak tarif eder; Türkiye'de doğrulanmış birim fiyat bu dosyada yoktur.",
    sources: [],
  },
};

export interface CostLine {
  item: CostItem;
  title: string;
  /** Proje bütçesinden bu eyleme ayrılan pay (M$). Tahmini maliyet değildir. */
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
  /** Kaydırıcıdaki proje bütçesi (M$). */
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

function stackScope(a: CityAnalysis): ScopeHit {
  const industrial = a.hotspots.filter((h) => /fabrika|sanayi|baca|tesis/i.test(`${h.name} ${h.area} ${h.intervention}`));
  if (industrial.length > 0) {
    const n = industrial.length * 4;
    return { raw: n, from: "kayit", note: `${industrial.length} sanayi mikro bölgesi × 4 baca (ekip varsayımı)` };
  }
  const air = a.scenarios["2053-crisis"].risks.air.value;
  const n = Math.max(1, Math.round((air / 100) * 8));
  return { raw: n, from: "gosterge", note: `Sanayi kaydı yok. Hava riski ${Math.round(air)} / 100 × 8 baca` };
}

function harvestScope(a: CityAnalysis): ScopeHit {
  const hit = cisternScope(a);
  return { ...hit, note: `Taşkın suyunun kuraklık deposu. ${hit.note}` };
}

function coastScope(a: CityAnalysis): ScopeHit {
  const km = sumPattern(hotspotText(a.hotspots.filter((h) => (h.risk as string) === "coastal")), /(\d+(?:[.,]\d+)?)\s*km(?!²)/gi);
  if (km > 0) return { raw: km, from: "kayit", note: `Kıyı mikro bölgesi kaydındaki ${qty(km)} km` };
  const ex = a.reference.coastalExposure;
  if (ex <= 0) return { raw: 0, from: "gosterge", note: "Kıyı maruziyeti yok; kapsam 0 km" };
  return {
    raw: ex * COAST_KM_AT_FULL,
    from: "gosterge",
    note: `Kayıtta km yok. Kıyı maruziyeti ${dec(ex, 2)} × ${COAST_KM_AT_FULL} km (İstanbul Haliç: 0,60 → yaklaşık 7 km)`,
  };
}

function slopeScope(a: CityAnalysis): ScopeHit {
  const count = landslideCount(a.reference.air?.province ?? null);
  const raw = Math.max(2, Math.round(count / 30));
  return {
    raw,
    from: "kayit",
    note: `1959–2013 AFAD kaydı ${qty(count)} olay. Kapsam: 30 olayda 1 ıslah sekisi, en az 2. Birim fiyat ekip varsayımıdır`,
  };
}

function peopleScope(a: CityAnalysis): ScopeHit {
  // Nüfus tabanı tek kaynak: il nüfusu (TÜİK ADNKS yoğunluğu × il alanı). Hazır şehir metni yalnızca il bulunamazsa yedektir.
  const prov = a.reference.air?.province ?? null;
  const prof = profileFor(prov);
  if (prof) return { raw: prof.population, from: "kayit", note: `${prov} ilinin yaklaşık nüfusu ${populationLabel(prof.population)} (TÜİK ADNKS yoğunluğu × il alanı)` };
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

/**
 * Yerel envanter kaydı (km, hektar, hane) olmayan eylemlerde kapsam, bütçe payından geri hesaplanır:
 * kapsam = pay ÷ (beklenen birim fiyat × endeks × ek yük). Bu bir fizibilite değil, "bu bütçe ne kadar iş alır" hesabıdır.
 */
function budgetScope(actionId: string): (a: CityAnalysis) => ScopeHit {
  return (a) => {
    const item = COST_ITEMS[actionId];
    const alloc = a.finance.allocations.find((x) => x.actionId === actionId)?.amountM ?? 0;
    const unit = item.usd.base * a.costIndex * (1 + item.overheadPct / 100);
    return {
      raw: unit > 0 ? (alloc * 1e6) / unit : 0,
      from: "gosterge",
      note: "Bu eylem için yerel envanter kaydı yok; kapsam, bütçe payının birim fiyata bölünmesiyle hesaplandı",
    };
  };
}

const SCOPE_OF: Record<string, (a: CityAnalysis) => ScopeHit> = {
  "clean-heating": budgetScope("clean-heating"),
  "farm-irrigation": budgetScope("farm-irrigation"),
  "flood-plain": budgetScope("flood-plain"),
  "wind-screen": budgetScope("wind-screen"),
  "port-shield": budgetScope("port-shield"),
  "sponge-city": spongeScope,
  "cool-corridors": (a) => treeScope(a, "heat"),
  "digital-cistern": cisternScope,
  "golden-horn-chain": coastScope,
  "early-warning": peopleScope,
  "clean-air-ring": stackScope,
  "flood-harvest": harvestScope,
  "slope-guard": slopeScope,
};

const REAL_UNIT: Record<string, string> = {
  "clean-heating": "hane",
  "farm-irrigation": "ha",
  "flood-plain": "km",
  "wind-screen": "km",
  "port-shield": "km",
  "sponge-city": "km²",
  "cool-corridors": "ağaç",
  "digital-cistern": "m³",
  "golden-horn-chain": "km",
  "early-warning": "kişi",
  "clean-air-ring": "baca",
  "flood-harvest": "m³",
  "slope-guard": "seki",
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

export interface WorkLine {
  name: string;
  /** Ne inşa edildiği, tek cümle. */
  spec: string;
  quantity: number;
  unit: string;
  /** Maliyet endeksi uygulanmış birim fiyat (USD). */
  unitUsd: number;
  amountM: number;
  /** Birim fiyatın dayanağı: kaynaktan, kaynaktan türetme ya da ekip varsayımı. */
  basis: Basis;
  sources: SourceId[];
  note?: string;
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

/**
 * İş kalemi birim fiyatlarının dayanağı (kalem adına göre). Burada olmayan kalem ekip varsayımıdır.
 * Yalnızca bir kaynakta gerçekten gördüğümüz rakamlar "kaynak"/"turetme" olur; geri kalanı açıkça varsayımdır.
 */
const PART_META: Record<string, { basis: Basis; sources?: SourceId[]; note?: string }> = {
  "Rüzgâr perdesi": { basis: "turetme", sources: ["treepeople-la-trees"], note: "760 $/ağaç (40 yıllık) × 2 sıra ÷ 4 m aralık = 380 $/m." },
  "Koridor ağaçlandırması": { basis: "turetme", sources: ["treepeople-la-trees"], note: "Los Angeles yıllık ≈19 $ × 40 yıl = 760 $/ağaç." },
  "Yeşil kuşak": { basis: "turetme", sources: ["treepeople-la-trees"], note: "Serin koridorla aynı 760 $/ağaç." },
  "Çatı ve cephe sabitleme": {
    basis: "kaynak",
    sources: ["ibhs-roof-strap"],
    note: "IBHS: çatıyı temele bağlamak konut/küçük işyeri başına 1.500–2.000 $'ın altında; üst sınır alındı (ABD, doğrulanacak).",
  },
  "Anemometre istasyonu": {
    basis: "kaynak",
    sources: ["nsw-dpi-aws"],
    note: "Paket fiyatı: sıcaklık, nem, rüzgâr, yağış ve telemetri dahil ≈6.500 $. Yalnız rüzgâr sensörü daha ucuz olabilir.",
  },
  "Serin çatı": {
    basis: "varsayim",
    sources: ["lbnl-cool-roof"],
    note: "LBNL aralığı ≈5–48 $/m² (yalnız malzeme). 28 $/m² bu aralığın içinde, işçilik dahil ekip seçimidir.",
  },
  "Mahalle hava sensörü": {
    basis: "turetme",
    sources: ["clarity-lcs"],
    note: "Düşük maliyetli sensör 100–500 $ + yıllık işletme 0–200 $ × 5 yıl; üst uç (≈1.500 $). Referans sınıfı monitör 15.000–40.000 $.",
  },
  "Yaşayan kıyı kuşağı": {
    basis: "varsayim",
    sources: ["noaa-living-shoreline"],
    note: "NOAA aralığı ≈3,3–16 M$/km. 1,2 M$/km bu aralığın altında kalır; maliyet düşük tahmin edilmiş olabilir.",
  },
};
const metaOf = (name: string) => {
  const m = PART_META[name];
  return { basis: (m?.basis ?? "varsayim") as Basis, sources: (m?.sources ?? []) as SourceId[], note: m?.note };
};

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

const SHARE_RECIPES: Record<string, { basis: string; parts: SharePart[]; byBand?: Partial<Record<PlanIntensity, { basis: string; parts: SharePart[] }>> }> = {
  "cool-corridors": {
    basis: "Fon beş işe bölünür. Ağaç birim fiyatı 40 yıllık dikim ve bakımdır (760 $). Diğer birim fiyatlar ve paylar ekip varsayımıdır.",
    parts: [
      { name: "Koridor ağaçlandırması", spec: "En sıcak mahallelerde sokak ağacı: kök hacmi, sulama çukuru ve ilk yıl destek.", share: 0.5, unitUsd: 760, unit: "ağaç" },
      { name: "Serin çatı", spec: "Yüksek yansıtıcılıklı kaplama. Çatı yüzey sıcaklığını düşürmek için açık renk, nefes alan katman.", share: 0.3, unitUsd: 28, unit: "m²" },
      { name: "Gölgeli yaya aksı", spec: "Pergola veya sık ağaç hizası, yaya genişliğinde gölge. Direk aralığı yaklaşık 4 m.", share: 0.15, unitUsd: 520, unit: "m" },
      { name: "Yer termal istasyonu", spec: "Yüzey sıcaklığı ölçer. Uydu haritasındaki öncelik sırasını mevsimsel olarak günceller.", share: 0.05, unitUsd: 4_500, unit: "istasyon" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon ağaca gider. Birim fiyat 40 yıllık dikim ve bakımdır (760 $). Paylar ekip varsayımıdır.",
        parts: [
          { name: "Sokak ve avlu ağacı", spec: "Kök hacmi, sulama çukuru ve ilk yıl destek. Kuraklık eşikteyse tür kuraklığa dayanıklı seçilir.", share: 0.85, unitUsd: 760, unit: "ağaç" },
          { name: "Gölgeli yaya aksı", spec: "Ağaç hizası, yaya genişliğinde gölge. Direk aralığı yaklaşık 4 m.", share: 0.15, unitUsd: 520, unit: "m" },
        ],
      },
    },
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
    basis: "Fon türbin, perde ve sabitleme arasında bölünür. Türbin birim fiyatı küçük türbin için ekip varsayımıdır (4.000 $/kW). Anemometre paket fiyatı 6.500 $'dır. Büyük santral fiyatı değildir.",
    parts: [
      { name: "Küçük rüzgar türbini", spec: "Çatı veya sanayi çatısı, 10 m. Yıllık ortalama 6 m/s altındaysa büyük santral kurulmaz.", share: 0.35, unitUsd: 4_000, unit: "kW" },
      { name: "Rüzgâr perdesi", spec: "Hakim rüzgara dik çift ağaç sırası. 4 m aralık, 760 $/ağaç yaşam döngüsünden 380 $/m.", share: 0.3, unitUsd: 380, unit: "m" },
      { name: "Çatı ve cephe sabitleme", spec: "Çatı kaplaması, baca ve sundurma bağlantılarının fırtına kontrolü.", share: 0.25, unitUsd: 1_800, unit: "yapı" },
      { name: "Anemometre istasyonu", spec: "10 m rüzgar hızı ve yönü. Üretim ve fırtına eşiğini birlikte ölçer.", share: 0.1, unitUsd: 6_500, unit: "istasyon" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon çatı tipi türbine gider. 4.000 $/kW ekip varsayımıdır. Anemometre 6.500 $. Perde ve sabitleme programı açılmaz.",
        parts: [
          { name: "Çatı tipi türbin", spec: "1–5 kW, çatı veya avlu direği. Ortalama rüzgar büyük santral eşiğinin altında olduğu için yalnızca küçük türbin.", share: 0.8, unitUsd: 4_000, unit: "kW" },
          { name: "Anemometre istasyonu", spec: "Üretimi ve eşiği ölçer. Fırtına kalkanı bu bantta yok.", share: 0.2, unitUsd: 6_500, unit: "istasyon" },
        ],
      },
    },
  },
  "flood-harvest": {
    basis: "Fon tutma, arıtma ve kuraklık deposu arasında bölünür. Depo fiyatı sarnıçla aynı 331 $/m³ (265 $ + %25 ek yük). Diğer fiyatlar ekip varsayımıdır. Su içme suyu değildir.",
    parts: [
      { name: "Tutma havuzu", spec: "Taşkın pikini kesen gölet. Dip savak, 24 saatte kontrollü boşalma.", share: 0.4, unitUsd: 75, unit: "m³" },
      { name: "Çökeltme ve arıtma", spec: "Kum tutucu ve kaba filtre. Çıkış sulama ve sanayi prosesine gider.", share: 0.3, unitUsd: 180, unit: "m³" },
      { name: "Kuraklık deposu", spec: "Arıtılmış taşkın suyunun kurak aya saklandığı kapalı tank.", share: 0.25, unitUsd: 331, unit: "m³" },
      { name: "Seviye ve vana", spec: "Havuz dolunca depoya alan otomatik vana ve seviye ölçer.", share: 0.05, unitUsd: 25_000, unit: "istasyon" },
    ],
  },
  "clean-air-ring": {
    basis: "Fon filtre, yer seçimi ve ölçüme bölünür. Baca filtresi birim fiyatı küçük tesis için ekip varsayımıdır (80.000 $). Sensör 1.500 $, ağaç 760 $.",
    parts: [
      { name: "Baca filtresi", spec: "Mevcut tesiste torba filtre veya eşdeğeri. Sürekli toz ölçümü çıkışa bağlanır.", share: 0.4, unitUsd: 80_000, unit: "baca" },
      { name: "YZ yer seçimi", spec: "Yeni tesis için konut mesafesi, inversiyon çukuru ve rüzgar koridoru skoru. Bir kurulum.", share: 0.25, unitUsd: 60_000, unit: "kurulum" },
      { name: "Yeşil kuşak", spec: "Koridoru kapatmayan ağaç sırası. Kış inversiyonunda sokak kanyonunu havalandırır.", share: 0.2, unitUsd: 760, unit: "ağaç" },
      { name: "Mahalle hava sensörü", spec: "PM2.5 ölçer. Filtre çıkışı ve mahalle değerini aynı eşikte izler.", share: 0.15, unitUsd: 1_500, unit: "sensör" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta yer seçimi programı yok. Fon mevcut bacanın filtresine ve ölçüme gider. Filtre fiyatı ekip varsayımıdır.",
        parts: [
          { name: "Baca filtresi", spec: "Mevcut tesiste torba filtre veya eşdeğeri.", share: 0.7, unitUsd: 80_000, unit: "baca" },
          { name: "Mahalle hava sensörü", spec: "Filtre çıkışı ile mahalle PM2.5 aynı ekranda.", share: 0.3, unitUsd: 1_500, unit: "sensör" },
        ],
      },
    },
  },
  "clean-heating": {
    basis: "Fon yalıtım, ısıtma dönüşümü, ölçüm ve uyarı modeline bölünür. Tüm birim fiyatlar ekip varsayımıdır (yalıtım 3.500 $, ısıtma 2.200 $ hane başına); mahalle sensörü 1.500 $.",
    parts: [
      { name: "Bina kabuğu yalıtımı", spec: "Dış duvar ve çatı yalıtımı, pencere sızdırmazlığı. Isıtma yükünü ve yakıt tüketimini düşürür.", share: 0.5, unitUsd: 3_500, unit: "hane" },
      { name: "Verimli ısıtma dönüşümü", spec: "Kömür ve kalitesiz yakıtlı sobanın verimli ısıtma sistemine dönüşümü.", share: 0.3, unitUsd: 2_200, unit: "hane" },
      { name: "Mahalle hava sensörü", spec: "PM2.5 ölçer. Dönüşen mahalle ile dönüşmeyen mahalle aynı eşikte izlenir.", share: 0.1, unitUsd: 1_500, unit: "sensör" },
      { name: "Kış inversiyon uyarı modeli", spec: "Meteoroloji ve sensör verisinden inversiyon günü uyarısı. Tek kurulum.", share: 0.1, unitUsd: 45_000, unit: "kurulum" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon yalıtım ve ısıtma dönüşümüne gider. Birim fiyatlar ekip varsayımıdır.",
        parts: [
          { name: "Bina kabuğu yalıtımı", spec: "Dış duvar ve çatı yalıtımı, pencere sızdırmazlığı.", share: 0.55, unitUsd: 3_500, unit: "hane" },
          { name: "Verimli ısıtma dönüşümü", spec: "Kömür ve kalitesiz yakıtlı sobanın verimli ısıtma sistemine dönüşümü.", share: 0.35, unitUsd: 2_200, unit: "hane" },
          { name: "Mahalle hava sensörü", spec: "PM2.5 ölçer.", share: 0.1, unitUsd: 1_500, unit: "sensör" },
        ],
      },
    },
  },
  "farm-irrigation": {
    basis: "Fon damla sulama, sayaç ve sensöre bölünür. Tüm birim fiyatlar ekip varsayımıdır; yerel fiyatla teyit edilmelidir.",
    parts: [
      { name: "Damla sulama hattı", spec: "Ana boru, yan boru ve damlatıcı. Salma sulamaya göre su kaybını azaltır.", share: 0.6, unitUsd: 2_500, unit: "ha" },
      { name: "Sulama sayacı ve kayıp-kaçak tespiti", spec: "Kanal ve boru hattında debi ölçer. Gece debisi eşiğiyle kaçak bayrağı.", share: 0.25, unitUsd: 220, unit: "sayaç" },
      { name: "Toprak nemi sensörü", spec: "Kök bölgesi nemini ölçer; sulama çizelgesini veriye bağlar.", share: 0.15, unitUsd: 450, unit: "sensör" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon damla sulama hattına ve sayaca gider. Birim fiyatlar ekip varsayımıdır.",
        parts: [
          { name: "Damla sulama hattı", spec: "Ana boru, yan boru ve damlatıcı.", share: 0.8, unitUsd: 2_500, unit: "ha" },
          { name: "Sulama sayacı", spec: "Kanal ve boru hattında debi ölçer.", share: 0.2, unitUsd: 220, unit: "sayaç" },
        ],
      },
    },
  },
  "flood-plain": {
    basis: "Fon dere yatağı, tutma hacmi ve istasyon ağına bölünür. Dere yatağı 2,5 M$/km, istasyon 25.000 $, tutma hacmi 75 $/m³: ekip varsayımıdır.",
    parts: [
      { name: "Dere yatağı rehabilitasyonu", spec: "Daralmış yatağın genişletilmesi, doğal taşkın sekisi ve şev bitkilendirmesi.", share: 0.5, unitUsd: 2_500_000, unit: "km" },
      { name: "Yeşil tutma hacmi", spec: "Taşkın ovasında yağmur göleti ve depolama; dip savak ve 24 saatte boşalma.", share: 0.3, unitUsd: 75, unit: "m³" },
      { name: "Havza yağış ve seviye istasyonu", spec: "Yağış ve dere seviyesi. Uyarı eşiğini havzaya göre kalibre eder.", share: 0.2, unitUsd: 25_000, unit: "istasyon" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon dere yatağına ve tutma hacmine gider. Fiyatlar ekip varsayımıdır.",
        parts: [
          { name: "Dere yatağı rehabilitasyonu", spec: "Daralmış yatağın genişletilmesi ve şev bitkilendirmesi.", share: 0.65, unitUsd: 2_500_000, unit: "km" },
          { name: "Yeşil tutma hacmi", spec: "Yağmur göleti ve depolama; dip savak.", share: 0.35, unitUsd: 75, unit: "m³" },
        ],
      },
    },
  },
  "wind-screen": {
    basis: "Fon rüzgâr perdesi, çatı sabitleme ve anemometreye bölünür. Perde 380 $/m (760 $ ağaç ÷ 2); anemometre 6.500 $ kaynaklı; sabitleme birim fiyatı doğrulanacak.",
    parts: [
      { name: "Rüzgâr perdesi", spec: "Hakim rüzgara dik çift ağaç sırası. 4 m aralık, 760 $/ağaç yaşam döngüsünden 380 $/m.", share: 0.45, unitUsd: 380, unit: "m" },
      { name: "Çatı ve cephe sabitleme", spec: "Çatı kaplaması, baca ve sundurma bağlantılarının fırtına kontrolü.", share: 0.4, unitUsd: 1_800, unit: "yapı" },
      { name: "Anemometre istasyonu", spec: "10 m rüzgar hızı ve yönü. Fırtına eşiğini ölçer.", share: 0.15, unitUsd: 6_500, unit: "istasyon" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon rüzgâr perdesine ve anemometreye gider. Çatı sabitleme programı açılmaz.",
        parts: [
          { name: "Rüzgâr perdesi", spec: "Hakim rüzgara dik çift ağaç sırası. 380 $/m.", share: 0.8, unitUsd: 380, unit: "m" },
          { name: "Anemometre istasyonu", spec: "10 m rüzgar hızı ve yönü.", share: 0.2, unitUsd: 6_500, unit: "istasyon" },
        ],
      },
    },
  },
  "port-shield": {
    basis: "Fon rıhtım, vinç sabitleme ve meteoroloji istasyonuna bölünür. Rıhtım 3,8 M$/km ve vinç sabitleme birim fiyatı ekip varsayımıdır; anemometre 6.500 $ kaynaklıdır.",
    parts: [
      { name: "Rıhtım ve drenaj yükseltme", spec: "Yükseltilmiş rıhtım ve sahada yağış drenajı; taşkın ve dalga kabarmasında sahayı korur.", share: 0.45, unitUsd: 3_800_000, unit: "km" },
      { name: "Vinç ve yığın sabitleme", spec: "Fırtına eşiğinde vinç ve konteyner yığınının bağlanması.", share: 0.35, unitUsd: 250_000, unit: "vinç" },
      { name: "Anemometre istasyonu", spec: "Liman sahasında 10 m rüzgar hızı ve yönü; eşikte operasyonu durdurma uyarısı.", share: 0.2, unitUsd: 6_500, unit: "istasyon" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon rıhtım drenajına ve meteoroloji istasyonuna gider. Vinç sabitleme programı açılmaz.",
        parts: [
          { name: "Rıhtım ve drenaj yükseltme", spec: "Sahada yağış drenajı ve düşük kot düzeltmesi.", share: 0.85, unitUsd: 3_800_000, unit: "km" },
          { name: "Anemometre istasyonu", spec: "Liman sahasında 10 m rüzgar hızı ve yönü.", share: 0.15, unitUsd: 6_500, unit: "istasyon" },
        ],
      },
    },
  },
  "slope-guard": {
    basis: "Fon çevirme hendeği, ıslah sekisi, eğimölçer ve yağmur ölçere bölünür. Yöntem ÇEM heyelan kitapçığındandır. Birim fiyatlar ekip varsayımıdır.",
    parts: [
      { name: "Çevirme hendeği", spec: "Yamaç üstünden gelen yüzey suyunu kayma kütlesinin dışına alır.", share: 0.4, unitUsd: 85, unit: "m" },
      { name: "Islah sekisi", spec: "Dere ve yamaçta küçük tutucu eşik. Malzemeyi aşağı taşımadan tutar.", share: 0.35, unitUsd: 18_000, unit: "seki" },
      { name: "Eğimölçer", spec: "Aktif kaymada yer değiştirme. Eşik aşılınca uyarı üretir.", share: 0.15, unitUsd: 4_500, unit: "adet" },
      { name: "Yağmur ölçer", spec: "Yağış eşiği. Heyelan uyarısını yağışa bağlar.", share: 0.1, unitUsd: 2_200, unit: "istasyon" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon çevirme hendeğine ve yağmur ölçere gider. Islah sekisi ve eğimölçer programı açılmaz. Birim fiyatlar ekip varsayımıdır.",
        parts: [
          { name: "Çevirme hendeği", spec: "Yamaç üstünden gelen yüzey suyunu kayma kütlesinin dışına alır.", share: 0.85, unitUsd: 85, unit: "m" },
          { name: "Yağmur ölçer", spec: "Yağış eşiği. Heyelan uyarısını yağışa bağlar.", share: 0.15, unitUsd: 2_200, unit: "istasyon" },
        ],
      },
    },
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
        ...metaOf(p.name),
      };
    }),
  );
}

/**
 * Karttaki fonun iş kalemleri. Tutarlar paylarla fonu böler ve toplama eşit olur.
 * Sünger şehirde miktarlar, 22 M$/km² referansının altı işe ayrılmasından gelir.
 */
export function workBreakdown(actionId: string, amountM: number, costIndex: number, intensity?: PlanIntensity): WorkBreakdown | null {
  if (amountM <= 0 || costIndex <= 0) return null;
  if (actionId === "sponge-city") {
    const km2 = (amountM * 1e6) / (22e6 * costIndex);
    const lines = withRemainder(
      amountM,
      SPONGE_PER_KM2.map((p) => {
        const unitUsd = p.unitUsd * costIndex;
        const quantity = p.perKm2 * km2;
        return { name: p.name, spec: p.spec, unit: p.unit, unitUsd, quantity, amountM: (quantity * unitUsd) / 1e6, ...metaOf(p.name) };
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
  const picked = (intensity && recipe.byBand?.[intensity]) || recipe;
  return { lines: fromShares(amountM, costIndex, picked.parts), basis: picked.basis + indexLabel(costIndex) };
}
