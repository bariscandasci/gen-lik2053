import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DROUGHT_MONTHS } from "@/data/drought";
import { FLOOD_RECORDS } from "@/data/flood";
import { PM25_MONTHLY } from "@/data/pm25";
import { TEMP_ANNUAL } from "@/data/temperature";
import { WIND_MEAN, WIND_PEAK } from "@/data/wind";
import { estimatePm25 } from "@/lib/pm25";
import { applyRemotePayload, validateRemotePayload } from "@/lib/remoteData";

const build = () => ({
  climate: Object.keys(PM25_MONTHLY).map((il) => ({
    il,
    sicaklik: [...TEMP_ANNUAL[il]],
    kuraklik: [...DROUGHT_MONTHS[il]],
    sel: [...FLOOD_RECORDS[il]],
    ruzgar_ort: [...WIND_MEAN[il]],
    ruzgar_tepe: [...WIND_PEAK[il]],
  })),
  pm25: Object.keys(PM25_MONTHLY).map((il) => ({ il, seri: [...PM25_MONTHLY[il]] })),
});

describe("Supabase yük doğrulaması (güvenlik ağı)", () => {
  it("gömülü veriyle birebir aynı biçimdeki yükü kabul eder", () => {
    expect(validateRemotePayload(build())).not.toBeNull();
  });
  it.each([null, undefined, {}, { climate: [], pm25: [] }, "metin", 42])("geçersiz yük reddedilir: %j", (bad) => {
    expect(validateRemotePayload(bad)).toBeNull();
  });
  it("eksik il reddedilir", () => {
    const p = build();
    p.climate.pop();
    expect(validateRemotePayload(p)).toBeNull();
  });
  it("yanlış dizi uzunluğu reddedilir", () => {
    const p = build();
    p.climate[3].sicaklik.pop();
    expect(validateRemotePayload(p)).toBeNull();
    const q = build();
    q.pm25[0].seri.push(1);
    expect(validateRemotePayload(q)).toBeNull();
  });
  it("sayı olmayan ve sonlu olmayan değerler reddedilir", () => {
    const p = build();
    (p.climate[1].kuraklik as unknown[])[0] = "7";
    expect(validateRemotePayload(p)).toBeNull();
    const q = build();
    q.climate[2].ruzgar_ort[5] = NaN;
    expect(validateRemotePayload(q)).toBeNull();
    const r = build();
    r.pm25[4].seri[0] = Infinity;
    expect(validateRemotePayload(r)).toBeNull();
  });
});

describe("statik yedek ve paket temizliği", () => {
  const backup = JSON.parse(readFileSync("public/data/iklim-yedek.json", "utf8"));
  it("yedek dosya Supabase yüküyle aynı doğrulamadan geçer ve 81 il içerir", () => {
    expect(validateRemotePayload(backup)).not.toBeNull();
    expect(backup.climate).toHaveLength(81);
    expect(backup.pm25).toHaveLength(81);
  });
  it("yedek dosya, yüklenen depolarla birebir aynıdır (setup yedekten yükler)", () => {
    for (const c of backup.climate) {
      expect(TEMP_ANNUAL[c.il]).toEqual(c.sicaklik);
      expect(FLOOD_RECORDS[c.il]).toEqual(c.sel);
    }
  });
  it("veri depoları pakete gömülü değildir: src/data/* küçük kalır", () => {
    for (const f of ["temperature", "drought", "flood", "wind", "pm25"]) {
      expect(statSync(`src/data/${f}.ts`).size, `${f}.ts`).toBeLessThan(3_000);
    }
  });
});

describe("veri yüklenince türetilmiş değerler tazelenir", () => {
  it("PM2.5 il istatistikleri ve ulusal ortalama yeni veriyi izler (eski önbellek kalmaz)", () => {
    const backup = JSON.parse(readFileSync("public/data/iklim-yedek.json", "utf8"));
    const before = estimatePm25("Ankara", 2035, { dT: 1, policy: 1 });
    const nationalBefore = estimatePm25(null, 2035, { dT: 1, policy: 1 });
    try {
      const doubled = { ...backup, pm25: backup.pm25.map((r: { il: string; seri: number[] }) => ({ il: r.il, seri: r.seri.map((v) => v * 2) })) };
      applyRemotePayload(doubled);
      const after = estimatePm25("Ankara", 2035, { dT: 1, policy: 1 });
      expect(after.annual).toBeGreaterThan(before.annual * 1.5);
      expect(estimatePm25(null, 2035, { dT: 1, policy: 1 }).annual).toBeGreaterThan(nationalBefore.annual * 1.5);
    } finally {
      applyRemotePayload(backup);
    }
    expect(estimatePm25("Ankara", 2035, { dT: 1, policy: 1 }).annual).toBeCloseTo(before.annual, 6);
  });
});
