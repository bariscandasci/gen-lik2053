import { describe, expect, it } from "vitest";
import { EXCLUDED_EVENTS, GLOBAL_EVENTS, PROVINCE_HISTORY } from "@/data/provinceHistory";
import { EVENT_DETAILS } from "@/data/eventDetails";
import { PRESET_CITIES } from "@/data/presetCities";
import { PM25_PROVINCES, provinceAt } from "@/lib/pm25";
import { genericHistory, historyFor, yearToPos } from "@/lib/timeline";

const ALL = Object.entries(PROVINCE_HISTORY);

describe("il tarihçesi veri bütünlüğü", () => {
  it("anahtarlar projedeki il adlarıdır", () => {
    for (const [name] of ALL) expect(PM25_PROVINCES, name).toContain(name);
  });

  it("her olayın yılı, türü, başlığı ve en az bir kaynağı var", () => {
    for (const [name, h] of ALL) {
      for (const e of h.events) {
        const id = `${name} ${e.year} ${e.title}`;
        expect(e.year, id).toBeGreaterThanOrEqual(1200);
        expect(e.year, id).toBeLessThanOrEqual(2026);
        expect(e.title.length, id).toBeGreaterThan(8);
        expect(["infra", "disaster", "pressure", "marker"], id).toContain(e.kind);
        expect(e.refs?.length ?? 0, id).toBeGreaterThan(0);
        for (const r of e.refs ?? []) {
          if (r.u) expect(r.u, id).toMatch(/^https?:\/\//);
        }
        if (e.kind === "marker") expect(e.delta, id).toBe(0);
        expect(e.scope === "kuresel", id).toBe(false);
      }
    }
  });

  it("her yerel olayın en az bir bağlantılı kaynağı var ve not/kaynak çelişkisi yok", () => {
    for (const [name, h] of ALL) {
      for (const e of h.events) {
        expect(e.refs?.some((r) => r.u), `${name} ${e.year} bağlantısız`).toBe(true);
      }
    }
    const obruk = PROVINCE_HISTORY.Konya.events.find((e) => e.year === 2008);
    expect(obruk?.when).toBe("2006–2009");
  });

  it("küresel referanslar 8 adet, bağlantılı ve etkisiz", () => {
    expect(GLOBAL_EVENTS.map((e) => e.year)).toEqual([1750, 1850, 1940, 1958, 1988, 1992, 1997, 2015]);
    for (const e of GLOBAL_EVENTS) {
      expect(e.scope).toBe("kuresel");
      expect(e.delta).toBe(0);
      expect(e.refs?.[0]?.u).toMatch(/^https:\/\//);
    }
    expect(GLOBAL_EVENTS.find((e) => e.year === 1850)?.when).toBe("1850–1900");
  });

  it("doğrulanamayan veya bölgesel olaylar yerel iddia gibi sunulmaz", () => {
    const all = ALL.flatMap(([n, h]) => h.events.map((e) => ({ n, e })));
    expect(all.some(({ e }) => /1683|−0,81|-0,81/.test(`${e.title} ${e.text ?? ""}`))).toBe(false);
    for (const { n, e } of all) {
      if (/1591/.test(e.when ?? "")) expect(e.scope, `${n} 1591`).toBe("bolgesel");
    }
    expect(PROVINCE_HISTORY.Erzurum.events.some((e) => e.year === 2021)).toBe(false);
    expect(PROVINCE_HISTORY.Trabzon.events.some((e) => e.year === 2000 || e.year === 2010)).toBe(false);
    expect(PROVINCE_HISTORY.Hatay.events.some((e) => e.year === 1872 || /deprem/i.test(e.title))).toBe(false);
    expect(EXCLUDED_EVENTS.length).toBeGreaterThan(0);
  });

  it("zengin olay ayrıntıları yalnızca var olan olaylara bağlı", () => {
    const byCity: Record<string, string> = {};
    for (const c of PRESET_CITIES) byCity[c.id] = provinceAt(c.lat, c.lon) ?? "";
    for (const key of Object.keys(EVENT_DETAILS)) {
      const [id, y] = key.split(":");
      const prov = byCity[id];
      expect(prov, key).toBeTruthy();
      const year = Number(y);
      const has = (PROVINCE_HISTORY[prov]?.events ?? []).some((e) => e.year === year);
      expect(has, `ayrıntı ${key} için olay yok`).toBe(true);
    }
  });
});

describe("historyFor", () => {
  it("olaylar yıla göre sıralı ve küresel referansları içerir", () => {
    const h = historyFor("İstanbul", 41, PRESET_CITIES.find((c) => c.id === "istanbul")?.history);
    expect(h.events.length).toBe(PROVINCE_HISTORY.İstanbul.events.length + GLOBAL_EVENTS.length);
    expect(h.events.map((e) => e.year)).toEqual([...h.events.map((e) => e.year)].sort((a, b) => a - b));
    expect(h.profile).toMatch(/1621 ve 1755/);
  });

  it("yerel kaydı olmayan il yalnızca küresel referansları alır ve bunu açıkça söyler", () => {
    const h = historyFor("Adana", 37, undefined);
    expect(h.events).toHaveLength(GLOBAL_EVENTS.length);
    expect(h.profile).toMatch(/yerel tarihsel olay henüz eklenmedi/);
    expect(historyFor(null, 39).events).toHaveLength(GLOBAL_EVENTS.length);
  });

  it("genericHistory artık uydurma genel olay içermez", () => {
    expect(genericHistory(39).events).toEqual([]);
  });

  it("1453 öncesi olaylar sol kenara sabitlenir", () => {
    expect(yearToPos(1250)).toBe(0);
    expect(yearToPos(1453)).toBe(0);
  });
});
