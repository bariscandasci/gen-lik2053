import { describe, expect, it } from "vitest";
import { PM25_PROVINCES } from "@/lib/pm25";
import { PROVINCE_LAYERS, buildProvinceAnalyses, estimateAllProvinces, isProvinceLayer, layerBand, provinceScoresFor } from "@/lib/provinceScores";

describe("il katmanları", () => {
  it("katman anahtarları doğrulanır", () => {
    for (const l of PROVINCE_LAYERS) expect(isProvinceLayer(l.key)).toBe(true);
    expect(isProvinceLayer("coastal")).toBe(false);
    expect(isProvinceLayer(null)).toBe(false);
  });
  it("skor katmanında yüksek skor yeşil, risk katmanında yüksek değer kırmızıdır", () => {
    expect(layerBand("score", 90).label).toBe("Sur Sağlam");
    expect(layerBand("heat", 90).label).toBe("Yüksek risk");
    expect(layerBand("heat", 10).label).toBe("Düşük risk");
  });
});

describe("81 il tahmini (çevrimdışı)", () => {
  const inputs = estimateAllProvinces();
  const analyses = buildProvinceAnalyses(inputs);
  it("her il için girdi ve analiz üretir", () => {
    expect(Object.keys(inputs)).toHaveLength(81);
    expect(Object.keys(analyses).sort()).toEqual([...PM25_PROVINCES].sort());
  });
  it("tüm katman ve yıllarda 0–100 aralığında değer verir", () => {
    for (const layer of ["score", "heat", "flood", "drought", "wind", "air"] as const) {
      for (const year of [1990, 2026, 2053]) {
        const out = provinceScoresFor(analyses, year, "crisis", {}, layer);
        expect(Object.keys(out)).toHaveLength(81);
        for (const v of Object.values(out)) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
    }
  });
});
