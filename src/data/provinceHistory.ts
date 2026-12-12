/**
 * İl bazlı tarihsel iklim olayları ve küresel referanslar (600 yıllık Zaman İkizi).
 *
 * Kaynak: ekip tarafından sağlanan "iklim_tarihsel_olaylar_birlesik.pdf" ve "sehir_bilgiler_istanbul-zonguldak.docx".
 * Kurallar (dosyalardan):
 *  - Yerel olay tek başına iklim değişikliğinin kanıtı ya da doğrudan atfı değildir.
 *  - Bölgesel bir olay (ör. 1591–1596 kuraklığı) yerel istasyon ölçümü gibi sunulmaz.
 *  - 1453–1939 eğrisi ölçüm değil, tarihsel yeniden yapılandırmadır; 1940 sonrası ERA5 "yeniden analiz"dir.
 *  - Doğrulanamayan olaylar eklenmez (bkz. dosyanın sonundaki EKLENMEYENLER).
 *
 * `year` olayın grafikteki konumudur (1453 öncesi olaylar sol kenara yerleşir); ekranda `when` yazılır.
 * `kind` ve `delta` yalnızca anlatı tabanlı tarihsel dayanıklılık endeksini etkiler: ekip varsayımıdır, ölçüm değildir.
 * Bu dosyada olmayan iller yalnızca küresel referansları gösterir; yeni il eklemek için PROVINCE_HISTORY'ye kayıt yeterlidir.
 */
import type { HistoryEvent } from "@/lib/types";

const r = (l: string, u?: string) => (u ? { l, u } : { l });

const LOCAL_NOTE = "Yerel olay; tek başına iklim değişikliğinin kanıtı ya da doğrudan atfı değildir.";

/** Tüm illerde ve haritadan seçilen noktalarda gösterilen küresel referanslar (yerel olay değildir). */
export const GLOBAL_EVENTS: HistoryEvent[] = [
  {
    year: 1750, when: "~1750", title: "Büyük ölçekli sanayileşme", kind: "marker", delta: 0, scope: "kuresel",
    text: "Fosil yakıt kullanımının ve insan kaynaklı sera gazı salımlarının artışını açıklayan tarihsel bağlamdır. Yaklaşık bir küresel tarihtir; bu ilde o yıl ölçülmüş sıcaklık verisi değildir.",
    refs: [r("IPCC AR6 WG2, Bölüm 1", "https://www.ipcc.ch/report/ar6/wg2/chapter/chapter-1/")],
  },
  {
    year: 1850, when: "1850–1900", title: "Sanayi öncesi sıcaklık referansı", kind: "marker", delta: 0, scope: "kuresel",
    text: "Küresel sıcaklık anomalilerinin kıyaslandığı referans dönemidir. 1850 tek başına 'Sanayi Devrimi'nin sonu' değildir; bu aralık yerel ölçüm değildir.",
    refs: [r("IPCC AR6 WG2, Bölüm 1", "https://www.ipcc.ch/report/ar6/wg2/chapter/chapter-1/")],
  },
  {
    year: 1940, when: "1940", title: "ERA5 yeniden analizi başlıyor", kind: "marker", delta: 0, scope: "kuresel",
    text: "ERA5, geçmiş hava koşullarını gözlemler ve modelle birleştirerek yeniden oluşturur. 1940 sonrası çizgi 'gözlem' değil 'yeniden analiz'dir; doğrudan il istasyonu ölçümü değildir.",
    refs: [r("Copernicus: iklim yeniden analizi", "https://climate.copernicus.eu/climate-reanalysis")],
  },
  {
    year: 1958, when: "1958", title: "Sürekli atmosferik CO₂ ölçümleri başladı", kind: "marker", delta: 0, scope: "kuresel",
    text: "Mauna Loa'da atmosferik karbondioksit ölçümleri başladı. Bu, küresel CO₂ kaydıdır; şehir sıcaklık serisi değildir.",
    refs: [r("NOAA GML: Mauna Loa CO₂", "https://gml.noaa.gov/obop/mlo/programs/coop/scripps/co2/co2.html")],
  },
  {
    year: 1988, when: "1988", title: "IPCC kuruldu", kind: "marker", delta: 0, scope: "kuresel",
    text: "İklim değişikliği bilimi, etkileri ve çözüm seçenekleri hakkında düzenli değerlendirmeler hazırlamak üzere kuruldu.",
    refs: [r("IPCC tarihçesi", "https://www.ipcc.ch/about/history/")],
  },
  {
    year: 1992, when: "1992", title: "BM İklim Değişikliği Çerçeve Sözleşmesi", kind: "marker", delta: 0, scope: "kuresel",
    text: "Ülkeler arasında iklim değişikliğiyle mücadele için uluslararası işbirliğinin temelini oluşturdu.",
    refs: [r("UNFCCC", "https://unfccc.int/process-and-meetings/united-nations-framework-convention-on-climate-change")],
  },
  {
    year: 1997, when: "1997", title: "Kyoto Protokolü kabul edildi", kind: "marker", delta: 0, scope: "kuresel",
    text: "İklim Sözleşmesi kapsamında sera gazı salımlarını azaltmaya yönelik protokol kabul edildi.",
    refs: [r("UNFCCC: Kyoto Protokolü", "https://unfccc.int/process-and-meetings/the-kyoto-protocol")],
  },
  {
    year: 2015, when: "2015", title: "Paris Anlaşması kabul edildi", kind: "marker", delta: 0, scope: "kuresel",
    text: "Küresel sıcaklık artışını sanayi öncesi seviyelerin oldukça altında tutma ve 1,5 °C ile sınırlama çabalarını sürdürme hedefi kabul edildi.",
    refs: [r("UNFCCC: Paris Anlaşması", "https://unfccc.int/process-and-meetings/the-paris-agreement")],
  },
];

export interface ProvinceHistoryEntry {
  /** Grafiğin altındaki üst açıklama (yoksa genel metin kullanılır). */
  profile?: string;
  events: HistoryEvent[];
}

// ───── Kısayollar ─────
type Ev = Omit<HistoryEvent, "kind" | "delta" | "scope">;
const dis = (e: Ev, delta = 4, scope: HistoryEvent["scope"] = "yerel"): HistoryEvent => ({ ...e, kind: "disaster", delta, scope });
const inf = (e: Ev, delta = 5, scope: HistoryEvent["scope"] = "yerel"): HistoryEvent => ({ ...e, kind: "infra", delta, scope });
const prs = (e: Ev, delta = 6, scope: HistoryEvent["scope"] = "yerel"): HistoryEvent => ({ ...e, kind: "pressure", delta, scope });
const mrk = (e: Ev, scope: HistoryEvent["scope"] = "yerel"): HistoryEvent => ({ ...e, kind: "marker", delta: 0, scope });

