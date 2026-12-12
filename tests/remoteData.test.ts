import { describe, expect, it } from "vitest";
import { DROUGHT_MONTHS } from "@/data/drought";
import { FLOOD_RECORDS } from "@/data/flood";
import { PM25_MONTHLY } from "@/data/pm25";
import { TEMP_ANNUAL } from "@/data/temperature";
import { WIND_MEAN, WIND_PEAK } from "@/data/wind";
import { validateRemotePayload } from "@/lib/remoteData";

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
