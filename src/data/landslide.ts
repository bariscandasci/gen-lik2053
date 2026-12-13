/**
 * İl bazlı heyelan olay sayısı, 1959–2013, 81 il.
 * Kaynak grafik: Çölleşme ve Erozyonla Mücadele Genel Müdürlüğü, Heyelanlar (Aralık 2016),
 * "Türkiye'de Meydana Gelen Heyelanların İllere Göre Dağılımı (AFAD 2015)".
 * Çubuk yükseklikleri 0–400 eksenine göre okundu. Grafikte seçilemeyecek kadar kısa çubuklar 0 yazıldı
 * (kabaca 8 olayın altı). En yüksek çubuklar, aynı grafiğin yayımlanmış okumasıyla ±2 olay içindedir:
 * Trabzon 409, Rize 356, Giresun 226, Artvin 194, Ordu 184, Kastamonu 157, Bartın 157, Zonguldak 141,
 * Erzurum 127, Karabük 121, Sivas 115, Samsun 104, Sinop 100.
 * Sıra: 1989 öncesi 67 ilin Türkçe alfabetik sırası, ardından plaka sırasıyla eklenen 14 il.
 * 1950–2008 AFAD yerleşim envanteri (Demir; 13.494 olay, Trabzon 1.123) ayrı bir sayım olduğu için bu tabloya karıştırılmadı.
 * NASA Global Landslide Catalog'un Türkiye kesiti 21 medya kaydıdır (2007–2016); il skoruna girmedi.
 */
export const LANDSLIDE_FIRST_YEAR = 1959;
export const LANDSLIDE_LAST_YEAR = 2013;
/** İl bilinmezse kullanılan Türkiye ortancası. */
export const LANDSLIDE_NATIONAL_MEDIAN = 27;
export const LANDSLIDE_COUNTS: Record<string, number> = {"Adana":27,"Adıyaman":61,"Afyonkarahisar":8,"Ağrı":36,"Amasya":53,"Ankara":77,"Antalya":35,"Artvin":194,"Aydın":35,"Balıkesir":25,"Bilecik":9,"Bingöl":86,"Bitlis":60,"Bolu":23,"Burdur":0,"Bursa":57,"Çanakkale":23,"Çankırı":57,"Çorum":84,"Denizli":26,"Diyarbakır":27,"Edirne":7,"Elazığ":39,"Erzincan":65,"Erzurum":127,"Eskişehir":5,"Gaziantep":4,"Giresun":226,"Gümüşhane":51,"Hakkâri":8,"Hatay":25,"Isparta":16,"İstanbul":43,"İzmir":15,"Kahramanmaraş":25,"Kars":29,"Kastamonu":157,"Kayseri":20,"Kırklareli":0,"Kırşehir":8,"Kocaeli":32,"Konya":12,"Kütahya":21,"Malatya":73,"Manisa":30,"Mardin":45,"Mersin":0,"Muğla":10,"Muş":39,"Nevşehir":4,"Niğde":0,"Ordu":184,"Rize":356,"Sakarya":32,"Samsun":104,"Siirt":23,"Sinop":100,"Sivas":115,"Şanlıurfa":16,"Tekirdağ":66,"Tokat":70,"Trabzon":409,"Tunceli":0,"Uşak":0,"Van":32,"Yozgat":19,"Zonguldak":141,"Aksaray":5,"Bayburt":15,"Karaman":18,"Kırıkkale":15,"Batman":16,"Şırnak":8,"Bartın":157,"Ardahan":11,"Iğdır":18,"Yalova":26,"Karabük":121,"Kilis":0,"Osmaniye":16,"Düzce":46};