const MGM_2021 = r("MGM: Türkiye'de 2021 iklimi", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf");
const MGM_AFET = r("MGM: 2010–2021 meteorolojik afetler", "https://mgm.gov.tr/FILES/genel/raporlar/meteorolojikafetler2010-2021.pdf");
const KURAKLIK_1591 = r("1591–1596 kuraklığı: bilimsel çalışma (PMC)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6015616/");
const AFAD_NOV_2023 = r("AFAD il il yağış raporu (19 Kasım 2023)", "https://www.sozcu.com.tr/afaddan-il-il-yagis-ve-firtina-raporu-toplam-1336-ihbar-alindi-wp7866697");
const DOGU_KURAKLIK = "MGM 2021 SPI değerlendirmesinde Doğu Anadolu'nun Erzurum ve Ardahan dışındaki kesimlerinde değişen şiddetlerde kuraklık bildirildi";
const GAP_KURAKLIK = "MGM'nin 2021 SPI değerlendirmesinde Güneydoğu Anadolu'nun tamamında değişen şiddetlerde kuraklık bildirildi";

export const PROVINCE_HISTORY: Record<string, ProvinceHistoryEntry> = {
  // ───── Dosya: şehir_bilgiler (docx) ─────
  İstanbul: {
    profile:
      "Küçük Buzul Çağı boyunca İstanbul aşırı soğuklar, kuraklıklar, depremler ve taşkınlarla karşı karşıya kaldı. 1621 ve 1755 yıllarında Haliç'in donması tarihsel iklim değişkenliğinin önemli örnekleridir. Vakıf su yolları, kemerler, bentler, çeşmeler ve bostanlar ise İstanbul'un tarihî yeşil-mavi altyapısının önemli bileşenlerini oluşturdu.",
    events: [
      mrk({ year: 1453, when: "1453", title: "İstanbul'un fethi ve Bizans döneminden kalan su altyapısının devralınması", refs: [r("İstanbul Tarihi: Bizans Konstantinopolis'inin su temini", "https://istanbultarihi.ist/554-the-water-supply-of-byzantine-constantinople"), r("TDV İslâm Ansiklopedisi: Kırkçeşme Suları", "https://islamansiklopedisi.org.tr/kirkcesme-sulari")], note: "Osmanlıların Bizans su yollarını onarıp kullandığı kaynaklarda geçer; ayrıntılı kronoloji için TDV maddesine bakılmalı." }),
      dis({ year: 1509, when: "1509", title: "Küçük Kıyamet: Büyük İstanbul depremi ve kıyı bölgelerinde hasar", refs: [r("Habertürk: 10 Eylül 1509 İstanbul depremi", "https://www.haberturk.com/10-eylul-1509-istanbul-depremi-kucuk-kiyamet-olarak-biliniyor-3564034"), r("Sabah (E. Afyoncu): tarih boyunca İstanbul depremleri", "https://www.sabah.com.tr/yazarlar/erhan-afyoncu/2018/09/23/tarih-boyunca-istanbul-buyuk-depremlerle-sarsildi")], note: "Ölü sayısı ve tarih kaynaklara göre değişir (yaklaşık 4–5 bin ile 13–14 bin arası, 10 Eylül ya da 22 Ağustos); ham sayı olarak alınmamalıdır." }, 14),
      inf({ year: 1563, when: "1554–1563", title: "Mimar Sinan'ın Kırkçeşme Su Tesisleri", refs: [r("TDV İslâm Ansiklopedisi: Kırkçeşme Suları", "https://islamansiklopedisi.org.tr/kirkcesme-sulari")], note: "TDV maddesine göre yapım 1554'te başlamış, 1563'ten önce bitmiş; 20 Eylül 1563 selinde yıkılan kemerler onarılarak 1564'te yeniden hizmete girmiştir." }, 8),
      dis({ year: 1621, when: "1621", title: "Aşırı soğuklar nedeniyle Haliç ve Boğaz'ın bazı kesimlerinin donması", refs: [r("Cambridge: Küçük Buzul Çağı ve 1621 kışı (İ. Peçevi)", "https://www.cambridge.org/core/product/identifier/CBO9780511844058A015/type/BOOK_PART"), r("Milli Gazete: İstanbul Boğazı'nın donması gerçek mi?", "https://www.milligazete.com.tr/istanbul-bogazinin-donmasi-gercek-mi-1621de-ne-oldu-1929-ve-1954teki-buzlar-nereden-geldi")], note: "Haliç'in donması kaynaklarda tutarlıdır; Boğaz'ın tamamen mi yoksa kısmen/sürüklenen buzla mı donduğu tartışmalıdır." }, 9),
      dis({ year: 1660, when: "1660", title: "Büyük İstanbul Yangını", refs: [r("İstanbul Tarihi: 1660 Büyük İstanbul Yangını", "https://istanbultarihi.ist/394-the-great-istanbul-fire-of-1660"), r("Küre Ansiklopedi: 1660 Büyük İstanbul Yangını", "https://kureansiklopedi.com/tr/detay/1660-buyuk-istanbul-yangini-7d1ab")], note: "Yangın iklim olayı değildir; kentsel kırılganlık bağlamıdır. Can kaybı tahminleri 2.700–4.000 arasında değişir." }, 8),
      inf({ year: 1732, when: "1732", title: "Taksim Su Tesisleri: bentler, su kemerleri ve maksemle kentsel su dağıtımı", refs: [r("TDV İslâm Ansiklopedisi: Taksim Suları", "https://islamansiklopedisi.org.tr/taksim-sulari")], note: "Kaynaklarda 1731–1733 arası farklı tarihler geçer; Topuzlu Bent 1750'de eklenmiştir." }, 6),
      dis({ year: 1766, when: "1766", title: "Büyük İstanbul depremi: tarihî yapı ve altyapının deprem karşısındaki kırılganlığı", refs: [r("Osmanlı arşiv belgelerinde 22 Mayıs 1766 depremi ve onarımlar (YÖK Açık Bilim)", "https://acikbilim.yok.gov.tr/handle/20.500.12812/657491"), r("Sabah (E. Afyoncu): İstanbul'u yıkan büyük depremler", "https://sabah.com.tr/yazarlar/erhan-afyoncu/2025/04/27/istanbulu-yikan-buyuk-depremler")], note: "Deprem 22 Mayıs 1766'dır; can kaybı ve ikincil sarsıntıların tarihi kaynaklara göre değişir." }, 10),
      inf({ year: 1883, when: "1883–1885", title: "Terkos su sistemi: buharlı pompalar ve basınçlı su dağıtımı", refs: [r("İTÜ: Terkos Su Pompa İstasyonu rölöve ve restorasyon tezi", "https://polen.itu.edu.tr/handle/11527/10143")], note: "Yapım 1883'te başlamış, pompalar 1883–1885 arasında devreye alınmış ve hizmet 1885'te başlamıştır (kaynaklara göre küçük farklar vardır)." }, 5),
      prs({ year: 1955, when: "1950'lerden itibaren", title: "Hızlı kentleşme ve dere yatakları üzerindeki yapılaşma baskısı", refs: [r("İstanbul Tarihi: Cumhuriyet döneminde İstanbul'un mekânsal gelişimi", "https://istanbultarihi.ist/assets/uploads/pdf/istanbulun-cumhuriyet-donemi-mekansal-gelisimi-22.pdf")], note: "Kaynak 1950 sonrası göç ve gecekondulaşmayı kanıtlar; dere yatağı yapılaşmasına doğrudan değinen bir kaynak bulunamadı, bu kısım doğrulanmalıdır." }, 12),
      dis({ year: 2009, when: "2009", title: "Ayamama Deresi taşkını: İstanbul ve Tekirdağ'da toplam 31 can kaybı", refs: [r("bianet: Marmara'da sel ve medya", "https://bianet.org/haber/sekiz-gazete-felaketin-hesabini-sordu-116964"), r("NASA Earth Observatory: İstanbul'da şiddetli yağış", "https://earthobservatory.nasa.gov/IOTD/view.php?id=40152")], note: "Can kaybı kaynaklara göre dağılır (İstanbul'da 21–24, toplam 30–31); 9 Eylül 2009 olayı Trakya'yı da kapsar." }, 6),
      dis({ year: 2021, when: "2021", title: "Kuraklık: İstanbul barajlarının doluluk oranının %19,16'ya gerilemesi", refs: [r("CNN Türk: İstanbul barajlarının doluluk oranı (Ocak 2021)", "https://www.cnnturk.com/turkiye/istanbul-barajlarinin-doluluk-orani-kac-oldu-20-ocak-2021-istanbulda-hangi-baraj-ne-kadar-doldu-1611970")], note: "En düşük değer kaynaklarda 8 veya 9 Ocak 2021 olarak geçer; İSKİ'nin günlük veri kaydıyla doğrulanmalıdır." }, 5),
    ],
  },
  İzmir: {
    profile:
      "İzmir Körfezi tarih boyunca liman ticareti, kıyı dolguları ve sanayileşme nedeniyle değişen bir kıyı yapısına sahip oldu. 1688 depremi kıyı bölgelerinde büyük yıkıma yol açtı. 20. yüzyılda liman yatırımları ve sanayileşme kıyı çizgisini dönüştürdü. 1996'da tamamlanan Tahtalı Barajı 1997'de hizmete girerek kentin içme suyu altyapısını güçlendirdi. 2020 Sisam-İzmir depremi ve Seferihisar tsunamisi kıyı afetlerine karşı hazırlıklı olmanın önemini gösterdi.",
    events: [
      mrk({ year: 1426, when: "1426", title: "İzmir'in Osmanlı hâkimiyetine geçişi ve ticaret kentinin gelişimi", refs: [r("TDV İslâm Ansiklopedisi: Cüneyd Bey", "https://islamansiklopedisi.org.tr/cuneyd-bey"), r("Wikipedia: İzmir", "https://www.wikipedia.org/wiki/Izmir")], note: "Kaynaklarda Cüneyd Bey'in İzmir'deki hâkimiyetinin sona erişi 1425–1426 arasında verilir; 1426 yılı ikincil kaynaktan alınmıştır." }),
      dis({ year: 1688, when: "1688", title: "Büyük İzmir depremi: kıyı yerleşimlerinde ağır yıkım", refs: [r("Wikipedia: 1688 Smyrna depremi", "https://en.wikipedia.org/wiki/1688_Smyrna_earthquake"), r("Cumhuriyet: İzmir'in 1688 depremleri (M. Kütükoğlu'na atıfla)", "https://www.cumhuriyet.com.tr/cumhuriyetin-egesi/orda-kimse-var-mi-izmir-10-temmuz-1688-1145-2052697")], note: "Yaz 1688'de iki büyük sarsıntı bildirilir (30 Haziran ve 10 Temmuz); büyüklük 6,8–7,0 arasında verilir." }, 9),
      prs({ year: 1950, when: "1950–1970", title: "Liman ve sanayileşme: İzmir Körfezi kıyılarında dolgu ve kentsel dönüşüm", refs: [r("Wikipedia: İzmir Limanı (Alsancak)", "https://www.wikipedia.org/wiki/%C4%B0zmir_Harbor"), r("Yeni Bakış: İzmir Kordon kıyı çizgisi yıllar içinde nasıl değişti", "https://www.yenibakishaber.com/izmir-kordonun-kiyi-cizgisi-yillar-icinde-nasil-degisti")], note: "Körfez dolgusunun 1950–1970 dönemine ait doğrudan bir kaynak bulunamadı; Kordon dolgusu 1850'lere dayanır ve Alsancak Limanı 1959'da açılmıştır (ikincil kaynak). Bu kart doğrulanmalıdır." }, 8),
      inf({ year: 1996, when: "1996–1997", title: "Tahtalı Barajı: İzmir'in içme suyu altyapısının güçlendirilmesi", refs: [r("DHA: Tahtalı Barajı", "https://www.dha.com.tr/haberleri/tahtali-baraji"), r("İZSU: Tahtalı Barajı kentin en büyük su kaynağı", "https://izsu.gov.tr/haberler/ilcelerde-yeni-icme-suyu-yatirimlari-icin-master-plan")], note: "Yapım ve işletmeye alma tarihleri (1996–1997) için DSİ/İZSU resmî kaydı doğrulanmalıdır." }, 7),
      dis({ year: 2020, when: "2020", title: "Sisam-İzmir depremi ve Seferihisar tsunamisi", refs: [r("MTA: 30 Ekim 2020 Ege Denizi depremi", "https://www.mta.gov.tr/images/duyuru_ek/belgeler/663_07-11-2020_2c1b9e2e.pdf"), r("PMC: 30 Ekim 2020 Samos–İzmir depremi saha çalışması", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7982910")], note: "Büyüklük kurumlara göre 6,6 (AFAD) ile 6,9 (Kandilli, MTA) arasında verilir." }, 6),
    ],
  },
  Karabük: {
    profile:
      "Sanayi öncesi Batı Karadeniz iç kesimlerinde geleneksel yerleşim ve mimari, bölgenin iklim ve topoğrafya koşullarına uyum sağlayacak şekilde gelişti. 1591–1596 yıllarında Anadolu'da yaşanan büyük kuraklık, tarihsel iklim değişkenliğinin önemli örneklerinden biridir. Safranbolu'nun avlulu konutları, sofa düzeni, doğal havalandırma ve yağmur suyu tahliyesine yönelik sokak tasarımı geleneksel mimari mirasın önemli özellikleridir. 1937–1939 yıllarında Karabük Demir-Çelik Fabrikalarının kurulmasıyla bölgede ağır sanayi dönemi başladı. 2021 Batı Karadeniz selleri ise aşırı yağışların yerleşim ve ulaşım altyapısı üzerindeki risklerini yeniden ortaya koydu.",
    events: [
      mrk({ year: 1250, when: "13. yüzyıl", title: "Zalifre (Safranbolu): kervan ticaret yolu üzerinde önemli bir merkez", refs: [r("TDV İslâm Ansiklopedisi: Safranbolu", "https://islamansiklopedisi.org.tr/safranbolu"), r("UNESCO: Safranbolu Kenti", "https://whc.unesco.org/en/list/614")], note: "13. yüzyıl tarihi kaynaklara göre değişir; TDV maddesi Zalifre adını 15. yüzyıl yazarında gösterir ve tarihî yapı çekirdeğini Candaroğulları dönemine bağlar." }),
      dis({ year: 1591, when: "1591–1596", title: "Anadolu'da Büyük Kuraklık: tarımsal üretim ve su kaynakları üzerindeki baskı", refs: [KURAKLIK_1591] }, 8, "bolgesel"),
      inf({ year: 1650, when: "17. yüzyıl", title: "Safranbolu geleneksel mimarisi: avlulu konutlar, sofa düzeni ve doğal havalandırma", refs: [r("KTB: Safranbolu Evleri", "https://www.ktb.gov.tr/EN-113772/safranbolu-houses.html"), r("UNESCO: Safranbolu Kenti", "https://whc.unesco.org/en/list/614")], note: "Evlerin çoğu 19. yüzyıla tarihleniyor; 17. yüzyıl tarihi kesin değildir." }, 6),
      prs({ year: 1939, when: "1937–1939", title: "Karabük Demir-Çelik Fabrikası: ağır sanayinin gelişimi", refs: [r("Atatürk Ansiklopedisi: Karabük Demir-Çelik İşletmeleri", "https://ataturkansiklopedisi.gov.tr/bilgi/karabuk-demir-celik-isletmeleri/?pdf=3546"), r("Wikipedia: Kardemir", "https://en.wikipedia.org/wiki/Kardemir")], note: "Temel 3 Nisan 1937'de atıldı; ilk demir 10 Eylül 1939'da üretildi." }, 8),
      inf({ year: 1994, when: "1994", title: "Safranbolu'nun UNESCO Dünya Miras Listesi'ne alınması", refs: [r("UNESCO: Safranbolu Kenti (1994)", "https://whc.unesco.org/en/list/614"), r("UNESCO Dünya Mirası Komitesi kararı", "https://whc.unesco.org/en/decisions/3230")], note: "Listeye giriş 17 Aralık 1994 olarak geçer." }, 3),
      dis({ year: 2021, when: "2021", title: "Batı Karadeniz sel felaketi: Karabük ve çevresinde su taşkınları ve heyelanlar", refs: [r("AFAD: Batı Karadeniz sel afeti", "https://www.afad.gov.tr/bati-karadeniz-bolgesinde-yasanan-sel-afeti-sonrasinda-bolgedeki-calismalar-devam-ediyor"), r("Sözcü: 3 ilde 1307 kişi tahliye edildi", "https://www.sozcu.com.tr/3-ilde-1307-kisi-tahliye-edildi-wp6589712")], note: "11 Ağustos 2021 olayı en ağır Kastamonu, Sinop ve Bartın'ı etkiledi; Karabük'e özgü hasar ayrıca doğrulanmalıdır (Karabük–Bartın yolunda heyelan bildirildi)." }, 6),
    ],
  },
  Konya: {
    events: [
      inf({
        year: 1250, when: "12–13. yüzyıl", title: "Selçuklu döneminde Konya'da Meram Çayı üzerinden sulama ve su dağıtım kanalları",
        text: "Konya'da Selçuklu döneminde Meram Çayı'ndan su alan kanallar ve sulama sistemleri vardı. Bunların başlangıcı 1453'e bağlanmaz.",
        refs: [r("Meram suları ve değirmenler (DergiPark makalesi)", "https://dergipark.org.tr/tr/download/article-file/157074")],
        note: "Selçuklu döneminde yeni sulama kanalları açıldığını belirten kaynak parçalıdır; kanal ağının ayrıntısı için Konya su tarihi çalışmalarına bakılmalıdır.",
      }, 4),
      dis({
        year: 1591, when: "1591–1596", title: "Anadolu ve Doğu Akdeniz'de büyük kuraklık",
        text: "Tarihsel araştırmalar 1591–1596 arasında Anadolu ve Doğu Akdeniz'de ciddi kuraklığa işaret eder. Bu, yalnızca Konya'da yaşandığı anlamına gelmez.",
        refs: [KURAKLIK_1591],
      }, 9, "bolgesel"),
      prs({
        year: 1965, when: "1960'lardan itibaren", title: "Konya Kapalı Havzası'nda yeraltı suyu kuyularıyla sulamanın yaygınlaşması",
        text: "Havzada yeraltı suyu kullanımına 1960'lı yıllardan itibaren başlandığı, kuyuların sonradan hızla arttığı resmî kuraklık yönetimi raporunda belirtilir. 1965 kesin başlangıç yılı olarak kullanılmaz.",
        refs: [r("Tarım ve Orman Bakanlığı: Konya Havzası Kuraklık Yönetim Planı", "https://www.tarimorman.gov.tr/SYGM/Haber/1176/"), r("WWF-Türkiye: Konya'da suyun bugünü", "https://www.etietieti.com/images/documents/eti-burcak-wwf-konyada-suyun-bugnu-raporu.pdf")],
      }, 9),
      dis({
        year: 2008, when: "2006–2009", title: "Karapınar çevresinde obruk oluşumlarında artış",
        text: "Karapınar çevresinde 1977–2009 arasında 19 çökme obruğu oluştuğu, bunların 13'ünün 2006–2009 arasında meydana geldiği bildirilir; grafikteki 2008 tek başına başlangıç değil, artış döneminin ortasıdır.",
        refs: [r("Ankara Üniv. Çevrebilimleri Dergisi: Karapınar obrukları (2010)", "https://dergipark.org.tr/tr/download/article-file/565452"), r("EGU 2010: Karapınar çevresindeki obruklar", "https://meetingorganizer.copernicus.org/EGU2010/EGU2010-9907-1.pdf")],
      }, 6),
      dis({
        year: 2021, when: "2021", title: "Türkiye'nin birçok bölgesinde meteorolojik kuraklık; Konya'nın bazı kesimleri de etkilendi",
        text: "MGM'nin 2021 afet raporunda Konya'nın bazı kesimleri meteorolojik kuraklıktan etkilenen yerler arasında gösterilir. Kapsam il geneli değil, kesimlerdir.",
        refs: [MGM_AFET],
      }, 7, "bolgesel"),
    ],
  },
  Trabzon: {
    events: [
      mrk({
        year: 1461, when: "1461", title: "Trabzon'un Osmanlı tarafından fethi",
        text: "Trabzon'un fethi 1453 değil, 1461'de gerçekleşti.",
        refs: [r("TDV İslâm Ansiklopedisi: Trabzon", "https://islamansiklopedisi.org.tr/trabzon"), r("Küre Ansiklopedi: Trabzon'un Fethi", "https://kureansiklopedi.com/tr/detay/trabzonun-fethi-667d0")],
        note: "Fetih tarihi kaynaklarda 15 Ağustos 1461 olarak verilir.",
      }),
      dis({
        year: 1591, when: "1591–1596", title: "Anadolu'da büyük kuraklık dönemi",
        text: "Kuraklık Anadolu ve Güney Balkanlar'da etkili oldu; tarımsal üretimi ve toplumsal yaşamı etkiledi. Trabzon'da ölçülmüş yerel sıcaklık olayı olarak sunulmaz.",
        refs: [KURAKLIK_1591],
      }, 5, "bolgesel"),
      prs({
        year: 1970, when: "1970", title: "Trabzon'da imar planının onaylanması",
        text: "Trabzon'un imar planının onaylanması ve kıyı dolgularıyla ilgili akademik çalışma vardır; ikisi aynı olay olarak gösterilmez.",
        refs: [r("YÖK Açık Bilim: Trabzon planlama tezi (1968 yarışma, 1970 yürürlük)", "https://acikbilim.yok.gov.tr/handle/20.500.12812/664889?show=full"), r("YÖK Açık Bilim: Trabzon kıyı değişimi 1957–2015", "https://acikbilim.yok.gov.tr/handle/20.500.12812/477996")],
        note: "Yamaç yapılaşması ve dere yatağı daralması ile Doğu Karadeniz sağanak ve heyelanları için tarihi doğrulanmış yerel olay eklenene kadar bu iki kart gösterilmez.",
      }, 8),
    ],
  },

  // ───── Dosya: PDF, plaka sırası ─────
  Ankara: {
    profile:
      "Sanayi öncesi İç Anadolu bozkır baz çizgisi. 1591–1596 kuraklığı Orta Anadolu'yu vurdu; 1923'te başkent oluşuyla nüfus ve geçirimsiz yüzey hızla büyüdü. Çubuk I Barajı (1936) içme suyu altyapısına katkı sağladı, nüfus artışıyla kapasite ihtiyacı büyüdü; 2007–2008 kuraklığı bozkır kentinin su kırılganlığını gösterdi.",
    events: [
      dis({
        year: 1591, when: "1591–1596", title: "Orta Anadolu kuraklığı",
        text: "Kaynaklar bu dönemde Orta Anadolu'da uzun ve şiddetli kuraklık gösteriyor. Bunu Ankara'da ölçülmüş yerel istasyon verisi gibi sunmayın.",
        refs: [r("Kuraklık araştırması (PMC)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6015616/")],
      }, 8, "bolgesel"),
      prs({
        year: 1923, when: "13 Ekim 1923", title: "Ankara başkent ilan edildi",
        text: "Başkent oluşu hızlı nüfus ve yapılaşma artışının başlangıcı için tarihsel bağlamdır; tek başına bir iklim olayı değildir. Nüfus 1920'de yaklaşık 20 binden 1935'te 120 bini aştı.",
        refs: [r("Ankara tarihçesi", "https://ataturkansiklopedisi.gov.tr/detay/1251/%C3%87ubuk")],
      }, 6),
      inf({
        year: 1936, when: "1936", title: "Çubuk I Barajı açıldı",
        text: "Ankara'nın içme suyu altyapısına katkı sağlayan dönüm noktasıdır. 'Suyu tamamen güvenceye aldı' ifadesi fazla kesindir; nüfus artışıyla kapasite ihtiyacı büyüdü.",
        refs: [r("ASKİ: Ankara suyunun tarihçesi", "https://aski.gov.tr/TR/ICERIKDETAY/Ankara-Suyunun-Tarihcesi/19/7")],
      }, 8),
      dis({
        year: 2007, when: "2007–2008", title: "Şiddetli kuraklık",
        text: "ASKİ analizinde bu dönemi içeren aralık Ankara için en kurak dönem olarak belirleniyor; su arzı kırılganlığını anlatmak için kullanılabilir.",
        refs: [r("ASKİ kuraklık raporu", "https://webdosya.csb.gov.tr/db/scd/icerikler/aski-scd-raporunihai-20250310121743.pdf#page=114")],
      }, 7),
    ],
  },
  Antalya: {
    profile:
      "Sanayi öncesi Akdeniz iklim baz çizgisi. Antalya'ya Düden'den su geldiğini gösteren kayıtlar 16. yüzyıla uzanır. 1960'lardan itibaren turizm politikaları ve nüfus artışı kentin yapılaşmasını dönüştürdü; bu, yerel ısı adası için kentleşme bağlamıdır, doğrudan iklim olayı değildir. 2021 Manavgat yangını yangın ve iklim riskinin güncel örneğidir.",
    events: [
      inf({
        year: 1550, when: "16. yüzyıl", title: "Düden su arkları",
        text: "Antalya'ya Düden'den su geldiğini ve su arklarının bakımını üstlenen vakıfları gösteren kayıtlar 1500'lü yıllara aittir. Kesin 1650 tarihi desteklenmiyor.",
        refs: [r("Antalya tarihçesi (KTB)", "https://antalya.ktb.gov.tr/TR-67491/5-bolum---tarih-iii.html#page=17")],
      }, 5),
      prs({
        year: 1960, when: "1960'lardan itibaren", title: "Turizm ve kentleşme",
        text: "Turizm politikaları ve nüfus artışı kentin yapılaşmasını dönüştürdü. 1964'te ilk apartman tamamlandı. Yerel ısı adası için kentleşme bağlamıdır; doğrudan iklim olayı değildir.",
        refs: [r("Antalya tarihçesi (KTB)", "https://antalya.ktb.gov.tr/TR-67491/5-bolum---tarih-iii.html#page=17")],
      }, 10),
      dis({
        year: 2021, when: "28 Temmuz 2021", title: "Manavgat orman yangını",
        text: "MGM raporu yangının bu tarihte başladığını kaydediyor. Yangın ve iklim riski olayı olarak anlatılır; tek başına iklim değişikliğine atfedilmez.",
        refs: [r("MGM: Türkiye'de 2021 iklimi", "https://www.mgm.gov.tr/eng/Yearly-Climate/State_of_the_Climate_in_Turkey_in_2021.pdf#page=16")],
      }, 7),
    ],
  },
  Artvin: {
    events: [
      dis({
        year: 2015, when: "24 Ağustos 2015", title: "Hopa aşırı yağışı ve taşkın",
        text: "MGM, Hopa'da 24 saatte 287,2 mm yağış ölçüldüğünü ve taşkın/heyelan yaşandığını bildiriyor; değer 100 yıllık dönüş aralığını aşmıştı.",
        refs: [r("MGM: Türkiye'de 2015 iklimi", "https://www.mgm.gov.tr/eng/Yearly-Climate/State_of_the_Climate_in_Turkey_in_2015.pdf#page=11")],
      }, 5),
      dis({
        year: 2021, when: "21–22 Temmuz 2021", title: "Arhavi seli",
        text: "AFAD, 21 Temmuz akşamından itibaren aşırı yağışla Arhavi Deresi'nin taştığını; 22 Temmuz sabahına kadar ilçede 173,3 mm yağış düştüğünü duyurdu.",
        refs: [r("AFAD: Artvin'de yağışlar", "https://www.afad.gov.tr/artvinde-meydana-gelen-yagislar-hakkinda-3")],
      }, 5),
    ],
  },
  Aydın: {
    events: [
      dis({
        year: 2007, when: "1 Eylül 2007", title: "Yüksek sıcaklık ve su azalması",
        text: "Aydın Meteoroloji İstasyonu'nun aşırı olay kayıtlarında yüksek sıcaklık ve akarsu seviyesinin azalması/kuruması belirtiliyor.",
        refs: [r("Aydın istasyon raporu", "https://aydindenizliotoyolu.com.tr/Content/files/Surdurulebilirlik/Cevre_ve_Sosyal_Etki_Degerlendirmesi_Ek_Rapor_compressed_v1.pdf#page=334")],
      }, 3),
      dis({
        year: 2021, when: "2021", title: "Meteorolojik kuraklık",
        text: "MGM, Aydın ve çevresinde değişen şiddetlerde meteorolojik kuraklık yaşandığını kaydediyor. Tarımsal su baskısını açıklarken kullanılabilir.",
        refs: [r("MGM: 2010–2021 meteorolojik afetler", "https://mgm.gov.tr/FILES/genel/raporlar/meteorolojikafetler2010-2021.pdf#page=30")],
      }, 4, "bolgesel"),
    ],
  },
  Balıkesir: {
    events: [
      dis({
        year: 2023, when: "29 Kasım 2023", title: "Edremit'te aşırı yağış",
        text: "MGM, Kazdağı Millî Parkı'nda bir günde 315,6 mm yağış ölçüldüğünü ve bunun uzun yıllar kasım günlük yağış rekoru olduğunu bildiriyor.",
        note: "Olay Edremit'tedir; tüm ili temsil eden ölçüm değildir.",
        refs: [r("MGM: 2023 yağış değerlendirmesi", "https://www.mgm.gov.tr/FILES/arastirma/yagis-degerlendirme/2023yagisdegerlendirmesi.pdf#page=24")],
      }, 3),
    ],
  },
  Bilecik: {
    events: [
      dis({
        year: 2022, when: "2022 yazı", title: "Bilecik'te şiddetli yağış ve sel olayları",
        text: "MGM raporunda Bilecik, 2022 yazında sel/şiddetli yağış afetlerinin en sık görüldüğü iller arasında yer alır.",
        note: "Mevsimlik olay notudur, tek bir ölçüm değildir.",
        refs: [r("MGM: 2022 meteorolojik afetler raporu", "https://www.mgm.gov.tr/FILES/genel/raporlar/2022afet.pdf")],
      }, 3),
      dis({
        year: 2023, when: "1 Haziran 2023", title: "Bilecik merkezde sağanak ve taşkın",
        text: "Sağanak sonrası Dalakdere taştı; evler su aldı ve ulaşım etkilendi.",
        refs: [r("Bilecik taşkın haberi", "https://www.esyenigun.com/bilecikte-asiri-yagis-hayati-felc-etti")],
      }, 3),
    ],
  },
  Bingöl: {
    events: [
      dis({
        year: 2020, when: "18 Haziran 2020", title: "Arakonak'ta aşırı yağış ve sel",
        text: "Aşırı yağışın ardından Arakonak'ta sel yaşandı; konut, ahır ve ekili alanlarda zarar bildirildi.",
        refs: [r("TRT Haber: Bingöl'de sel", "https://www.trthaber.com/haber/turkiye/bingolu-depremin-ardindan-sel-vurdu-493858.html")],
      }, 3),
      dis({
        year: 2021, when: "Mayıs 2021", title: "Son 50 yılın en sıcak mayısı; yağış normalden %56 az",
        text: "Bingöl Belediyesi, MGM analizlerine dayanarak bu bilgiyi duyurdu. Sıcak-kurak dönem notudur.",
        refs: [r("Bingöl Belediyesi duyurusu (MGM analizlerine dayalı)", "https://bingol.bel.tr/tr/haber/bingol-kurakligin-icinde-kaynaklarimizi-koruyalim")],
      }, 4),
    ],
  },
  Bitlis: {
    events: [
      dis({
        year: 2021, when: "26 Mart 2021", title: "Yağış sonrası köylerde sel",
        text: "Bitlis İl Özel İdaresi açıklamasına göre birkaç gün süren yağış bazı köylerde sele; yollar, altyapı ve tarım arazilerinde hasara yol açtı.",
        refs: [r("Bitlis Bülten (İl Özel İdaresi açıklaması)", "https://www.bitlisbulten.com/bitlis/yagislardan-dolayi-bitlisteki-bazi-koylerde-sel-felaketi-yasandi/4016")],
      }, 3),
      mrk({
        year: 2024, when: "2024 su yılı", title: "Bitlis yağışı son 32 yılın en yüksek seviyesinde",
        text: "MGM değerlendirmesine göre Bitlis'in su yılı yağışı 32 yılın en yüksek düzeyine ulaştı. Yağışın yıldan yıla değişebildiğini gösterir; tek başına uzun dönem eğilimi değildir.",
        refs: [r("MGM: 2024 su yılı alansal yağış değerlendirmesi", "https://mgm.gov.tr/FILES/arastirma/yagis-degerlendirme/2024AlansalYagisDegerlendirmesi.pdf")],
      }),
    ],
  },
  Bolu: {
    events: [
      dis({
        year: 2021, when: "11 Haziran 2021", title: "Bolu merkezde kısa süreli sağanak ve su baskını",
        text: "TBMM tutanağında yaklaşık 20 dakika süren yağış sonrası yolların suyla kaplandığı ve araçların yolda kaldığı aktarılıyor.",
        refs: [r("TBMM tutanağı", "https://tbmm.gov.tr/Milletvekili/UyeGenelKurulKonusmalariDetay?eid=98328")],
      }, 3),
    ],
  },
  Burdur: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Burdur ve çevresinde olağanüstü meteorolojik kuraklık",
        text: "MGM'nin SPI değerlendirmesinde Burdur çevresi 2021'de olağanüstü kurak sınıfında yer aldı. Su kaynakları üzerindeki baskıyı açıklamak için kullanılabilir.",
        note: "Tek yıl, uzun dönem eğilimi göstermez.",
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf"), r("AA: Burdur'da baraj ve göllerin su seviyesi", "https://www.aa.com.tr/tr/gundem/burdurda-son-yillarda-baraj-ve-gollerin-su-seviyesi-alarm-veriyor/2842771")],
      }, 4),
    ],
  },
  Bursa: {
    events: [
      dis({
        year: 2020, when: "21 Haziran 2020", title: "Bursa'da şiddetli yağış ve sel",
        text: "MGM raporuna göre yağış Kestel, Orhangazi, İznik, Yenişehir ve İnegöl ilçeleri ile 43 köyü etkiledi; can ve mal kaybı yaşandı.",
        note: "İl genelindeki tüm yağışları temsil eden tek ölçüm değildir.",
        refs: [r("MGM: Türkiye'de 2020 iklimi", "https://mgm.gov.tr/FILES/iklim/yillikiklim/2020-iklim-raporu.pdf")],
      }, 4),
    ],
  },
  Çanakkale: {
    events: [
      dis({
        year: 1990, when: "1990", title: "Çanakkale'de kayıtlardaki en kurak yıl",
        text: "Çanakkale İl Afet Risk Azaltma Planı, uzun dönem yağış incelemesinde 1990'ı en kurak yıl olarak bildiriyor.",
        note: "Kaydın kapsadığı dönemle birlikte okunmalı; tek yıl trend kanıtı değildir.",
        refs: [r("Çanakkale İl Afet Risk Azaltma Planı", "https://canakkale.afad.gov.tr/kurumlar/canakkale.afad/PdfDosyalari/Canakkale-IRAP.pdf")],
      }, 4),
      dis({
        year: 1997, when: "1997, 2009 ve 2020", title: "Yağış analizinde şiddetli kurak yıllar",
        text: "ÇOMÜ araştırması bu yılları Çanakkale'de kuraklığın şiddetli olduğu yıllar arasında belirliyor. Çalışma 1970–2022 istasyon verisini kullanır.",
        refs: [r("ÇOMÜ kuraklık araştırması", "https://dergipark.org.tr/tr/download/article-file/3555774")],
      }, 4),
    ],
  },
  Çankırı: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Çankırı ve çevresinde meteorolojik kuraklık",
        text: "MGM'nin 2021 SPI değerlendirmesinde Çankırı ve çevresinde değişen şiddetlerde kuraklık bildirildi. Bölgesel nottur.",
        note: "Bir yıllık durum uzun dönem eğilimi değildir.",
        refs: [r("MGM: 2010–2021 meteorolojik afetler", "https://www.mgm.gov.tr/FILES/genel/raporlar/meteorolojikafetler2010-2021.pdf"), r("MGM: Çankırı iklim sınıflandırması", "https://www.mgm.gov.tr/iklim/iklim-siniflandirmalari.aspx?m=CANKIRI")],
      }, 4, "bolgesel"),
    ],
  },
  Çorum: {
    events: [
      dis({
        year: 2020, when: "2020", title: "Çorum ve çevresinde kuraklık",
        text: "MGM'nin meteorolojik afet değerlendirmesinde Çorum'un da içinde olduğu bölgede kuraklık bildirildi.",
        refs: [r("MGM: 2010–2021 meteorolojik afetler", "https://mgm.gov.tr/FILES/genel/raporlar/meteorolojikafetler2010-2021.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2023, when: "1 Haziran 2023", title: "Çorum'da sağanak ve su baskını",
        text: "AFAD açıklamasına göre yoğun yağış sonrası kentte sel ve su baskınları yaşandı; aynı gün yarım saatte yaklaşık 20 mm yağış bildirildi.",
        refs: [r("AA: Çorum'da selden etkilenenler (6 Haziran 2023)", "https://www.aa.com.tr/tr/gundem/corumda-selden-etkilenen-86-kisi-hasar-tespit-basvurusu-yapti/2915915")],
      }, 3),
    ],
  },
  Denizli: {
    events: [
      dis({
        year: 2021, when: "Nisan–Haziran 2021", title: "Denizli çevresinde olağanüstü kuraklık",
        text: "MGM'nin üç aylık SPI analizinde Denizli ve çevresi olağanüstü kurak sınıfında yer aldı. Dönemsel olaydır; tek başına uzun vadeli trend kanıtı değildir.",
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/files/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2021, when: "2021", title: "Denizli'de yıllık meteorolojik kuraklık etkisi",
        text: "MGM'nin yıllık değerlendirmesi Denizli çevresinde değişen şiddetlerde kuraklık bildiriyor. Aylık grafikteki veriyle uyumu kontrol edilmelidir.",
        refs: [r("MGM: 2010–2021 meteorolojik afetler", "https://mgm.gov.tr/FILES/genel/raporlar/meteorolojikafetler2010-2021.pdf")],
      }, 2, "bolgesel"),
    ],
  },
  Diyarbakır: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Güneydoğu Anadolu'da meteorolojik kuraklık",
        text: `${GAP_KURAKLIK}. Tek yıl uzun dönem eğilimi göstermez.`,
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2023, when: "19 Kasım 2023", title: "Hani'de yoğun yağış ve sel",
        text: "AFAD durum bildiriminde Hani ilçesinde yoğun yağış sonrası sel ve arama-kurtarma çalışması kaydedildi. Yerel aşırı yağış olayıdır.",
        refs: [AFAD_NOV_2023],
      }, 3),
    ],
  },
  Edirne: {
    events: [
      dis({
        year: 2018, when: "2018–2020", title: "Trakya'da süren kuraklık endişesi",
        text: "Edirne Ziraat Odası 2020 sonunda iki yıldır kuraklık yaşandığını bildirdi. Yerel tarım ve su baskısını anlatan bağlamdır.",
        note: "Resmî istasyon serisi yerine geçmez.",
        refs: [r("AA: Trakya'da yağışlar çiftçinin yüzünü güldürdü", "https://haberintelifi.aa.com.tr/tr/turkiye/trakyada-etkili-olan-yagis-ciftcilerin-yuzunu-guldurdu/2075970")],
      }, 3),
      dis({
        year: 2020, when: "Kasım 2020", title: "Yağış normale göre %96 azaldı",
        text: "MGM'nin alansal yağış raporuna göre Edirne'de Kasım yağışı normalin yüzde 96 altında gerçekleşti. Aylık yağış grafiğinde kurak dönem olarak işaretlenebilir.",
        refs: [r("AA: Edirne'de Kasım yağışları azaldı", "https://f.aa.com.tr/tr/turkiye/edirnede-yagislar-kasim-ayinda-normale-gore-yuzde-96-azaldi/2067417")],
      }, 3),
    ],
  },
  Elazığ: {
    events: [
      dis({
        year: 2021, when: "Nisan–Haziran 2021", title: "Doğu Anadolu'da meteorolojik kuraklık",
        text: "MGM'nin 2021 değerlendirmesinde Doğu Anadolu'nun Erzurum ve Ardahan dışındaki kesimlerinde değişen şiddetlerde kuraklık bildirildi; Elazığ bu kapsamda değerlendirilir.",
        note: "Bölgesel haritadan ilçe düzeyinde kesin şiddet çıkarılmaz.",
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
    ],
  },
  Erzincan: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Doğu Anadolu'da meteorolojik kuraklık",
        text: `${DOGU_KURAKLIK}; Erzincan bölgesel değerlendirmeye dahildir.`,
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
    ],
  },
  Erzurum: {
    events: [
      prs({
        year: 1991, when: "1991–2021", title: "Kar yüksekliğinde yaklaşık üçte bir azalma",
        text: "Araştırmacıların Erzurum'da 30 yıllık verilerle yaptığı çalışmada kar yüksekliğinin yaklaşık üçte bir azaldığı bildirildi. Kar kuraklığı bağlamıdır; sıcaklık grafiğinde tek bir yıllık değer değildir.",
        refs: [r("AA Yeşilhat: Erzurum'da kar yüksekliği", "https://www.aa.com.tr/tr/yesilhat/bilim/erzurumda-kar-yuksekligi-30-yilda-3te-1-azaldi/1822224")],
      }, 4),
    ],
  },
  Eskişehir: {
    events: [
      dis({
        year: 1993, when: "1993", title: "Eskişehir'de son 70 yılın en kurak yılı",
        text: "Eskişehir İl Afet Risk Azaltma Planı, MGM SPI analizinde 1993'ü en kurak yıl olarak aktarıyor. Uzun dönem seriye dayalı önemli yerel referanstır.",
        refs: [r("Eskişehir İl Afet Risk Azaltma Planı", "https://eskisehir.afad.gov.tr/kurumlar/eskisehir.afad/Kutuphane/Il-Planlari/ESKISEHIR-IRAP.pdf")],
      }, 5),
      dis({
        year: 2020, when: "Temmuz 2020–Haziran 2021", title: "Hafif ve orta kuraklık",
        text: "Aynı AFAD planında bu 12 aylık dönem için Eskişehir'de değişen şiddette hafif ve orta kuraklık bildiriliyor.",
        refs: [r("Eskişehir İl Afet Risk Azaltma Planı", "https://eskisehir.afad.gov.tr/kurumlar/eskisehir.afad/Kutuphane/Il-Planlari/ESKISEHIR-IRAP.pdf")],
      }, 3),
    ],
  },
  Gaziantep: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Güneydoğu Anadolu'da meteorolojik kuraklık",
        text: `${GAP_KURAKLIK}. Yağış verisiyle birlikte okunmalı.`,
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2023, when: "18 Mart 2023", title: "91,5 mm yağışla kent rekoru",
        text: "TRT Haber/AA haberinde kuvvetli gece yağışının metrekareye 91,5 mm olduğu ve kent tarihindeki en yüksek miktar olarak açıklandığı bildirildi.",
        refs: [r("TRT Haber: Gaziantep'te tarihin en yüksek yağışı", "https://www.trthaber.com/haber/turkiye/gaziantepte-tarihinin-en-yuksek-yagisi-metrekareye-915-milimetreyle-dustu-754071.html")],
      }, 3),
    ],
  },
  Giresun: {
    events: [
      dis({
        year: 2020, when: "22 Ağustos 2020", title: "Giresun'da aşırı yağış, sel ve heyelan",
        text: "MGM raporuna göre Yağlıdere'de sekiz saatte 133,1 mm yağış ölçüldü; sel ve taşkınlar yaşandı. MGM bu yağışın tekerrür periyodunu 48 yıl olarak hesapladı; bu istatistiksel bir tahmindir, olayın 48 yılda kesin bir kez olacağı anlamına gelmez.",
        note: "Etkisi ilçelere göre değişti; tek ölçüm tüm ili temsil etmez.",
        refs: [r("MGM: Türkiye'de 2020 iklimi", "https://mgm.gov.tr/FILES/iklim/yillikiklim/2020-iklim-raporu.pdf")],
      }, 5),
    ],
  },
  Gümüşhane: {
    events: [
      dis({
        year: 2020, when: "2020", title: "Gümüşhane'de orta şiddetli kuraklık",
        text: "Yeşilırmak Havzası kuraklık planında, 2020'de havzadaki diğer illerin çoğunda şiddetli kuraklık görülürken Gümüşhane için orta şiddetli kuraklık belirtiliyor.",
        refs: [r("Yeşilırmak Havzası kuraklık yönetim planı (yönetici özeti)", "https://www.tarimorman.gov.tr/SYGM/Belgeler/Kurakl%C4%B1k%20Y%C3%B6netim%20Planlar%C4%B1/04_Ye%C5%9Fil%C4%B1rmak%20Havzas%C4%B1_Y%C3%B6netici%20%C3%96zeti.pdf")],
      }, 3, "bolgesel"),
      dis({
        year: 2021, when: "2021", title: "Kelkit Alt Havzası'nda kuraklık",
        text: "Aynı havza planında 2021'de Kelkit Alt Havzası'nın doğusunda orta şiddette, havzanın kalanında şiddetli kuraklık kaydedildi.",
        note: "Havza düzeyinde bir kayıttır; Gümüşhane ilçelerinin havza konumu ayrıca doğrulanmalı.",
        refs: [r("Yeşilırmak Havzası kuraklık yönetim planı (yönetici özeti)", "https://www.tarimorman.gov.tr/SYGM/Belgeler/Kurakl%C4%B1k%20Y%C3%B6netim%20Planlar%C4%B1/04_Ye%C5%9Fil%C4%B1rmak%20Havzas%C4%B1_Y%C3%B6netici%20%C3%96zeti.pdf")],
      }, 4, "bolgesel"),
    ],
  },
  Hakkâri: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Doğu Anadolu'da meteorolojik kuraklık",
        text: `${DOGU_KURAKLIK}; Hakkâri bu kapsamda yer alır.`,
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2025, when: "2025", title: "Hakkâri ve çevresinde kuraklık sınıfları",
        text: "MGM'nin 2025 yıllık kuraklık değerlendirmesi Hakkâri çevresini bölgesel kuraklık alanları arasında sayıyor.",
        refs: [r("MGM: yıllık kuraklık analizi", "https://www.mgm.gov.tr/Veridegerlendirme/kuraklik-analizi.aspx?d=yillik")],
      }, 3, "bolgesel"),
    ],
  },
  Hatay: {
    profile:
      "Sanayi öncesi Doğu Akdeniz kıyı ve Asi vadisi baz çizgisi. Amik Gölü 1954–1975 arasında kurutuldu; sulak alan kaybı ve çukur düzlük taşkın yönetimini sürekli bakıma bağımlı kıldı. 19 Kasım 2023'te Hatay genelinde aşırı yağış ve su baskını ihbarları kaydedildi. Deprem olayları bu iklim grafiğine eklenmez.",
    events: [
      prs({
        year: 1970, when: "1954–1975", title: "Amik Gölü'nün kurutulması",
        text: "Göl DSİ eliyle sıtmayla mücadele, taşkın önleme ve tarım arazisi kazanmak için kurutuldu. Sulak alan ve endemik türler yok oldu; kurutma tarihi kaynaklara göre değişiyor.",
        refs: [r("Açık Bilim: Amik Gölü", "https://www.acikbilim.com/")],
      }, 6),
      dis({
        year: 2023, when: "19 Kasım 2023", title: "Aşırı yağış ve su baskını ihbarları",
        text: "AFAD'ın il bazlı durum bildiriminde Hatay genelinde aşırı yağış nedeniyle 30 ihbar kaydedildi. Yağış/taşkın olayı olarak eklenir.",
        refs: [AFAD_NOV_2023],
      }, 3),
    ],
  },
  Isparta: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Isparta çevresinde meteorolojik kuraklık",
        text: "MGM'nin 2021 SPI değerlendirmesi Akdeniz Bölgesi'nde değişen şiddette kuraklık alanları bildiriyor; Isparta'nın çevresindeki Göller Yöresi bu kapsamda yer alır.",
        note: "Isparta'ya özgü şiddet aylık yağış verisiyle doğrulanmalı.",
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2022, when: "2 Mart 2022", title: "Isparta'da yoğun kar yağışı",
        text: "İl Özel İdaresi açıklamasına göre saat 14.00 civarında başlayan kar yaklaşık 14 saat sürdü; il ve ilçe yollarında ulaşım aksadı.",
        refs: [r("DHA: Isparta'da kar yağışı", "https://www.dha.com.tr/yerel-haberler/isparta/ispartada-kar-yagisi-ulasim-aksadi-2-2032826")],
      }, 2),
    ],
  },
  Mersin: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Anamur ve çevresinde meteorolojik kuraklık",
        text: "MGM'nin 2021 SPI raporunda Mersin'in Anamur çevresinde değişen şiddetlerde kuraklık belirtiliyor.",
        note: "Bütün il aynı şiddette gösterilmez; yerel istasyon verisiyle eşleştirilmeli.",
        refs: [r("MGM: 2021 iklim raporu", "https://www.mgm.gov.tr/FILES/iklim/yillikiklim/2021-iklim-raporu.pdf")],
      }, 4, "bolgesel"),
      dis({
        year: 2021, when: "Temmuz–Ağustos 2021", title: "Orman yangınları ve sıcak-kurak koşullar",
        text: "MGM çalışmasına göre 2021'de yanan alanların yaklaşık yüzde 20'si Mersin, Adana ve Doğa Koruma alanlarındaki yangınlarda zarar gördü.",
        note: "Yangın iklim değişikliğine tek başına atfedilmez; sıcaklık ve kuraklık bağlamı olarak okunmalı.",
        refs: [r("MGM: orman yangınları ve iklim", "https://www.mgm.gov.tr/FILES/genel/makale/ormanyangin.pdf")],
      }, 5),
    ],
  },
  Aksaray: {
    events: [
      dis({
        year: 2021, when: "2021", title: "İklimsel kuraklık ve tarımsal verim kaybı",
        text: "Aksaray Tarım ve Orman İl Müdürlüğü, yetersiz yağış nedeniyle buğday, arpa ve diğer kuru tarım ürünlerinde verim kaybı yaşayan çiftçiler için destek duyurdu. Kuraklığın tarımsal etkisine dair il düzeyinde kayıttır.",
        refs: [r("Aksaray İl Tarım ve Orman Müdürlüğü", "https://aksaray.tarimorman.gov.tr/Sayfalar/Detay.aspx?Liste=Duyuru&OgeId=365")],
      }, 4),
      dis({
        year: 2023, when: "15 Ağustos 2023", title: "40,8 °C sıcaklık kaydı",
        text: "MGM'nin 2023 iklim değerlendirmesinde Aksaray'da 40,8 °C ölçüldüğü kaydedilir. İstasyon ölçümüne dayalı bir sıcaklık uç değeridir.",
        refs: [r("MGM: Türkiye'de 2023 iklimi", "https://www.emcc.mgm.gov.tr/files/State_of_the_Climate_in_Turkey_in_2023.pdf")],
      }, 3),
      dis({
        year: 2023, when: "2 Eylül 2023", title: "Sağanak sonrası sel",
        text: "AFAD, kuvvetli yağışların Aksaray'da sele yol açtığını; Yeşilova'da tarım işçilerinin çadırlarının su altında kaldığını ve 25 kişinin tahliye edildiğini bildirdi.",
        refs: [r("AFAD: ülke genelindeki aşırı yağışlar", "https://en.afad.gov.tr/regarding-the-excessive-rainfalls-throughout-the-country---press-release-2")],
      }, 3),
    ],
  },
  Ardahan: {
    events: [
      dis({
        year: 2020, when: "25 Aralık 2020", title: "Dondurucu soğuk",
        text: "Ardahan'da sıcaklık −24 °C'ye kadar geriledi; soğuk hava nedeniyle akarsu ve derelerde buzlanma bildirildi. Kısa süreli soğuk olaydır; uzun dönem sıcaklık eğiliminin yerine geçmez.",
        refs: [r("TRT Haber / AA: Ardahan'da dondurucu soğuk", "https://www.trthaber.com/haber/turkiye/dogu-buz-kesti-ardahan-24u-gordu-540980.html")],
      }, 2),
      dis({
        year: 2021, when: "2021", title: "Yetersiz yağış ve tarımsal kuraklık desteği",
        text: "Ardahan'da 4.891 işletmenin 126 bin dekardan fazla alanı için kuraklık kaynaklı verim kaybı desteği açıklandı. Kayıt, yetersiz yağışın tarım ve meralar üzerindeki etkisini gösterir.",
        refs: [r("Ardahan İl Tarım ve Orman Müdürlüğü", "https://ardahan.tarimorman.gov.tr/Sayfalar/Detay.aspx?TermId=19cd66f4-6e1f-41f7-b6eb-83c75d4620b2&TermSetId=75a7cbe7-b3c0-41ef-8a68-fc0a584ff34d&TermStoreId=368e785b-af33-487d-a98d-c11d5495130b&UrlSuffix=402/Ardahan-Valiligimizden-2021-Tarimsal-Desteklemelerle-Ilgili-Basin-Ve-Kamuoyuna-Duyuru")],
      }, 4),
    ],
  },
  Bartın: {
    events: [
      dis({
        year: 1998, when: "21 Mayıs 1998", title: "Büyük Bartın taşkını",
        text: "Aralıksız ve normallerin çok üzerindeki yağışın ardından Bartın Irmağı taştı. İnceleme raporu yağışı son 63 yılın en kötüsü olarak tanımlar; kentte yüzlerce ev ve işyeri su altında kaldı.",
        refs: [r("Türk Tabipleri Birliği: Bartın Sel Felaketi İnceleme Raporu", "https://www.ttb.org.tr/kutuphane/odsh_ek.pdf")],
      }, 7),
      dis({
        year: 2021, when: "11 Ağustos 2021", title: "Batı Karadeniz seli",
        text: "Aşırı yağış Bartın'da sel, su baskını ve heyelanlara neden oldu. AFAD'ın olay sonrası açıklaması Bartın'ı etkilenen iller arasında sayar.",
        refs: [r("AFAD: Batı Karadeniz sel afeti", "https://www.afad.gov.tr/bati-karadeniz-bolgesinde-yasanan-sel-afeti-sonrasinda-bolgedeki-calismalar-devam-ediyor")],
      }, 6),
    ],
  },
  Batman: {
    events: [
      dis({
        year: 2006, when: "31 Ekim–2 Kasım 2006", title: "Kent merkezinde sel",
        text: "Aşırı sağanak sonrası Batı Raman ve Raman Dağları'ndan gelen sular dereleri taşırdı. Türk Tabipleri Birliği durum raporu, kentteki can kayıplarını ve altyapı hasarını kayda geçirdi.",
        refs: [r("Türk Tabipleri Birliği: Batman sel durum raporu", "https://ttb.org.tr/haberarsiv_goster.php?Guid=664edd42-9232-11e7-b66d-1540034f819c")],
      }, 6),
      dis({
        year: 2023, when: "19–20 Kasım 2023", title: "Şiddetli yağış, sel ve heyelan",
        text: "Yoğun yağış kentte su baskınlarına ve kırsalda heyelanlara yol açtı. İl Özel İdaresi 22 Kasım tarihli açıklamasında çok sayıda köy yolunun kapandığını ve müdahale çalışmalarını bildirdi.",
        refs: [r("Batman İl Özel İdaresi açıklaması", "https://batmanozelidare.gov.tr/ilimizde-yasanan-sel-felaketi-ile-ilgili-basin-aciklamasi")],
      }, 4),
    ],
  },
  Bayburt: {
    events: [
      dis({
        year: 2021, when: "2021", title: "Yağış azalması ve kuraklık",
        text: "TRT Haber'in aktardığı açıklamada 2021'de yağışlarda yüzde 25–30 azalma olduğu ve kuraklığın Demirözü Barajı ile göletlerin seviyesini düşürdüğü belirtilir.",
        refs: [r("TRT Haber: Demirözü Barajı", "https://www.trthaber.com/foto-galeri/yagislar-kurakliktan-etkilenen-demirozu-barajina-yaradi/44374.html")],
      }, 4),
      dis({
        year: 2021, when: "1 Ağustos 2021", title: "Demirözü'nde sağanak, dolu ve sel",
        text: "Yazıbaşı köyünde sağanak doluya dönüştü; ardından oluşan sel ev ve ahırları bastı, hayvan kayıpları yaşandı.",
        refs: [r("AA: Bayburt'ta sel", "https://m.aa.com.tr/tr/gundem/bayburtta-sel-nedeniyle-ev-ve-ahirlari-su-basti-hayvanlar-telef-oldu/2321589")],
      }, 3),
    ],
  },
  Düzce: {
    events: [
      dis({
        year: 1998, when: "21 Mayıs 1998", title: "Batı Karadeniz taşkını",
        text: "Bölge genelindeki aşırı yağış Düzce ve Melen Havzası'nı da etkiledi; taşkın tarım arazilerine, yerleşimlere ve ulaşım altyapısına zarar verdi.",
        refs: [r("Kültür ve Turizm Bakanlığı yayını", "https://s3.ktb.gov.tr/web-icerik-yonetim-sistemi/Eklentiler/96635-7492B41208F1B3B9735D97FF2D72CD1CAB1DAD82.pdf")],
      }, 6, "bolgesel"),
      dis({
        year: 2022, when: "27–29 Haziran 2022", title: "Aşırı yağış ve sel",
        text: "Düzce'nin bazı bölgelerinde yaklaşık 260 mm yağış ölçüldüğü, bunun mevsim normallerinin 4–5 katı olduğu açıklandı. Sel ve su baskınları köy yolları ile altyapıyı etkiledi.",
        refs: [r("Cumhurbaşkanlığı İletişim Başkanlığı", "https://www.iletisim.gov.tr/turkce/yerel_basin/detay/tarim-ve-orman-bakani-yumakli-selden-etkilenen-duzcede-incelemelerde-bulundu")],
      }, 5),
    ],
  },
  Iğdır: {
    events: [
      dis({
        year: 1954, when: "1954–1961", title: "Uzun dönem kuraklık aralığı",
        text: "MGM'nin Iğdır için yayımladığı SPI değerlendirmesinde bu tarım/su yılları incelenen dönemin en kurak aralığı olarak belirtilir. Tek bir yıllık hava olayı değil, uzun dönemli kuraklık göstergesidir.",
        refs: [r("MGM: Iğdır kuraklık değerlendirmesi", "https://igdir.mgm.gov.tr/files/bolgeiklim.pdf")],
      }, 6),
      dis({
        year: 2019, when: "Haziran 2019–Nisan 2020 ve Mayıs 2021–Aralık 2022", title: "Kurak dönemler",
        text: "MGM'nin SPI analizinde bu aralıklarda farklı şiddetlerde kuraklık saptanır; 2021–2022 su yılında 12 ve 24 aylık ölçeklerde kuraklık sürmüştür.",
        refs: [r("MGM: Iğdır kuraklık değerlendirmesi", "https://igdir.mgm.gov.tr/files/bolgeiklim.pdf")],
      }, 5),
      dis({
        year: 2023, when: "15 Haziran 2023", title: "Yüksek kesimlerde kuvvetli sağanak",
        text: "Iğdır Valiliği yerel kuvvetli sağanak uyarısında ani sel, su baskını ve dolu riskine dikkat çekti; yüksek kesimlerde taşkın bildirildi.",
        refs: [r("Yeşil Iğdır: meteoroloji sel uyarısı", "https://www.yesiligdir.com/meteorolojiden-sel-uyarisi")],
      }, 3),
    ],
  },
};

