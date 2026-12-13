import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { PROVINCE_PROFILES, PROFILE_META } from "@/data/provinceProfile";
import { TR_PLACES } from "@/data/trPlaces";
import { TODAY_YEAR, analyzePresetOffline, chooseIdeas } from "@/lib/climateEngine";
import { estimateCosts } from "@/lib/costModel";
import { buildProvinceAnalyses, estimateAllProvinces } from "@/lib/provinceScores";
import { estimateWind } from "@/lib/wind";
import { SEAS_OF, WIND_TURBINE_MIN_10M, factsFor, profileFor } from "@/lib/planProfile";

const PROVINCES = TR_PLACES.filter((p) => p.kind === "province").map((p) => p.name);
const analyses = buildProvinceAnalyses(estimateAllProvinces());
const HERITAGE = /Yerebatan|Binbirdirek|Galata|Beyaz[ıi]t|Bozdoğan|Haliç/;

describe("il profili verisi", () => {
  it("81 ilin tamamı için profil var", () => {
    expect(PROVINCES).toHaveLength(81);
    for (const name of PROVINCES) expect(profileFor(name), name).toBeTruthy();
    expect(Object.keys(PROVINCE_PROFILES)).toHaveLength(81);
    expect(PROFILE_META).toBeTruthy();
  });
  it("sektör payları %100'e tamamlanır, nüfus ve alan pozitif", () => {
    for (const name of PROVINCES) {
      const p = profileFor(name)!;
      const sum = p.gva.agri + p.gva.industry + p.gva.services;
      expect(Math.abs(sum - 100), name).toBeLessThan(1.5);
      expect(p.population, name).toBeGreaterThan(50_000);
      expect(p.areaKm2, name).toBeGreaterThan(300);
      expect(p.terrain.max, name).toBeGreaterThan(p.terrain.mean - 1);
    }
  });
  it("deniz tanımı yalnızca kıyı illerinde var ve 28 kıyı ili listelenir", () => {
    const coastal = PROVINCES.filter((n) => (profileFor(n)?.coastKm ?? 0) > 0);
    expect(coastal).toHaveLength(28);
    expect(Object.keys(SEAS_OF).sort()).toEqual([...coastal].sort());
  });
  it("öne çıkan iller beklenen özelliklere sahip", () => {
    const f = (n: string) => factsFor(n, 3.4)!;
    expect(f("İstanbul").dense && f("İstanbul").port && f("İstanbul").coastal).toBe(true);
    expect(f("Kocaeli").industrial && f("Kocaeli").port).toBe(true);
    expect(f("Ankara").coastal).toBe(false);
    expect(f("Ağrı").highland).toBe(true);
    expect(f("Konya").agrarian).toBe(true);
  });
  it("türbin eşiği yalnızca rüzgar ortalamasına bağlıdır", () => {
    expect(factsFor("İzmir", WIND_TURBINE_MIN_10M + 0.1)!.turbineSuitable).toBe(true);
    expect(factsFor("İzmir", WIND_TURBINE_MIN_10M - 0.1)!.turbineSuitable).toBe(false);
  });
});

describe("konuma duyarlı savunma planı: 81 il tutarlılığı", () => {
  const rows = PROVINCES.map((n) => ({ n, a: analyses[n], f: factsFor(n, estimateWind(n, TODAY_YEAR).mean) }));

  it("her il için plan vardır ve en çok 4 kart içerir", () => {
    for (const { n, a } of rows) {
      expect(a, n).toBeTruthy();
      expect(a.plan.actions.length, n).toBeGreaterThan(0);
      expect(a.plan.actions.length, n).toBeLessThanOrEqual(4);
    }
  });
  it("kural ihlali yoktur", () => {
    for (const { n, a } of rows) {
      const ids = new Set(a.plan.actions.map((x) => x.id));
      const f = factsFor(n, estimateWind(n, TODAY_YEAR).mean);
      expect(f, n).toBeTruthy();
      if (ids.has("clean-air-ring")) expect(f!.industrial, `${n} baca filtresi`).toBe(true);
      if (ids.has("clean-heating")) expect(f!.industrial, `${n} ısınma`).toBe(false);
      if (ids.has("farm-irrigation")) expect(f!.agrarian, `${n} damla sulama`).toBe(true);
      if (ids.has("digital-cistern")) expect(f!.agrarian, `${n} sarnıç`).toBe(false);
      if (ids.has("flood-plain")) expect(f!.dense, `${n} dere yatağı`).toBe(false);
      if (ids.has("sponge-city")) expect(f!.dense, `${n} sünger şehir`).toBe(true);
      if (ids.has("port-shield")) expect(f!.port, `${n} liman`).toBe(true);
      if (ids.has("wind-shield")) expect(f!.turbineSuitable, `${n} türbin`).toBe(true);
      expect(ids.has("clean-air-ring") && ids.has("clean-heating"), n).toBe(false);
      expect(ids.has("wind-shield") && ids.has("wind-screen"), n).toBe(false);
    }
  });
  it("kıyıya özgü eylemler iç illerde çıkmaz", () => {
    for (const { n, a } of rows) {
      const coastal = (profileFor(n)?.coastKm ?? 0) > 0;
      if (coastal) continue;
      for (const act of a.plan.actions) {
        expect(act.id, n).not.toBe("port-shield");
        expect(`${act.title} ${act.description}`, n).not.toMatch(/\bkıyı\b|deniz seviyesi|rıhtım/i);
      }
    }
  });
  it("İstanbul'a özgü tarihî atıflar yalnızca İstanbul'da çıkar", () => {
    for (const { n, a } of rows) {
      if (n === "İstanbul") continue;
      for (const act of a.plan.actions) expect(`${act.title} ${act.historicInspiration} ${act.description}`, `${n}/${act.id}`).not.toMatch(HERITAGE);
    }
  });
  it("tüm illere aynı plan verilmez", () => {
    const sigs = new Set(rows.map(({ a }) => a.plan.actions.map((x) => x.id).sort().join("+")));
    expect(sigs.size).toBeGreaterThanOrEqual(5);
  });
  it("yeni varyantların hepsi en az bir ilde kullanılır (kural gerçekten çalışıyor)", () => {
    const used = new Set(rows.flatMap(({ a }) => a.plan.actions.map((x) => x.id)));
    for (const id of ["clean-heating", "flood-plain", "wind-screen", "port-shield", "clean-air-ring", "sponge-city", "cool-corridors"]) expect(used.has(id), id).toBe(true);
  });
  it("her eylem için maliyet satırı üretilir", () => {
    for (const { n, a } of rows) {
      const est = estimateCosts(a);
      expect(est.lines.length, n).toBe(a.plan.actions.filter((x) => x.amountM > 0).length);
    }
  });
});

