import { expect, test } from "@playwright/test";
import { scrollsHorizontally, watch } from "./helpers";

async function openReport(page: import("@playwright/test").Page, query: string) {
  await page.route(/arcgisonline|amazonaws|supabase\.co|open-meteo|cartocdn/, (r) => r.abort());
  await page.goto(`/rapor?${query}&demo=1`);
  await expect(page.locator("main.rp-page")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
}

test.describe("PDF rapor", () => {
  test("hazır şehir: bölümler, tablolar ve grafikler çizilir", async ({ page }) => {
    const w = watch(page);
    await openReport(page, "city=istanbul&year=2053&path=resilient&budget=90");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("İstanbul");
    await expect(page.locator(".rp-section")).toHaveCount(6);
    await expect(page.locator("table.rp-table")).toHaveCount(4);
    await expect(page.locator("svg.recharts-surface").first()).toBeVisible();
    await expect(page.getByText("Risk dökümü · 2053")).toBeVisible();
    for (const label of ["Aşırı Sıcak", "Sel & Taşkın", "Kuraklık & Su Stresi", "Rüzgar Hızı", "Hava Kirliliği"]) {
      await expect(page.locator("table.rp-table").first().getByText(label, { exact: true })).toBeVisible();
    }
    expect(w.errors).toEqual([]);
  });

  test("özel nokta raporu etiketi kullanır", async ({ page }) => {
    await openReport(page, "pt=37.0300,27.4300&label=Bodrum");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Bodrum");
  });

  test("geçersiz parametreler varsayılana düşer; PDF üretilir ve yatay taşma yoktur", async ({ page }) => {
    await openReport(page, "year=9999&path=x&budget=0");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("İstanbul");
    expect(await scrollsHorizontally(page)).toBe(false);
    await page.emulateMedia({ media: "print" });
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(20_000);
  });

  test("rapor temadan bağımsız açık zemindedir", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem("surhatti-theme", "dark"));
    await openReport(page, "city=ankara");
    const bg = await page.locator("main.rp-page").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgb(255, 255, 255)");
    await ctx.close();
  });
});
