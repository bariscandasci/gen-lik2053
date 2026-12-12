import { PROVINCE_PROFILES, type ProvinceProfile } from "@/data/provinceProfile";

/**
 * Savunma planının KONUM BAĞLAMI. Eylem seçimi yalnızca 5 risk puanına değil, ilin nüfus, ekonomik yapı, liman, kıyı ve
 * arazi özelliklerine de bakar. Eşikler burada tek yerde durur; plan, açıklamalar ve testler aynı kuralı kullanır.
 *
 * Her kural veriden okunur (src/data/provinceProfile.ts); elle yazılmış il bilgisi yalnızca `SEAS_OF` tablosundadır
 * ve testte, kıyısı olan illerle birebir eşleştiği doğrulanır.
 */

/** Yoğun yerleşim: nüfus yoğunluğu (kişi/km²) ya da yaklaşık nüfus. Türkiye ortalaması ≈ 112 kişi/km². */
export const DENSE_PER_KM2 = 150;
export const DENSE_POPULATION = 1_000_000;
/** Sanayi kaynaklı hava kirliliği: sanayinin katma değer payı ya da imalatın payı (%). */
export const INDUSTRIAL_SHARE = 30;
export const MANUFACTURING_SHARE = 25;
/** Tarım ağırlıklı ekonomi: tarımın katma değer payı (%). */
export const AGRARIAN_SHARE = 12;
/** Liman ve lojistik ekseni: yıllık yük elleçleme (milyon ton). */
export const PORT_MT = 5;
/** Yüksek yayla: örneklenmiş ortalama rakım (m). Kışın konut ısınması hava kirliliğini belirler. */
export const HIGHLAND_M = 1500;
/**
 * Rüzgar enerjisi eşiği. Büyük rüzgar santrali yaklaşık 6 m/s hub yüksekliği ister. ERA5 verimiz 10 m'dedir;
 * kuvvet yasasıyla (α ≈ 0,143) 100 m / 10 m oranı 1,39 olduğundan eşik 6 / 1,39 ≈ 4,3 m/s (10 m) alınır.
 */
export const WIND_TURBINE_MIN_10M = 4.3;

/** Kıyısı olan 28 il ve baktıkları denizler (coğrafya bilgisi; testte profil kıyı uzunluğuyla çapraz doğrulanır). */
export const SEAS_OF: Record<string, string[]> = {
  Kırklareli: ["Karadeniz"],
  İstanbul: ["Karadeniz", "Marmara"],
  Kocaeli: ["Karadeniz", "Marmara"],
  Sakarya: ["Karadeniz"],
  Düzce: ["Karadeniz"],
  Zonguldak: ["Karadeniz"],
  Bartın: ["Karadeniz"],
  Kastamonu: ["Karadeniz"],
  Sinop: ["Karadeniz"],
  Samsun: ["Karadeniz"],
  Ordu: ["Karadeniz"],
  Giresun: ["Karadeniz"],
  Trabzon: ["Karadeniz"],
  Rize: ["Karadeniz"],
  Artvin: ["Karadeniz"],
  Tekirdağ: ["Marmara"],
  Yalova: ["Marmara"],
  Bursa: ["Marmara"],
  Çanakkale: ["Ege", "Marmara"],
  Balıkesir: ["Ege", "Marmara"],
  Edirne: ["Ege"],
  İzmir: ["Ege"],
  Aydın: ["Ege"],
  Muğla: ["Ege", "Akdeniz"],
  Antalya: ["Akdeniz"],
  Mersin: ["Akdeniz"],
  Adana: ["Akdeniz"],
  Hatay: ["Akdeniz"],
};

export interface PlanFacts {
  province: string;
  profile: ProvinceProfile;
  /** Yoğun yerleşim: kent ormanı, sünger şehir ve sarnıç gibi kent altyapısı anlamlıdır. */
  dense: boolean;
  /** Sanayi kaynaklı hava kirliliği: baca filtresi anlamlıdır. */
  industrial: boolean;
  /** Tarım ağırlıklı: tarımsal su verimliliği anlamlıdır. */
  agrarian: boolean;
  /** Liman ve lojistik ekseni. */
  port: boolean;
  /** Yüksek yayla: kışın konut ısınması belirleyicidir. */
  highland: boolean;
  coastal: boolean;
  seas: string[];
  /** Büyük ölçekli rüzgar enerjisi için yeterli 10 m ortalama rüzgar. */
  turbineSuitable: boolean;
  windMean10m: number;
}

export function profileFor(province: string | null | undefined): ProvinceProfile | null {
  return (province && PROVINCE_PROFILES[province]) || null;
}

/** İl profilinden karar bayrakları. İl bilinmiyorsa (ülke dışı vb.) null: plan genel şablona düşer. */
export function factsFor(province: string | null | undefined, windMean10m: number): PlanFacts | null {
  const profile = profileFor(province);
  if (!profile || !province) return null;
  return {
    province,
    profile,
    dense: profile.density >= DENSE_PER_KM2 || profile.population >= DENSE_POPULATION,
    industrial: profile.gva.industry >= INDUSTRIAL_SHARE || profile.gva.manufacturing >= MANUFACTURING_SHARE,
    agrarian: profile.gva.agri >= AGRARIAN_SHARE,
    port: profile.portMt >= PORT_MT,
    highland: profile.terrain.mean >= HIGHLAND_M,
    coastal: profile.coastKm > 0,
    seas: SEAS_OF[province] ?? [],
    turbineSuitable: windMean10m >= WIND_TURBINE_MIN_10M,
    windMean10m,
  };
}

const n0 = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 0 });
const n1 = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function populationLabel(pop: number): string {
  return pop >= 1_000_000 ? `${n1(pop / 1e6)} milyon` : `${n0(Math.round(pop / 1000))} bin`;
}

/** Kart açıklamalarında kullanılan, ilin bu eylemi neden gerektirdiğini gösteren kısa olgu cümleleri. */
export const factText = {
  people: (f: PlanFacts) => `${f.province} nüfusu yaklaşık ${populationLabel(f.profile.population)}, yoğunluk ${n0(f.profile.density)} kişi/km²`,
  industry: (f: PlanFacts) => `sanayinin katma değer payı %${n1(f.profile.gva.industry)} (imalat %${n1(f.profile.gva.manufacturing)})`,
  agri: (f: PlanFacts) => `tarımın katma değer payı %${n1(f.profile.gva.agri)}`,
  port: (f: PlanFacts) => `liman başkanlıklarında yılda ${n1(f.profile.portMt)} milyon ton yük elleçleniyor (${f.profile.ports.slice(0, 3).join(", ")})`,
  elevation: (f: PlanFacts) => `ortalama rakım ${n0(f.profile.terrain.mean)} m`,
  coast: (f: PlanFacts) => `${f.seas.join(" ve ")} kıyısı`,
  trade: (f: PlanFacts) => `ticaret, ulaştırma ve konaklama payı %${n1(f.profile.gva.trade)}`,
};
