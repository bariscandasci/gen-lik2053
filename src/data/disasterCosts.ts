import type { SourceId } from "@/data/sources";
import type { Basis, WorkLine } from "@/lib/costModel";

/**
 * Afet eylemlerinin iş kalemleri (keşif dökümü). İklim planındaki `workBreakdown` ile aynı mantık: fon paylarla bölünür,
 * her kalemin miktarı = tutar ÷ birim fiyat. Birim fiyatlar USD ve İstanbul = 1,0 endeksiyle çarpılır.
 *
 * Dayanak etiketi dürüsttür: çoğu birim fiyat için Türkiye'ye ait yayımlanmış fiyat bulunamadı ve "varsayim" işaretlidir.
 * "turetme": bir kaynak rakamından aritmetik (türetme açıklaması `note` içinde).
 */
export interface DisasterPart {
  name: string;
  spec: string;
  share: number;
  unitUsd: number;
  unit: string;
  basis: Basis;
  sources?: SourceId[];
  note?: string;
}

export interface DisasterRecipe {
  basis: string;
  parts: DisasterPart[];
  byBand?: { orta?: { basis: string; parts: DisasterPart[] } };
  /** Eylemin etkisi bu ölçekte doyar: 1 − exp(−tutar/ölçek). Ekip varsayımı (M$). */
  scaleM: number;
  /** Kayıp azaltma üst sınırları (0–1): ekip varsayımı, ölçüm değil. */
  maxReductions: { quake?: number; landslide?: number };
  /** Yıllık işletme-bakım, kurulum maliyetinin yüzdesi (ekip varsayımı). */
  opexPct: number;
}

const FORMULA_KUR = "Kur 40 TL/$ varsayıldı (ekip varsayımı); gerçek kur ve fiyat değişkendir.";
const RETRO_HABER = "Haberde 2025 için daire başına 0,6–2,5 milyon TL aralığı verilir; orta nokta ≈ 1,55 M TL ≈ 39 bin $ ve düşük-orta aralık yuvarlanarak 30 bin $ alındı.";