describe("hazır şehirler", () => {
  it("hazır şehir planları da kurallara uyar", () => {
    for (const c of PRESET_CITIES) {
      const a = analyzePresetOffline(c);
      const ids = a.plan.actions.map((x) => x.id);
      expect(ids.length, c.id).toBeGreaterThan(0);
      if (a.reference.air?.province !== "İstanbul") {
        for (const act of a.plan.actions) expect(`${act.title} ${act.historicInspiration}`, c.id).not.toMatch(/Yerebatan|Binbirdirek|Bozdoğan|Haliç/);
      }
    }
  });
});

describe("eylem seçimi: yapay risk değerleriyle kural doğrulaması", () => {
  const high = { heat: 10, flood: 10, drought: 70, wind: 10, air: 10, landslide: 10 };
  const ids = (province: string, values: typeof high, wind = 3) => chooseIdeas({ ...values, quake: 10 }, factsFor(province, wind)).map((c) => c.id);

  it("kuraklıkta tarım ilinde damla sulama, tarım dışı ilde sarnıç", () => {
    expect(ids("Konya", high)).toContain("farm-irrigation");
    expect(ids("Konya", high)).not.toContain("digital-cistern");
    expect(ids("İstanbul", high)).toContain("digital-cistern");
    expect(ids("İstanbul", high)).not.toContain("farm-irrigation");
  });
  it("rüzgarda türbin yalnızca eşiğin üstünde, altında perde", () => {
    const w = { ...high, drought: 10, wind: 70 };
    expect(ids("İzmir", w, WIND_TURBINE_MIN_10M + 0.5)).toContain("wind-shield");
    expect(ids("İzmir", w, WIND_TURBINE_MIN_10M - 0.5)).toContain("wind-screen");
    expect(ids("İzmir", w, WIND_TURBINE_MIN_10M - 0.5)).not.toContain("wind-shield");
  });
  it("seldeki seçim yoğunluğa bağlı: yoğun ilde sünger şehir, seyrek ilde dere yatağı", () => {
    const f = { ...high, drought: 10, flood: 80 };
    expect(ids("İstanbul", f)).toContain("sponge-city");
    expect(ids("Ağrı", f)).toContain("flood-plain");
    expect(ids("Ağrı", f)).not.toContain("sponge-city");
  });
  it("hava kirliliğinde sanayi ilinde baca filtresi, sanayi dışı ilde ısınma dönüşümü", () => {
    const a = { ...high, drought: 10, air: 80 };
    expect(ids("Kocaeli", a)).toContain("clean-air-ring");
    expect(ids("Ağrı", a)).toContain("clean-heating");
    expect(ids("Ağrı", a)).not.toContain("clean-air-ring");
  });
  it("heyelan 55 ve üzerinde yamaç ıslahı açılır, 25'in altında açılmaz", () => {
    const slide = { ...high, drought: 10, landslide: 70 };
    expect(ids("Trabzon", slide)).toContain("slope-guard");
    expect(ids("Trabzon", { ...slide, landslide: 20 })).not.toContain("slope-guard");
  });
  it("liman kartı yalnızca liman ilinde ve sel ya da rüzgar eşikteyken açılır", () => {
    const p = { heat: 10, flood: 60, drought: 10, wind: 10, air: 10, landslide: 10 };
    expect(ids("Kocaeli", p)).toContain("port-shield");
    expect(ids("Konya", p)).not.toContain("port-shield");
    expect(ids("Kocaeli", { ...p, flood: 10 })).not.toContain("port-shield");
  });
});
