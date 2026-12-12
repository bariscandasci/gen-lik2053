/**
 * SurHattı 2053 — TEK KAYNAK KAYDI.
 *
 * Projede kullanılan her veri, maliyet ve çerçeve kaynağı buraya eklenir.
 * /kaynaklar sayfası ve ana sayfadaki "Kaynaklar" bağlantısı bu listeden OTOMATİK üretilir;
 * başka hiçbir dosyayı değiştirmeye gerek yoktur.
 *
 * Yeni kaynak eklemek için listenin sonuna bir nesne ekleyin:
 *   { id: "kisa-benzersiz-id", category: "maliyet", title: "...", publisher: "...", year: 2024,
 *     url: "https://...", usedFor: "Nerede/ne için kullanıldı", addedBy: "Adınız" }
 * Maliyet modeli (src/lib/costModel.ts) kaynaklara `id` ile başvurur; yanlış id derleme hatası verir.
 * Birincil metni henüz okumadığınız bir rakamı kullandıysanız `check: true` yazın; sayfa bunu işaretler.
 */
export type SourceCategory = "veri" | "harita" | "cerceve" | "maliyet";

export interface Source {
  id: string;
  category: SourceCategory;
  title: string;
  publisher: string;
  year?: number;
  url: string;
  usedFor: string;
  /** Rakam arama özetinden/ikincil aktarımdan alındı; birincil metin doğrulanmalı. */
  check?: boolean;
  note?: string;
  addedBy?: string;
}

export const CATEGORY_LABEL: Record<SourceCategory, string> = {
  veri: "Canlı ve tarihsel veri",
  harita: "Harita ve altlık",
  cerceve: "Politika çerçevesi",
  maliyet: "Maliyet ve fayda referansları",
};

