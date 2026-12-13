import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { landslideCount, landslideCountToRisk } from "@/lib/landslide";
import {
  BASELINE_WEIGHT,
  BUDGET_MAX_M,
  BUDGET_MIN_M,
  LIVE_WEIGHT,
  RISK_KEYS,
  RISK_WEIGHTS,
  TODAY_YEAR,
  YEAR_MAX,
  YEAR_MIN,
  analyzePresetOffline,
  dataQuality,
  eraOf,
  greenAISavings,
  projectTrajectory,
  scoreBand,
  scoreForYear,
  withBudget,
} from "@/lib/climateEngine";

const analyses = PRESET_CITIES.map((c) => analyzePresetOffline(c));

describe("skor ağırlıkları", () => {
  it("7 riskin ağırlık toplamı 1'dir", () => {
    expect(RISK_KEYS).toHaveLength(7);
    expect(RISK_KEYS.reduce((s, k) => s + RISK_WEIGHTS[k], 0)).toBeCloseTo(1, 10);
  });
  it("iklim normali + canlı sinyal ağırlıkları 1'e tamamlanır", () => {
    expect(BASELINE_WEIGHT + LIVE_WEIGHT).toBeCloseTo(1, 10);
  });
});

describe("heyelan envanteri", () => {
  it("AFAD 2015 grafiğinde Trabzon 409, Van 32 olaydır", () => {
    expect(landslideCount("Trabzon")).toBe(409);
    expect(landslideCount("Rize")).toBe(356);
    expect(landslideCount("Van")).toBe(32);
    expect(landslideCount("Tokat")).toBe(70);
    expect(landslideCountToRisk(409)).toBeCloseTo(100, 5);
    expect(landslideCountToRisk(32)).toBeCloseTo(100 * Math.sqrt(32 / 409), 5);
  });
  it("Trabzon hazır şehrinde heyelan riski 100'dür", () => {
    const t = analyses.find((a) => a.id === "trabzon");
    expect(t?.scenarios["2026"].risks.landslide.value).toBe(100);
  });
});

describe("scoreBand", () => {
  it.each([
    [0, "red"],
    [44, "red"],
    [45, "orange"],
    [70, "orange"],
    [71, "green"],
    [100, "green"],
  ])("skor %i → %s", (score, tone) => {
    expect(scoreBand(score).tone).toBe(tone);
  });
});

describe("hazır şehir analizi (çevrimdışı)", () => {
  it("8 hazır şehir üretir", () => {
    expect(analyses.length).toBe(PRESET_CITIES.length);
    expect(analyses.length).toBeGreaterThanOrEqual(8);
  });

  it.each(analyses.map((a) => [a.id, a] as const))("%s: skor ve riskler 0–100 aralığında, katkılar formülle uyumlu", (_id, a) => {
    for (const key of ["2026", "2053-crisis", "2053-resilient"] as const) {
      const r = a.scenarios[key];
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      for (const k of RISK_KEYS) {
        expect(r.risks[k].value).toBeGreaterThanOrEqual(0);
        expect(r.risks[k].value).toBeLessThanOrEqual(100);
      }
      const expected = 100 - RISK_KEYS.reduce((s, k) => s + RISK_WEIGHTS[k] * r.risks[k].value, 0);
      expect(Math.abs(r.score - expected)).toBeLessThan(1.01);
    }
  });

  it.each(analyses.map((a) => [a.id, a] as const))("%s: 2053'te SurHattı planı önlem yoktan iyi, kriz bugünden kötü", (_id, a) => {
    expect(a.scenarios["2053-resilient"].score).toBeGreaterThan(a.scenarios["2053-crisis"].score);
    expect(a.scenarios["2053-crisis"].score).toBeLessThan(a.scenarios["2026"].score);
  });
});

describe("scoreForYear", () => {
  const a = analyses[0];
  it("bugün hazır 2026 senaryosuyla aynı skoru verir", () => {
    expect(scoreForYear(a, TODAY_YEAR, "crisis").score).toBe(a.scenarios["2026"].score);
  });
  it("geçmiş yıllarda iki yol aynı sonucu verir (plan yalnızca gelecek içindir)", () => {
    expect(scoreForYear(a, 1990, "crisis").score).toBe(scoreForYear(a, 1990, "resilient").score);
  });
  it("tüm yıl aralığında sonlu ve 0–100 arasıdır", () => {
    for (let y = YEAR_MIN; y <= YEAR_MAX; y += 17) {
      for (const path of ["crisis", "resilient"] as const) {
        const s = scoreForYear(a, y, path).score;
        expect(Number.isFinite(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
      }
    }
  });
  it("kriz yolunda 2026 → 2053 skor düşer", () => {
    expect(scoreForYear(a, YEAR_MAX, "crisis").score).toBeLessThan(scoreForYear(a, TODAY_YEAR, "crisis").score);
  });
});

describe("projectTrajectory", () => {
  it("2026'dan 2053'e 3 yıllık adımlarla ilerler", () => {
    const p = projectTrajectory(analyses[0]);
    expect(p[0].year).toBe(TODAY_YEAR);
    expect(p[p.length - 1].year).toBeLessThanOrEqual(YEAR_MAX);
    expect(p.length).toBeGreaterThan(5);
    for (let i = 1; i < p.length; i++) expect(p[i].year - p[i - 1].year).toBe(3);
  });
});

describe("withBudget", () => {
  const a = analyses[0];
  it("bütçeyi uygular ve aynı bütçede aynı nesneyi döndürür", () => {
    const b = withBudget(a, 90);
    expect(b.finance.budgetM).toBe(90);
    expect(withBudget(b, 90)).toBe(b);
  });
  it("heyelanı olmayan eski önbellek kaydını yeniden hesaplar", () => {
    const stale = structuredClone(a);
    for (const scenario of Object.values(stale.scenarios)) {
      const { landslide: _risk, quake: _quake, ...risks } = scenario.risks;
      const { landslide: _contrib, quake: _quakeContrib, ...contributions } = scenario.contributions;
      scenario.risks = risks as typeof scenario.risks;
      scenario.contributions = contributions as typeof scenario.contributions;
    }
    const next = withBudget(stale, stale.finance.budgetM);
    expect(next).not.toBe(stale);
    expect(next.scenarios["2026"].risks.landslide.value).toBeGreaterThanOrEqual(0);
    expect(next.scenarios["2053-crisis"].contributions.landslide).toEqual(expect.any(Number));
  });
  it("bütçe sınırları tutarlıdır", () => {
    expect(BUDGET_MIN_M).toBeLessThan(BUDGET_MAX_M);
  });
});

describe("zaman etiketleri", () => {
  it("eraOf ve dataQuality yıl aralıklarına göre değişir", () => {
    expect(eraOf(1500)).toBe("Küçük Buzul Çağı");
    expect(eraOf(TODAY_YEAR)).toBe("Bugün");
    expect(eraOf(YEAR_MAX)).toBe("Gelecek tahmini");
    expect(dataQuality(1600).tone).toBe("past");
    expect(dataQuality(TODAY_YEAR).tone).toBe("now");
    expect(dataQuality(YEAR_MAX).tone).toBe("future");
  });
});

describe("greenAISavings", () => {
  it("analiz sayısıyla orantılı artar; 0 analizde 0'dır", () => {
    const zero = greenAISavings(0);
    const ten = greenAISavings(10);
    expect(zero.energySavedWh).toBe(0);
    expect(ten.energySavedWh).toBeGreaterThan(0);
    expect(greenAISavings(20).energySavedWh).toBeCloseTo(ten.energySavedWh * 2, 6);
  });
});
