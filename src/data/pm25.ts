/**
 * İl bazlı aylık PM2.5 (µg/m³), 2013–2026, 81 il × 12 ay. Kaynak: pm25_il_aylik_uzun.csv.
 * Dizi indeksi = (yıl - 2013) * 12 + (ay - 1). Diziler pakete gömülü değildir: src/lib/remoteData.ts doldurur.
 */
export const PM25_FIRST_YEAR = 2013;
export const PM25_LAST_YEAR = 2026;
export const PM25_MONTHLY: Record<string, number[]> = {};