export const SOURCES = [
  // ───── Veri ─────
  { id: "open-meteo", category: "veri", title: "Open-Meteo Forecast & Elevation API", publisher: "Open-Meteo", url: "https://open-meteo.com", usedFor: "Canlı hava, rakım ve iklim göstergeleri" },
  { id: "era5", category: "veri", title: "ERA5 Reanalysis (Open-Meteo Historical Weather API)", publisher: "ECMWF / Copernicus · Open-Meteo", year: 2020, url: "https://open-meteo.com/en/docs/historical-weather-api", usedFor: "1940'tan bugüne gözlemsel iklim serisi" },
  {
    id: "who-gho-pm25",
    category: "veri",
    title: "SDGPM25 — Concentrations of fine particulate matter (PM2.5), kentsel yıllık ortalama",
    publisher: "Dünya Sağlık Örgütü (WHO) Global Health Observatory",
    year: 2023,
    url: "https://www.who.int/data/gho/data/indicators/indicator-details/GHO/concentrations-of-fine-particulate-matter-(pm2-5)",
    usedFor: "Hava kirliliği sekmesinin 2010–2023 PM2.5 (µg/m³) ölçüm serisi; /api/air-quality proxy'si",
  },
  // ───── Harita ─────
  { id: "esri-imagery", category: "harita", title: "World Imagery", publisher: "Esri", url: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9", usedFor: "Uydu altlığı" },
  { id: "aws-terrain", category: "harita", title: "Terrain Tiles (Mapzen / AWS Open Data)", publisher: "Amazon Web Services", url: "https://registry.opendata.aws/terrain-tiles/", usedFor: "Arazi yüksekliği" },
  // ───── Çerçeve ─────
  { id: "sdg11", category: "cerceve", title: "SKH 11 — Sürdürülebilir Şehirler ve Topluluklar", publisher: "Birleşmiş Milletler", url: "https://sdgs.un.org/goals/goal11", usedFor: "Plan etiketleri (11.5, 11.6, 11.7, 11.b)" },
  { id: "sdg13", category: "cerceve", title: "SKH 13 — İklim Eylemi", publisher: "Birleşmiş Milletler", url: "https://sdgs.un.org/goals/goal13", usedFor: "Plan etiketleri (13.1, 13.2, 13.3)" },
  { id: "gca-adapt-now", category: "cerceve", title: "Adapt Now: A Global Call for Leadership on Climate Resilience", publisher: "Global Commission on Adaptation", year: 2019, url: "https://gca.org/reports/adapt-now-a-global-call-for-leadership-on-climate-resilience/", usedFor: "Fayda/maliyet oranı aralıkları (ROI motoru)" },
  {
    id: "who-aqg-2021",
    category: "cerceve",
    title: "WHO global air quality guidelines (2021) — PM2.5 yıllık 5 µg/m³ ve ara hedefler",
    publisher: "Dünya Sağlık Örgütü (WHO)",
    year: 2021,
    url: "https://www.who.int/publications/i/item/9789240034228",
    usedFor: "PM2.5 kılavuz değeri (5 µg/m³), IT-1 35 / IT-2 25 / IT-3 15 / IT-4 10 referans çizgileri ve 2053 hedefi",
  },
  // ───── Maliyet ─────
  {
    id: "ipcc-ar4-coastal-costs",
    category: "maliyet",
    title: "AR4 WG2 §6.6.2 — Costs and benefits of adaptation (kıyı koruma birim maliyetleri)",
    publisher: "IPCC",
    year: 2007,
    url: "https://archive.ipcc.ch/publications_and_data/ar4/wg2/en/ch6s6-6-2.html",
    usedFor: "Deniz duvarı ≈ 4,7 M$/km (İngiltere ve Galler, Evans ve ark. 2004); toprak set ≈ 0,97 M$/km",
  },
  {
    id: "unep-ccc-sea-walls",
    category: "maliyet",
    title: "Sea walls (teknoloji notu)",
    publisher: "UNEP-CCC",
    url: "https://c2e2.unepccc.org/wp-content/uploads/sites/2/2020/06/sea-walls.pdf",
    usedFor: "Dikey deniz duvarı aralığı ≈ 0,4–27,5 M$/km (Linham ve ark. 2010)",
    check: true,
  },
  {
    id: "narayan-nbs-cost",
    category: "maliyet",
    title: "Doğa temelli kıyı koruma, deniz duvarının yarısı ile beşte biri maliyetinde (52 proje derlemesi, Narayan ve ark.)",
    publisher: "Yale Environment 360 (aktarma)",
    url: "https://e360.yale.edu/features/why-are-nature-based-solutions-on-climate-being-overlooked",
    usedFor: "Hibrit/doğa temelli kıyı kalkanı maliyet çarpanı (0,2–1,0 × deniz duvarı)",
    check: true,
    note: "İkincil aktarma; orijinal makale doğrulanmalı.",
  },
  {
    id: "sponge-city-china-cost",
    category: "maliyet",
    title: "Çin Sünger Şehir programı: 100–150 milyon RMB/km² ≈ 15–22 M$/km²; ilk 16 pilot şehirde ≈450 km²",
    publisher: "Akademik derlemeler (MDPI Sustainability 10(3):669 ve ilgili makaleler)",
    year: 2018,
    url: "https://www.mdpi.com/2071-1050/10/3/669",
    usedFor: "Sünger Şehir Kalkanı birim maliyeti (alt sınır)",
    check: true,
    note: "RMB→USD çevirisi kaynakta verilen kurla; makale metni doğrulanmalı.",
  },
  {
    id: "sponge-city-china-total",
    category: "maliyet",
    title: "China is building 30 sponge cities (2017'ye kadar >12 milyar $ merkezi/yerel fon)",
    publisher: "Business Insider (China Daily aktarması)",
    year: 2017,
    url: "https://www.businessinsider.nl/china-is-building-sponge-cities-that-absorb-water-2017-11/",
    usedFor: "Toplam harcama ÷ kapsanan alan ≈ 27 M$/km² (üst sınır çapraz kontrolü)",
    check: true,
  },
  {
    id: "uw-cistern-cost",
    category: "maliyet",
    title: "Rainwater harvesting — Cost issues",
    publisher: "University of Washington",
    url: "https://depts.washington.edu/dislc/RainWater/Cost.htm",
    usedFor: "Depolama maliyeti 0,45–1,25 $/galon ≈ 120–330 $/m³ (galon→m³ çevirisi bize ait)",
    check: true,
  },
  {
    id: "angi-cistern-cost",
    category: "maliyet",
    title: "Collecting Rainwater: What's the Cost of a Cistern?",
    publisher: "Angi (tüketici rehberi)",
    year: 2025,
    url: "https://angi.com/articles/rain-collection-systems-cost.htm",
    usedFor: "Sarnıç maliyeti üst sınırı ≈ 4 $/galon ≈ 1.060 $/m³ (konut ölçeği)",
    check: true,
    note: "Tüketici kaynağı; yalnızca üst sınırı göstermek için.",
  },
  {
    id: "iisd-tshwane-trees",
    category: "maliyet",
    title: "The Value of Incorporating Nature in Urban Infrastructure Planning (Tshwane: 1.000 ağaç, 40 yılda ≈142.000 $)",
    publisher: "IISD",
    url: "https://www.iisd.org/articles/insight/value-incorporating-nature-urban-infrastructure-planning",
    usedFor: "Ağaç başına 40 yıllık yaşam döngüsü maliyeti alt sınırı (≈142 $)",
    check: true,
  },
  {
    id: "treepeople-la-trees",
    category: "maliyet",
    title: "Tree Planting Cost-Benefit Analysis: A Case Study for Urban Forest Equity in Los Angeles",
    publisher: "TreePeople",
    year: 2021,
    url: "https://treepeople.org/wp-content/uploads/2021/07/tree-planting-cost-benefit-analysis-a-case-study-for-urban-forest-equity-in-los-angeles.pdf",
    usedFor: "Ağaç başına yıllık yönetim maliyeti ≈ 19 $ (×40 yıl = 760 $)",
    check: true,
  },
  {
    id: "usfs-urban-tree-costs",
    category: "maliyet",
    title: "Santa Monica Municipal Urban Forest Benefit-Cost Analysis (CUFR 47)",
    publisher: "USDA Forest Service, Pacific Southwest",
    url: "https://fs.usda.gov/psw/topics/urban_forestry/products/cufr47_SMonicaBCA.pdf",
    usedFor: "Kamusal ağaç bakım maliyeti üst sınırı ≈ 36 $/ağaç/yıl (×40 yıl = 1.440 $)",
    check: true,
  },
  {
    id: "un-ew4all",
    category: "maliyet",
    title: "Early Warnings for All — Fast Facts (5 yılda 3,1 milyar $; kişi başı yılda ≈ 0,5 $)",
    publisher: "Birleşmiş Milletler",
    year: 2025,
    url: "https://www.un.org/sites/un2.un.org/files/climate-change-fast-facts-updates/EarlyWarnings_FastFacts.pdf",
    usedFor: "Erken uyarı kişi başı maliyet tabanı (≈ 2,5 $/kişi, 5 yıl)",
  },
  {
    id: "wmo-ew4all",
    category: "maliyet",
    title: "Early Warnings for All",
    publisher: "WMO",
    url: "https://wmo.int/all-activities/build-resilience/early-warnings-all",
    usedFor: "Erken uyarı yatırımının ölçeği ve ≈10 kat getiri iddiası (PreventionWeb bu oranı tartışmalı bulur)",
  },
] as const satisfies readonly Source[];

export type SourceId = (typeof SOURCES)[number]["id"];
export const SOURCE_BY_ID: Record<string, Source> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
