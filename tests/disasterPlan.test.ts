import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { analyzePresetOffline } from "@/lib/climateEngine";
import { buildDisasterPlan, RISK_QUIET } from "@/lib/disasterPlan";

const analyses = PRESET_CITIES.map((c) => analyzePresetOffline(c));

describe("afet savunma planı", () => {
  it("her hazır şehir için bütçe payları toplamı 1, en çok 3 + hazırlık kartı, gerekçe dolu", () => {
    for (const a of analyses) {
      const p = buildDisasterPlan(a);
      if (p.actions.length === 0) continue;
      expect(p.actions.length, a.id).toBeLessThanOrEqual(4);
      expect(p.actions.reduce((s, x) => s + x.share, 0), a.id).toBeCloseTo(1, 6);
      expect(p.actions.at(-1)!.id).toBe("disaster-readiness");
      for (const x of p.actions) {
        expect(x.reason).not.toMatch(/NaN|undefined/);
        expect(x.description).not.toMatch(/NaN|undefined/);
        expect(x.sources.length).toBeGreaterThan(0);
      }
    }
  });
  it("eşik altında kart açılmaz; deprem eşiğin üstündeyse güçlendirme kartı vardır", () => {
    for (const a of analyses) {
      const p = buildDisasterPlan(a);
      if (p.quake >= RISK_QUIET) expect(p.actions.some((x) => x.id === "quake-retrofit"), a.id).toBe(true);
      if (p.quake < RISK_QUIET && p.landslide < RISK_QUIET) expect(p.actions).toHaveLength(0);
      if (p.landslide < RISK_QUIET) expect(p.actions.some((x) => x.id === "slope-stability")).toBe(false);
    }
  });
});

describe("afet planı seçimi", () => {
  it("eşikteki heyelan üç deprem kartı yüzünden dışarıda kalmaz", () => {
    const a = analyses.find((x) => x.id === "ankara")!;
    const b = structuredClone(a);
    b.scenarios["2053-crisis"].risks.landslide.value = 40;
    const p = buildDisasterPlan(b);
    expect(p.actions.some((x) => x.id === "slope-stability")).toBe(true);
    expect(p.actions.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 6);
  });
});
