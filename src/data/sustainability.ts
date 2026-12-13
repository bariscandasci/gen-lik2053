/**
 * Eylem başına sürdürülebilirlik değerlendirmesi (su, enerji, karbon yönü, yan etki).
 * Bunlar EKİP DEĞERLENDİRMESİDİR, ölçülmüş/kaynaklı rakam değildir; rakamlı karbon ve su hesapları ayrıca kaynaklarıyla gösterilir.
 * "Bakım yükü" maliyet modelindeki yıllık işletme oranından (ekip varsayımı) gelir.
 */
import type { SourceId } from "@/data/sources";

export type Effect = "iyi" | "dikkat" | "notr";

export interface SustainTag {
  effect: Effect;
  /** Çipte görünen kısa metin. */
  label: string;
  /** Ayrıntı (üzerine gelince). */
  note: string;
}

export interface Sustainability {
  water: SustainTag;
  energy: SustainTag;
  carbon: SustainTag;
  /** Eylemin dolaylı etkisi ve dikkat edilecek nokta. */
  sideEffect: string;
  /** Su isteyen eylem mi (çelişki kontrolü için). */
  thirsty: boolean;
  /** Su tasarrufu veya su depolama sağlayan eylem mi. */
  waterSaver: boolean;
}

const T = (effect: Effect, label: string, note: string): SustainTag => ({ effect, label, note });

const TREE_WATER = T("dikkat", "sulama ister", "Ağaçlar özellikle ilk 1–3 yılda düzenli sulama ister; kuraklıkta bu su ihtiyacı çatışır. Kuraklığa dayanıklı tür ve depolanmış yağmur suyu ile eşleştirin.");