export const DISASTER_RECIPES: Record<string, DisasterRecipe> = {
  "quake-retrofit": {
    scaleM: 120,
    maxReductions: { quake: 0.4 },
    opexPct: 1,
    basis: "Fon tarama, kamu binası güçlendirme, konut güçlendirme, yıkıp yeniden yapma ve zemin etüdüne bölünür. Konut kalemleri haber kaynağındaki 2025 aralığından türetilmiştir; diğerleri ekip varsayımıdır.",
    parts: [
      { name: "Hızlı tarama ve bina envanteri", spec: "Eski ve denetimsiz yapıların dışarıdan hızlı değerlendirmesi ve kayıt altına alınması.", share: 0.1, unitUsd: 450, unit: "bina", basis: "varsayim" },
      { name: "Kamu binası güçlendirme", spec: "Okul, hastane, yurt gibi kritik yapıların taşıyıcı sistem güçlendirmesi.", share: 0.35, unitUsd: 300, unit: "m²", basis: "varsayim", note: "Konut güçlendirmesinden (≈ 300 $/m²) türetilen fiyat; kamu binalarında kapsam ve mühendislik farklıdır." },
      { name: "Konut güçlendirme", spec: "Riskli çıkan konutlarda kolon-perde ve temel güçlendirme (daire ≈ 100 m² varsayımı).", share: 0.3, unitUsd: 30_000, unit: "daire", basis: "turetme", sources: ["dis-guclendirme-haber"], note: `${RETRO_HABER} ${FORMULA_KUR}` },
      { name: "Yıkıp yeniden yapma (yüksek riskli yapı)", spec: "Güçlendirmenin ekonomik olmadığı yapılarda yıkım ve yeni yapı.", share: 0.15, unitUsd: 90_000, unit: "daire", basis: "turetme", sources: ["dis-guclendirme-haber"], note: "Aynı kaynağa göre güçlendirme maliyeti yıkıp yeniden yapmanın yaklaşık üçte biri; konut güçlendirme fiyatı 3 ile çarpıldı. Başka bir haber üst sınırı %40 verir, oranlar uyumsuzdur." },
      { name: "Zemin etüdü ve yapı denetimi", spec: "Yeni yapı ve güçlendirmede zemin araştırması ile bağımsız denetim.", share: 0.1, unitUsd: 2_500, unit: "bina", basis: "varsayim" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon taramaya, kamu binası güçlendirmeye ve zemin etüdüne gider. Konut dönüşümü programı açılmaz; riskli çıkanlar için sonraki aşamada ayrı bütçe gerekir.",
        parts: [
          { name: "Hızlı tarama ve bina envanteri", spec: "Eski ve denetimsiz yapıların dışarıdan hızlı değerlendirmesi ve kayıt altına alınması.", share: 0.3, unitUsd: 450, unit: "bina", basis: "varsayim" },
          { name: "Kamu binası güçlendirme", spec: "Okul, hastane, yurt gibi kritik yapıların taşıyıcı sistem güçlendirmesi.", share: 0.5, unitUsd: 300, unit: "m²", basis: "varsayim", note: "Konut güçlendirmesinden (≈ 300 $/m²) türetilen fiyat; kamu binalarında kapsam ve mühendislik farklıdır." },
          { name: "Zemin etüdü ve yapı denetimi", spec: "Yeni yapı ve güçlendirmede zemin araştırması ile bağımsız denetim.", share: 0.2, unitUsd: 2_500, unit: "bina", basis: "varsayim" },
        ],
      },
    },
  },
  "quake-lifelines": {
    scaleM: 30,
    maxReductions: { quake: 0.15 },
    opexPct: 3,
    basis: "Fon toplanma alanı, tahliye yolu, otomatik kesme vanası ve hastane/itfaiye yedek sistemlerine bölünür. Birim fiyatlar ekip varsayımıdır; kaynaklı Türkiye fiyatı bulunamadı.",
    parts: [
      { name: "Acil toplanma alanı düzenleme", spec: "Su, tuvalet, aydınlatma, tabela ve çadır alanı hazırlığı olan mahalle ölçekli alan.", share: 0.35, unitUsd: 120_000, unit: "alan", basis: "varsayim" },
      { name: "Tahliye yolu işaretleme ve açıklık", spec: "Ana tahliye aksında işaretleme, enkaz riskine karşı açıklık ve aydınlatma.", share: 0.15, unitUsd: 25_000, unit: "km", basis: "varsayim" },
      { name: "Otomatik kesme vanası ve esnek bağlantı", spec: "Su ve doğal gaz hatlarında deprem sensörlü kapatma vanası ve esnek bağlantı.", share: 0.3, unitUsd: 18_000, unit: "nokta", basis: "varsayim" },
      { name: "Hastane ve itfaiye yedek sistem", spec: "Jeneratör ve yedek su deposu: şebeke kesildiğinde ilk günler için.", share: 0.2, unitUsd: 250_000, unit: "tesis", basis: "varsayim" },
    ],
  },
  "quake-zoning": {
    scaleM: 15,
    maxReductions: { quake: 0.12 },
    opexPct: 1,
    basis: "Fon mikrobölgeleme etüdü, fay izi araştırması ve imar planı revizyonuna bölünür. Etki yapı stokunu değil yeni yapılaşmayı etkiler, yani uzun vadelidir. Birim fiyatlar ekip varsayımıdır.",
    parts: [
      { name: "Mikrobölgeleme zemin etüdü", spec: "Zemin sınıfı, sıvılaşma ve yerel zemin büyütmesi haritası.", share: 0.6, unitUsd: 40_000, unit: "km²", basis: "varsayim" },
      { name: "Fay izi jeofizik/hendek araştırması", spec: "Diri fay izinin hassas konumu ve yapı yasağı şeridinin belirlenmesi.", share: 0.25, unitUsd: 150_000, unit: "km", basis: "varsayim" },
      { name: "İmar planı revizyonu ve kritik tesis envanteri", spec: "Fay ve zemin haritasına göre imar planı ve fay üzerindeki kritik tesis listesi.", share: 0.15, unitUsd: 200_000, unit: "paket", basis: "varsayim" },
    ],
  },
  "quake-industry": {
    scaleM: 25,
    maxReductions: { quake: 0.1 },
    opexPct: 2,
    basis: "Fon tesis değerlendirmesi, otomatik kapatma ve rıhtım/zemin taramasına bölünür. Sanayi ve liman ilinde deprem sonrası yangın ve sızıntı gibi zincirleme risk için eklenir. Birim fiyatlar ekip varsayımıdır.",
    parts: [
      { name: "Tesis yapısal ve proses güvenlik değerlendirmesi", spec: "Depolama tankı, boru hattı ve proses ekipmanının deprem dayanımı incelemesi.", share: 0.35, unitUsd: 150_000, unit: "tesis", basis: "varsayim" },
      { name: "Deprem sensörlü otomatik kapatma", spec: "Gaz ve kimyasal hatlarda deprem eşiğinde otomatik kapanma.", share: 0.4, unitUsd: 80_000, unit: "tesis", basis: "varsayim" },
      { name: "Rıhtım ve dolgu zemini tarama", spec: "Liman rıhtımı ve dolgu zeminde sıvılaşma ve yanal yayılma taraması.", share: 0.25, unitUsd: 500_000, unit: "rıhtım", basis: "varsayim" },
    ],
  },
  "quake-rural": {
    scaleM: 20,
    maxReductions: { quake: 0.25 },
    opexPct: 1,
    basis: "Seyrek yerleşimde yığma ve köy yapılarının güçlendirilmesi ve mahalle eğitimi. Birim fiyatlar ekip varsayımıdır.",
    parts: [
      { name: "Yığma yapı güçlendirme paketi", spec: "Çelik hasır, perde ve bağ kirişiyle basit güçlendirme (tek katlı/iki katlı ev).", share: 0.8, unitUsd: 12_000, unit: "ev", basis: "varsayim" },
      { name: "Köy/mahalle deprem eğitimi", spec: "Yapı ustası eğitimi, mahalle tatbikatı ve bilgilendirme.", share: 0.2, unitUsd: 3_000, unit: "köy", basis: "varsayim" },
    ],
  },
  "quake-tsunami": {
    scaleM: 10,
    maxReductions: { quake: 0.08 },
    opexPct: 4,
    basis: "Kıyı yerleşiminde tsunami tahliyesi için yol işaretleri, siren ve eğitim. Birim fiyatlar ekip varsayımıdır.",
    parts: [
      { name: "Tsunami tahliye yolu ve işaretleri", spec: "Kıyıdan yüksek zemine tahliye yolları ve tabelalar.", share: 0.35, unitUsd: 20_000, unit: "km", basis: "varsayim" },
      { name: "Kıyı uyarı sireni", spec: "Deprem sonrası kıyı şeridini uyaran siren ve haberleşme.", share: 0.4, unitUsd: 35_000, unit: "siren", basis: "varsayim" },
      { name: "Kıyı tahliye tatbikatı", spec: "Mahalle ve otel/plaj işletmeleri için tatbikat ve eğitim.", share: 0.25, unitUsd: 15_000, unit: "mahalle", basis: "varsayim" },
    ],
  },
  "slope-stability": {
    scaleM: 25,
    maxReductions: { landslide: 0.55 },
    opexPct: 2,
    basis: "Yöntem ÇEM heyelan kitapçığındandır. Fon çevirme hendeği, ıslah sekisi, istinat yapısı, eğimölçer ve yağmur ölçere bölünür. Birim fiyatlar ekip varsayımıdır (iklim planındaki yamaç kalemleriyle aynı fiyatlar).",
    parts: [
      { name: "Çevirme hendeği", spec: "Yamaç üstünden gelen yüzey suyunu kayma kütlesinin dışına alır.", share: 0.3, unitUsd: 85, unit: "m", basis: "varsayim" },
      { name: "Islah sekisi", spec: "Dere ve yamaçta küçük tutucu eşik. Malzemeyi aşağı taşımadan tutar.", share: 0.25, unitUsd: 18_000, unit: "seki", basis: "varsayim" },
      { name: "İstinat yapısı", spec: "Riskli yamaç eteğinde yol ve yapıyı koruyan istinat duvarı.", share: 0.2, unitUsd: 1_200, unit: "m", basis: "varsayim" },
      { name: "Eğimölçer", spec: "Aktif kaymada yer değiştirme. Eşik aşılınca uyarı üretir.", share: 0.15, unitUsd: 4_500, unit: "adet", basis: "varsayim" },
      { name: "Yağmur ölçer", spec: "Yağış eşiği. Heyelan uyarısını yağışa bağlar.", share: 0.1, unitUsd: 2_200, unit: "istasyon", basis: "varsayim" },
    ],
    byBand: {
      orta: {
        basis: "Orta bantta fon çevirme hendeğine, yüzey drenajına ve yağmur ölçere gider. Islah sekisi ve istinat programı açılmaz.",
        parts: [
          { name: "Çevirme hendeği", spec: "Yamaç üstünden gelen yüzey suyunu kayma kütlesinin dışına alır.", share: 0.75, unitUsd: 85, unit: "m", basis: "varsayim" },
          { name: "Eğimölçer", spec: "Aktif kaymada yer değiştirme. Eşik aşılınca uyarı üretir.", share: 0.1, unitUsd: 4_500, unit: "adet", basis: "varsayim" },
          { name: "Yağmur ölçer", spec: "Yağış eşiği. Heyelan uyarısını yağışa bağlar.", share: 0.15, unitUsd: 2_200, unit: "istasyon", basis: "varsayim" },
        ],
      },
    },
  },
  "disaster-readiness": {
    scaleM: 10,
    maxReductions: { quake: 0.12, landslide: 0.15 },
    opexPct: 8,
    basis: "Fon halk uyarı kanalı, erken uyarı sensörü, eğitim/tatbikat ve ortak koordinasyon merkezine bölünür. Sensör fiyatı ABD ShakeAlert maliyetinden türetilmiştir; diğerleri ekip varsayımıdır.",
    parts: [
      { name: "Halk uyarı sistemi", spec: "Cep telefonu ve siren üzerinden mahalle ölçekli uyarı.", share: 0.35, unitUsd: 40_000, unit: "mahalle", basis: "varsayim" },
      { name: "Deprem erken uyarı sensörü", spec: "Sismik istasyon ve veri iletimi; saniyeler düzeyinde uyarı süresi sağlar.", share: 0.25, unitUsd: 23_500, unit: "istasyon", basis: "turetme", sources: ["dis-usgs-shakealert"], note: "USGS ShakeAlert Batı Kıyısı: sermaye ≈ 39,4 M$ ÷ 1.675 istasyon ≈ 23.500 $/istasyon. Bu değer bilgi işlem ve iletimi de içerir, yalnız sensör fiyatı değildir; Türkiye fiyatı değildir (arama özetinden)." },
      { name: "Eğitim, tatbikat ve afet gönüllüsü", spec: "Mahalle afet gönüllüleri, yıllık tatbikat ve okul eğitimi.", share: 0.25, unitUsd: 8_000, unit: "mahalle", basis: "varsayim" },
      { name: "Ortak koordinasyon merkezi", spec: "AFAD, belediye, sağlık ve itfaiye ortak komuta ve haberleşme altyapısı.", share: 0.15, unitUsd: 300_000, unit: "merkez", basis: "varsayim" },
    ],
  },
};

