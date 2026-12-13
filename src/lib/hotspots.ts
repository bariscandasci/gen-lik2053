import type { HotspotDef, HotspotTarget, RiskKey } from "@/lib/types";

/** Faz-1'de bütçenin mikro bölgelere ayrılan payı; kalan pay şehir geneli sistemlere (erken uyarı, veri altyapısı) gider. */
export const PHASE1_SHARE = 0.7;
const MAX_SEVERITY = 1.35;

const GENERIC_TEMPLATES: Record<Exclude<RiskKey, "quake">, Omit<HotspotDef, "id" | "lat" | "lon">> = {
  heat: {
    name: "Yoğun Yapılaşma Isı Adası",
    risk: "heat",
    severity: 1.1,
    area: "Merkezî iş alanı ve yoğun konut dokusu",
    exposed: "Yaşlı ve açık havada çalışan nüfus",
    intervention: "Gölge koridorları, serin çatı programı ve sıcak hava dalgası serinleme merkezleri",
  },
  flood: {
    name: "Ana Drenaj Havzası",
    risk: "flood",
    severity: 1.15,
    area: "En geçirimsiz alt havza",
    exposed: "Dere yatağı çevresindeki mahalleler",
    intervention: "Biyo-hendek, yağmur bahçesi, retansiyon havuzu ve geçirgen kaplama",
  },
  drought: {
    name: "İçme Suyu Toplama Havzası",
    risk: "drought",
    severity: 1,
    area: "Rezervuar ve akifer besleme alanı",
    exposed: "Kentin içme suyu arzı",
    intervention: "Havza koruma bandı, akıllı sayaçla kaçak tespiti, yağmur suyu hasadı",
  },
  wind: {
    name: "Rüzgâra Açık Yamaç ve Kıyı Şeridi",
    risk: "wind",
    severity: 1.1,
    area: "Açık, ağaçsız ve yüksek rüzgar hızlı kenar mahalleler",
    exposed: "Çatı, cephe, enerji hatları ve açık hava altyapısı",
    intervention: "Rüzgâr perdesi ağaç sıraları, çatı ve cephe sabitleme denetimi, fırtına erken uyarısı ve vinç/geçici yapı güvenliği",
  },
  air: {
    name: "Kış Hava Kirliliği Odağı",
    risk: "air",
    severity: 1.05,
    area: "Yoğun ısınma ve trafik kaynaklı emisyon bölgesi",
    exposed: "Çocuklar, yaşlılar ve solunum hastaları",
    intervention: "Düşük emisyon bölgesi, ısı pompası dönüşümü, sanayi bacası sensörleri ve mahalle bazlı hava uyarısı",
  },
  landslide: {
    name: "Aktif Yamaç ve Yerleşim Kenarı",
    risk: "landslide",
    severity: 1.15,
    area: "Eğimli yerleşim kenarı ve dere yamacı",
    exposed: "Yamaçtaki konut ve yol",
    intervention: "Çevirme hendeği, ıslah sekisi ve yağış eşiğiyle erken uyarı",
  },
};

const GENERIC_OFFSETS: Record<Exclude<RiskKey, "quake">, [number, number]> = {
  heat: [0, 0],
  flood: [-0.035, 0.03],
  drought: [0.05, -0.04],
  wind: [-0.02, -0.05],
  air: [0.03, 0.04],
  landslide: [0.04, 0.02],
};

export function genericHotspots(lat: number, lon: number, risksByPriority: RiskKey[]): HotspotDef[] {
  return risksByPriority
    .filter((r): r is Exclude<RiskKey, "quake"> => r !== "quake")
    .map((risk) => ({
      ...GENERIC_TEMPLATES[risk],
      id: `generic-${risk}`,
      lat: lat + GENERIC_OFFSETS[risk][0],
      lon: lon + GENERIC_OFFSETS[risk][1],
    }));
}

/** Öncelik = 2053 kriz riski × yerel şiddet / azami şiddet (0–100). İlk 3 bölge Faz-1 bütçesini önceliğe göre paylaşır. */
export function rankHotspots(defs: HotspotDef[], crisisRisks: Record<RiskKey, number>, budgetM: number): HotspotTarget[] {
  const scored = defs
    .map((d) => ({ def: d, raw: crisisRisks[d.risk] * d.severity }))
    .sort((a, b) => b.raw - a.raw)
    .slice(0, 3);
  const total = scored.reduce((s, x) => s + x.raw, 0) || 1;
  return scored.map((x, i) => ({
    ...x.def,
    rank: i + 1,
    priority: Math.round(Math.min(100, x.raw / MAX_SEVERITY)),
    budgetM: Math.round(((budgetM * PHASE1_SHARE * x.raw) / total) * 10) / 10,
  }));
}
