/**
 * İl bazlı yıllık 10 m rüzgar hızı (m/s), 1980–2026, 81 il. Dizi indeksi = yıl - 1980.
 * WIND_MEAN: 12 aylık ortalama rüzgar hızının yıllık ortalaması. WIND_PEAK: yıl içindeki en yüksek aylık maksimum rüzgar hızı.
 * Kaynak: ERA5 (ECMWF / Copernicus), ruzgar_il_aylik_uzun.csv (ws10_mean_ms, ws10_max_ms). 2026 verisi 7 Aralık'a kadardır.
 * Uç değerler (ör. Trabzon 1997-04: 71,6 m/s) olduğu gibi korunur; risk hesabı üst sınırla doyar.
 * Diziler pakete gömülü değildir: src/lib/remoteData.ts doldurur.
 */
export const WIND_FIRST_YEAR = 1980;
export const WIND_LAST_YEAR = 2026;
export const WIND_MEAN: Record<string, number[]> = {};
export const WIND_PEAK: Record<string, number[]> = {};
