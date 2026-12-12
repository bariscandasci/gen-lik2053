import { expect, type Page } from "@playwright/test";

/** Dış harita karoları, Open-Meteo ve Supabase kesilir: testler ağdan bağımsız ve deterministik olur. */
const BLOCKED = /arcgisonline|amazonaws|supabase\.co|open-meteo|cartocdn|openfreemap|basemaps/;

export interface Watch {
  errors: string[];
}

/** Konsol ve sayfa hatalarını toplar (kesilen ağ istekleri hata sayılmaz). */
export function watch(page: Page): Watch {
  const w: Watch = { errors: [] };
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Failed to load resource|net::ERR|AJAXError|WebGL|GL Driver|GPU stall/i.test(t)) return;
    w.errors.push(t);
  });
  page.on("pageerror", (e) => w.errors.push(`pageerror: ${e.message}`));
  return w;
}

/**
 * `before`: engelleme kurallarından sonra, sayfa açılmadan önce çalışır. Playwright'ta en son eklenen kural önce işlenir;
 * bu yüzden belirli adresleri (ör. Supabase) yanıtlayan kurallar burada eklenmelidir.
 */
export async function openApp(page: Page, query = "", before?: () => Promise<void>) {
  await page.route(BLOCKED, (r) => r.abort());
  await before?.();
  const q = new URLSearchParams(query);
  q.set("demo", "1");
  await page.goto(`/?${q.toString()}`);
  await expect(page.getByRole("tablist", { name: "Çalışma alanı" }).first()).toBeVisible();
}

export const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true }).first();

/**
 * Kullanıcı yatay kaydırabiliyor mu? Tekerlek olayı gönderir: `overflow-x: hidden` kullanıcı kaydırmasını
 * engeller (programatik `scrollTo` buna rağmen çalışır, bu yüzden onunla ölçülmez).
 */
export async function scrollsHorizontally(page: Page): Promise<boolean> {
  await page.mouse.move(200, 400);
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(200);
  return (await page.evaluate(() => window.scrollX)) > 0;
}

/** Adres çubuğundaki arama parametreleri. */
export const params = (page: Page) => new URL(page.url()).searchParams;
