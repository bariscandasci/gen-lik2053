/**
 * İl bazlı yıllık ortalama hava sıcaklığı (°C), 1980–2026, 81 il + Türkiye (81 il) ortalaması. Kaynak: ERA5 tabanlı
 * sicaklik_era5_81_il_1980_2026_genis.csv. Dizi indeksi = yıl - 1980.
 * UYARI: 2026 satırı tamamlanmamış yıl (tüm illerde önceki yıllardan ~4 °C düşük); motor 2026'yı yıllık değer olarak kullanmaz.
 * Diziler pakete gömülü değildir: src/lib/remoteData.ts Supabase'den ya da /data/iklim-yedek.json'dan doldurur.
 */
export const TEMP_FIRST_YEAR = 1980;
export const TEMP_LAST_YEAR_IN_FILE = 2026;
export const TEMP_NATIONAL: number[] = [];
export const TEMP_ANNUAL: Record<string, number[]> = {};
