import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { carbonPriorities } from "@/lib/carbonPriorities";
import { analyzePresetOffline } from "@/lib/climateEngine";

describe("karbon öncelik listesi", () => {
  it("her hazır şehir için en az atık maddesi ve gerekçeli liste üretir", () => {
    for (const c of PRESET_CITIES) {
      const a = analyzePresetOffline(c);
      const l = carbonPriorities(a.reference.air?.province, a.id);
      expect(l.length, a.id).toBeGreaterThan(0);
      for (const p of l) { expect(p.why.length).toBeGreaterThan(10); expect(p.why).not.toMatch(/NaN|undefined/); }
    }
  });
  it("Karabük'te sanayi ilk sıradadır, bilinmeyen ilde liste boştur", () => {
    const k = analyzePresetOffline(PRESET_CITIES.find((c) => c.id === "karabuk")!);
    expect(carbonPriorities(k.reference.air?.province, "karabuk")[0].id).toBe("industry");
    expect(carbonPriorities(null)).toEqual([]);
  });
});