/** Fon tutarını iş kalemlerine böler; toplam fona eşit olur. */
export function disasterWorkBreakdown(actionId: string, amountM: number, costIndex: number, intensity?: "orta" | "yuksek"): { lines: WorkLine[]; basis: string } | null {
  const recipe = DISASTER_RECIPES[actionId];
  if (!recipe || amountM <= 0 || costIndex <= 0) return null;
  const picked = (intensity && recipe.byBand?.[intensity as "orta"]) || recipe;
  const lines: WorkLine[] = picked.parts.map((p) => {
    const unitUsd = p.unitUsd * costIndex;
    const lineAmount = amountM * p.share;
    return {
      name: p.name,
      spec: p.spec,
      unit: p.unit,
      unitUsd,
      amountM: lineAmount,
      quantity: unitUsd > 0 ? (lineAmount * 1e6) / unitUsd : 0,
      basis: p.basis,
      sources: p.sources ?? [],
      note: p.note,
    };
  });
  const drift = amountM - lines.reduce((s, l) => s + l.amountM, 0);
  const last = lines[lines.length - 1];
  last.amountM += drift;
  last.quantity = last.unitUsd > 0 ? (last.amountM * 1e6) / last.unitUsd : 0;
  const idx = costIndex === 1 ? "" : ` Birim fiyatlara maliyet endeksi ${costIndex.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} uygulanır.`;
  return { lines, basis: picked.basis + idx };
}
