import { LANDSLIDE_COUNTS, LANDSLIDE_NATIONAL_MEDIAN } from "@/data/landslide";

/** Grafikteki en yüksek il (Trabzon). Bu sayı 100 puandır. */
export const LANDSLIDE_CAP = 409;

export function landslideCount(province: string | null): number {
  if (province && Object.prototype.hasOwnProperty.call(LANDSLIDE_COUNTS, province)) return LANDSLIDE_COUNTS[province];
  return LANDSLIDE_NATIONAL_MEDIAN;
}

/**
 * Olay sayısından 0–100 risk. Karekök ölçeği: 409 → 100, 100 → 49, 0 → 0.
 * Doğrusal ölçek Karadeniz dışındaki illeri sıfıra yapıştırırdı.
 */
export function landslideCountToRisk(count: number): number {
  if (count <= 0) return 0;
  return Math.min(100, 100 * Math.sqrt(count / LANDSLIDE_CAP));
}
