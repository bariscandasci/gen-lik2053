import { expect, test } from "@playwright/test";
import { openApp, params, scrollsHorizontally, watch } from "./helpers";

test.use({ viewport: { width: 390, height: 844 } });

test("mobilde alt gezinti çubuğu çalışır ve yatay kaydırma yoktur", async ({ page }) => {
  const w = watch(page);
  await openApp(page);
  const mobileNav = page.getByRole("navigation", { name: "Ana bölümler (mobil)" });
  await expect(mobileNav).toBeVisible();
  await mobileNav.getByRole("tab", { name: /Karşılaştır/ }).click();
  await expect.poll(() => params(page).get("section")).toBe("compare");
  await mobileNav.getByRole("tab", { name: /Analiz/ }).click();
  await expect.poll(() => params(page).get("section")).toBe("climate");
  expect(await scrollsHorizontally(page)).toBe(false);
  expect(w.errors).toEqual([]);
});
