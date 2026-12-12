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
  { id: "era5-temp-il", category: "veri", title: "ERA5 il bazlı yıllık ortalama sıcaklık, 81 il, 1980–2026", publisher: "ECMWF / Copernicus (ERA5) · il ortalamaları ekip tarafından işlendi", year: 2026, url: "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels", usedFor: "Aşırı Sıcak riski: gözlenen ΔT (1980–2025). 2026 tamamlanmamış yıl olduğundan kullanılmaz; öncesi/sonrası tahmin", note: "Dosya: data/sicaklik_era5_81_il_1980_2026_genis.csv", addedBy: "Ekip" },
  { id: "chirps-spi12-il", category: "veri", title: "CHIRPS yağışından SPI-12 şiddetli kuraklık ayı sayısı, 81 il, 1982–2025", publisher: "UCSB Climate Hazards Center (CHIRPS) · il serileri ekip tarafından işlendi", url: "https://www.chc.ucsb.edu/data/chirps", usedFor: "Kuraklık & Su Stresi riski: gözlenen su stresi sapması (1982–2025). 1980–1981 ve 2026 kısmi yıl, öncesi iklim normali, sonrası senaryo tahmini", note: "Dosya: data/kuraklik_chirps_spi12_81_il_1980_2026_uzun.csv. SPI-12 ilk 12 aydan sonra geçerlidir.", addedBy: "Ekip" },
  { id: "sel-kayit-il", category: "veri", title: "Kayıtlı sel/taşkın olayı sayısı, 81 il, 1980–2020", publisher: "Ekip tarafından sağlanan veri seti (özgün kaynak kurum dosyada belirtilmemiş)", url: "https://github.com/bariscandasci/gen-lik2053/blob/main/data/sel_taskin_81_il_1980_2026_uzun.csv", usedFor: "Sel & Taşkın riski: kayıtlı olay sapması (1980–2020). 2021–2026 kayıt yok; öncesi/sonrası tahmin", note: "Kayıt sayısı zamanla artar; bu artış kısmen kayıt kapsamının genişlemesidir. Özgün kaynak kurum eklenmeli.", check: true, addedBy: "Ekip" },
  { id: "pm25-il", category: "veri", title: "İl bazlı aylık PM2.5 (µg/m³), 81 il, 2013–2026", publisher: "Ekip tarafından sağlanan veri seti (özgün kaynak kurum dosyada belirtilmemiş)", url: "https://github.com/bariscandasci/gen-lik2053/blob/main/data/pm25_il_aylik_uzun.csv", usedFor: "Hava Kirliliği riski ve PM2.5 katmanı (2013–2026 ölçüm; öncesi geri tahmin, sonrası projeksiyon)", note: "Özgün kaynak kurum eklenmeli.", check: true, addedBy: "Ekip" },
  { id: "who-aqg-2021", category: "veri", title: "WHO global air quality guidelines 2021", publisher: "Dünya Sağlık Örgütü", year: 2021, url: "https://www.who.int/publications/i/item/9789240034228", usedFor: "PM2.5 eşikleri: yıllık 5 µg/m³ rehber değeri (hava riski ölçeği ve grafik çizgisi)" },
  { id: "ruzgar-il", category: "veri", title: "ERA5 il bazlı 10 m rüzgar hızı (aylık ortalama ve maksimum), 81 il, 1980–2026", publisher: "ECMWF / Copernicus (ERA5) · il serileri ekip tarafından işlendi", year: 2026, url: "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels", usedFor: "Rüzgar Hızı riski (1980–2026 gerçek; öncesi geri tahmin, sonrası son 10 yılın ortalaması)", note: "Sütunlar ws10_mean_ms, ws10_max_ms. 2026 verisi 7 Aralık'a kadardır. Dosya: data/ruzgar_il_aylik_uzun.csv", addedBy: "Ekip" },
  { id: "wri-aqueduct", category: "veri", title: "Aqueduct Water Risk Atlas", publisher: "World Resources Institute", url: "https://www.wri.org/aqueduct", usedFor: "Su stresi indeksi (0–5) başlangıç değerleri" },
  { id: "wmo-normals", category: "veri", title: "WMO Climatological Standard Normals", publisher: "Dünya Meteoroloji Örgütü", url: "https://community.wmo.int/en/activity-areas/climate-services/climate-products-and-services/wmo-climatological-normals", usedFor: "Şehir iklim normalleri (yaz Tmax, yağış, Rx1gün referansları)" },
  { id: "ipcc-ar6", category: "veri", title: "Climate Change 2021: The Physical Science Basis (AR6 WG1)", publisher: "IPCC", year: 2021, url: "https://www.ipcc.ch/assessment-report/ar6/", usedFor: "Senaryo parametreleri (ΔT, deniz seviyesi, aşırı yağış duyarlılığı) ve küresel anomali çapa eğrisi" },
  { id: "pages-2k", category: "veri", title: "Continental-scale temperature variability during the past two millennia", publisher: "PAGES 2k Consortium", year: 2013, url: "https://pastglobalchanges.org/science/wg/2k-network", usedFor: "600 yıllık eğrinin ve 1980 öncesi sıcaklık geri tahmininin tarihsel anomali çapaları" },
  // ───── Harita ─────
  { id: "esri-imagery", category: "harita", title: "World Imagery", publisher: "Esri", url: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9", usedFor: "Uydu altlığı" },
  { id: "aws-terrain", category: "harita", title: "Terrain Tiles (Mapzen / AWS Open Data)", publisher: "Amazon Web Services", url: "https://registry.opendata.aws/terrain-tiles/", usedFor: "Arazi yüksekliği" },
  { id: "esri-gray", category: "harita", title: "World Light Gray Base / World Dark Gray Base", publisher: "Esri", url: "https://www.arcgis.com/home/item.html?id=ed712cb1db3e4bae9e85329040fb9a49", usedFor: "Açık ve koyu mod harita altlıkları" },
  { id: "natural-earth", category: "harita", title: "Natural Earth — Admin 0 Countries", publisher: "Natural Earth", url: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/", usedFor: "Türkiye ülke sınırı ve dış alan maskesi" },
  { id: "tr-geojson", category: "harita", title: "tr-geojson — Türkiye il sınırları", publisher: "cihadturhan / GitHub", url: "https://github.com/cihadturhan/tr-geojson", usedFor: "81 il poligonu (ülke sınırına kırpılmış), il bazlı koroplet harita", note: "Poligonlar ülke sınırıyla birebir oturacak şekilde ekip tarafından işlendi." },
  // ───── Çerçeve ─────
  { id: "sdg11", category: "cerceve", title: "SKH 11 — Sürdürülebilir Şehirler ve Topluluklar", publisher: "Birleşmiş Milletler", url: "https://sdgs.un.org/goals/goal11", usedFor: "Plan etiketleri (11.5, 11.6, 11.7, 11.b)" },
  { id: "sdg13", category: "cerceve", title: "SKH 13 — İklim Eylemi", publisher: "Birleşmiş Milletler", url: "https://sdgs.un.org/goals/goal13", usedFor: "Plan etiketleri (13.1, 13.2, 13.3)" },
  { id: "gca-adapt-now", category: "cerceve", title: "Adapt Now: A Global Call for Leadership on Climate Resilience", publisher: "Global Commission on Adaptation", year: 2019, url: "https://gca.org/reports/adapt-now-a-global-call-for-leadership-on-climate-resilience/", usedFor: "Fayda/maliyet oranı aralıkları (ROI motoru)" },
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
  {
    id: "ibhs-roof-strap",
    category: "maliyet",
    title: "Building codes should require continuous connection from roof to foundation (IBHS başkanı)",
    publisher: "BDC Network / IBHS",
    url: "https://bdcnetwork.com/building-codes-should-require-continuous-connection-roof-foundation-says-ibhs-chief?page=46",
    usedFor: "Çatıyı temele bağlama (rüzgâr sabitleme) konut başına maliyet üst sınırı ≈1.500–2.000 $",
    check: true,
    note: "Rakam arama özetinden alındı; ABD konutları için, Türkiye yapı stoğuna doğrudan aktarılamaz.",
  },
  {
    id: "nsw-dpi-aws",
    category: "maliyet",
    title: "AWS package CAPEX (otomatik hava istasyonu paketi)",
    publisher: "NSW Department of Primary Industries",
    url: "https://www.agtech.dpi.nsw.gov.au/collections/all/products/aws-package-capex",
    usedFor: "Anemometre istasyonu birim fiyatı: sıcaklık, nem, rüzgâr, yağış ve telemetri dahil paket ≈6.500 $",
    check: true,
    note: "Rakam arama özetinden alındı; yalnızca rüzgâr sensörlü istasyon daha ucuz olabilir.",
  },
  {
    id: "lbnl-cool-roof",
    category: "maliyet",
    title: "Cool Roofs",
    publisher: "Lawrence Berkeley National Laboratory — Heat Island Group",
    url: "https://heatisland.lbl.gov/node/22",
    usedFor: "Serin çatı kaplaması birim maliyet aralığı ≈0,5–4,5 $/ft² (≈5–48 $/m², yalnız malzeme)",
    check: true,
    note: "Aralık arama özetinden alındı; işçilik ayrıca eklenir.",
  },
  {
    id: "clarity-lcs",
    category: "maliyet",
    title: "Cost of Air Quality Monitoring: A Pricing Guide for Cities & Agencies",
    publisher: "Clarity (sensör üreticisi, ticari kaynak)",
    url: "https://www.clarity.io/blog/cost-of-air-quality-monitoring-a-pricing-guide-for-cities-agencies",
    usedFor: "Düşük maliyetli PM2.5 sensörü 100–500 $ ve yıllık işletme 0–200 $",
    check: true,
    note: "Üretici rehberi; hakemli kaynak değildir.",
  },
  {
    id: "noaa-living-shoreline",
    category: "maliyet",
    title: "Understanding Living Shorelines",
    publisher: "NOAA Fisheries",
    url: "https://www.fisheries.noaa.gov/insight/living-shorelines",
    usedFor: "Yaşayan kıyı kuşağı birim maliyet aralığı (≈1.000–5.000 $/ft, yani ≈3,3–16 M$/km)",
    check: true,
    note: "Rakam arama özetinden alındı; birincil sayfa doğrulanmalı. Alanlar arasında çok geniş fark vardır.",
  },
] as const satisfies readonly Source[];

export type SourceId = (typeof SOURCES)[number]["id"];
export const SOURCE_BY_ID: Record<string, Source> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
