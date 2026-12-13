import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { PROVINCE_NAMES } from "@/data/provinces";
import { QUAKE_MEDIAN_RISK, QUAKE_META, QUAKE_STATS, quakeBand, quakeFor } from "@/data/earthquake";
import { RISK_KEYS, RISK_META, RISK_WEIGHTS, analyzePresetOffline } from "@/lib/climateEngine";
import { slipTypeTr } from "@/lib/faults";

describe("deprem verisi (AFAD + MTA/TUCBS)", () => {
  it("81 ilin tamamı için tutarlı alanlar içerir", () => {
    expect(Object.keys(QUAKE_STATS).sort()).toEqual([...PROVINCE_NAMES].sort());
    for (const q of Object.values(QUAKE_STATS)) {
      expect(Number.isInteger(q.depremRiski)).toBe(true);
      expect(q.depremRiski).toBeGreaterThanOrEqual(0);
      expect(q.depremRiski).toBeLessThanOrEqual(100);
      expect(q.enYakinFayKm).toBeGreaterThanOrEqual(0);
      expect(q.m4).toBeGreaterThanOrEqual(q.m5);
      expect(q.toplam).toBeGreaterThanOrEqual(q.m4);
    }
  });

  it("katalog özeti ham kayıtların büyük çoğunluğunu illere eşler", () => {
    expect(QUAKE_META.katalogKayit).toBeGreaterThan(500_000);
    expect(QUAKE_META.ileEslesenKayit / QUAKE_META.katalogKayit).toBeGreaterThan(0.95);
    expect(QUAKE_META.agirlik.fay + QUAKE_META.agirlik.katalog).toBeCloseTo(1, 10);
  });

  it("fay hattı üzerindeki iller iç kesimlerden daha yüksek risklidir", () => {
    const risk = (p: string) => quakeFor(p)!.depremRiski;
    for (const hot of ["Erzincan", "Bingöl", "Kahramanmaraş", "Düzce"]) expect(risk(hot)).toBeGreaterThanOrEqual(80);
    for (const calm of ["Zonguldak", "Bartın", "Trabzon"]) expect(risk(calm)).toBeLessThan(40);
    expect(risk("Erzincan")).toBeGreaterThan(risk("Kayseri"));
  });

  it("risk bantları: ana fay kuşağı 82–98, sakin iller 12–38", () => {
    const risk = (p: string) => quakeFor(p)!.depremRiski;
    for (const hot of ["Hatay", "Kahramanmaraş", "Erzincan", "Bingöl", "Kocaeli", "Düzce", "Sakarya", "İzmir", "Malatya", "Elazığ", "Adıyaman", "Balıkesir", "Manisa", "Denizli", "Van", "Bolu"]) {
      expect(risk(hot)).toBeGreaterThanOrEqual(82);
      expect(risk(hot)).toBeLessThanOrEqual(98);
    }
    for (const calm of ["Konya", "Karaman", "Aksaray", "Sinop", "Artvin", "Giresun", "Trabzon", "Rize", "Mardin", "Şanlıurfa"]) {
      expect(risk(calm)).toBeGreaterThanOrEqual(12);
      expect(risk(calm)).toBeLessThanOrEqual(38);
    }
    expect(risk("İstanbul")).toBeGreaterThan(risk("Karabük"));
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

describe("fay çizgisi yardımcıları", () => {
  it("kayma türlerini Türkçeye çevirir", () => {
    expect(slipTypeTr("Dextral")).toBe("Sağ yanal doğrultu atımlı");
    expect(slipTypeTr("Sinistral-Normal")).toContain("Sol yanal");
    expect(slipTypeTr(undefined)).toBe("Diri fay");
  });
});