export const SUSTAINABILITY: Record<string, Sustainability> = {
  "cool-corridors": {
    water: TREE_WATER,
    energy: T("iyi", "soğutma yükünü azaltır", "Gölge ve serin çatı binaların klima kullanımını azaltır."),
    carbon: T("iyi", "karbonu azaltır", "Ağaçlar CO₂ tutar, serin çatı soğutma elektriğini azaltır (hesap kartta)."),
    sideEffect: "Yüzey sıcaklığını ve hava kalitesini iyileştirir. Yanlış tür seçimi sulama ihtiyacını artırır.",
    thirsty: true,
    waterSaver: false,
  },
  "sponge-city": {
    water: T("iyi", "yağmuru tutar", "Geçirgen yüzey ve biyo-hendek yağmuru tutup yeraltı suyunu besler."),
    energy: T("notr", "enerji etkisi düşük", "Pasif sistem; pompa gerektirmez."),
    carbon: T("dikkat", "belirsiz", "İnşaat (kaplama, hendek) gömülü karbon üretir; hesaplanmadı."),
    sideEffect: "Taşkını ve ısı adasını azaltır. Gözenekler zamanla tıkanır; düzenli temizlik gerekir.",
    thirsty: false,
    waterSaver: true,
  },
  "digital-cistern": {
    water: T("iyi", "su tasarrufu", "Yağmur suyu deposu, gri su geri kazanımı ve kaçak tespiti içme suyu talebini azaltır."),
    energy: T("dikkat", "pompa ve sensör enerjisi", "Pompa, sensör ve veri iletimi enerji harcar (düşük)."),
    carbon: T("dikkat", "belirsiz", "Depo inşaatı gömülü karbon üretir, kaçak azaltma ise arıtma/pompalama enerjisini düşürür; hesaplanmadı."),
    sideEffect: "Kuraklığa karşı dayanıklılığı artırır. Depo suyu kalitesi ve düzenli temizlik izlenmelidir.",
    thirsty: false,
    waterSaver: true,
  },
  "flood-harvest": {
    water: T("iyi", "taşkını kuraklığa saklar", "Taşkın suyunu tutup arıtır, kurak aylara depolar."),
    energy: T("dikkat", "arıtma ve pompa enerjisi", "Arıtma ve pompalama enerji ister."),
    carbon: T("dikkat", "belirsiz", "Depo ve havuz inşaatı gömülü karbon üretir; hesaplanmadı."),
    sideEffect: "Hem sel hem kuraklık riskini azaltır. Çökelti birikimi ve su kalitesi sürekli yönetilmelidir.",
    thirsty: false,
    waterSaver: true,
  },
  "flood-plain": {
    water: T("iyi", "taşkın ovası, yeraltı suyunu besler", "Sel suyunu ovaya yayar, yeraltı suyuna karışmasına izin verir."),
    energy: T("notr", "enerji etkisi düşük", "Doğa temelli, pasif çözüm."),
    carbon: T("dikkat", "belirsiz", "Bitki örtüsü karbon tutabilir, kazı ve inşaat salım yapar; hesaplanmadı."),
    sideEffect: "Sulak alan ve habitat kazanımı sağlar. Arazi kullanımı ve mülkiyet gerektirir.",
    thirsty: false,
    waterSaver: true,
  },
  "farm-irrigation": {
    water: T("iyi", "su verimliliği", "Damla sulama ve kaçak tespiti tarımsal su kaybını azaltır."),
    energy: T("dikkat", "pompa enerjisi", "Basınçlı sulama pompa enerjisi ister."),
    carbon: T("dikkat", "belirsiz", "Daha az pompalama karbonu azaltabilir, ekipman üretimi ise salım yapar; hesaplanmadı."),
    sideEffect: "Geri tepme etkisi riski: tasarruf edilen su yeni alanın sulanmasına kaydırılırsa toplam su kullanımı azalmaz. Sayaç ve kota ile eşleştirin.",
    thirsty: false,
    waterSaver: true,
  },
  "wind-shield": {
    water: TREE_WATER,
    energy: T("iyi", "temiz elektrik üretir", "Küçük türbin yenilenebilir elektrik üretir (hesap kartta, kapasite faktörü varsayımdır)."),
    carbon: T("iyi", "karbonu azaltır", "Rüzgâr perdesinin ağaçları CO₂ tutar, türbin şebeke elektriğini yerine koyar."),
    sideEffect: "Fırtına hasarını azaltır. Türbinde gürültü ve kuş çarpması yerleşim için değerlendirilmelidir.",
    thirsty: true,
    waterSaver: false,
  },
  "wind-screen": {
    water: TREE_WATER,
    energy: T("notr", "enerji etkisi düşük", "Ağaç perdesi enerji üretmez veya harcamaz."),
    carbon: T("iyi", "karbonu azaltır", "Perdenin ağaçları CO₂ tutar (hesap kartta)."),
    sideEffect: "Rüzgâr hızını ve fırtına hasarını azaltır; ağaç sırası bakım ve budama ister.",
    thirsty: true,
    waterSaver: false,
  },
  "clean-air-ring": {
    water: T("dikkat", "yeşil kuşak sulaması", "Yeşil kuşak ağaçları sulama ister (filtre kısmı su harcamaz)."),
    energy: T("dikkat", "filtre ek enerji harcar", "Baca filtreleri fanın basınç kaybı nedeniyle ek elektrik ister."),
    carbon: T("dikkat", "belirsiz", "Yeşil kuşak karbon tutar, filtre ek enerji harcar; net etki hesaplanmadı."),
    sideEffect: "PM2.5 ve sağlık yükünü azaltır. Filtre torbası atığı ve düzenli bakım gerekir.",
    thirsty: true,
    waterSaver: false,
  },
  "clean-heating": {
    water: T("notr", "su etkisi yok", "Doğrudan su etkisi beklenmez."),
    energy: T("iyi", "ısıtma enerjisini azaltır", "Yalıtım ve verimli ısıtma yakıt/elektrik talebini düşürür."),
    carbon: T("iyi", "karbonu azaltabilir", "Kömür veya odundan verimli ısıtmaya geçiş bu planlardaki en büyük karbon kazancı olabilir; hesaplanmadı. Isı pompası şebeke elektriğine bağlıdır."),
    sideEffect: "Hava kirliliğini ve sağlık yükünü azaltır. Düşük gelirli hanelerin yatırım maliyeti için destek gerekir.",
    thirsty: false,
    waterSaver: false,
  },
  "slope-guard": {
    water: T("notr", "drenaj su tutmaz", "Çevirme hendeği yamaç suyunu kaymanın dışına alır; depolama hacmi yoktur."),
    energy: T("notr", "etkisi küçük", "Eğimölçer ve yağmur ölçer düşük güçle çalışır."),
    carbon: T("dikkat", "belirsiz", "Seki ve hendek yapımının gömülü karbonu hesaplanmadı. Yamaç ormanını kesmemek tutulan karbonu yerinde bırakır."),
    sideEffect: "Aktif kayma üzerindeki yeni yapı durur. Yamaç ormanı kesilmez. Islah, kaymayı sıfırlamaz.",
    thirsty: false,
    waterSaver: false,
  },
  "early-warning": {
    water: T("notr", "su etkisi yok", "Doğrudan su etkisi beklenmez."),
    energy: T("dikkat", "sensör ve iletim enerjisi", "Sensör ve iletim ağı sürekli çalışır; tüketim düşüktür."),
    carbon: T("notr", "etkisi küçük", "Düşük enerji tüketimi ve az ekipman; karbon etkisi küçüktür."),
    sideEffect: "Can ve mal kaybını azaltır. Yanlış alarm yorgunluğu, pil ve kalibrasyon yükü yönetilmelidir.",
    thirsty: false,
    waterSaver: false,
  },
  "port-shield": {
    water: T("notr", "su etkisi yok", "Doğrudan tatlı su etkisi beklenmez."),
    energy: T("dikkat", "kapak ve pompa enerjisi", "Hareketli kapaklar ve pompalar enerji harcar."),
    carbon: T("dikkat", "artırabilir", "Beton ve çelik rıhtım/kapak yapımı yüksek gömülü karbon üretir; hesaplanmadı."),
    sideEffect: "Kıyı kentini fırtına kabarmasına karşı korur. Doğa temelli kıyı kuşağı (tuz bataklığı, kumul) sert yapıya göre ekosisteme daha uyumludur.",
    thirsty: false,
    waterSaver: false,
  },
};
SUSTAINABILITY["golden-horn-chain"] = SUSTAINABILITY["port-shield"];

