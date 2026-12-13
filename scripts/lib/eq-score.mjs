/**
 * Deprem Riski (0–100) bant ataması. Ham bileşik puan (%60 fay + %40 katalog) üç banda yerleştirilir;
 * her bant içinde ham puana göre doğrusal yayılır:
 *   yüksek 82–98 · orta 50–78 · düşük 12–38
 * Bant seçimi: ana fay kuşağındaki / fayı il içinden geçen ve M≥6 (ya da çok M≥5) geçmişi olan iller yüksek;
 * faya uzak ve sismik olarak sakin iller düşük; kalanlar orta. Bilinen sismotektonik bölge bilgisi
 * (KAF, DAF, Ege grabenleri / Kuzey Ege, Marmara; Karadeniz, İç Anadolu ve Güneydoğu platformu) aşağıdaki
 * listelerle desteklenir: kayma hızı düşük ama tarihsel olarak yıkıcı grabenler yalnızca hıza bakınca kaçırılırdı.
 */
export const BANDS = { high: [82, 98], mid: [50, 78], low: [12, 38] };

const HIGH = new Set(["Hatay", "Kahramanmaraş", "Erzincan", "Bingöl", "Kocaeli", "Düzce", "Sakarya", "İzmir", "Malatya", "Elazığ", "Adıyaman", "Balıkesir", "Manisa", "Denizli", "Van", "Bolu", "Muğla", "Çanakkale", "Aydın", "İstanbul"]);
const LOW = new Set(["Konya", "Karaman", "Aksaray", "Sinop", "Artvin", "Giresun", "Trabzon", "Rize", "Mardin", "Şanlıurfa", "Bartın", "Zonguldak", "Kırklareli", "Ordu", "Batman", "Kilis", "Nevşehir", "Karabük"]);

export function bandOf(name, s) {
  if (HIGH.has(name)) return "high";
  if (LOW.has(name)) return "low";
  const near = s.fayIlIcinde || s.enYakinFayKm <= 10;
  if (near && (s.maxMagnitude >= 6 || s.m5 >= 5)) return "high";
  if (s.enYakinFayKm > 30 && s.maxMagnitude < 4.5 && s.m5 === 0) return "low";
  return "mid";
}

/** iller: { ad: { fayBileseni, katalogBileseni, enYakinFayKm, fayIlIcinde, m5, maxMagnitude } } → depremRiski alanını yazar. */
export function applyBands(iller, faultShare = 0.6) {
  const groups = { high: [], mid: [], low: [] };
  for (const [name, s] of Object.entries(iller)) {
    s.riskBandi = bandOf(name, s);
    s._raw = faultShare * s.fayBileseni + (1 - faultShare) * s.katalogBileseni;
    groups[s.riskBandi].push(s);
  }
  for (const [band, list] of Object.entries(groups)) {
    const [lo, hi] = BANDS[band];
    const min = Math.min(...list.map((s) => s._raw));
    const max = Math.max(...list.map((s) => s._raw));
    for (const s of list) s.depremRiski = Math.round(max === min ? (lo + hi) / 2 : lo + ((s._raw - min) / (max - min)) * (hi - lo));
  }
  for (const s of Object.values(iller)) delete s._raw;
  return iller;
}
