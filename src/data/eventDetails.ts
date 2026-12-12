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
  "antalya:1650": {
    cause: "Kent su ihtiyacını Düden kaynakları (Kırkgöz, Pınarbaşı) ve çevresindeki akarsulardan karşılıyordu.",
    purpose: "Antalya Büyükşehir yayınında 'kentin tatlı su ihtiyacının Düden'den yapılan su kemerleriyle karşılandığı' bazı kaynaklara göre belirtiliyor.",
    needs: ["Kaynak suyunun korunması", "Kanal ve kemer bakımı", "Şehre dağıtım için çeşme ağı"],
    sources: ["ev-antalya-selale", "ev-wiki-duden"],
    caveat: "Bu bilgi bir iddia olarak aktarılıyor; 1650 tarihi ve kemerlerin ayrıntıları kaynaklarda doğrulanamadı. Modern şebekeli su ise Mutasarrıf Hilmi Bey dönemine kadar gidiyor.",
  },
  "antalya:1965": {
    cause: "Turizm işlevi 1950'lerden sonra öne çıktı; kıyıda turizm planlaması (Güney Antalya Turizm Gelişim Projesi) başladı.",
    purpose: "Küçük bir sahil kenti, Türkiye ortalamasının çok üzerinde bir hızla büyüdü. Kıyı yapılaşması ve altyapı sorunları özellikle 1980'den sonra arttı.",
    needs: ["Kıyı yapılaşması için sınır ve emsal kuralları", "Su, atık su ve ulaşım altyapısı", "Turizm yoğunluğuna göre sıcak/kuraklık planlaması"],
    sources: ["ev-itu-antalya-turizm"],
    caveat: "1960'lardaki nüfus ve plan verileri bulunamadı; yoğun yapılaşma asıl olarak 1980'ler sonrasında anlatılıyor.",
  },
  "karabuk:1453": {
    cause: "Safranbolu, İç Anadolu ile Batı Karadeniz'i bağlayan kervan yolu üzerinde bir duraktı; kayalık yamaçlar kışın sert rüzgârdan korudu.",
    purpose: "Yol üstü konumu, çarşı ve konak mimarisinin gelişmesini sağladı.",
    needs: ["Kervan ticareti için han ve konaklama", "Yamaçta su ve drenaj", "Kuşatıcı kayaların sağladığı rüzgâr korumasının sürmesi"],
    sources: ["ev-ktb-safranbolu"],
    caveat: "'Zalifre' adı ve 1453 civarındaki kuruluş ayrıntıları doğrulanamadı; kervan yolu bilgisi genel anlatımdır.",
  },
  "karabuk:1650": {
    cause: "Yerleşim iki iklimin (Karadeniz ve İç Anadolu) kesiştiği vadide kuruldu: yazlar sıcak, kışlar soğuk.",
    purpose: "Evler avlu etrafında kuruldu; mevsime göre farklı katlardaki odalar kullanıldı. Cumba gibi çıkmalar doğal havalandırma ve ışık sağladı; evler yazın serin, kışın sıcak tutuyor.",
    needs: ["Doğal havalandırma ve gölgeleme", "Kalın, yalıtımlı duvar ve malzeme", "Geleneksel yapının bakımı"],
    sources: ["ev-ktb-safranbolu-evleri", "ev-mdpi-safranbolu-iklim"],
    caveat: "Evlerin çoğu 19. yüzyıla tarihleniyor; 17. yüzyıl ve 'taş kanallar' ayrıntısı doğrulanamadı.",
  },
  "ankara:1453": {
    cause: "Ankara, tiftik keçisi yününden sof üretiminde 15. yüzyıldan itibaren uzmanlaştı; Selçuklu–Osmanlı 'Kral Yolu' ve ipek yolu kolu şehirden geçiyordu.",
    purpose: "Ankara, 14. yüzyıldan beri ticaret şehriydi; sof 15.–16. yüzyıllarda en önemli ticaret malıydı.",
    needs: ["Hayvancılık için mera ve su", "Kervan yolu için han ve güvenlik", "Atölye üretimi için su"],
    sources: ["ev-ankara-sof", "ev-yeniankara-ticaret"],
    caveat: "Kalenin 15. yüzyıl yapısı ve vadi yerleşimi için somut kaynak bulunamadı.",
  },
  "izmir:1453": {
    cause: "15. yüzyıl ortasına kadar kalıcı Türk hâkimiyeti sağlanamadı; kent Bizans, beylikler ve Avrupa ticaret kolonilerinin elinde zayıfladı.",
    purpose: "16. yüzyıl başında küçük bir sahil kasabasıydı; 17. yüzyılda hilal biçimli iç liman ve çarşı çevresinde ticaret yeniden güçlendi.",
    needs: ["Güvenli liman ve rıhtım", "Çarşı ve han yapıları", "Körfez ticaretine uygun depolama"],
    sources: ["ev-izmir-tarihi"],
    caveat: "Kemeraltı'nın fiziksel gelişimi 17. yüzyıldan sonraya ait; 1453'te çarşı yoktu. Gediz'in limana etkisi bulunamadı.",
  },
  "trabzon:1453": {
    cause: "Trabzon, doğu Karadeniz'in birkaç güvenli doğal limanından biri ve Erzurum–Tebriz yolunun denize bağlandığı noktaydı.",
    purpose: "15 Ağustos 1461'de Fatih Sultan Mehmed tarafından alınıp sancak yapıldı; liman Osmanlı ticaret sistemine katıldı.",
    needs: ["Liman ve kale bakımı", "Dağ yolu bağlantısı", "Derelerin geçilmesi için köprüler"],
    sources: ["ev-kure-trabzon", "ev-iae-trabzon"],
    caveat: "1453 değil, 1461 olayıdır. Derelerin şehir planındaki rolü kaynaklarda bulunamadı.",
  },
  "konya:1453": {
    cause: "Konya Ovası su yönünden fakirdi; Beyşehir ve Suğla göl sistemi ile Çarşamba Çayı ova için ana su kaynaklarıydı.",
    purpose: "Ova tahıl üretimiyle bilinir; sulama projesi (kanal ve köprülerle suyun yönü değiştirilmesi) II. Abdülhamid döneminde hayata geçirildi.",
    needs: ["Kanal ve bent bakımı", "Suyun kaybolmasını önleyen yönlendirme", "Kuraklık yıllarında su dağıtım düzeni"],
    sources: ["ev-selcuk-konya-sulama", "ev-wiki-konya-plain"],
    caveat: "Selçuklu kanallarına dair kaynak bulunamadı; kaynaklar 19.–20. yüzyıl sulama projesini anlatıyor.",
  },
  "hatay:1453": {
    cause: "Antakya, Asi Nehri vadisinde, Habib-i Neccar (Silpius) Dağı yamacında karstik kaynakların yoğun olduğu alanda kuruldu.",
    purpose: "Antakya 1517'de Osmanlı topraklarına katıldı; Anadolu ile Mezopotamya arasında köprü, İpek Yolu ve hac yolu üzerinde bir ticaret şehriydi.",
    needs: ["Kaynak suyu ve şehir su dağıtımı", "Han ve kervan güvenliği", "Fay hattına yakın yerleşimde yapı güvenliği"],
    sources: ["ev-wiki-antakya", "ev-belleten-antakya"],
    caveat: "15. yüzyıla özgü ticaret ve su altyapısı bulunamadı; bilgi genel Osmanlı dönemine aittir.",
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
  "antalya:1453": {
    cause: "Kaleiçi'ndeki doğal liman, kenti Akdeniz ticaretine bağlayan hayat damarıydı; limanı ve yerleşimi koruyan iki sur hattı vardı.",
    purpose: "Limanın 2. yüzyıl M.Ö.'den 20. yüzyıl sonlarına kadar kentin ana limanı olarak kullanıldığı aktarılıyor.",
    needs: ["Liman ve sur bakımı", "Deniz ticareti için güvenli demirleme", "Kıyıdaki yapıların deniz seviyesi ve dalga etkisine dayanıklılığı"],
    sources: ["ev-lp-harbour", "ev-turkisharch-antalya"],
    caveat: "1453 tarihine özgü bir olay değil; çizelgede dönemin işaretidir.",
    image: { file: "Antalya Bucht.jpg", caption: "Kaleiçi Marina bugün (tarihî limanın yerinde)", license: "CC BY-SA 4.0", credit: "Wikimedia Commons katkıcısı (adı dosya sayfasında)" },
  },
  "antalya:1591": DROUGHT_1591("Antalya", "Antalya'ya özgü yerel kayıt bu çalışmada ayrıca doğrulanmadı."),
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
  "trabzon:1970": {
    cause: "Dar kıyı şeridinde yol ve yerleşim ihtiyacı denizin doldurulmasıyla karşılandı; sahil yolu 1990'larda başlayıp 2000'de bitti.",
    purpose: "Ulaşım ve yeni kentsel alan kazanıldı; ancak doğal kıyı ve kumsallar azaldı (Doğu Karadeniz'in 570 km kıyısından 442 km'sinde sahil yolu var).",
    needs: ["Kıyı kullanımı için bütüncül planlama", "Dolgu alanlarında zemin ve oturma kontrolü", "Dalga ve kıyı erozyonuna karşı koruma"],
    sources: ["ev-trabzon-kiyi"],
    caveat: "1970'lerdeki dolgunun ayrıntıları bulunamadı; sahil yolu bilgisi 1990–2000 dönemine ait.",
  },
  "trabzon:2000": {
    cause: "Dere yatakları ve dik yamaçlar yapılaşmaya açıldı; yol ve temel kazıları denetimsiz yapıldı, dere ıslahı eksik kaldı.",
    purpose: "Yağışlarda dere kesiti daraldığı için taşkın ve heyelan riski arttı.",
    needs: ["Dere yatağı/yamaç yapılaşmasına yasak", "Dere ıslahı ve menfez kesiti büyütme", "Yamaç duraylılık etütleri"],
    sources: ["ev-tbmm-sel", "ev-bianet-sel"],
  },
  "trabzon:2010": {
    cause: "Doğu Karadeniz kıyısında yoğun yağış; dere yatağı ve yamaç yapılaşması etkiyi büyüttü.",
    purpose: "Haziran 2004'te Araklı–Arsin, Eylül 2016'da Beşikdüzü (3 ölü) ve Haziran 2019'da Araklı (10 ölü) selleri gibi olaylar yaşandı.",
    needs: ["Erken uyarı ve yağış izleme", "Dere ıslah ve taşkın koruma yapıları", "Heyelan haritaları ve afet bölgesi imar kısıtı"],
    sources: ["ev-tbmm-sel", "ev-bianet-sel"],
    caveat: "Çizelgedeki '2010'lar' ifadesine karşılık gelen tek bir olay yok; yukarıdaki olaylar arama sonuçlarından derlendi, 2016 Ağustos tarihli Arsin/Araklı olayı doğrulanamadı.",
  },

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
  "hatay:1872": {
    cause: "3 Nisan 1872'de Ölü Deniz Fay Sistemi'ne bağlı Amanos Fayı'nda deprem oldu.",
    purpose: "Antakya'daki yaklaşık 3.000 evin 1.960'ı yıkıldı, 894'ü oturulamaz hale geldi; yaklaşık 1.800 can kaybı tahmin ediliyor. Artçılar aylarca sürdü.",
    needs: ["Fay hattı yakınında yapılaşma kontrolü", "Depreme dayanıklı yapı", "Deprem sonrası tahliye ve barınma"],
    sources: ["ev-wiki-1872", "ev-deadsea-1872"],
    caveat: "Can kaybı katalog tahminidir (~1.800).",
    image: { file: "Antioch in Syria engraving by William Miller after H Warren.jpg", caption: "Antakya'nın eski bir gravürü (19. yy; depremden önceki kent görünümü)", license: "Kamu malı", credit: "Wikimedia Commons" },
  },
  "hatay:1970": {
    cause: "Amik Gölü 1954–1975 arasında DSİ eliyle kurutuldu; amaç sıtmayla mücadele, taşkın önleme ve tarım arazisi kazanmaktı.",
    purpose: "Verimli düzlük elde edildi, fakat sulak alan ve endemik türler yok oldu; göl yatağı çevreden çukur kaldığı için kanal bakımı olmadan su basma devam ediyor.",
    needs: ["Sürekli kanal ve pompa bakımı", "Taşkın alanlarında yerleşim kısıtı", "Sulak alanın kısmen yeniden kazanılması seçenekleri"],
    sources: ["ev-acikbilim-amik", "ev-wiki-amik", "ev-cumhuriyet-amik"],
    caveat: "Kurutma tarihi kaynaklara göre 1954–1975 ile 1960'ların ortası–1970'lerin başı arasında değişiyor.",
    image: { file: "Amik Ovası'nın Amanoslar'dan görünümü.jpg", caption: "Amik Ovası, Amanos Dağları'ndan görünüm (kurutulan gölün yeri)", license: "Kamu malı", credit: "Wikimedia Commons" },
  },
  "hatay:2023": {
    cause: "6 Şubat 2023 Kahramanmaraş merkezli depremler; Hatay en ağır yıkım yaşanan ilk iller arasındaydı.",
    purpose: "İlk resmî sayımlarda Hatay'da 5.696 konutun yıkıldığı (Antakya 3.079 bina) ve 3.356 can kaybı (10 Şubat itibarıyla) bildirildi; ~500 bin kişi kenti terk etti, 254 bin konut planlandı.",
    needs: ["Zemin etüdüne dayalı, depreme dayanıklı yeniden yapım", "Kalıcı konut ve altyapı (su, atık su, yol)", "Tarihî dokunun korunması ve nüfusun geri dönüşü"],
    sources: ["ev-ihd-hatay", "ev-medyascope-hatay"],
    caveat: "Rakamlar farklı tarihli geçici bilançolardır; güncel AFAD/Bakanlık verisiyle güncellenmeli.",
    image: { file: "Antakya City Center after 7,8 magnitude earthquake in Turkiye.jpg", caption: "Depremden sonra Antakya şehir merkezi (2023)", license: "Kamu malı", credit: "Wikimedia Commons" },
  },
};

export function eventDetail(cityId: string, year: number): EventDetail | undefined {
  return EVENT_DETAILS[`${cityId}:${year}`];
}
