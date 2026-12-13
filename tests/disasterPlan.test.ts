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

import { DISASTER_RECIPES, disasterWorkBreakdown } from "@/data/disasterCosts";
import { SUSTAINABILITY } from "@/data/sustainability";
import { disasterScore, historicQuakes } from "@/lib/disasterPlan";

describe("afet planı: maliyet, puan, tarihçe", () => {
  it("her tarifin payları 1'e eşittir ve keşif dökümü fona eşittir", () => {
    for (const [id, r] of Object.entries(DISASTER_RECIPES)) {
      expect(r.parts.reduce((s, p) => s + p.share, 0), id).toBeCloseTo(1, 6);
      if (r.byBand?.orta) expect(r.byBand.orta.parts.reduce((s, p) => s + p.share, 0), id + ":orta").toBeCloseTo(1, 6);
      const bill = disasterWorkBreakdown(id, 12.5, 0.6, "yuksek")!;
      expect(bill.lines.reduce((s, l) => s + l.amountM, 0), id).toBeCloseTo(12.5, 6);
      expect(SUSTAINABILITY[id], id).toBeDefined();
    }
  });
  it("tutarlar bütçeye eşit, puan düşmez, her satırın dayanağı etiketli", () => {
    for (const a of analyses) {
      const p = buildDisasterPlan(a, 60);
      if (p.actions.length === 0) continue;
      expect(p.actions.reduce((s, x) => s + x.amountM, 0), a.id).toBeCloseTo(60, 1);
      expect(p.scoreAfter, a.id).toBeGreaterThanOrEqual(p.scoreBefore);
      expect(p.scoreBefore).toBe(Math.round(disasterScore(p.quake, p.landslide)));
      for (const x of p.actions) {
        expect(x.scoreGain).toBeGreaterThanOrEqual(0);
        const bill = disasterWorkBreakdown(x.id, x.amountM, a.costIndex, x.intensity)!;
        for (const l of bill.lines) expect(["kaynak", "turetme", "varsayim"]).toContain(l.basis);
      }
    }
  });
  it("daha büyük bütçe daha çok puan getirir; tarihsel deprem kayıtları il adıyla okunur", () => {
    const a = analyses.find((x) => x.id === "izmir")!;
    expect(buildDisasterPlan(a, 150).scoreAfter).toBeGreaterThanOrEqual(buildDisasterPlan(a, 10).scoreAfter);
    expect(historicQuakes("İzmir").length).toBeGreaterThan(0);
    expect(historicQuakes(null)).toEqual([]);
  });
});
