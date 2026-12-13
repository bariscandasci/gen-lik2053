/**
 * Zaman çizelgesindeki olayların ayrıntıları: neden oldu, ne için yapıldı / ne oldu, ne gerekti.
 * Anahtar: `${şehirId}:${yıl}`. Kaynaklar src/data/sources.ts içindeki id'lerdir; /kaynaklar sayfasında listelenir.
 * Bu dosyada olmayan olaylar arayüzde "ayrıntı henüz eklenmedi" olarak görünür (uydurma metin yazılmaz).
 */
import type { SourceId } from "@/data/sources";

export interface EventDetail {
  /** Neden oldu / neden yapıldı */
  cause: string;
  /** Ne için yapıldı veya ne sonuç doğurdu */
  purpose: string;
  /** Gereksinimler ve ihtiyaçlar */
  needs: string[];
  sources: SourceId[];
  /** Kaynaklar arası çelişki veya doğrulanamayan nokta */
  caveat?: string;
  /** Wikimedia Commons görseli (yalnızca kamu malı/CC lisanslı). Dosya adı Special:FilePath ile çağrılır. */
  image?: { file: string; caption: string; license: string; credit: string };
}

const DROUGHT_1591 = (city: string, local: string): EventDetail => ({
  cause:
    "1590'ların başında Anadolu'da yağış yılları boyunca normalin çok altında kaldı; ağaç halkası kayıtları 1591–1595 arasını yaklaşık altı yüzyılın en uzun kuraklığı olarak gösteriyor (Küçük Buzul Çağı dönemi).",
  purpose: `Bir 'yapım' değil bir iklim şoku: ürün kaybı ve gıda kıtlığı yaşandı. ${local}`,
  needs: [
    "Tahıl stoklama ve kuraklık dönemi gıda dağıtımı",
    "Kırsaldan kente göçü karşılayacak barınma ve su",
    "Su ve toprak yönetimi (kuyu, kanal, depolama)",
  ],
  sources: ["ev-white-celali"],
  caveat: "Tarihçiler kuraklığın Celâlî isyanlarındaki payını tek neden saymıyor; vergi ve savaş baskısı gibi nedenler de var. Kuraklığın şehre etkisi yerel kayıtlarla ayrıca doğrulanmalı.",
});

