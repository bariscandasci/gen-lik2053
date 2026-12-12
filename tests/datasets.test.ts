import { describe, expect, it } from "vitest";
import { DROUGHT_MONTHS } from "@/data/drought";
import { FLOOD_RECORDS } from "@/data/flood";
import { PM25_MONTHLY } from "@/data/pm25";
import { TEMP_ANNUAL } from "@/data/temperature";
import { WIND_MEAN, WIND_PEAK } from "@/data/wind";
import { TURKEY_PROVINCES } from "@/data/turkeyProvinces";
import { DROUGHT_FIRST_YEAR, DROUGHT_LAST_YEAR, droughtBase, droughtClimatology, droughtMonths, droughtMonthsOrClimate, droughtStressDelta } from "@/lib/drought";
import { FLOOD_CAP, FLOOD_FIRST_YEAR, FLOOD_LAST_YEAR, floodBase, floodDelta, floodEarly, floodRecords, floodRecordsOrEstimate } from "@/lib/flood";
import {
  PM25_EU,
  PM25_FIRST_YEAR,
  PM25_LAST_YEAR,
  PM25_PROVINCES,
  PM25_RISK_MAX,
  PM25_RISK_MIN,
  estimatePm25,
  pm25Band,
  pm25Scores,
  pm25ToRisk,
  pm25Value,
} from "@/lib/pm25";
import { TEMP_BASE_FROM, TEMP_FIRST_YEAR, TEMP_LAST_YEAR, earlyDecadeDt, observedDt, tempBase, tempValue } from "@/lib/temperature";
import { WIND_FIRST_YEAR, WIND_LAST_YEAR, estimateWind, windMeanToRisk, windPeakToRisk } from "@/lib/wind";

const names = Object.keys(PM25_MONTHLY);
const sample = "Ankara";

describe("il kümeleri", () => {
  it("81 il, tüm veri setlerinde aynı adlarla bulunur", () => {
    expect(names).toHaveLength(81);
    const sets = [TEMP_ANNUAL, DROUGHT_MONTHS, FLOOD_RECORDS, WIND_MEAN, WIND_PEAK];
    for (const s of sets) expect(Object.keys(s).sort()).toEqual([...names].sort());
    expect(TURKEY_PROVINCES.features.map((f) => f.properties.name).sort()).toEqual([...names].sort());
  });
  it("dizi uzunlukları yıl aralıklarıyla uyumludur", () => {
    for (const n of names) {
      // Dosya 2026'nın tamamlanmamış yılını da içerir (47 değer); motor 2025'e kadar kullanır.
      expect(TEMP_ANNUAL[n]).toHaveLength(TEMP_LAST_YEAR - TEMP_FIRST_YEAR + 2);
      expect(DROUGHT_MONTHS[n]).toHaveLength(DROUGHT_LAST_YEAR - DROUGHT_FIRST_YEAR + 1);
      expect(FLOOD_RECORDS[n]).toHaveLength(FLOOD_LAST_YEAR - FLOOD_FIRST_YEAR + 1);
      expect(WIND_MEAN[n]).toHaveLength(WIND_LAST_YEAR - WIND_FIRST_YEAR + 1);
      expect(PM25_MONTHLY[n]).toHaveLength((PM25_LAST_YEAR - PM25_FIRST_YEAR + 1) * 12);
    }
  });
  it("tüm değerler sonlu sayıdır ve makul aralıktadır", () => {
    for (const n of names) {
      for (const v of TEMP_ANNUAL[n]) expect(v).toBeGreaterThan(-5), expect(v).toBeLessThan(25);
      for (const v of DROUGHT_MONTHS[n]) expect(v >= 0 && v <= 12).toBe(true);
      for (const v of FLOOD_RECORDS[n]) expect(v >= 0 && Number.isFinite(v)).toBe(true);
      for (const v of WIND_MEAN[n]) expect(v > 0 && v < 15).toBe(true);
      for (const v of PM25_MONTHLY[n]) expect(v >= 0 && v < 300).toBe(true);
    }
  });
});

describe("sıcaklık (ERA5)", () => {
  it("aralık dışında undefined döner", () => {
    expect(tempValue(sample, TEMP_FIRST_YEAR - 1)).toBeUndefined();
    expect(tempValue(sample, TEMP_LAST_YEAR + 1)).toBeUndefined(); // 2026 tamamlanmamış yıl: kullanılmaz
    expect(tempValue(sample, 2000)).toBeTypeOf("number");
  });
  it("bugün düzeyi 2021–2025 ortalamasıdır; o yıllardaki sapmaların ortalaması 0'dır", () => {
    const years = Array.from({ length: TEMP_LAST_YEAR - TEMP_BASE_FROM + 1 }, (_, i) => TEMP_BASE_FROM + i);
    const mean = years.reduce((s, y) => s + (tempValue(sample, y) as number), 0) / years.length;
    expect(tempBase(sample)).toBeCloseTo(mean, 10);
    expect(years.reduce((s, y) => s + (observedDt(sample, y) as number), 0)).toBeCloseTo(0, 8);
  });
  it("1980'ler bugünden soğuktur", () => {
    expect(earlyDecadeDt(sample)).toBeLessThan(0);
  });
  it("bilinmeyen il Türkiye ortalamasına düşer", () => {
    expect(tempValue(null, 2000)).toBeTypeOf("number");
    expect(tempValue("Atlantis", 2000)).toBe(tempValue(null, 2000));
  });
});

