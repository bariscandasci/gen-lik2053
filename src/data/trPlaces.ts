/**
 * Türkiye il merkezleri ve öne çıkan ilçeler (yaklaşık merkez koordinatları, WGS84).
 * Harita aramasında yalnızca bu liste kullanılır; seçilen nokta anlık iklim analizine girer.
 */
export interface TrPlace {
  name: string;
  /** "il" ya da bağlı olduğu ilin adı. */
  province: string;
  kind: "province" | "district";
  lat: number;
  lon: number;
}

type P = [string, number, number];

const PROVINCES: P[] = [
  ["Adana", 37.0, 35.32], ["Adıyaman", 37.76, 38.28], ["Afyonkarahisar", 38.76, 30.54], ["Ağrı", 39.72, 43.05],
  ["Amasya", 40.65, 35.83], ["Ankara", 39.93, 32.86], ["Antalya", 36.9, 30.71], ["Artvin", 41.18, 41.82],
  ["Aydın", 37.85, 27.84], ["Balıkesir", 39.65, 27.89], ["Bilecik", 40.14, 29.98], ["Bingöl", 38.88, 40.5],
  ["Bitlis", 38.4, 42.11], ["Bolu", 40.73, 31.61], ["Burdur", 37.72, 30.29], ["Bursa", 40.19, 29.06],
  ["Çanakkale", 40.15, 26.41], ["Çankırı", 40.6, 33.62], ["Çorum", 40.55, 34.95], ["Denizli", 37.78, 29.09],
  ["Diyarbakır", 37.91, 40.24], ["Edirne", 41.68, 26.56], ["Elazığ", 38.67, 39.22], ["Erzincan", 39.75, 39.49],
  ["Erzurum", 39.9, 41.27], ["Eskişehir", 39.78, 30.52], ["Gaziantep", 37.07, 37.38], ["Giresun", 40.91, 38.39],
  ["Gümüşhane", 40.46, 39.48], ["Hakkâri", 37.58, 43.74], ["Hatay", 36.2, 36.16], ["Isparta", 37.76, 30.55],
  ["Mersin", 36.8, 34.64], ["İstanbul", 41.01, 28.98], ["İzmir", 38.42, 27.13], ["Kars", 40.6, 43.1],
  ["Kastamonu", 41.38, 33.78], ["Kayseri", 38.73, 35.49], ["Kırklareli", 41.74, 27.23], ["Kırşehir", 39.15, 34.16],
  ["Kocaeli", 40.77, 29.94], ["Konya", 37.87, 32.48], ["Kütahya", 39.42, 29.98], ["Malatya", 38.35, 38.31],
  ["Manisa", 38.61, 27.43], ["Kahramanmaraş", 37.58, 36.94], ["Mardin", 37.31, 40.74], ["Muğla", 37.22, 28.36],
  ["Muş", 38.74, 41.49], ["Nevşehir", 38.62, 34.71], ["Niğde", 37.97, 34.68], ["Ordu", 40.98, 37.88],
  ["Rize", 41.02, 40.52], ["Sakarya", 40.78, 30.4], ["Samsun", 41.29, 36.33], ["Siirt", 37.93, 41.94],
  ["Sinop", 42.03, 35.15], ["Sivas", 39.75, 37.02], ["Tekirdağ", 40.98, 27.51], ["Tokat", 40.31, 36.55],
  ["Trabzon", 41.0, 39.72], ["Tunceli", 39.11, 39.55], ["Şanlıurfa", 37.16, 38.79], ["Uşak", 38.68, 29.41],
  ["Van", 38.49, 43.38], ["Yozgat", 39.82, 34.81], ["Zonguldak", 41.46, 31.8], ["Aksaray", 38.37, 34.03],
  ["Bayburt", 40.26, 40.22], ["Karaman", 37.18, 33.22], ["Kırıkkale", 39.85, 33.51], ["Batman", 37.88, 41.13],
  ["Şırnak", 37.52, 42.46], ["Bartın", 41.64, 32.34], ["Ardahan", 41.11, 42.7], ["Iğdır", 39.92, 44.05],
  ["Yalova", 40.65, 29.27], ["Karabük", 41.2, 32.63], ["Kilis", 36.72, 37.12], ["Osmaniye", 37.07, 36.25],
  ["Düzce", 40.84, 31.16],
];

