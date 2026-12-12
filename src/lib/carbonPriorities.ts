import { CITY_CARBON_INTENSITY, NATIONAL_CARBON_INTENSITY } from "@/data/carbon";
import type { SourceId } from "@/data/sources";
import { factText, factsFor, type PlanFacts } from "@/lib/planProfile";
import { estimateWind } from "@/lib/wind";

/**
 * Karbon azaltımında ÖNCELİKLİ ALANLAR: kural tabanlı, rakam üretmez.
 * Her kural il profilinden (nüfus, ekonomik yapı, liman, kıyı, rakım, rüzgâr) ve varsa TEPAV karbon yoğunluğundan okunur.
 * Eşikler `planProfile.ts` içindedir ve ekip varsayımıdır; "şu kadar ton azalır" iddiası yapılmaz (il bazında kaynaklı veri yok).
 */
export interface CarbonPriority {
  id: string;
  title: string;
  /** Kuralın neden tetiklendiği: ilin kendi verisinden olgu cümlesi. */
  why: string;
  /** Ne yapılabileceğine dair genel yön (rakamsız). */
  direction: string;
  /** Sıralama puanı (yüksek = önce). */
  weight: number;
}

export const CARBON_PRIORITY_SOURCES: SourceId[] = ["carbon-tuik-2023", "carbon-tepav-atlas"];

/** Ulusal envanterde enerji kaynaklı payın baskın olduğu (TÜİK 2023 ≈ %74) için enerji, bina ve ulaşım hep listededir. */
export function carbonPriorities(province: string | null | undefined, cityId?: string, windMean10m?: number): CarbonPriority[] {
  const wind = windMean10m ?? (province ? estimateWind(province, 2026).mean : 0);
  const f: PlanFacts | null = factsFor(province, wind);
  if (!f) return [];
  const out: CarbonPriority[] = [];
  const intensity = cityId ? CITY_CARBON_INTENSITY[cityId] : undefined;

  if (f.industrial) {
    const extra = intensity !== undefined && intensity >= 2 * NATIONAL_CARBON_INTENSITY ? `; karbon yoğunluğu ${intensity.toLocaleString("tr-TR")} kg CO₂/USD, Türkiye ortalamasının (≈ ${NATIONAL_CARBON_INTENSITY.toLocaleString("tr-TR")}) en az iki katı` : "";
    out.push({
      id: "industry",
      title: "Sanayi enerjisi ve enerji verimliliği",
      why: `${factText.industry(f)}${extra}.`,
      direction: "Fabrikalarda verimlilik ve atık ısı geri kazanımı, kömür/ağır akaryakıttan elektrifikasyona ve doğal gaz/yenilenebilire geçiş, ölçüm ve izleme.",
      weight: 90 + (intensity !== undefined && intensity >= 2 * NATIONAL_CARBON_INTENSITY ? 10 : 0),
    });
  }
  if (f.port) {
    out.push({
      id: "port",
      title: "Liman, gemi ve lojistik emisyonları",
      why: `${factText.port(f)}.`,
      direction: "Limanda kıyıdan elektrik (gemi bağlandığında motoru kapatma), liman içi ekipmanın elektrifikasyonu, demiryolu ve kombine taşıma payının artırılması.",
      weight: 70,
    });
  }
  if (f.dense) {
    out.push({
      id: "transport",
      title: "Toplu taşıma, bisiklet-yaya ve ulaşım",
      why: `${factText.people(f)}; yoğun yerleşimde araç kullanımı ve bina enerjisi salımı belirler.`,
      direction: "Raylı sistem ve otobüs hatlarının güçlendirilmesi, elektrikli filo, yürünebilir ve bisiklet dostu mahalleler.",
      weight: 80,
    });
    out.push({
      id: "buildings",
      title: "Bina yalıtımı ve verimli ısıtma-soğutma",
      why: `${factText.people(f)}; konut ve hizmet binaları kentsel enerji talebinin büyük kısmını oluşturur.`,
      direction: "Mevcut binalarda yalıtım ve verimli kazan/ısı pompası, yeni binalarda enerji performansı şartı, serin çatı ve gölgeleme ile soğutma yükünün azaltılması.",
      weight: 75,
    });
  }
  if (f.highland) {
    out.push({
      id: "heating",
      title: "Temiz konut ısıtması",
      why: `${factText.elevation(f)}; uzun kışta konut ısıtması hem salımı hem hava kirliliğini belirler.`,
      direction: "Kömürden doğal gaza ve ısı pompasına geçiş, bölgesel ısıtma, bina yalıtımı. (Savunma planındaki temiz ısıtma eylemiyle örtüşür.)",
      weight: 72,
    });
  }
  if (f.turbineSuitable) {
    out.push({
      id: "wind",
      title: "Yenilenebilir elektrik (rüzgâr)",
      why: `ortalama rüzgâr 10 m yükseklikte ≈ ${f.windMean10m.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} m/s; büyük rüzgâr santrali için eşiğin (≈ 4,3 m/s) üstünde.`,
      direction: "Rüzgâr ve çatı güneşi ile şebeke karbonunu düşürmek; elektriği olan her eylemin (ısı pompası, elektrikli ulaşım) karbon yararı artar.",
      weight: 60,
    });
  }
  if (f.agrarian) {
    out.push({
      id: "agri",
      title: "Tarım: gübre, sulama pompası ve atık",
      why: `${factText.agri(f)}.`,
      direction: "Verimli sulama (pompa enerjisi), gübre yönetimi, tarımsal atığın değerlendirilmesi, mera ve toprak karbonunun korunması.",
      weight: 55,
    });
  }
  if (f.profile.gva.trade >= 25) {
    out.push({
      id: "tourism",
      title: "Turizm, ticaret ve ulaştırma enerjisi",
      why: `${factText.trade(f)}.`,
      direction: "Otel ve ticari binalarda enerji verimliliği, turizm ulaşımında elektrikli/ortak taşıma, atık yönetimi.",
      weight: 58,
    });
  }
  out.push({
    id: "waste",
    title: "Atık ve katı atık düzenli depolama",
    why: "Her kentte atık metan salımı üretir; Türkiye düzenli depolama metanında dünyada üst sıralarda (Climate TRACE uydu tespitleri).",
    direction: "Organik atığın ayrı toplanıp kompost veya biyogaza yönlendirilmesi, depolama sahalarında gaz toplama.",
    weight: 40,
  });
  return out.sort((a, b) => b.weight - a.weight);
}
