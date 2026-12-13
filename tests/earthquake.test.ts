import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { PROVINCE_NAMES } from "@/data/provinces";
import { QUAKE_MEDIAN_RISK, QUAKE_META, QUAKE_STATS, quakeBand, quakeFor } from "@/data/earthquake";
import { RISK_KEYS, RISK_META, RISK_WEIGHTS, analyzePresetOffline } from "@/lib/climateEngine";
import { hazardClass } from "@/lib/hazard";
import { riskFromPga } from "@/data/earthquake";

describe("deprem verisi (AFAD tehlike haritası PGA + katalog)", () => {
  it("81 ilin tamamı için tutarlı alanlar içerir", () => {
    expect(Object.keys(QUAKE_STATS).sort()).toEqual([...PROVINCE_NAMES].sort());
    for (const q of Object.values(QUAKE_STATS)) {
      expect(Number.isInteger(q.depremRiski)).toBe(true);
      expect(q.depremRiski).toBeGreaterThanOrEqual(0);
      expect(q.depremRiski).toBeLessThanOrEqual(100);
      expect(q.pgaBaskin).toBeGreaterThanOrEqual(0);
      expect(q.pgaMax).toBeGreaterThanOrEqual(q.pgaBaskin);
      expect(q.pgaMax).toBeLessThanOrEqual(0.6);
      expect(q.depremRiski).toBe(riskFromPga(q.pgaBaskin, q.pgaMax));
      expect(q.m4).toBeGreaterThanOrEqual(q.m5);
      expect(q.toplam).toBeGreaterThanOrEqual(q.m4);
    }
  });

  it("katalog özeti ham kayıtların büyük çoğunluğunu illere eşler", () => {
    expect(QUAKE_META.katalogKayit).toBeGreaterThan(500_000);
    expect(QUAKE_META.ileEslesenKayit / QUAKE_META.katalogKayit).toBeGreaterThan(0.95);
    expect(QUAKE_META.pga.baskinAgirlik + QUAKE_META.pga.maxAgirlik).toBeCloseTo(1, 10);
  });

  it("yüksek PGA bölgesindeki iller iç kesimlerden daha yüksek risklidir", () => {
    const risk = (p: string) => quakeFor(p)!.depremRiski;
    for (const hot of ["Bingöl", "Muş", "Düzce", "Sakarya", "Kocaeli"]) expect(risk(hot)).toBeGreaterThanOrEqual(75);
    for (const calm of ["Nevşehir", "Aksaray", "Karaman", "Mardin"]) expect(risk(calm)).toBeLessThan(20);
    expect(risk("Bingöl")).toBeGreaterThan(risk("Kayseri"));
  });

  it("risk, PGA ile tekdüze artar; 0,4 g ve üzeri ≥ 82, 0,2 g altı < 40", () => {
    expect(riskFromPga(0.5, 0.5)).toBe(98);
    expect(riskFromPga(0.4, 0.4)).toBe(82);
    expect(riskFromPga(0.2, 0.2)).toBe(40);
    expect(riskFromPga(0.05, 0.05)).toBeLessThan(24);
    let prev = -1;
    for (let g = 0; g <= 0.6; g += 0.02) {
      const r = riskFromPga(g, g);
      expect(r).toBeGreaterThanOrEqual(prev);
      prev = r;
    }
  });

  it("bilinmeyen il için ortanca değer kullanılır, bantlar sıralıdır", () => {
    expect(quakeFor(null)).toBeNull();
    expect(quakeFor("Atlantis")).toBeNull();
    expect(QUAKE_MEDIAN_RISK).toBeGreaterThan(30);
    expect(quakeBand(90).label).toBe("Çok yüksek");
    expect(quakeBand(10).label).toBe("Düşük");
  });
});

describe("deprem riski skor motorunda", () => {
  it("risk anahtarı, meta ve ağırlık tanımlıdır; renk #DC2626", () => {
    expect(RISK_KEYS).toContain("quake");
    expect(RISK_META.quake.color).toBe("#DC2626");
    expect(RISK_WEIGHTS.quake).toBeGreaterThan(0);
  });

  it("il analizinde depremRiski değeri senaryodan bağımsızdır ve ile göre değişir", () => {
    const by = (id: string) => analyzePresetOffline(PRESET_CITIES.find((c) => c.id === id)!);
    const ist = by("istanbul");
    const q = ist.scenarios["2026"].risks.quake.value;
    expect(q).toBeGreaterThan(0);
    expect(ist.scenarios["2053-crisis"].risks.quake.value).toBeCloseTo(q, 0);
    expect(ist.scenarios["2053-resilient"].risks.quake.value).toBeCloseTo(q, 0);
  });
});

describe("PGA bölge sınıfları", () => {
  it("AFAD sınıflarına göre adlandırır", () => {
    expect(hazardClass(0.45)).toBe("Çok yüksek tehlike");
    expect(hazardClass(0.35)).toBe("Yüksek tehlike");
    expect(hazardClass(0.25)).toBe("Orta tehlike");
    expect(hazardClass(0.15)).toBe("Düşük-orta tehlike");
    expect(hazardClass(0.05)).toBe("Çok düşük tehlike");
  });
});