const DISTRICTS: Record<string, P[]> = {
  İstanbul: [
    ["Kadıköy", 40.99, 29.03], ["Beşiktaş", 41.04, 29.01], ["Üsküdar", 41.02, 29.02], ["Fatih", 41.02, 28.94], ["Şişli", 41.06, 28.99],
    ["Beyoğlu", 41.03, 28.98], ["Bakırköy", 40.98, 28.87], ["Esenyurt", 41.03, 28.67], ["Başakşehir", 41.09, 28.8], ["Pendik", 40.88, 29.23],
    ["Kartal", 40.89, 29.19], ["Maltepe", 40.93, 29.13], ["Ataşehir", 40.99, 29.12], ["Sarıyer", 41.17, 29.05], ["Silivri", 41.07, 28.25],
    ["Çatalca", 41.14, 28.46], ["Beylikdüzü", 41.0, 28.64], ["Avcılar", 40.98, 28.72], ["Tuzla", 40.82, 29.3], ["Şile", 41.18, 29.61],
    ["Eyüpsultan", 41.05, 28.93], ["Zeytinburnu", 40.99, 28.91], ["Bağcılar", 41.04, 28.86], ["Esenler", 41.04, 28.88],
  ],
  Ankara: [
    ["Çankaya", 39.9, 32.86], ["Keçiören", 39.99, 32.86], ["Yenimahalle", 39.97, 32.81], ["Mamak", 39.93, 32.92], ["Etimesgut", 39.95, 32.68],
    ["Sincan", 39.97, 32.58], ["Polatlı", 39.58, 32.15], ["Gölbaşı", 39.79, 32.81], ["Beypazarı", 40.17, 31.92],
  ],
  İzmir: [
    ["Konak", 38.42, 27.13], ["Karşıyaka", 38.46, 27.11], ["Bornova", 38.47, 27.22], ["Bayraklı", 38.46, 27.17], ["Buca", 38.38, 27.18],
    ["Çeşme", 38.32, 26.3], ["Urla", 38.32, 26.77], ["Bergama", 39.12, 27.18], ["Ödemiş", 38.23, 27.97], ["Tire", 38.09, 27.74],
    ["Foça", 38.67, 26.76], ["Dikili", 39.07, 26.89], ["Seferihisar", 38.2, 26.84], ["Menderes", 38.25, 27.13], ["Torbalı", 38.16, 27.36],
    ["Aliağa", 38.8, 26.97],
  ],
  Antalya: [
    ["Muratpaşa", 36.88, 30.71], ["Konyaaltı", 36.87, 30.63], ["Kepez", 36.94, 30.69], ["Alanya", 36.54, 32.0], ["Manavgat", 36.79, 31.44],
    ["Kaş", 36.2, 29.64], ["Kemer", 36.6, 30.56], ["Serik", 36.92, 31.1], ["Kumluca", 36.37, 30.29], ["Finike", 36.3, 30.15],
    ["Elmalı", 36.74, 29.92], ["Gazipaşa", 36.27, 32.32],
  ],
  Muğla: [["Bodrum", 37.04, 27.43], ["Marmaris", 36.85, 28.27], ["Fethiye", 36.62, 29.12], ["Datça", 36.73, 27.69], ["Milas", 37.32, 27.78], ["Dalaman", 36.77, 28.8], ["Ortaca", 36.84, 28.77]],
  Karabük: [["Safranbolu", 41.25, 32.69], ["Eskipazar", 40.95, 32.54], ["Yenice", 41.2, 32.33]],
  Trabzon: [["Ortahisar", 41.0, 39.73], ["Akçaabat", 41.02, 39.57], ["Sürmene", 40.91, 40.11], ["Of", 40.94, 40.26], ["Araklı", 40.94, 40.06], ["Vakfıkebir", 41.05, 39.28], ["Maçka", 40.81, 39.61]],
  Rize: [["Çayeli", 41.09, 40.73], ["Ardeşen", 41.19, 40.99], ["Pazar", 41.18, 40.89], ["Fındıklı", 41.27, 41.14], ["Çamlıhemşin", 40.95, 41.0]],
  Konya: [
    ["Selçuklu", 37.95, 32.5], ["Meram", 37.84, 32.43], ["Karatay", 37.87, 32.53], ["Ereğli", 37.51, 34.05], ["Akşehir", 38.36, 31.42],
    ["Beyşehir", 37.68, 31.73], ["Seydişehir", 37.42, 31.85], ["Çumra", 37.57, 32.77], ["Cihanbeyli", 38.65, 32.92],
  ],
  Hatay: [
    ["Antakya", 36.2, 36.16], ["İskenderun", 36.59, 36.17], ["Defne", 36.17, 36.13], ["Samandağ", 36.08, 35.97], ["Dörtyol", 36.84, 36.23],
    ["Kırıkhan", 36.5, 36.35], ["Reyhanlı", 36.27, 36.57], ["Arsuz", 36.41, 35.89], ["Altınözü", 36.13, 36.22], ["Belen", 36.49, 36.22],
    ["Hassa", 36.8, 36.51], ["Erzin", 36.95, 36.2],
  ],
  Bursa: [["Osmangazi", 40.19, 29.06], ["Nilüfer", 40.21, 28.98], ["Mudanya", 40.38, 28.88], ["Gemlik", 40.43, 29.16], ["İnegöl", 40.08, 29.51], ["Yıldırım", 40.19, 29.12], ["Mustafakemalpaşa", 40.04, 28.41], ["Orhangazi", 40.49, 29.31], ["Karacabey", 40.21, 28.36]],
  Gaziantep: [["Şahinbey", 37.06, 37.38], ["Şehitkamil", 37.09, 37.37], ["Nizip", 37.01, 37.79], ["İslahiye", 37.03, 36.63]],
  Samsun: [["Atakum", 41.33, 36.26], ["İlkadım", 41.29, 36.33], ["Bafra", 41.57, 35.91], ["Çarşamba", 41.2, 36.73], ["Terme", 41.2, 36.97]],
  Adana: [["Seyhan", 37.0, 35.33], ["Yüreğir", 36.96, 35.4], ["Çukurova", 37.04, 35.29], ["Ceyhan", 37.03, 35.82], ["Kozan", 37.45, 35.82], ["Karataş", 36.57, 35.38], ["Sarıçam", 37.05, 35.4]],
  Mersin: [["Tarsus", 36.92, 34.89], ["Erdemli", 36.6, 34.31], ["Silifke", 36.38, 33.93], ["Anamur", 36.08, 32.84], ["Mezitli", 36.76, 34.54], ["Yenişehir", 36.78, 34.58], ["Toroslar", 36.84, 34.59], ["Bozyazı", 36.1, 32.97]],
  Tekirdağ: [["Çorlu", 41.16, 27.8], ["Çerkezköy", 41.29, 28.0], ["Süleymanpaşa", 40.98, 27.51], ["Malkara", 40.89, 26.9], ["Şarköy", 40.61, 27.11]],
  Çanakkale: [["Gelibolu", 40.41, 26.67], ["Ayvacık", 39.6, 26.4], ["Biga", 40.23, 27.24], ["Bozcaada", 39.84, 26.07], ["Gökçeada", 40.2, 25.89], ["Eceabat", 40.18, 26.36]],
  Balıkesir: [["Edremit", 39.59, 27.02], ["Ayvalık", 39.32, 26.69], ["Bandırma", 40.35, 27.97], ["Burhaniye", 39.5, 26.97]],
  Aydın: [["Kuşadası", 37.86, 27.26], ["Didim", 37.38, 27.27], ["Söke", 37.75, 27.41], ["Nazilli", 37.91, 28.32]],
  Denizli: [["Pamukkale", 37.92, 29.12], ["Merkezefendi", 37.77, 29.09]],
  Kocaeli: [["Gebze", 40.8, 29.43], ["Gölcük", 40.72, 29.82], ["Körfez", 40.76, 29.73], ["Derince", 40.75, 29.83], ["Darıca", 40.77, 29.37]],
  Sakarya: [["Serdivan", 40.78, 30.36], ["Akyazı", 40.68, 30.63], ["Karasu", 41.1, 30.69], ["Hendek", 40.8, 30.74]],
  Zonguldak: [["Ereğli", 41.28, 31.42], ["Çaycuma", 41.43, 32.08]],
  Bolu: [["Mudurnu", 40.47, 31.18], ["Gerede", 40.8, 32.2]],
  Kayseri: [["Melikgazi", 38.73, 35.48], ["Talas", 38.69, 35.55], ["Develi", 38.39, 35.49]],
  Eskişehir: [["Odunpazarı", 39.76, 30.52], ["Tepebaşı", 39.78, 30.5], ["Sivrihisar", 39.45, 31.54]],
  Diyarbakır: [["Bağlar", 37.92, 40.2], ["Kayapınar", 37.95, 40.19], ["Sur", 37.91, 40.24], ["Silvan", 38.14, 41.01], ["Ergani", 38.27, 39.76]],
  Şanlıurfa: [["Eyyübiye", 37.15, 38.79], ["Haliliye", 37.17, 38.8], ["Siverek", 37.75, 39.32], ["Viranşehir", 37.23, 39.76], ["Birecik", 37.03, 37.98], ["Harran", 36.86, 39.03], ["Suruç", 36.98, 38.43], ["Ceylanpınar", 36.84, 40.05]],
  Van: [["Edremit", 38.43, 43.27], ["Erciş", 39.03, 43.36], ["Gevaş", 38.3, 43.1], ["Muradiye", 38.99, 43.76]],
  Erzurum: [["Yakutiye", 39.91, 41.27], ["Palandöken", 39.87, 41.25], ["Oltu", 40.55, 41.99], ["Pasinler", 39.99, 41.67]],
  Malatya: [["Battalgazi", 38.4, 38.36], ["Yeşilyurt", 38.3, 38.25], ["Doğanşehir", 38.09, 37.88]],
  Elazığ: [["Sivrice", 38.45, 39.31]],
  Kahramanmaraş: [["Elbistan", 38.21, 37.19], ["Afşin", 38.25, 36.91], ["Pazarcık", 37.49, 37.29], ["Türkoğlu", 37.38, 36.85]],
  Mardin: [["Kızıltepe", 37.19, 40.59], ["Midyat", 37.42, 41.37], ["Nusaybin", 37.07, 41.22], ["Derik", 37.37, 40.27], ["Artuklu", 37.31, 40.74]],
  Çorum: [["Sungurlu", 40.17, 34.37], ["Osmancık", 40.98, 34.81]],
  Amasya: [["Merzifon", 40.87, 35.46], ["Suluova", 40.83, 35.65]],
  Tokat: [["Erbaa", 40.69, 36.57], ["Niksar", 40.59, 36.97], ["Turhal", 40.39, 36.08], ["Zile", 40.3, 35.89]],
  Ordu: [["Ünye", 41.13, 37.29], ["Fatsa", 41.03, 37.5], ["Perşembe", 41.07, 37.77]],
  Giresun: [["Bulancak", 40.94, 38.23], ["Tirebolu", 40.97, 38.81], ["Görele", 41.04, 39.0]],
  Artvin: [["Hopa", 41.4, 41.42], ["Borçka", 41.36, 41.68], ["Arhavi", 41.35, 41.3], ["Yusufeli", 40.82, 41.54]],
  Kars: [["Sarıkamış", 40.33, 42.58], ["Kağızman", 40.15, 43.13]],
  Sinop: [["Boyabat", 41.47, 34.77], ["Ayancık", 41.95, 34.59]],
  Kastamonu: [["İnebolu", 41.98, 33.76], ["Tosya", 41.02, 34.04], ["Taşköprü", 41.51, 34.22], ["Cide", 41.89, 33.0]],
  Bartın: [["Amasra", 41.75, 32.39]],
  Edirne: [["Keşan", 40.85, 26.63], ["Uzunköprü", 41.27, 26.69]],
  Kırklareli: [["Lüleburgaz", 41.4, 27.36], ["Babaeski", 41.43, 27.09], ["Vize", 41.57, 27.77]],
  Yalova: [["Çınarcık", 40.64, 29.12]],
  Sivas: [["Divriği", 39.37, 38.11], ["Şarkışla", 39.35, 36.41]],
  Isparta: [["Eğirdir", 37.87, 30.85], ["Yalvaç", 38.29, 31.18]],
  Burdur: [["Bucak", 37.46, 30.6]],
  Afyonkarahisar: [["Sandıklı", 38.47, 30.27], ["Dinar", 38.06, 30.17]],
  Uşak: [["Banaz", 38.74, 29.75]],
  Kütahya: [["Tavşanlı", 39.54, 29.49], ["Simav", 39.09, 28.98]],
  Manisa: [["Akhisar", 38.92, 27.84], ["Turgutlu", 38.5, 27.7], ["Salihli", 38.48, 28.14], ["Soma", 39.19, 27.61], ["Alaşehir", 38.35, 28.52]],
  Nevşehir: [["Ürgüp", 38.63, 34.91], ["Avanos", 38.72, 34.85]],
  Niğde: [["Bor", 37.89, 34.56], ["Ulukışla", 37.54, 34.48]],
  Karaman: [["Ermenek", 36.64, 32.89]],
  Osmaniye: [["Kadirli", 37.37, 36.1]],
  Adıyaman: [["Kahta", 37.78, 38.62], ["Besni", 37.69, 37.86]],
  Bingöl: [["Genç", 38.75, 40.56]],
  Şırnak: [["Cizre", 37.33, 42.2], ["Silopi", 37.25, 42.47]],
  Batman: [["Hasankeyf", 37.71, 41.41]],
  Hakkâri: [["Yüksekova", 37.57, 44.29]],
  Ağrı: [["Doğubayazıt", 39.55, 44.08]],
  Tunceli: [["Ovacık", 39.36, 39.21], ["Pertek", 38.86, 39.32]],
  Bitlis: [["Tatvan", 38.5, 42.28], ["Ahlat", 38.75, 42.49]],
  Muş: [["Malazgirt", 39.14, 42.54], ["Varto", 39.17, 41.46]],
};

export const TR_PLACES: TrPlace[] = [
  ...PROVINCES.map(([name, lat, lon]): TrPlace => ({ name, province: "İl", kind: "province", lat, lon })),
  ...Object.entries(DISTRICTS).flatMap(([province, list]) =>
    list.map(([name, lat, lon]): TrPlace => ({ name, province, kind: "district", lat, lon })),
  ),
];
