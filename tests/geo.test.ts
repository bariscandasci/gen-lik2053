import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PM25_PROVINCES, provinceAt } from "@/lib/pm25";
import { decodeTrGeometry } from "@/lib/trGeometry";
import { foldTr, searchPlaces } from "@/lib/search";
import { PRESET_CITIES } from "@/data/presetCities";
import { analyzePresetOffline } from "@/lib/climateEngine";

describe("provinceAt", () => {
  it.each([
    [41.01, 28.97, "İstanbul"],
    [39.93, 32.86, "Ankara"],
    [38.42, 27.14, "İzmir"],
    [36.9, 30.7, "Antalya"],
    [41.0, 39.72, "Trabzon"],
    [41.2, 32.62, "Karabük"],
  ])("(%f, %f) → %s", (lat, lon, name) => {
    expect(provinceAt(lat, lon)).toBe(name);
  });
  it("Türkiye'den uzak nokta null döner", () => {
    expect(provinceAt(0, 0)).toBeNull();
    expect(provinceAt(48.85, 2.35)).toBeNull();
  });
  it("hazır şehir koordinatlarının hepsi bir ile eşlenir (kıyı toleransı dahil)", () => {
    for (const c of PRESET_CITIES) {
      expect(PM25_PROVINCES).toContain(provinceAt(c.lat, c.lon));
    }
  });
});

describe("arama", () => {
  it("Türkçe karakterleri sadeleştirir", () => {
    expect(foldTr("İstanbul")).toBe("istanbul");
    expect(foldTr("Gümüşhane")).toBe("gumushane");
    expect(foldTr("  ŞANLIURFA ")).toBe("sanliurfa");
  });
  const cities = PRESET_CITIES.map((c) => analyzePresetOffline(c));
  it("'istanbul' ve 'gumushane' bulunur", () => {
    expect(searchPlaces("istanbul", cities)[0].name).toContain("İstanbul");
    expect(searchPlaces("gumushane", cities).some((r) => r.name === "Gümüşhane")).toBe(true);
  });
  it("boş sorgu sonuç vermez, limit uygulanır", () => {
    expect(searchPlaces("", cities)).toEqual([]);
    expect(searchPlaces("a", cities, 3).length).toBeLessThanOrEqual(3);
  });
});

describe("yüksek çözünürlüklü sınırlar (public/data/tr-provinces.json)", () => {
  const raw = JSON.parse(readFileSync("public/data/tr-provinces.json", "utf8"));
  const g = decodeTrGeometry(raw);
  it("81 il ve ülke sınırı içerir; il adları veri setleriyle aynıdır", () => {
    expect(g.provinces).toHaveLength(81);
    expect(g.provinces.map((f) => f.properties.name).sort()).toEqual([...PM25_PROVINCES].sort());
    expect(g.border.coordinates.length).toBeGreaterThan(0);
  });
  it("halkalar kapalı, koordinatlar Türkiye çevresindedir", () => {
    let open = 0;
    let short = 0;
    let minLon = 999;
    let maxLon = -999;
    let minLat = 999;
    let maxLat = -999;
    for (const ring of g.provinces.flatMap((f) => f.geometry.coordinates.flat())) {
      if (ring.length < 4) short++;
      if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) open++;
      for (const [lon, lat] of ring) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
    expect(short).toBe(0);
    expect(open).toBe(0);
    expect(minLon).toBeGreaterThan(25);
    expect(maxLon).toBeLessThan(45.5);
    expect(minLat).toBeGreaterThan(35.5);
    expect(maxLat).toBeLessThan(42.5);
  });
  it("beklenmeyen biçimde hata fırlatır", () => {
    expect(() => decodeTrGeometry(null)).toThrow();
    expect(() => decodeTrGeometry({ v: 2, s: 1e5, p: [], b: [] })).toThrow();
    expect(() => decodeTrGeometry({ ...raw, p: raw.p.slice(1) })).toThrow();
  });
  it("delta kodlamayı doğru açar", () => {
    const fake = { v: 1, s: 100, p: Array.from({ length: 81 }, (_, i) => ({ n: `il${i}`, g: [[[1000, 4000, 10, 0, 0, 10, -10, 0]]] })), b: [[[[1000, 4000, 10, 0, 0, 10, -10, 0]]]] };
    const out = decodeTrGeometry(fake);
    expect(out.provinces[0].geometry.coordinates[0][0]).toEqual([
      [10, 40],
      [10.1, 40],
      [10.1, 40.1],
      [10, 40.1],
      [10, 40],
    ]);
  });
});
