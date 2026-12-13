import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hazardClass, pgaAt } from "@/lib/hazard";

const j = JSON.parse(readFileSync("public/data/afad-pga-grid.json", "utf8"));
const grid = { ...j, bytes: Uint8Array.from(Buffer.from(j.data, "base64")) };

describe("AFAD PGA ızgarası", () => {
  it("boyutlar tutarlı, değerler 0–0.6 g", () => {
    expect(grid.bytes.length).toBe(grid.nx * grid.ny);
    expect(Math.max(...grid.bytes) / grid.scale).toBeLessThanOrEqual(0.6);
  });
  it("ana sismik kuşaklar yüksek, İç Anadolu düşük", () => {
    const at = (lon: number, lat: number) => pgaAt(grid, lon, lat)!;
    expect(at(40.5, 39.5)).toBeGreaterThan(0.35); // Bingöl–Muş / KAF–DAF düğümü
    expect(at(36.2, 36.2)).toBeGreaterThan(0.25); // Hatay
    expect(at(27.1, 38.4)).toBeGreaterThanOrEqual(0.28); // İzmir
    expect(at(32.5, 37.9)).toBeLessThan(0.15); // Konya
    expect(at(33.5, 38.7)).toBeLessThan(0.15); // Tuz Gölü
    expect(pgaAt(grid, 10, 10)).toBeNull();
  });
  it("sınıflar", () => {
    expect(hazardClass(0.05)).toBe("Çok düşük tehlike");
    expect(hazardClass(0.25)).toBe("Orta tehlike");
    expect(hazardClass(0.45)).toBe("Çok yüksek tehlike");
  });
});