const NO_WATER = T("notr", "su etkisi yok", "Doğrudan su etkisi beklenmez.");
const LOW_E = T("notr", "enerji etkisi küçük", "Doğrudan enerji tüketimi küçüktür.");
/** Afet planı eylemleri: ekip değerlendirmesi. Betonarme/çelik işleri gömülü karbon üretir; hesaplanmadı. */
SUSTAINABILITY["quake-retrofit"] = {
  water: NO_WATER,
  energy: T("iyi", "yalıtımla birlikte iyi", "Güçlendirme sırasında yalıtım yapılırsa ısıtma-soğutma enerjisi düşer; yapılmazsa fırsat kaçar."),
  carbon: T("dikkat", "gömülü karbon", "Yıkıp yeniden yapma ve güçlendirme beton ve çelik kullanır; gömülü karbon hesaplanmadı. Güçlendirme, yıkıp yapmaktan genelde daha az malzeme kullanır."),
  sideEffect: "Can ve mal kaybını azaltır. Kentsel dönüşümde kiracı/mülk sahibi mağduriyeti ve enkaz atığı yönetilmelidir.",
  thirsty: false,
  waterSaver: false,
};
SUSTAINABILITY["quake-lifelines"] = {
  water: T("iyi", "su kaybını azaltır", "Otomatik kesme vanası ve esnek bağlantı, deprem sonrası boru patlaklarından su kaybını sınırlar."),
  energy: T("dikkat", "yedek jeneratör", "Yedek jeneratör akaryakıt kullanabilir; güneş+batarya seçeneği değerlendirilmelidir."),
  carbon: T("notr", "etkisi küçük", "Küçük ölçekli altyapı; karbon etkisi küçüktür, hesaplanmadı."),
  sideEffect: "Acil toplanma alanları yeşil alan ve mahalle parkı olarak da kullanılabilir (çok amaçlı).",
  thirsty: false,
  waterSaver: true,
};
SUSTAINABILITY["quake-rural"] = {
  water: NO_WATER,
  energy: LOW_E,
  carbon: T("notr", "etkisi küçük", "Küçük ölçekli güçlendirme; yerel malzeme tercih edilirse gömülü karbon düşer."),
  sideEffect: "Köy yapı stokunu ve yerel ustaların kapasitesini artırır; kırsaldan göçü yavaşlatabilir.",
  thirsty: false,
  waterSaver: false,
};
SUSTAINABILITY["quake-industry"] = {
  water: NO_WATER,
  energy: LOW_E,
  carbon: T("iyi", "kaçak salımı önler", "Gaz ve kimyasal hatların hasarında sızıntı ve yangın salımını önler; hesaplanmadı."),
  sideEffect: "Deprem sonrası yangın, sızıntı ve çevre kirliliğini azaltır; tesis yönetimiyle ortak plan gerektirir.",
  thirsty: false,
  waterSaver: false,
};
SUSTAINABILITY["quake-zoning"] = {
  water: NO_WATER,
  energy: LOW_E,
  carbon: T("iyi", "karbonu azaltabilir", "Riskli zeminden uzak yapılaşma, ileride yıkım ve yeniden yapım karbonunu azaltır; hesaplanmadı."),
  sideEffect: "Fay ve zemin riski olan alanlar yeşil alan veya tarım olarak korunabilir. Arazi kullanımı ve mülkiyet gerektirir.",
  thirsty: false,
  waterSaver: false,
};
SUSTAINABILITY["quake-tsunami"] = {
  water: NO_WATER,
  energy: LOW_E,
  carbon: T("notr", "etkisi küçük", "Küçük ölçekli işaret ve siren altyapısı."),
  sideEffect: "Kıyı turizmi için de güvenlik katkısı sağlar. Yanlış alarm yorgunluğu yönetilmelidir.",
  thirsty: false,
  waterSaver: false,
};
SUSTAINABILITY["slope-stability"] = SUSTAINABILITY["slope-guard"];
SUSTAINABILITY["disaster-readiness"] = {
  water: NO_WATER,
  energy: T("dikkat", "sensör ve iletim enerjisi", "Sensör ve iletim ağı sürekli çalışır; tüketim düşüktür."),
  carbon: T("notr", "etkisi küçük", "Az ekipman; karbon etkisi küçüktür."),
  sideEffect: "Can kaybını azaltır. Yanlış alarm yorgunluğu, tatbikat sürekliliği ve sensör bakımı yönetilmelidir.",
  thirsty: false,
  waterSaver: false,
};