export const EVENT_DETAILS: Record<string, EventDetail> = {
  // ───── Dönem işaretleri ve ek olaylar ─────
  "istanbul:1453": {
    cause: "1453'te kent Osmanlı yönetimine geçti; elde eski Bizans surları, suyolları ve 100'ü aşkın sarnıç vardı.",
    purpose: "Osmanlılar sarnıçlara az rağbet edip akan suyu tercih etti; eski suyollarını onartıp yeni kaynaklar bağladılar (Fatih'in emriyle), böylece sarnıçların önemi azaldı.",
    needs: ["Eski isale hatlarının onarımı", "Yeni su kaynaklarının sisteme eklenmesi", "Surların ve sarnıçların bakımı"],
    sources: ["ev-yillik-2019", "ev-iae-sarnic"],
    caveat: "Kaynaklar arasında sarnıçların 'terk edildiği' ile 'bir süre kullanıldığı' görüşleri var; fetih sonrası su yönetimi ayrıca doğrulanmalı.",
    image: { file: "Theodosian Walls in Constantinople 2.jpg", caption: "İstanbul'un Theodosius (kara) surları", license: "Kamu malı", credit: "Wikimedia Commons" },
  },
  "karabuk:1650": {
    cause: "Yerleşim iki iklimin (Karadeniz ve İç Anadolu) kesiştiği vadide kuruldu: yazlar sıcak, kışlar soğuk.",
    purpose: "Evler avlu etrafında kuruldu; mevsime göre farklı katlardaki odalar kullanıldı. Cumba gibi çıkmalar doğal havalandırma ve ışık sağladı; evler yazın serin, kışın sıcak tutuyor.",
    needs: ["Doğal havalandırma ve gölgeleme", "Kalın, yalıtımlı duvar ve malzeme", "Geleneksel yapının bakımı"],
    sources: ["ev-ktb-safranbolu-evleri", "ev-mdpi-safranbolu-iklim"],
    caveat: "Evlerin çoğu 19. yüzyıla tarihleniyor; 17. yüzyıl ve 'taş kanallar' ayrıntısı doğrulanamadı.",
  },

  // ───── İstanbul ─────
  "istanbul:1509": {
    cause: "Marmara Denizi'ndeki Kuzey Anadolu Fayı segmentinde 1509'da büyük bir deprem oldu; Osmanlı kaynakları 'Kıyamet-i Suğra' (küçük kıyamet) demiştir.",
    purpose: "Kent ve sur çevresi ağır hasar gördü, kıyıda tsunami bildirildi; camiler, saray ve su yolları zarar gördü.",
    needs: ["Hasarlı surların, camilerin ve su yollarının hızlı onarımı", "Enkazdan sonra barınma ve gıda", "Deprem sonrası kentin yeniden inşa edilecek malzeme ve usta gücü"],
    sources: ["ev-wiki-1509"],
    caveat: "Ölü sayısı tahminleri 1.000 ile 13.000 arasında değişiyor; tsunami yüksekliği tartışmalı.",
    image: { file: "Damage report of the great earthquake in Constantinople on September 10, 1509.jpg", caption: "1509 İstanbul depremi hasar raporu (dönem belgesi)", license: "Kamu malı", credit: "Anonim, Wikimedia Commons" },
  },
  "istanbul:1563": {
    cause: "Büyüyen kentin içme suyu talebi mevcut kaynakları aşıyordu; Belgrad Ormanı havzasındaki kaynaklardan yeni bir su yolu gerekti.",
    purpose: "Mimar Sinan, Kanuni döneminde Kırkçeşme su yolunu inşa etti: kaynak suları kemer ve kanallarla kente taşındı, çeşme ve vakıf yapılarına dağıtıldı. Sistem hâlâ kullanımda.",
    needs: ["Kaynak havzasının (Belgrad Ormanı) korunması", "Kemer ve kanalların sürekli bakımı", "Su dağıtımını yürütecek vakıf/idari düzen"],
    sources: ["ev-iae-kirkcesme", "ev-su-kirkcesme"],
    caveat: "20 Eylül 1563 selinde kemerler yıkıldı, 1564'te onarıldı; yani sistem aşırı yağışa karşı da kırılgandı.",
    image: { file: "Sinan Maglova kemeri.jpg", caption: "Mağlova Kemeri, Mimar Sinan'ın 1553–1564 arası yaptığı su kemeri (Kırkçeşme sisteminin parçası)", license: "Kamu malı", credit: "Wikimedia Commons" },
  },
  "istanbul:1621": {
    cause: "Küçük Buzul Çağı'nın soğuk kışlarında Haliç ve Boğaz'ın buz tuttuğu bildirildi (kaynaklar 1620, 1621 ve 1622'yi anıyor).",
    purpose: "Deniz taşımacılığı ve gıda sevkiyatı aksadı; insanların buz üstünde karşıya geçtiği aktarılıyor.",
    needs: ["Kış dönemi gıda ve yakacak stoku", "Alternatif (kara) tedarik yolları", "Kıtlığa karşı fiyat ve dağıtım denetimi"],
    sources: ["ev-yavuz-2007", "ev-arkeonews-bosphorus"],
    caveat: "Olayın yılı kaynaklara göre değişiyor.",
    image: { file: "Ivan Constantinovich Aivazovsky - Frozen Bosphorus Under Snow (detail).JPG", caption: "Aivazovsky, Karla kaplı donmuş Boğaz (19. yy tablo; 1621 olayının görüntüsü değil, çizim örneğidir)", license: "Kamu malı", credit: "I. K. Aivazovsky, Wikimedia Commons" },
  },
  "istanbul:1660": {
    cause: "24 Temmuz 1660'ta Hocapaşa çevresinde başlayan yangın; ahşap evler, dar sokaklar, sıcak ve kuru rüzgâr yangını hızla büyüttü.",
    purpose: "Kentin büyük bölümü yandı; vakıf kurumları zarar gördü. Sonrasında yangına dayanıklı taş/tuğla yapının teşvik edildiği anlatılıyor.",
    needs: ["Yangına dayanıklı yapı malzemesi ve imar kuralları", "Yangın söndürme örgütü ve su erişimi", "Yeniden iskân ve vakıf gelirlerinin onarımı"],
    sources: ["ev-ist-1660", "ev-wiki-1660"],
    caveat: "Sonrasında taş yapıya geçişle ilgili bilgi zayıf bir kaynağa dayanıyor; ayrıca doğrulanmalı.",
  },
  "istanbul:1732": {
    cause: "Boğaz kıyısındaki yerleşimlerin büyümesi su ihtiyacını artırmıştı.",
    purpose: "I. Mahmud döneminde Belgrad Ormanı'ndaki bent ve kanallar Taksim'de toplanıp Tophane, Karaköy, Pera, Kasımpaşa gibi semtlerdeki çeşmelere dağıtıldı (Taksim Maksemi, yaklaşık 25 km'lik şebeke).",
    needs: ["Su toplama bentleri ve kanalların bakımı", "Dağıtım merkezi (maksem) ve çeşme ağı", "Orman havzasının korunması"],
    sources: ["ev-iae-taksim", "ev-su-taksim"],
    caveat: "Kâğıthane bağlantısı doğrulanamadı; metne alınmadı.",
    image: { file: "Maksem Cami, Taksim.jpg", caption: "Taksim Maksemi'nin bugünkü hali (Maksem Cami, Taksim)", license: "CC BY-SA 3.0", credit: "Wikimedia Commons katkıcısı (dosya sayfasında adı yazar)" },
  },
  "istanbul:1766": {
    cause: "22 Mayıs 1766'da Marmara segmentinde büyük bir deprem oldu; bu, İstanbul'u etkileyen son büyük Marmara depremlerinden biri.",
    purpose: "Yaklaşık 4.000 can kaybı (İstanbul'da ~880) bildirildi; Boğaz'da tsunami, ev, cami ve liman yapılarında yıkım yaşandı.",
    needs: ["Hasar tespiti ve hızlı onarım", "Dayanıklı yapı uygulamaları", "Su yolları ve limanların yeniden ayağa kaldırılması"],
    sources: ["ev-wiki-1766"],
    caveat: "Bu depremde su yollarının hasarına dair doğrudan bir kaynak bulunamadı; çizelge başlığındaki ifade doğrulanmalı.",
    image: { file: "WallsOfConstantinopleDamagedByEarthquake.jpg", caption: "Depremden hasar görmüş İstanbul surları (18.–19. yy gravürü)", license: "Kamu malı", credit: "Gravür, Wikimedia Commons" },
  },
  "istanbul:1883": {
    cause: "Osmanlı kenti, geleneksel çeşme/su yolu sistemiyle büyüyen nüfusun suyunu karşılamakta zorlanıyordu.",
    purpose: "Fransız sermayeli Terkos Su Şirketi 1883'te Terkos Gölü'nden buharlı pompalarla borulu su vermeye başladı (başlangıçta günde yaklaşık 33.000 m³).",
    needs: ["Göl/baraj gibi güvenilir ham su kaynağı", "Pompa ve boru hattı yatırımı", "İşletme geliri ve tarifelendirme"],
    sources: ["ev-marmara-terkos", "ev-ist-su-cumhuriyet"],
    caveat: "'İlk modern boru şebekesi' ifadesi kaynaklarda doğrulanamadı.",
    image: { file: "Terkusu Gölü (Terkos) - btv1b10100798w.jpg", caption: "Terkos Gölü haritası, Osmanlı dönemi (1:25.000)", license: "Kamu malı", credit: "Gallica / Wikimedia Commons" },
  },
  "istanbul:1955": {
    cause: "1950'lerde kente yoğun iç göç başladı; nüfus 1956'da 1 milyonu aştı. Hızlı büyüme planlı konut üretiminin önüne geçti.",
    purpose: "Yol ve meydan açma çalışmaları sürerken kentin çevresinde gecekondu bölgeleri oluştu.",
    needs: ["Göç edenler için planlı konut ve altyapı", "Dere yatağı ve yamaç gibi riskli alanların imara kapatılması", "Taşkın ve su drenajı planlaması"],
    sources: ["ev-menderes-imar"],
    caveat: "Kaynaklar 1950'lerdeki kentleşmeyi anlatıyor; 'dere yataklarına yapılaşma' ayrıntısı bu kaynaklarda doğrudan bulunamadı.",
  },
  "istanbul:2009": {
    cause: "9 Eylül 2009'da kısa sürede aşırı yağış oldu; Ayamama Deresi çevresi yapılaşmıştı (1982 planında mezarlık/yeşil/dere yatağı olan alan 1997 plan değişikliğiyle yoğun yapılaşmaya açılmıştı), geçitler dardı.",
    purpose: "En az 31 kişi öldü; dere yatağındaki yapıların bir kısmının kaldırılması gündeme geldi.",
    needs: ["Dere yatağı ve taşkın alanlarında yapılaşma yasağı", "Dere ıslahı ve yeterli kesitli menfezler", "Erken uyarı ve yağış izleme"],
    sources: ["ev-wiki-2009-flood", "ev-bianet-ayamama"],
    image: { file: "A park in Bakırköy.jpg", caption: "Ayamama Yaşam Vadisi, bugünkü dere çevresi (2009 selinden sonra düzenlenen alan; sel anının görüntüsü değil)", license: "CC0", credit: "Wikimedia Commons" },
  },
  "istanbul:2021": {
    cause: "Sonbaharda yağış normalin altında kaldı; baraj doluluğu 8 Ocak 2021'de %19,16'ya düştü (yaklaşık 15 yılın en düşüğü).",
    purpose: "Şubata kadar yağışlarla doluluk %50'ye çıktı; ancak kentin tek bir yağış dönemine bağımlılığı görüldü.",
    needs: ["Su kaybı/kaçağının azaltılması", "Talep yönetimi ve tasarruf", "Alternatif kaynaklar (geri kazanım, yeni havza bağlantıları)"],
    sources: ["ev-trt-baraj-2021"],
    image: { file: "Ömerli Baraji.jpg", caption: "Ömerli Barajı, İstanbul (örnek görüntü; 2021 düşük doluluk anı değil)", license: "CC BY 3.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },

  // ───── Antalya ─────
  "antalya:2021": {
    cause: "28 Temmuz 2021'de Manavgat'ta birden çok noktada başlayan yangın; kuru yakıt, sıcak ve rüzgâr yayılmayı hızlandırdı, insan faktörü etkili oldu.",
    purpose: "Yaklaşık 55–60 bin hektar orman yandı; kontrol yaklaşık 10 gün sürdü, orman girişi yasakları uzatıldı.",
    needs: ["Erken yangın tespiti ve hava/kara müdahale kapasitesi", "Yerleşim-orman arası ara kuşak ve yakıt azaltma", "Yanan alanların yeniden ağaçlandırılması"],
    sources: ["ev-tuba-manavgat", "ev-bianet-yangin"],
    caveat: "Yanan alan kaynaklara göre 55 binden 75 bin hektara kadar değişiyor.",
    image: { file: "Manavgatyangını2021(çolaklı).jpg", caption: "Manavgat yangını, Çolaklı, 2021", license: "Kamu malı", credit: "Wikimedia Commons" },
  },

  // ───── Karabük ─────
  "karabuk:1591": DROUGHT_1591("Karabük", "Zalifre/Safranbolu çevresine özgü yerel kayıt ayrıca doğrulanmadı."),
  "karabuk:1939": {
    cause: "Birinci Beş Yıllık Sanayi Planı kapsamında demir-çelik üretimi kurulacaktı; yer seçiminde güvenlik gözetildi.",
    purpose: "Temeli 3 Nisan 1937'de atılan tesis 1939'da üretime başladı; 13 haneli köy, bucak (1941), ilçe (1953) ve il (1995) oldu.",
    needs: ["Sanayi tesisi için su, enerji ve hammadde hattı", "İşçi konutu ve kent altyapısı", "Hava kirliliği denetimi ve filtreleme"],
    sources: ["ev-ataturk-kardemir", "ev-hurriyet-karabuk"],
    caveat: "Kaynaklar sanayi yoğunlaşmasıyla hava kirliliğinin arttığını belirtiyor; ölçüm verisi bu çalışmada eklenmedi.",
    image: { file: "Kardemir 1250003.jpg", caption: "Kardemir (Karabük Demir-Çelik) tesisi, günümüz", license: "CC BY-SA 3.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },
  "karabuk:1994": {
    cause: "Safranbolu'nun 17. yüzyıldan kalan konak ve çarşı dokusu korunmuştu.",
    purpose: "17 Aralık 1994'te UNESCO Dünya Mirası Listesi'ne alındı (ölçüt ii, iv, v); kent bütünüyle sit ilan edildi. Sonrasında yüzlerce onarım ve restorasyon yapıldı.",
    needs: ["Koruma amaçlı imar planı ve denetim", "Geleneksel yapı ustası ve malzeme", "Turizm baskısı ve yangın/sel risklerine karşı bakım"],
    sources: ["ev-unesco-safranbolu"],
    image: { file: "Safranbolu Evleri.jpg", caption: "Safranbolu'nun geleneksel Osmanlı evleri", license: "CC BY-SA 4.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },
  "karabuk:2021": {
    cause: "11 Ağustos 2021'de Kastamonu, Sinop ve Bartın'da aşırı yağış (örn. Küre'de 198 mm); dik arazi ve dere yataklarındaki yapılaşma etkiyi büyüttü.",
    purpose: "Resmî ve gazete kaynaklarında 82, Wikipedia'da 97 can kaybı; Bozkurt'ta bina yıkıldı.",
    needs: ["Dere yatakları ve taşkın ovalarında yapılaşmanın durdurulması", "Erken uyarı ve yağış-debi izleme", "Menfez ve köprü kesitlerinin artırılması"],
    sources: ["ev-wiki-2021-floods", "ev-sozcu-sel-2021"],
    caveat: "Karabük'ün kendisi bu selin merkezi değil; çizelgede aynı bölgenin (Batı Karadeniz) riski olarak gösteriliyor. Can kaybı sayıları kaynaklara göre değişiyor.",
  },

  // ───── Ankara ─────
  "ankara:1591": DROUGHT_1591("Ankara", "Ankara'ya özgü yerel kayıt ayrıca doğrulanmadı."),
  "ankara:1923": {
    cause: "13 Ekim 1923'te Ankara başkent ilan edildi; o güne kadar nüfusu yaklaşık 25.000 olan küçük bir şehirdi.",
    purpose: "Lörcher (1924–25) ve Jansen (1927 yarışma, 1932 onay) planlarıyla planlı büyüme başlatıldı; 1930'lardan itibaren gecekondu bölgeleri oluştu.",
    needs: ["Hızlı artan nüfus için içme suyu ve altyapı", "Konut üretimi ve imar disiplini", "Su kaynağı güvencesi (barajlar)"],
    sources: ["ev-belleten-ankara"],
  },
  "ankara:1936": {
    cause: "Kuruluşunda nüfus hızla artan başkentin içme suyu yetersizdi.",
    purpose: "Çubuk Barajı 1936'da açıldı: Cumhuriyet'in ilk betonarme barajı; içme suyu, sulama, taşkın kontrolü ve sanayi için tasarlandı, 1994'e kadar kente içme suyu verdi.",
    needs: ["Havza koruma", "Baraj bakımı ve çökelti yönetimi", "Artan talebe yeni kaynak eklenmesi"],
    sources: ["ev-ataturk-cubuk", "ev-wiki-cubuk"],
    image: { file: "Çubuk-1 Barajı, panoroma.jpg", caption: "Çubuk-1 Barajı panoraması (bugünkü görünüm)", license: "CC BY-SA 4.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },
  "ankara:2007": {
    cause: "2007–08'de kar ve yağış rekor düşüklüğe indi, yaz sıcak geçti; baraj doluluğu birkaç yüzdeye geriledi.",
    purpose: "Su kesintileri, ölü hacim kullanımı ve sonradan yeni kaynak arayışı (Kızılırmak suyu) gündeme geldi.",
    needs: ["Alternatif ve çeşitlendirilmiş su kaynakları", "Su tasarrufu ve kayıp-kaçak azaltma", "Kuraklık yönetim planı"],
    sources: ["ev-arabnews-ankara", "ev-cnnturk-ankara"],
    caveat: "Doluluk oranı kaynaklarda %2,9 ile %9 arasında farklı verilmiş (ölçüm tarihi ve tanıma göre).",
  },

  // ───── İzmir ─────
  "izmir:1688": {
    cause: "10 Temmuz 1688'de İzmir Fayı'ndaki deprem (Ms ~7,0; şiddet X).",
    purpose: "Kent tepelik bölgeler dışında büyük ölçüde yıkıldı; yangın ve tsunami etkisi bildirildi; ölü sayısı kaynaklara göre 5.000–16.000.",
    needs: ["Yıkılan liman ve çarşının yeniden yapımı", "Zemin etkisine uygun yerleşim", "Yangın ve tsunami güvenliği"],
    sources: ["ev-wiki-1688", "ev-emidius-1688"],
    image: { file: "Kadifekale giriş.jpg", caption: "Kadifekale girişi, İzmir (bugünkü görünüm)", license: "CC BY-SA 4.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },
  "izmir:1950": {
    cause: "Körfezde Gediz deltası siltasyonu ve kıyı dolgusu birlikte kıyı hattını değiştirdi; sanayi ve tarımdan gelen kirlilik arttı.",
    purpose: "Kıyıda liman ve sanayi alanı kazanıldı, ancak körfez suyu kalitesi ve doğal kıyı zarar gördü.",
    needs: ["Atık su arıtma", "Kıyı dolgusunun denetimi", "Gediz havzasında tarımsal kirliliğin azaltılması"],
    sources: ["ev-wiki-izmir-gulf"],
    caveat: "1950'lerdeki dolgu ve Alsancak limanına dair doğrudan kaynak bulunamadı; Gediz/körfez kirliliği kaynağı genel bilgidir.",
  },
  "izmir:1996": {
    cause: "Büyüyen İzmir'in içme suyu talebi.",
    purpose: "Tahtalı Barajı kentin su ihtiyacının yaklaşık %36–44'ünü karşılıyor; 2008'de ~%2, Aralık 2025'te rekor düşük doluluk görüldü.",
    needs: ["Havza koruma", "Kuraklığa dayanıklı çeşitlendirilmiş su kaynağı", "Kayıp-kaçak azaltma"],
    sources: ["ev-izsu-tahtali"],
    caveat: "Barajın 1996 işletmeye alınma tarihi ve kapasitesi bu çalışmada doğrulanamadı.",
    image: { file: "Tahtalibaraji.jpg", caption: "Tahtalı Barajı, İzmir (bugünkü görünüm)", license: "CC BY-SA 4.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },
  "izmir:2020": {
    cause: "30 Ekim 2020 Samos (Seferihisar) depremi, Mw 6,9–7,0; Bayraklı'daki kalın alüvyon zemin sarsıntıyı büyüttü, yapı zayıflıkları hasarı artırdı.",
    purpose: "Yaklaşık 110–117 can kaybı; Sığacık ve Samos'ta 2,5–3 m tsunami; Urla'da sıvılaşma gözlendi.",
    needs: ["Zemin etüdüne dayalı yapı denetimi", "Riskli yapıların güçlendirilmesi/yenilenmesi", "Tsunami uyarısı ve tahliye planı"],
    sources: ["ev-wiki-2020-aegean", "ev-iyte-2020"],
  },

  // ───── Trabzon ─────
  "trabzon:1591": DROUGHT_1591("Trabzon", "Karadeniz yağışlı bir bölge; kuraklığın Trabzon'daki şiddeti bu çalışmada ayrıca doğrulanmadı."),

  // ───── Konya ─────
  "konya:1591": DROUGHT_1591("Konya", "Konya Ovası tahıl üretimine bağlı olduğundan kuraklığın en çok hissedildiği bölgelerden biri olması beklenir; yerel kayıt ayrıca doğrulanmadı."),
  "konya:1965": {
    cause: "Ovada sulu tarım yayıldıkça yeraltı suyu çekimi arttı; DSİ gözlem kuyuları 1965'ten beri yılda ortalama 1–3 m düşüm gösteriyor.",
    purpose: "Verim artışı sağlandı, fakat yeraltı suyu rezervi azaldı. Havzada belgeli 30–35 bin kuyu var; uzman görüşüne göre belgesiz kuyu sayısı bunun yaklaşık 3 katı.",
    needs: ["Kuyu ruhsatı ve sayaçla çekim denetimi", "Damla sulama ve suyu az isteyen ürüne geçiş", "Yeraltı suyu izleme ağı"],
    sources: ["ev-konya-obruk", "ev-cnnturk-obruk"],
    caveat: "'1960'larda derin kuyu sulamasının yaygınlaşması' ayrıntısı doğrudan kaynakta bulunamadı; 1965 gözlem kuyusu kayıtları üzerinden bağlandı.",
  },
  "konya:2008": {
    cause: "Kuraklık ve aşırı yeraltı suyu kullanımı yeraltı su seviyesini düşürüyor; zemin boşlukları çökerek obruk oluşturuyor.",
    purpose: "Karapınar'da 703, Ereğli'de 131 obruk tespit edildi; haberlerde 600+ gibi farklı sayılar da var.",
    needs: ["Obruk haritalama ve riskli alan işaretleme", "Yeraltı suyu çekiminin sınırlandırılması", "Tarım arazisi, yol ve yapıda obruk güvenliği"],
    sources: ["ev-konya-obruk", "ev-cnnturk-obruk"],
    caveat: "Obruk sayıları farklı tarih ve yöntemlerle verilmiş; '2008' başlığı tek bir olay değil, 2000'li yıllarda hızlanan süreci gösteriyor.",
  },
  "konya:2021": {
    cause: "Temmuz–Aralık 2020'de Konya Ovası'nda önceki yıla göre yaklaşık %38 daha az yağış düştü; kuraklık yeraltı suyu düşüşüyle birleşti.",
    purpose: "Karapınar'da hasatta %30'dan fazla kayıp bildirildi; bazı tarlalarda ürün tamamen kayboldu.",
    needs: ["Kuraklığa dayanıklı tohum ve ürün deseni", "Tarımsal kuraklık sigortası/destek", "Su verimli sulama ve yeraltı suyu yönetimi"],
    sources: ["ev-nasa-turkey-drought", "ev-sozcu-konya-kuraklik"],
    caveat: "Çiftçi/oda temsilcisi beyanlarına dayanan rakamlar var; resmî TÜİK/DSİ verisiyle doğrulanmalı.",
  },

  // ───── Hatay ─────
  "antalya:1550": {
    cause: "Antalya'nın içme ve sulama suyu kent çevresindeki kaynaklardan, Düden'den gelen su arklarıyla sağlanıyordu; bu sistemin bakımı vakıflara bağlıydı (16. yüzyıl kayıtları).",
    purpose: "Akdeniz iklimindeki uzun, kurak yaz döneminde kente düzenli su taşımak ve bahçeleri sulamak; kanalların bakımı vakıf gelirleriyle yürütüldü.",
    needs: ["Su arklarının ve kaynak başlarının düzenli bakımı", "Kaçak ve kayıpları azaltan kanal yalıtımı", "Kuraklık dönemi için su paylaşım kuralları"],
    sources: ["ev-antalya-selale"],
    caveat: "Kayıtlar 1500'lü yıllara ait; kesin yıl bilinmiyor, 1550 yaklaşık bir işaret yılıdır. 'Düden suyunun su kemerleriyle taşındığı' bilgisi birincil kaynaktan doğrulanmalı.",
  },
  "antalya:1960": {
    cause: "1960'lardan itibaren turizm politikaları ve nüfus artışı Antalya'da hızlı yapılaşmayı getirdi; 1964'te ilk apartman tamamlandı.",
    purpose: "Kent tarım ve liman kenti olmaktan turizm merkezine dönüştü. Bu dönüşüm doğrudan bir iklim olayı değil; kentsel ısı adası, su talebi ve kıyı yapılaşması gibi iklim risklerinin bağlamıdır.",
    needs: ["Yeşil alan ve gölgeleme ile ısı adası etkisini azaltma", "Turizm sezonunda artan su talebine karşı su verimliliği", "Kıyı ve dere yataklarında yapılaşma denetimi"],
    sources: ["ev-itu-antalya-turizm"],
    caveat: "Yapılaşmanın hangi iklim sonucunu ne kadar artırdığına dair Antalya'ya özgü ölçüm bu çalışmada yok; ilişki bağlam olarak sunulur.",
  },
  "trabzon:1970": {
    cause: "Trabzon'da 1968'de açılan planlama yarışmasının ardından imar planı 1970'te yürürlüğe girdi; kent büyürken kıyı dolgularıyla yeni alan kazanıldı.",
    purpose: "Kentin kıyı boyunca ve yamaçlara doğru yapılaşmasını düzenlemek. Kıyı dolguları kıyı çizgisini değiştirdi; bu da dalga, taşkın ve deniz seviyesi riskinin bağlamını oluşturur.",
    needs: ["Dere yatakları ve yamaçlarda yapılaşma sınırı", "Kıyı dolgusu ve sahil yolu için kıyı kuşağı riski değerlendirmesi", "Yağmur suyu drenajının plana işlenmesi"],
    sources: ["ev-trabzon-kiyi"],
    caveat: "İmar planı ile kıyı dolgusu aynı olay değildir; kaynaklar ayrı çalışmalardır. Dolguların iklim riskine etkisi için Trabzon'a özgü ölçüm bu çalışmada yok.",
  },
  "konya:1250": {
    cause: "Konya, yağışın az olduğu bir kapalı havzada yer alır; Selçuklu döneminde Meram Çayı'ndan alınan kanallar tarım ve kent suyu için gerekliydi.",
    purpose: "Kurak iç Anadolu koşullarında bahçe ve tarlalara düzenli su ulaştırmak; kentin su ihtiyacını çay suyundan karşılamak.",
    needs: ["Kanalların bakımı ve temizliği", "Çay suyunun adil paylaşımı", "Kurak yıllarda su depolama"],
    sources: ["ev-selcuk-konya-sulama"],
    caveat: "Kaynak Osmanlı arşivlerine dayanan bir sulama projesi çalışmasıdır; Selçuklu dönemi kanal ağının ayrıntısı bu kaynaktan doğrulanamadı. 1250 yaklaşık bir işaret yılıdır.",
  },
  "hatay:2023": {
    cause: "19 Kasım 2023'te Hatay'da aşırı yağış görüldü; AFAD il bildirimine göre 30 su baskını/yağış ihbarı kaydedildi. Kurutulmuş Amik Gölü yatağı çevreden alçak olduğu için su birikmeye yatkındır.",
    purpose: "Bu bir yapım değil, bir yağış ve taşkın olayıdır. Düzlükte su tahliyesi kanal ve pompa sistemlerine bağlı olduğundan yağış hızla su baskınına dönüşebilir.",
    needs: ["Kanal, dere yatağı ve pompa istasyonlarının bakımı", "Taşkına açık alanlarda geçici barınma ve yerleşim denetimi", "Erken uyarı ve ihbar yönetimi"],
    sources: ["ev-acikbilim-amik", "ev-cumhuriyet-amik"],
    caveat: "Olayın ihbar sayısı basında yayımlanan AFAD il il raporuna dayanır; kayıt zarar büyüklüğünü vermez. Depremler bu iklim zaman çizelgesine dahil edilmez.",
  },
  "hatay:1970": {
    cause: "Amik Gölü 1954–1975 arasında DSİ eliyle kurutuldu; amaç sıtmayla mücadele, taşkın önleme ve tarım arazisi kazanmaktı.",
    purpose: "Verimli düzlük elde edildi, fakat sulak alan ve endemik türler yok oldu; göl yatağı çevreden çukur kaldığı için kanal bakımı olmadan su basma devam ediyor.",
    needs: ["Sürekli kanal ve pompa bakımı", "Taşkın alanlarında yerleşim kısıtı", "Sulak alanın kısmen yeniden kazanılması seçenekleri"],
    sources: ["ev-acikbilim-amik", "ev-wiki-amik", "ev-cumhuriyet-amik"],
    caveat: "Kurutma tarihi kaynaklara göre 1954–1975 ile 1960'ların ortası–1970'lerin başı arasında değişiyor.",
    image: { file: "Amik Ovası'nın Amanoslar'dan görünümü.jpg", caption: "Amik Ovası, Amanos Dağları'ndan görünüm (kurutulan gölün yeri)", license: "Kamu malı", credit: "Wikimedia Commons" },
  },
};

export function eventDetail(cityId: string, year: number): EventDetail | undefined {
  return EVENT_DETAILS[`${cityId}:${year}`];
}