// Şehir bilgileri dosyasındaki olaylar (İstanbul, İzmir, Karabük, Konya, Trabzon) bağlantı değil kaynak havuzu etiketleri taşır;
// bağlantısı olmayan olaylar açıkça işaretlenir, sessizce kaynaksız bırakılmaz.
const NO_URL_REF = { l: "Ekip şehir bilgileri dosyası (özgün kaynak bağlantısı eklenecek)" };
for (const h of Object.values(PROVINCE_HISTORY)) {
  for (const e of h.events) if (!e.refs || e.refs.length === 0) e.refs = [NO_URL_REF];
}

/** Her olay kartının altında gösterilen kapsam notu. */
export const HISTORY_SCOPE_NOTE =
  "Yerel olaylar tek başlarına iklim değişikliğinin kanıtı veya doğrudan atfı değildir. 1453–1939 eğrisi ölçüm değil, kaynak ve belirsizliği açıklanmış tarihsel yeniden yapılandırmadır; 1940 sonrası çizgi ERA5 yeniden analizidir (doğrudan il istasyonu ölçümü değil); 2053 bir senaryo ufkudur, gerçekleşmiş veri değildir.";

/** Dosyalarda yer alıp bilerek eklenmeyen kartlar ve nedenleri. */
export const EXCLUDED_EVENTS: { place: string; event: string; reason: string }[] = [
  { place: "Antalya", event: "1453 Kaleiçi liman surları", reason: "1453 ile bağlantılı Antalya'ya özgü iklim olayı doğrulanmıyor." },
  { place: "Antalya", event: "1591–1596 kuraklığı", reason: "Kaynaklı kuraklık Orta Anadolu için belgeleniyor; Antalya'da yerel etki kanıtı yok." },
  { place: "Erzurum", event: "2021 kuraklığı", reason: "MGM 2021 raporu Erzurum'u Doğu Anadolu kuraklık kapsamının dışında tutuyor." },
  { place: "Erzincan", event: "2023 en yağışlı yıl", reason: "Yalnızca ikincil kaynakta geçiyor; MGM istasyon serisiyle doğrulanamadı." },
  { place: "Elazığ", event: "2021 sıcaklık artışı ve yağış açığı", reason: "İstasyon değerleriyle doğrulama şartına bağlı; Nisan–Haziran 2021 kuraklık kartı zaten var." },
  { place: "Trabzon", event: "2000 yamaç yapılaşması; 2010 Doğu Karadeniz sağanağı", reason: "Tarihi doğrulanmış yerel olay yok; belirli bir sel/heyelan olayı eklenmeli." },
  { place: "Hatay", event: "1872 ve 2023 depremleri", reason: "Dosya, deprem olaylarının iklim grafiğine eklenmemesini istiyor." },
];
