import { describe, expect, it } from "vitest";
import { reportHref } from "@/lib/reportUrl";

describe("reportHref", () => {
  it("hazır şehir için city, year, path ve budget yazar", () => {
    const u = new URL(reportHref({ cityId: "izmir", year: 2053, path: "resilient", budgetM: 90 }), "http://x");
    expect(u.pathname).toBe("/rapor");
    expect(u.searchParams.get("city")).toBe("izmir");
    expect(u.searchParams.get("year")).toBe("2053");
    expect(u.searchParams.get("path")).toBe("resilient");
    expect(u.searchParams.get("budget")).toBe("90");
    expect(u.searchParams.has("print")).toBe(false);
  });

  it("özel nokta için pt ve label yazar, city yazmaz", () => {
    const u = new URL(reportHref({ cityId: null, lat: 40.1234, lon: 29.9876, label: "Bodrum", year: 2026, path: "crisis", budgetM: 60, print: true, demo: true }), "http://x");
    expect(u.searchParams.get("pt")).toBe("40.1234,29.9876");
    expect(u.searchParams.get("label")).toBe("Bodrum");
    expect(u.searchParams.has("city")).toBe(false);
    expect(u.searchParams.get("print")).toBe("1");
    expect(u.searchParams.get("demo")).toBe("1");
  });
});