describe("kuraklık (CHIRPS SPI-12)", () => {
  it("ölçüm yıllarında gerçek, öncesinde iklim normali, sonrasında undefined", () => {
    expect(droughtMonths(sample, DROUGHT_FIRST_YEAR - 1)).toBeUndefined();
    expect(droughtMonthsOrClimate(sample, DROUGHT_FIRST_YEAR - 5)).toBe(droughtClimatology(sample));
    expect(droughtMonthsOrClimate(sample, DROUGHT_LAST_YEAR + 1)).toBeUndefined();
    expect(droughtMonthsOrClimate(sample, 2010)).toBe(droughtMonths(sample, 2010));
  });
  it("sapma, ay farkının %20'sidir ve bugünden sonra 0'dır", () => {
    const y = 2019;
    expect(droughtStressDelta(sample, y)).toBeCloseTo(0.2 * ((droughtMonths(sample, y) as number) - droughtBase(sample)), 8);
    expect(droughtStressDelta(sample, DROUGHT_LAST_YEAR + 5)).toBe(0);
  });
});

describe("sel kayıtları", () => {
  it("üst sınır uygulanır", () => {
    for (const n of names) {
      for (let y = FLOOD_FIRST_YEAR; y <= FLOOD_LAST_YEAR; y += 5) expect(floodRecords(n, y)).toBeLessThanOrEqual(FLOOD_CAP);
    }
  });
  it("2020 sonrası kayıt yoktur: sapma 0, 1980 öncesi erken ortalama kullanılır", () => {
    expect(floodRecords(sample, FLOOD_LAST_YEAR + 1)).toBeUndefined();
    expect(floodRecordsOrEstimate(sample, FLOOD_LAST_YEAR + 1)).toBeUndefined();
    expect(floodDelta(sample, FLOOD_LAST_YEAR + 3)).toBe(0);
    expect(floodRecordsOrEstimate(sample, 1900)).toBe(floodEarly(sample));
  });
  it("referans düzeyinin üstündeki yıl pozitif sapma verir", () => {
    const base = floodBase("İstanbul");
    let best = FLOOD_FIRST_YEAR;
    for (let y = FLOOD_FIRST_YEAR; y <= FLOOD_LAST_YEAR; y++) if ((floodRecords("İstanbul", y) as number) > (floodRecords("İstanbul", best) as number)) best = y;
    expect(floodRecords("İstanbul", best) as number).toBeGreaterThan(base);
    expect(floodDelta("İstanbul", best)).toBeGreaterThan(0);
  });
});

describe("rüzgar (ERA5)", () => {
  it("ölçüm / geri tahmin / projeksiyon türlerini ayırır", () => {
    expect(estimateWind(sample, 2000).kind).toBe("measured");
    expect(estimateWind(sample, WIND_FIRST_YEAR - 10).kind).toBe("backcast");
    expect(estimateWind(sample, WIND_LAST_YEAR + 10).kind).toBe("projected");
  });
  it("uç değerler projeksiyonda 30 m/s ile sınırlanır", () => {
    expect(estimateWind("Trabzon", 2040).peak).toBeLessThanOrEqual(30);
  });
  it("risk dönüşümü 0–100'e sıkıştırır", () => {
    expect(windMeanToRisk(0)).toBe(0);
    expect(windMeanToRisk(100)).toBe(100);
    expect(windPeakToRisk(5)).toBe(0);
    expect(windPeakToRisk(25)).toBe(100);
    expect(windMeanToRisk(2.5)).toBeCloseTo(50, 8);
  });
});

describe("PM2.5", () => {
  it("yıllık değer 12 ayın ortalamasıdır (0,1 yuvarlama)", () => {
    const monthly = Array.from({ length: 12 }, (_, i) => pm25Value(sample, 2020, i + 1) as number);
    const mean = monthly.reduce((s, v) => s + v, 0) / 12;
    expect(Math.abs((pm25Value(sample, 2020, 0) as number) - mean)).toBeLessThan(0.051);
  });
  it("aralık dışı ve bilinmeyen il undefined döner", () => {
    expect(pm25Value(sample, PM25_FIRST_YEAR - 1, 0)).toBeUndefined();
    expect(pm25Value("Atlantis", 2020, 0)).toBeUndefined();
  });
  it("pm25Scores 81 il döndürür", () => {
    expect(Object.keys(pm25Scores(2020, 0))).toHaveLength(81);
    expect(PM25_PROVINCES).toHaveLength(81);
  });
  it("tahmin türleri yıla göre değişir ve değerler pozitiftir", () => {
    expect(estimatePm25(sample, PM25_FIRST_YEAR - 5).kind).toBe("backcast");
    expect(estimatePm25(sample, 2020).kind).toBe("measured");
    expect(estimatePm25(sample, 2040).kind).toBe("projected");
    for (const y of [1990, 2020, 2053]) {
      const e = estimatePm25(sample, y);
      expect(e.annual).toBeGreaterThan(0);
      expect(e.peak).toBeGreaterThanOrEqual(e.annual);
    }
  });
  it("risk dönüşümü ve bantlar", () => {
    expect(pm25ToRisk(PM25_RISK_MIN)).toBe(0);
    expect(pm25ToRisk(PM25_RISK_MAX)).toBe(100);
    expect(pm25ToRisk(1000)).toBe(100);
    expect(pm25Band(2).label).not.toBe(pm25Band(PM25_EU * 3).label);
  });
});
