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
  { id: "natural-earth", category: "harita", title: "Natural Earth — Admin 0 Countries", publisher: "Natural Earth", url: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/", usedFor: "Sayfa ilk açılırken geçici Türkiye sınırı (ayrıntılı sınır yüklenene kadar)" },
  { id: "geoboundaries-tur", category: "harita", title: "geoBoundaries gbOpen — Türkiye ADM1 (il sınırları)", publisher: "geoBoundaries / William & Mary geoLab", year: 2023, url: "https://www.geoboundaries.org/", usedFor: "81 il poligonu, kıyı çizgisi, Türkiye sınır çizgisi ve dış alan maskesi (yüksek çözünürlük)", note: "CC BY 4.0. İller yaklaşık 5 m toleransla basitleştirilir; ülke sınırı illerin birleşiminden üretilir, böylece dolgu, çizgi ve maske çakışır. Üretim: scripts/build_provinces.py." },
  { id: "tr-geojson", category: "harita", title: "tr-geojson — Türkiye il sınırları", publisher: "cihadturhan / GitHub", url: "https://github.com/cihadturhan/tr-geojson", usedFor: "Düşük çözünürlüklü il poligonları: nokta-il eşleştirme ve ilk boyama", note: "Ekip tarafından ülke sınırına kırpılmıştır; harita ayrıntılı sınır gelince geoBoundaries verisine geçer." },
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
  // ───── Zaman çizelgesi olay ayrıntıları (neden / amaç / ihtiyaç) ─────
  { id: "ev-wiki-1509", category: "veri", title: "1509 Constantinople earthquake", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/1509_Constantinople_earthquake", usedFor: "İstanbul 1509 depremi: ölü sayısı aralığı, tsunami, su yolu hasarı", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-iae-kirkcesme", category: "veri", title: "Kırkçeşme Suları", publisher: "TDV İslâm Ansiklopedisi", url: "https://islamansiklopedisi.org.tr/kirkcesme-sulari", usedFor: "Kırkçeşme su yolunun amacı, yapım tarihi ve Mimar Sinan", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-su-kirkcesme", category: "veri", title: "Kırkçeşme Water Supply (Istanbul Water Systems)", publisher: "Radboud Üniv. İstanbul Su Sistemleri", url: "https://istanbul-su.rich.ru.nl/system/details/6/", usedFor: "Kırkçeşme sisteminin yapısı, 1563 seli ve onarım", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-yavuz-2007", category: "veri", title: "The frozen Bosphorus and its paleoclimatic implications (Yavuz, Akçar, Schlüchter)", publisher: "Turkish Journal of Earth Sciences / ilgili yayın", year: 2007, url: "https://havadelisi.com/wp-content/uploads/2021/02/frozen_bosp_yavuzetal_2007.pdf", usedFor: "İstanbul Boğazı'nın donması (Küçük Buzul Çağı)", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-arkeonews-bosphorus", category: "veri", title: "Bosphorus was frozen: people crossed by walking", publisher: "Arkeonews", url: "https://arkeonews.net/bosphorus-was-frozen-people-crossed-by-walking/", usedFor: "Boğaz'ın donması ve kentteki etkiler", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-ist-1660", category: "veri", title: "The Great Istanbul Fire of 1660", publisher: "İstanbul Tarihi (istanbultarihi.ist)", url: "https://istanbultarihi.ist/394-the-great-istanbul-fire-of-1660", usedFor: "1660 yangınının nedenleri ve sonuçları", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-1660", category: "veri", title: "Great Fire of 1660", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Great_Fire_of_1660", usedFor: "1660 yangını: başlangıç, yayılma, kayıplar", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-iae-taksim", category: "veri", title: "Taksim Suları", publisher: "TDV İslâm Ansiklopedisi", url: "https://islamansiklopedisi.org.tr/taksim-sulari", usedFor: "Taksim su sisteminin amacı ve işleyişi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-su-taksim", category: "veri", title: "Taksim Water Supply (Istanbul Water Systems)", publisher: "Radboud Üniv. İstanbul Su Sistemleri", url: "https://istanbul-su.rich.ru.nl/system/details/7/", usedFor: "Taksim sistemi: Belgrad Ormanı bentleri ve dağıtım", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-1766", category: "veri", title: "1766 Istanbul earthquake", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/1766_Istanbul_earthquake", usedFor: "1766 depremi: kayıplar, tsunami, hasar", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-marmara-terkos", category: "veri", title: "Terkos Su Şirketi ve İstanbul'un su hizmetleri (akademik kayıt)", publisher: "Marmara Üniversitesi Açık Erişim", url: "https://openaccess.marmara.edu.tr/entities/publication/7348dd5a-24de-41ac-86f4-235ee9e84dac", usedFor: "Terkos'tan İstanbul'a su getirilmesi (1883)", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-ist-su-cumhuriyet", category: "veri", title: "Water Management in Republican Istanbul", publisher: "İstanbul Tarihi (istanbultarihi.ist)", url: "https://istanbultarihi.ist/580-water-management-in-republican-istanbul", usedFor: "İstanbul'un su yönetimi: Terkos sonrası dönem", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-menderes-imar", category: "veri", title: "Menderes Dönemi İstanbul'unda İmar Hareketleri ve Arka Planı", publisher: "İstanbul Tarihi (istanbultarihi.ist)", url: "https://istanbultarihi.ist/assets/uploads/pdf/menderes-donemi-istanbulunda-imar-hareketleri-ve-arka-plani-325.pdf", usedFor: "1950'lerde İstanbul'da imar, göç ve kentleşme", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-2009-flood", category: "veri", title: "2009 Turkish flash floods (İstanbul)", publisher: "Wikipedia", year: 2009, url: "https://en.wikipedia.org/wiki/2009_Istanbul_Flood", usedFor: "Ayamama seli: can kaybı ve nedenler", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-bianet-ayamama", category: "veri", title: "Dere kıyısında yapılaşmayı önlemeyen herkes suçlu", publisher: "bianet", year: 2009, url: "https://bianet.org/haber/dere-kiyisinda-yapilasmayi-onlemeyen-herkes-suclu-116944", usedFor: "Ayamama deresi çevresi yapılaşma ve imar planı değişikliği", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-trt-baraj-2021", category: "veri", title: "İstanbul'da barajlar alarm veriyor: doluluk oranı yüzde 20'nin altına düştü", publisher: "TRT Haber", year: 2021, url: "https://www.trthaber.com/haber/turkiye/istanbulda-barajlar-alarm-veriyor-doluluk-orani-yuzde-20nin-altina-dustu-926740.html", usedFor: "2021 başı İstanbul baraj doluluğu", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-white-celali", category: "veri", title: "Climate of Rebellion in the Early Modern Ottoman Empire (Sam White)", publisher: "Cambridge University Press", year: 2011, url: "https://ebooks.mpdl.mpg.de/ebooks/Record/EB000738050", usedFor: "1591–1595 kuraklığı ve Celâlî isyanları ilişkisi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-tuba-manavgat", category: "veri", title: "Manavgat orman yangını (TÜBA raporu bölümü)", publisher: "Türkiye Bilimler Akademisi", year: 2021, url: "https://www.tuba.gov.tr/files/yayinlar/bilim-ve-dusun/TUBA-978-605-2249-79-6_ch1.pdf", usedFor: "2021 Manavgat yangını: yanan alan ve nedenler", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-bianet-yangin", category: "veri", title: "İnsan eliyle başlayan yangınlar çok daha büyük alanlara yayılıyor", publisher: "bianet", year: 2021, url: "https://bianet.org/haber/insan-eliyle-baslayan-yanginlar-cok-daha-buyuk-alanlara-yayiliyor-309722", usedFor: "Yangın başlangıç nedenleri ve yayılma koşulları", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-lp-harbour", category: "veri", title: "Roman Harbour (Antalya)", publisher: "Lonely Planet", url: "https://www.lonelyplanet.com/points-of-interest/roman-harbour/1490183", usedFor: "Kaleiçi limanının tarihî işlevi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-turkisharch-antalya", category: "veri", title: "Antalya Kaleiçi ve surlar", publisher: "Turkish Archaeological News", url: "https://turkisharchaeonews.net/node/65", usedFor: "Kaleiçi liman ve sur hatları", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-ataturk-kardemir", category: "veri", title: "Karabük Demir-Çelik İşletmeleri", publisher: "Atatürk Ansiklopedisi", url: "https://ataturkansiklopedisi.gov.tr/bilgi/karabuk-demir-celik-isletmeleri/?pdf=3546", usedFor: "Karabük Demir-Çelik'in kuruluş amacı ve yer seçimi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-hurriyet-karabuk", category: "veri", title: "13 haneli mahalleden modern şehre Karabük", publisher: "Hürriyet", url: "https://www.hurriyet.com.tr/seyahat/13-haneli-mahalleden-modern-sehre-karabuk-41537860.html", usedFor: "Karabük'ün fabrika sonrası kentleşmesi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-unesco-safranbolu", category: "veri", title: "City of Safranbolu — World Heritage List 614", publisher: "UNESCO World Heritage Centre", year: 1994, url: "https://whc.unesco.org/en/list/614", usedFor: "Safranbolu'nun Dünya Mirası'na alınma gerekçesi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-2021-floods", category: "veri", title: "2021 Turkish floods", publisher: "Wikipedia", year: 2021, url: "https://en.wikipedia.org/wiki/2021_Turkish_floods", usedFor: "Ağustos 2021 Batı Karadeniz selleri", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-sozcu-sel-2021", category: "veri", title: "Sel bölgesinden gelen resmi açıklama (yağış ve can kaybı)", publisher: "Sözcü", year: 2021, url: "https://www.sozcu.com.tr/sel-bolgesinden-gelen-resmi-aciklama-yurekleri-dagladi-aci-ustune-aci-wp6594924", usedFor: "2021 selinde yağış miktarları ve can kaybı", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-ataturk-cubuk", category: "veri", title: "Çubuk Barajı", publisher: "Atatürk Ansiklopedisi", url: "https://ataturkansiklopedisi.gov.tr/bilgi/cubuk-baraji/?pdf=6084", usedFor: "Çubuk Barajı'nın amacı ve tarihi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-cubuk", category: "veri", title: "Çubuk-1 Dam", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/%C3%87ubuk-1_Dam", usedFor: "Çubuk-1 Barajı: işlev ve tarih", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-arabnews-ankara", category: "veri", title: "Ankara drought and water cuts (2007)", publisher: "Arab News", year: 2007, url: "https://www.arabnews.com/node/301409", usedFor: "Ankara 2007 kuraklığı ve su kesintileri", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-cnnturk-ankara", category: "veri", title: "Ankara'da su kesintisi 5 ay sürebilir", publisher: "CNN Türk", year: 2008, url: "https://www.cnnturk.com/turkiye/ankarada-su-kesintisi-5-ay-surebilir-182943", usedFor: "2007–08 Ankara baraj doluluğu ve kısıtlar", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-belleten-ankara", category: "veri", title: "Ankara'nın başkent oluşu ve imarı (Belleten)", publisher: "Türk Tarih Kurumu — Belleten", url: "https://belleten.gov.tr/tam-metin/3573/tur", usedFor: "Ankara'nın 1923 sonrası planlı büyümesi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-1688", category: "veri", title: "1688 Smyrna earthquake", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/1688_Smyrna_earthquake", usedFor: "1688 İzmir depremi: büyüklük, kayıplar, yangın ve tsunami", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-emidius-1688", category: "veri", title: "AHEAD: 1688-07-10 İzmir depremi", publisher: "EMIDIUS / INGV", url: "https://emidius.eu/AHEAD/event/16880710_1145_000", usedFor: "1688 depremi şiddet ve parametreleri", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-izmir-gulf", category: "veri", title: "Gulf of İzmir", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Gulf_of_%C4%B0zmir", usedFor: "İzmir Körfezi: Gediz deltası, kirlilik", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-izsu-tahtali", category: "veri", title: "Tahtalı'da son 9 yılın rekoru", publisher: "İZSU", url: "https://izsu.gov.tr/haberler/tahtalida-son-9-yilin-rekoru", usedFor: "Tahtalı Barajı'nın İzmir su temini içindeki payı", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-2020-aegean", category: "veri", title: "2020 Aegean Sea earthquake", publisher: "Wikipedia", year: 2020, url: "https://en.wikipedia.org/wiki/2020_Aegean_Sea_earthquake", usedFor: "30 Ekim 2020 Seferihisar–Samos depremi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-iyte-2020", category: "veri", title: "İzmir Depremi 2020 İYTE İnşaat ön değerlendirme raporu", publisher: "İzmir Yüksek Teknoloji Enstitüsü", year: 2020, url: "https://civil.iyte.edu.tr/wp-content/uploads/sites/87/2020/11/İzmir_depremi_2020_İYTE_İnşaat_ön_değerlendirme_raporu.pdf", usedFor: "2020 depremi hasar nedenleri (zemin ve yapı)", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-trabzon-kiyi", category: "veri", title: "Doğu Karadeniz kıyı değişimi ve sahil yolu (Springer, J. Coast. Conserv.)", publisher: "Journal of Coastal Conservation", year: 2023, url: "https://link.springer.com/article/10.1007/s11852-023-01025-y", usedFor: "Trabzon kıyı çizgisi değişimi ve dolgu", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-tbmm-sel", category: "veri", title: "Sel ve heyelan önergesi (dere yatağı yapılaşması)", publisher: "TBMM", url: "https://cdn.tbmm.gov.tr/KKBSPublicFile/D27/Y2/T10/WebOnergeMetni/96168a51-efca-472b-bbc0-2956df355601.pdf", usedFor: "Doğu Karadeniz sel/heyelan nedenleri: dere yatağı ve yamaç yapılaşması", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-bianet-sel", category: "veri", title: "Sel ve Heyelan Önlemleri", publisher: "bianet", url: "https://bianet.org/haber/sel-ve-heyelan-onlemleri-6242", usedFor: "Sel ve heyelan önlem ihtiyaçları", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-konya-obruk", category: "veri", title: "Konya Ovası ve Çevresinde Yeraltı Sularının Obruk Oluşumlarına Etkisi", publisher: "Süleyman Demirel Üniv. Fen Bilimleri Enstitüsü Dergisi", url: "https://dergipark.org.tr/en/pub/susbed/article/924378", usedFor: "Yeraltı suyu düşümü ve obruk ilişkisi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-cnnturk-obruk", category: "veri", title: "Konya Ovası obruk ovasına dönüşüyor", publisher: "CNN Türk", url: "https://cnnturk.com/turkiye/konya-ovasi-obruk-ovasina-donusuyor?page=4", usedFor: "Kuyu sayısı ve obruk artışı", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-nasa-turkey-drought", category: "veri", title: "Turkey Experiences Intense Drought", publisher: "NASA Earth Observatory", year: 2021, url: "https://earthobservatory.nasa.gov/images/147811/turkey-experiences-intense-drought", usedFor: "2020–21 Türkiye kuraklığı ve Konya Ovası yağış kaybı", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-sozcu-konya-kuraklik", category: "veri", title: "Konya'yı kuraklık vurdu, tarlalar mera oldu", publisher: "Sözcü", year: 2021, url: "https://www.sozcu.com.tr/konyayi-kuraklik-vurdu-tarlalar-mera-oldu-wp6444666", usedFor: "2021 Konya kuraklığı ve hasat kaybı", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-1872", category: "veri", title: "1872 Amik earthquake", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/1872_Amik_earthquake", usedFor: "1872 Antakya (Amik) depremi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-deadsea-1872", category: "veri", title: "1872 CE Amik Gölü Quake (Antioch)", publisher: "Dead Sea Earthquake Catalog", url: "https://deadseaquake.info/EarthquakeCatalogOfTheDeadSea/Sites/Archaeo/Antioch_1872CE_AmikGoluQuake.html", usedFor: "1872 depreminde Antakya'daki hasar sayıları", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-acikbilim-amik", category: "veri", title: "Kurutulan Amik Gölü'nün yöresel ekosistem üzerindeki etkileri", publisher: "YÖK Açık Bilim", url: "https://acikbilim.yok.gov.tr/handle/20.500.12812/63535", usedFor: "Amik Gölü kurutmanın etkileri", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-wiki-amik", category: "veri", title: "Lake Amik", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Lake_Amik", usedFor: "Amik Gölü'nün kurutulması ve taşkın", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-cumhuriyet-amik", category: "veri", title: "Kurutulan Amik Gölü havzasında depremler sonrası su yükseldi", publisher: "Cumhuriyet", year: 2023, url: "https://www.cumhuriyet.com.tr/turkiye/kurutulan-amik-golu-havzasinda-depremler-sonrasi-su-yukseldi-2059579", usedFor: "Deprem sonrası Amik Ovası'nda su yükselmesi", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-ihd-hatay", category: "veri", title: "Hatay İli Deprem Raporu", publisher: "İnsan Hakları Derneği", year: 2023, url: "https://www.ihd.org.tr/wp-content/uploads/2023/03/HATAY-I%CC%87LI%CC%87-DEPREM-RAPORU-PDF.pdf", usedFor: "6 Şubat 2023 Hatay hasar rakamları", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
  { id: "ev-medyascope-hatay", category: "veri", title: "Depremin ardından geçen bir yılda Hatay", publisher: "Medyascope", year: 2024, url: "https://medyascope.tv/2024/02/06/depremin-ardindan-hatay/", usedFor: "Deprem sonrası göç ve konut teslimi (Şubat 2024)", check: true, note: "Tarihsel/olay bilgisi arama özetinden alındı; birincil metin doğrulanmalı." },
] as const satisfies readonly Source[];

export type SourceId = (typeof SOURCES)[number]["id"];
export const SOURCE_BY_ID: Record<string, Source> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
