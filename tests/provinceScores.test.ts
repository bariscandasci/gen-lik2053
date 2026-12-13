import { describe, expect, it } from "vitest";
import { PM25_PROVINCES } from "@/lib/pm25";
import { PROVINCE_LAYERS, PROVINCE_SITES, buildProvinceAnalyses, estimateAllProvinces, isProvinceLayer, layerBand, provinceScoresFor } from "@/lib/provinceScores";

describe("il katmanları", () => {
  it("katman anahtarları doğrulanır", () => {
    for (const l of PROVINCE_LAYERS) expect(isProvinceLayer(l.key)).toBe(true);
    expect(isProvinceLayer("coastal")).toBe(false);
    expect(isProvinceLayer(null)).toBe(false);
  });
  it("skor katmanında yüksek skor yeşil, risk katmanında yüksek değer kırmızıdır", () => {
    expect(layerBand("score", 90).label).toBe("Sur Sağlam");
    expect(layerBand("heat", 90).label).toBe("Yüksek risk");
    expect(layerBand("heat", 10).label).toBe("Düşük risk");
  });
});

describe("81 il tahmini (çevrimdışı)", () => {
  const inputs = estimateAllProvinces();
  const analyses = buildProvinceAnalyses(inputs);
  it("her il için girdi ve analiz üretir", () => {
    expect(Object.keys(inputs)).toHaveLength(81);
    expect(Object.keys(analyses).sort()).toEqual([...PM25_PROVINCES].sort());
  });
  it("tüm katman ve yıllarda 0–100 aralığında değer verir", () => {
    for (const layer of ["score", "heat", "flood", "drought", "wind", "air", "landslide"] as const) {
      for (const year of [1990, 2026, 2053]) {
        const out = provinceScoresFor(analyses, year, "crisis", {}, layer);
        expect(Object.keys(out)).toHaveLength(81);
        for (const v of Object.values(out)) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
    }
  });
});

describe("il koroplet verisi tutarlılığı (fetchProvinceInputs)", () => {
  /** Son tam yılın günlük serisini il başına farklı ama sabit üretir (rastgelelik yok). */
  const dailyFor = (k: number) => {
    const n = 365;
    return {
      elevation: 100 * k,
      daily: {
        temperature_2m_max: Array.from({ length: n }, (_, d) => 5 + k * 0.1 + 20 * Math.sin((Math.PI * d) / n)),
        precipitation_sum: Array.from({ length: n }, (_, d) => (d % 9 === 0 ? 3 + (k % 5) : 0)),
        et0_fao_evapotranspiration: Array.from({ length: n }, (_, d) => 1.5 + Math.sin((Math.PI * d) / n) * 3),
      },
    };
  };
  const store = new Map<string, string>();
  const fakeStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };

  const mockFetch = (failFirst: Set<number> = new Set(), urls: string[] = []) => {
    const attempts = new Map<number, number>();
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      urls.push(url);
      const lats = new URL(url).searchParams.get("latitude")!.split(",");
      const key = Number(lats[0]);
      const group = [...failFirst].find((g) => g === key);
      if (group !== undefined) {
        const c = (attempts.get(group) ?? 0) + 1;
        attempts.set(group, c);
        if (c > 0) return { ok: false, status: 429, json: async () => ({}) } as Response;
      }
      return { ok: true, status: 200, json: async () => lats.map((_, i) => dailyFor(i + 1)) } as Response;
    }) as typeof fetch;
  };

  const withStorage = async <T,>(fn: () => Promise<T>) => {
    (globalThis as unknown as { localStorage: unknown }).localStorage = fakeStorage;
    store.clear();
    try {
      return await fn();
    } finally {
      delete (globalThis as unknown as { localStorage?: unknown }).localStorage;
    }
  };

  it("yalnızca arşiv uç noktasını kullanır (anlık hava / son haftalar yok) ve 81 ili canlı kurar", async () => {
    const { fetchProvinceInputs } = await import("@/lib/provinceScores");
    const urls: string[] = [];
    mockFetch(new Set(), urls);
    const inputs = await withStorage(() => fetchProvinceInputs());
    expect(urls).toHaveLength(3);
    for (const u of urls) {
      expect(u).toContain("archive-api.open-meteo.com");
      expect(u).not.toContain("api.open-meteo.com/v1/forecast");
    }
    expect(Object.values(inputs).every((i) => i.source === "live")).toBe(true);
    expect(Object.keys(inputs)).toHaveLength(81);
  });

  it("sonuç yalnızca veriye bağlıdır: iki ayrı çalıştırma birebir aynı skorları üretir", async () => {
    const { fetchProvinceInputs } = await import("@/lib/provinceScores");
    mockFetch();
    const a = await withStorage(() => fetchProvinceInputs());
    const b = await withStorage(() => fetchProvinceInputs());
    expect(provinceScoresFor(buildProvinceAnalyses(a), 2026, "crisis", {})).toEqual(provinceScoresFor(buildProvinceAnalyses(b), 2026, "crisis", {}));
  });

  it("tam sonuç önbelleğe yazılır; ikinci çağrı ağa çıkmaz", async () => {
    const { fetchProvinceInputs } = await import("@/lib/provinceScores");
    const urls: string[] = [];
    mockFetch(new Set(), urls);
    await withStorage(async () => {
      await fetchProvinceInputs();
      const n = urls.length;
      await fetchProvinceInputs();
      expect(urls.length).toBe(n);
    });
  });

  it("bir grup kalıcı başarısız olursa o iller tahminle tamamlanır ve eksik sonuç ÖNBELLEĞE YAZILMAZ", async () => {
    const { fetchProvinceInputs } = await import("@/lib/provinceScores");
    mockFetch(new Set([Number(PROVINCE_SITES[0].lat.toFixed(3))]));
    await withStorage(async () => {
      const inputs = await fetchProvinceInputs();
      const live = Object.values(inputs).filter((i) => i.source === "live").length;
      expect(live).toBe(54);
      expect(Object.values(inputs).filter((i) => i.source === "estimate")).toHaveLength(27);
      expect(store.size).toBe(0);
    });
  }, 20000);
});
