/**
 * Supabase veritabanındaki her tablo ve sütunun kaynakça kaydı.
 * /kaynaklar sayfasındaki "Veritabanı" bölümü buradan üretilir.
 * `sourceIds`, src/data/sources.ts içindeki kayıtlara başvurur; yanlış id derleme hatası verir.
 * Tablo ve sütun listesinin supabase/01_schema.sql ile uyumu tests/dbSources.test.ts ile denetlenir.
 */
import type { SOURCES } from "@/data/sources";

type SourceId = (typeof SOURCES)[number]["id"];

export interface DbColumn {
  name: string;
  type: string;
  meaning: string;
  /** Gerçek ölçüm/kayıt aralığı; dışındaki yıllar uygulamada tahmin olarak etiketlenir. */
  observed: string;
  sourceIds: SourceId[];
  /** Bu sütunu veriden çıkaran kural ya da varsayım. */
  assumption?: string;
}

export interface DbTable {
  name: string;
  rows: string;
  purpose: string;
  columns: DbColumn[];
  /** Tabloya bağlı görünüm. */
  views?: string[];
  access: string;
}

export const DB_TABLES: DbTable[] = [
  {
    name: "il_iklim_yillik",
    rows: "81 il × 47 yıl (1980–2026) = 3.807 satır",
    purpose: "İl bazlı yıllık sıcaklık, kuraklık, sel ve rüzgar göstergeleri. Dört alt riskin (Aşırı Sıcak, Kuraklık, Sel, Rüzgar) gözlenen sapmasını besler.",
    views: ["il_iklim_seri (il başına dizi; uygulama bunu okur)"],
    access: "Herkes okur (RLS: yalnızca select), kimse yazamaz.",
    columns: [
      { name: "il", type: "text", meaning: "İl adı (81 il, Türkçe karakterli)", observed: "—", sourceIds: ["geoboundaries-tur"], assumption: "İl adları geoBoundaries ADM1 adlarına, 'Afyon' gibi eski adlar TÜİK adlarına eşlenmiştir." },
      { name: "yil", type: "smallint", meaning: "Takvim yılı", observed: "1980–2026", sourceIds: [] },
      { name: "sicaklik_c", type: "numeric(4,1)", meaning: "Yıllık ortalama 2 m sıcaklık (°C)", observed: "1980–2025 gerçek; 2026 tamamlanmamış yıldır", sourceIds: ["era5-temp-il", "era5"], assumption: "2026 kısmi yıl olduğundan skorda kullanılmaz; 'bugün' referansı 2021–2025 ortalamasıdır. 1980 öncesi ve 2027 sonrası tahmindir (küresel anomali çapası, senaryo ΔT)." },
      { name: "sicaklik_kismi_yil", type: "boolean", meaning: "Değer kısmi yıla mı ait", observed: "2026 = true", sourceIds: ["era5-temp-il"] },
      { name: "siddetli_kuraklik_ay", type: "smallint", meaning: "Yıl içindeki şiddetli kuraklık ayı sayısı (0–12, SPI-12 ≤ −1,5)", observed: "1982–2025 gerçek; 1981 ve 2026 kısmi", sourceIds: ["chirps-spi12-il"], assumption: "SPI-12 ilk 12 aydan sonra geçerli olduğundan 1980 boştur. 1982 öncesi ilin 1982–2011 normali, 2027 sonrası senaryo su stresi çarpanı kullanılır." },
      { name: "kuraklik_kismi_yil", type: "boolean", meaning: "Değer kısmi yıla mı ait", observed: "1981 ve 2026 = true", sourceIds: ["chirps-spi12-il"] },
      { name: "kayitli_sel_sayisi", type: "smallint", meaning: "Kayıtlı sel/taşkın olayı sayısı", observed: "1980–2020 kayıt; 2021–2026 boş", sourceIds: ["sel-kayit-il"], assumption: "Kayıt kapsamı zamanla genişlediğinden (ulusal toplam 1980'lerde ~3–20, 2009–2015'te ~90–230) sapma, o yılın kapsamına göre beklenen sayıya kıyaslanır. Kaynak kurum: DSİ (Devlet Su İşleri Genel Müdürlüğü); il serileri ekip tarafından işlendi." },
      { name: "ruzgar_ort_ms", type: "numeric(6,3)", meaning: "Yıllık ortalama 10 m rüzgar hızı (m/s)", observed: "1980–2026 (2026: 7 Aralık'a kadar)", sourceIds: ["ruzgar-il"], assumption: "1980 öncesi ilin 1980–1999 ortalaması, 2027 sonrası son 10 yılın ortalaması kullanılır; rüzgarda senaryo trendi yoktur." },
      { name: "ruzgar_tepe_ms", type: "numeric(6,2)", meaning: "Yıl içindeki en yüksek aylık maksimum 10 m rüzgar (m/s)", observed: "1980–2026", sourceIds: ["ruzgar-il"], assumption: "Karadeniz fön olaylarındaki uç değerler (ör. Trabzon Nisan 1997, 71,6 m/s) olduğu gibi tutulur; risk hesabı 25 m/s'de doyar." },
    ],
  },
  {
    name: "pm25_aylik",
    rows: "81 il × 12 ay × 14 yıl (2013–2026) = 13.608 satır",
    purpose: "İl bazlı aylık PM2.5. Hava Kirliliği riskini, PM2.5 harita katmanını ve Hava Kalitesi panelini besler.",
    views: ["pm25_il_seri (il başına 168 aylık dizi; uygulama bunu okur)"],
    access: "Herkes okur (RLS: yalnızca select), kimse yazamaz.",
    columns: [
      { name: "il", type: "text", meaning: "İl adı", observed: "—", sourceIds: ["geoboundaries-tur"] },
      { name: "yil", type: "smallint", meaning: "Takvim yılı", observed: "2013–2026", sourceIds: [] },
      { name: "ay", type: "smallint", meaning: "Ay (1–12)", observed: "—", sourceIds: [] },
      { name: "pm25_ugm3", type: "numeric(7,3)", meaning: "Aylık ortalama PM2.5 (µg/m³)", observed: "2013–2026", sourceIds: ["pm25-il", "who-aqg-2021"], assumption: "Risk ölçeği DSÖ 2021 rehberine bağlıdır (yıllık 5 µg/m³ → 0, 35 → 100); %75 yıllık ortalama, %25 kış tepe ayı. 2013 öncesi geri tahmin (2013 düzeyi × tarihsel oran, doğal arka plan 3 µg/m³ alt sınır), 2026 sonrası projeksiyon (son 3 yıl + il trendi, iklim cezası +%5/°C, Net Sıfır politika çarpanı 0,80). Kaynak kurum: WUSTL ACAG (Washington University in St. Louis, Atmospheric Composition Analysis Group); ürün sürümü dosyada yazmıyor, il aylık serileri ekip tarafından işlendi." },
    ],
  },
  {
    name: "il_sinirlari",
    rows: "81 satır",
    purpose: "İl sınırı poligonları (GeoJSON). Şu an yalnızca veritabanında durur; harita sınırları public/data/tr-provinces.json dosyasından yüklenir.",
    access: "Okuma politikası şemada tanımlıdır; uygulama bu tabloyu kullanmaz.",
    columns: [
      { name: "il", type: "text", meaning: "İl adı (birincil anahtar)", observed: "—", sourceIds: ["geoboundaries-tur"] },
      { name: "geometry", type: "jsonb", meaning: "İl poligonu (GeoJSON Polygon/MultiPolygon)", observed: "—", sourceIds: ["tr-geojson", "natural-earth"], assumption: "Düşük çözünürlüklü tr-geojson poligonları Natural Earth ülke sınırına kırpılmıştır; ayrıntılı sınırlar (geoBoundaries gbOpen, CC BY 4.0) uygulamada public/data/tr-provinces.json içindedir." },
    ],
  },
];

/** Tablo ve sütun yorumlarını (kaynak dahil) üreten SQL. supabase/06_kaynakca_yorumlari.sql bununla eşleşir. */
export function dbCommentsSql(titleOf: (id: string) => string): string {
  const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
  const out: string[] = [
    "-- SurHattı 2053 · tablo ve sütun yorumları (kaynakça).",
    "-- Bu dosya src/data/dbSources.ts'ten üretilir; elle değiştirmeyin. SQL Editor'de çalıştırın.",
    "",
  ];
  for (const t of DB_TABLES) {
    out.push(`comment on table public.${t.name} is ${q(`${t.purpose} ${t.rows}.`)};`);
    for (const c of t.columns) {
      const src = c.sourceIds.length ? ` Kaynak: ${c.sourceIds.map(titleOf).join("; ")}.` : "";
      const asm = c.assumption ? ` Varsayım: ${c.assumption}` : "";
      out.push(`comment on column public.${t.name}.${c.name} is ${q(`${c.meaning}.${c.observed === "—" ? "" : ` Gerçek veri: ${c.observed}.`}${src}${asm}`)};`);
    }
    out.push("");
  }
  return out.join("\n");
}
