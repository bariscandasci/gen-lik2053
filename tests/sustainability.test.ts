import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { SUSTAINABILITY, actionWater } from "@/data/sustainability";
import { analyzePresetOffline } from "@/lib/climateEngine";
import { estimateCosts, workBreakdown } from "@/lib/costModel";
import { planChecks } from "@/lib/planChecks";

const analyses = PRESET_CITIES.map((c) => analyzePresetOffline(c));

describe("sürdürülebilirlik verisi", () => {
  it("tüm preset plan eylemleri için değerlendirme vardır", () => {
    for (const a of analyses) for (const ac of a.plan.actions) expect(SUSTAINABILITY[ac.id], `${a.id}:${ac.id}`).toBeDefined();
  });
  it("su dengesi: depo satırları m³ olarak toplanır, ağaç sulaması aralık verir", () => {
    const w = actionWater([
      { name: "Yağmur suyu deposu", unit: "m³", quantity: 1000 },
      { name: "Koridor ağaçlandırması", unit: "ağaç", quantity: 1000 },
    ]);
    expect(w.storageM3).toBe(1000);
    expect(w.irrigHighM3).toBeGreaterThan(w.irrigLowM3);
    expect(w.irrigLowM3).toBeGreaterThan(0);
  });
  it("hiç ağaç/depo yoksa su dengesi sıfırdır", () => {
    expect(actionWater([{ name: "Ölçüm istasyonu", unit: "istasyon", quantity: 10 }])).toEqual({ storageM3: 0, irrigLowM3: 0, irrigHighM3: 0 });
  });
});

describe("plan tutarlılık kontrolü", () => {
  it("her şehir için en az bir madde döner ve başlıklar benzersizdir", () => {
    for (const a of analyses) {
      const checks = planChecks(a, estimateCosts(a));
      expect(checks.length).toBeGreaterThan(0);
      expect(new Set(checks.map((c) => c.title)).size).toBe(checks.length);
    }
  });
  it("yüksek kuraklıkta suyu depolayan eylem yoksa sulama çelişkisi uyarılır", () => {
    const a = structuredClone(analyses[0]);
    a.scenarios["2053-crisis"].risks.drought.value = 90;
    a.plan.actions = a.plan.actions.map((x, i) => ({ ...x, id: i === 0 ? "cool-corridors" : "early-warning", amountM: 5, targetRisks: x.targetRisks }));
    const checks = planChecks(a, null);
    expect(checks.some((c) => c.title === "Sulama suyu çelişkisi")).toBe(true);
  });
  it("aynı durumda su depolayan eylem varsa çelişki karşılanmış görünür", () => {
    const a = structuredClone(analyses[0]);
    a.scenarios["2053-crisis"].risks.drought.value = 90;
    a.plan.actions = a.plan.actions.map((x, i) => ({ ...x, id: i === 0 ? "cool-corridors" : i === 1 ? "digital-cistern" : "early-warning", amountM: 5 }));
    const checks = planChecks(a, null);
    expect(checks.some((c) => c.title === "Sulama suyu dengelendi")).toBe(true);
    expect(checks.some((c) => c.title === "Sulama suyu çelişkisi")).toBe(false);
  });
  it("workBreakdown satırları actionWater ile uyumludur", () => {
    const b = workBreakdown("flood-harvest", 10, 1, "yuksek");
    expect(b).not.toBeNull();
    expect(actionWater(b!.lines).storageM3).toBeGreaterThan(0);
  });
});
