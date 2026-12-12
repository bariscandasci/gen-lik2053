/**
 * İl bazlı yıllık şiddetli kuraklık ayı sayısı (CHIRPS yağışından SPI-12), 1982–2025, 81 il. Dizi indeksi = yıl - 1982.
 * Kaynak: kuraklik_chirps_spi12_81_il_1980_2026_uzun.csv. SPI-12 ilk 12 aydan sonra geçerli olduğundan
 * 1980 (veri yok), 1981 (1 ay) ve 2026 (6 ay) kısmi yıl sayılır ve dosyadan alınmaz.
 * Diziler pakete gömülü değildir: src/lib/remoteData.ts doldurur.
 */
export const DROUGHT_FIRST_YEAR = 1982;
export const DROUGHT_LAST_YEAR = 2025;
export const DROUGHT_MONTHS: Record<string, number[]> = {};
