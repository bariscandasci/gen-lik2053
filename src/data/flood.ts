/**
 * İl bazlı yıllık kayıtlı sel/taşkın olayı sayısı, 1980–2020, 81 il. Dizi indeksi = yıl - 1980.
 * Kaynak: sel_taskin_81_il_1980_2026_uzun.csv. Dosyada 2021–2026 satırları NA (kayıt yok), bu yüzden dosyadan alınmaz.
 * UYARI: Kayıt sayısı zamanla artar (1980–2000'lerde yıllık ulusal toplam ~3–60, 2009–2015'te ~90–230) ve 2016'dan sonra yeniden düşer; bu, kısmen raporlama/kayıt kapsamındaki değişimdir.
 * src/lib/flood.ts bunu `floodCoverage` ile düzeltir: sapma, kapsama göre beklenen sayıya kıyasla hesaplanır.
 * Diziler pakete gömülü değildir: src/lib/remoteData.ts doldurur.
 */
export const FLOOD_FIRST_YEAR = 1980;
export const FLOOD_LAST_YEAR = 2020;
export const FLOOD_RECORDS: Record<string, number[]> = {};
