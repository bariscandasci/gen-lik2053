import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRESET_CITIES } from "@/data/presetCities";
import { TR_PLACES } from "@/data/trPlaces";
import { decodeTrGeometry } from "@/lib/trGeometry";
import { isInTurkey } from "@/lib/inTurkey";

describe("isInTurkey", () => {
  it.each([
    ["Ankara", 39.93, 32.86],
    ["Kars", 40.6, 43.1],
    ["Edirne", 41.67, 26.56],
    ["Hatay", 36.2, 36.16],
    ["Van Gölü kıyısı", 38.5, 43.4],
    ["Bodrum", 37.03, 27.43],
  ])("içeride: %s", (_n, lat, lon) => {
    expect(isInTurkey(lat, lon)).toBe(true);
  });

  it.each([
    ["Erivan (Ermenistan)", 40.18, 44.51],
    ["Tiflis (Gürcistan)", 41.72, 44.79],
    ["Bakü", 40.41, 49.87],
    ["Atina", 37.98, 23.73],
    ["Sofya", 42.7, 23.32],
    ["Bağdat", 33.31, 44.37],
    ["Şam", 33.51, 36.28],
    ["Tahran", 35.69, 51.39],
    ["Karadeniz ortası", 43.0, 34.0],
    ["Doğu Akdeniz açıkları", 34.5, 33.0],
    ["Midilli", 39.11, 26.55],
    ["Atlantik", 20, -30],
    ["NaN", Number.NaN, 30],
  ])("dışarıda: %s", (_n, lat, lon) => {
    expect(isInTurkey(lat, lon)).toBe(false);
  });

  it("hazır şehirlerin ve arama listesindeki tüm il/ilçe merkezlerinin hepsi içeridedir (arama engellenmez)", () => {
    for (const c of PRESET_CITIES) expect(isInTurkey(c.lat, c.lon), c.name).toBe(true);
    for (const p of TR_PLACES) expect(isInTurkey(p.lat, p.lon), p.name).toBe(true);
  });

  it("yüksek çözünürlüklü sınır yüklüyken de aynı sonuçları verir", async () => {
    const g = decodeTrGeometry(JSON.parse(readFileSync("public/data/tr-provinces.json", "utf8")));
    const tg = await import("@/lib/trGeometry");
    // Yüklü sınırı simüle et: modül içi önbelleği fetch ile doldur.
    const orig = globalThis.fetch;
    globalThis.fetch = (async () => ({ ok: true, json: async () => JSON.parse(readFileSync("public/data/tr-provinces.json", "utf8")) })) as unknown as typeof fetch;
    try {
      await tg.loadTrGeometry();
    } finally {
      globalThis.fetch = orig;
    }
    expect(tg.loadedTrGeometry()).not.toBeNull();
    expect(g.provinces).toHaveLength(81);
    expect(isInTurkey(39.93, 32.86)).toBe(true);
    expect(isInTurkey(40.18, 44.51)).toBe(false);
    expect(isInTurkey(37.03, 27.43)).toBe(true);
    for (const p of TR_PLACES) expect(isInTurkey(p.lat, p.lon), p.name).toBe(true);
  });
});
