import { TEMP_ANNUAL, TEMP_FIRST_YEAR, TEMP_NATIONAL } from "@/data/temperature";

export { TEMP_FIRST_YEAR };

/**
 * Yıllık ortalama sıcaklıkta kullanılan son TAM yıl. Dosyadaki 2026 satırı tamamlanmamış yıldır
 * (81 ilin tamamında önceki yıllardan ~4 °C düşük), bu yüzden yıllık değer olarak kullanılmaz.
 */
export const TEMP_LAST_YEAR = 2025;
/** "Bugün" referansı: son 5 tam yılın ortalaması (2021–2025). 2026 senaryosunda ısınma sapması bu düzeye göredir. */
export const TEMP_BASE_FROM = 2021;

export const isTempYear = (y: number) => Number.isInteger(y) && y >= TEMP_FIRST_YEAR && y <= TEMP_LAST_YEAR;

const seriesFor = (province: string | null): number[] => (province && TEMP_ANNUAL[province] ? TEMP_ANNUAL[province] : TEMP_NATIONAL);

/** 1980–2025 yıllık ortalama sıcaklık (°C); yıl aralığın dışındaysa undefined. */
export function tempValue(province: string | null, year: number): number | undefined {
  return isTempYear(year) ? seriesFor(province)[year - TEMP_FIRST_YEAR] : undefined;
}

/** İlin "bugün" düzeyi: 2021–2025 ortalaması (°C). */
export function tempBase(province: string | null): number {
  const s = seriesFor(province);
  const part = s.slice(TEMP_BASE_FROM - TEMP_FIRST_YEAR, TEMP_LAST_YEAR - TEMP_FIRST_YEAR + 1);
  return part.reduce((a, b) => a + b, 0) / part.length;
}

/** Gözlenen sapma: yıl − bugün düzeyi (°C). Yalnızca 1980–2025. */
export function observedDt(province: string | null, year: number): number | undefined {
  const v = tempValue(province, year);
  return v === undefined ? undefined : v - tempBase(province);
}

/** 1980–1989 on yıllık ortalama sapma (geri tahmini 1980 sürekliliğine bağlamak için). */
export function earlyDecadeDt(province: string | null): number {
  const s = seriesFor(province).slice(0, 10);
  return s.reduce((a, b) => a + b, 0) / s.length - tempBase(province);
}