/** Ağaç sulama aralığı (m³/ağaç/yıl, ilk ~3 yıl): düşük = PSU/UMN (2 inç çaplı ağaç, 2–3 galon, haftalık, ~30 hafta); yüksek = Boston (haftada ~20 galon). */
export const TREE_WATER_M3_PER_YEAR = { low: 0.23, high: 3.9 };
export const TREE_WATER_SOURCES: SourceId[] = ["water-psu-tree", "water-umn-tree", "water-boston-tree"];
/** Su deposu/tutma hacmi sayılan keşif satırları (m³; kapasitedir, yıllık verim değildir). */
const STORAGE_LINES = new Set(["Yağmur suyu deposu", "Kuraklık deposu", "Tutma havuzu", "Yeşil tutma hacmi", "Yağmur bahçesi"]);

interface LineLike {
  name: string;
  unit: string;
  quantity: number;
}

/** Eylemin su dengesi: depolama kapasitesi (m³) ve ağaçlar için ilk yıllardaki sulama ihtiyacı (m³/yıl). */
export function actionWater(lines: LineLike[]): { storageM3: number; irrigLowM3: number; irrigHighM3: number } {
  let storage = 0;
  let trees = 0;
  for (const l of lines) {
    if (STORAGE_LINES.has(l.name) && l.unit === "m³") storage += l.quantity;
    if (l.unit === "ağaç") trees += l.quantity;
    if (l.name === "Rüzgâr perdesi") trees += l.quantity * 0.5;
  }
  return { storageM3: storage, irrigLowM3: trees * TREE_WATER_M3_PER_YEAR.low, irrigHighM3: trees * TREE_WATER_M3_PER_YEAR.high };
}

/** Planın 2053'e kadar yıl sayısı (2026 → 2053). */
export const HORIZON_YEARS = 27;
