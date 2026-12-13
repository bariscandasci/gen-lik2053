import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openApp, params, tab, watch } from "./helpers";

test.describe("tema", () => {
  test("işletim sistemi koyu olsa da ilk açılış açık; seçim kalıcıdır", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" });
    const page = await ctx.newPage();
    await openApp(page);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByRole("button", { name: "Koyu moda geç" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    expect(await page.evaluate(() => localStorage.getItem("surhatti-theme"))).toBe("dark");
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Açık moda geç" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await ctx.close();
  });
});

test.describe("sekmeler ve durum", () => {
  test("4 sekme açılır, adres güncellenir, harita durumu korunur", async ({ page }) => {
    const w = watch(page);
    await openApp(page, "city=izmir&year=2053&path=resilient&budget=90");
    await expect(tab(page, "Harita")).toHaveAttribute("aria-selected", "true");

    for (const [name, key] of [
      ["İklim ve Afet Analizi", "climate"],
      ["Savunma Planları", "plans"],
      ["Karşılaştırma", "compare"],
    ] as const) {
      await tab(page, name).click();
      await expect(tab(page, name)).toHaveAttribute("aria-selected", "true");
      await expect(page.locator(`#section-${key}`)).toBeVisible();
      expect(params(page).get("section")).toBe(key);
    }

    await tab(page, "Harita").click();
    await expect(page.locator("#section-map")).toBeVisible();
    // Sekmeler arası geçişte şehir, yıl, yol ve bütçe sıfırlanmaz.
    const q = params(page);
    expect(q.get("city")).toBe("izmir");
    expect(q.get("year")).toBe("2053");
    expect(q.get("path")).toBe("resilient");
    expect(q.get("budget")).toBe("90");
    expect(w.errors).toEqual([]);
  });

  test("paylaşılan bağlantı açılışta durumu geri yükler", async ({ page }) => {
    await openApp(page, "city=ankara&year=2035&path=resilient&section=compare&layer=wind");
    await expect(tab(page, "Karşılaştırma")).toHaveAttribute("aria-selected", "true");
    expect(params(page).get("city")).toBe("ankara");
    expect(params(page).get("year")).toBe("2035");
    expect(params(page).get("layer")).toBe("wind");
    await tab(page, "Harita").click();
    await expect(page.getByRole("radio", { name: /Rüzgâr/ }).first()).toHaveAttribute("aria-checked", "true");
  });

  test("geçersiz parametreler yok sayılır", async ({ page }) => {
    const w = watch(page);
    await openApp(page, "city=yok&year=9999&path=x&budget=-5&section=zzz&layer=abc&pt=bad");
    await expect(tab(page, "Harita")).toHaveAttribute("aria-selected", "true");
    expect(w.errors).toEqual([]);
  });

  test("şehir, yıl ve katman seçimi adrese yazılır; yenilemede korunur", async ({ page }) => {
    await openApp(page);
    await page.getByRole("tablist", { name: "Şehir seçimi" }).first().getByRole("tab", { name: /Antalya/ }).click();
    await expect.poll(() => params(page).get("city")).toBe("antalya");
    await page.getByRole("group", { name: "Hızlı yıl seçimi" }).first().getByRole("button", { name: "2035" }).click();
    await expect.poll(() => params(page).get("year")).toBe("2035");
    await page.getByRole("radio", { name: /Sel/ }).first().click();
    await expect.poll(() => params(page).get("layer")).toBe("flood");
    await page.reload();
    expect(params(page).get("city")).toBe("antalya");
    expect(params(page).get("year")).toBe("2035");
    await expect(page.getByRole("radio", { name: /Sel/ }).first()).toHaveAttribute("aria-checked", "true");
  });
});

test.describe("modüller", () => {
  test("karşılaştırma arenası 3 → 2 → 3 şehir", async ({ page }) => {
    await openApp(page, "section=compare");
    const selects = page.getByLabel("Karşılaştırılacak şehir");
    await expect(selects).toHaveCount(3);
    await page.getByRole("button", { name: "Şehri karşılaştırmadan çıkar" }).first().click();
    await expect(selects).toHaveCount(2);
    await page.getByRole("button", { name: /Şehir ekle/ }).click();
    await expect(selects).toHaveCount(3);
    await expect.poll(() => (params(page).get("cmp") ?? "").split(",").length).toBeGreaterThanOrEqual(2);
  });

  test("Bilge çekmecesi açılır ve Esc ile kapanır", async ({ page }) => {
    await openApp(page);
    // Kapalıyken aria-hidden olduğundan erişilebilirlik rolüyle değil nitelikle seçilir.
    const drawer = page.locator('aside[aria-label="Bilge AI asistanı"]');
    await page.getByRole("button", { name: "Bilge AI asistanını aç/kapat" }).click();
    await expect(drawer).toHaveAttribute("aria-hidden", "false");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveAttribute("aria-hidden", "true");
  });

  test("Odak modu açılır, çekmece paneli gösterir, Esc kademeli kapatır", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: /Odak/ }).first().click();
    await expect.poll(() => params(page).get("view")).toBe("focus");
    const dock = page.getByRole("navigation", { name: "Odak modu panelleri" });
    await expect(dock).toBeVisible();
    await dock.getByRole("button", { name: /XAI/ }).click();
    await expect(page.getByRole("button", { name: "Paneli kapat" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Paneli kapat" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dock).toHaveCount(0);
    await expect.poll(() => params(page).get("view")).toBeNull();
  });

  test("Savunma Planları: akordeon ve PDF Rapor düğmesi", async ({ page, context }) => {
    await openApp(page, "section=plans&city=istanbul&year=2053&path=resilient&budget=90");
    await expect(page.getByRole("button", { name: /PDF Rapor/ })).toBeVisible();
    const [popup] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: /PDF Rapor/ }).click()]);
    await popup.waitForLoadState();
    const u = new URL(popup.url());
    expect(u.pathname).toBe("/rapor");
    expect(u.searchParams.get("city")).toBe("istanbul");
    expect(u.searchParams.get("year")).toBe("2053");
    expect(u.searchParams.get("path")).toBe("resilient");
    expect(u.searchParams.get("budget")).toBe("90");
    expect(u.searchParams.get("print")).toBe("1");
  });
});

test.describe("kaynaklar", () => {
  test("kaynaklar sayfası listeyi gösterir", async ({ page }) => {
    await page.goto("/kaynaklar");
    await expect(page.getByRole("heading", { name: "Kaynaklar ve Varsayımlar" })).toBeVisible();
    await expect(page.getByText("ERA5 il bazlı 10 m rüzgar hızı").first()).toBeVisible();
  });
  test("veritabanı bölümü üç tabloyu, sütunlarını ve kaynak bağlantılarını gösterir", async ({ page }) => {
    await page.goto("/kaynaklar");
    await expect(page.getByRole("heading", { name: /Veritabanı \(Supabase\)/ })).toBeVisible();
    for (const t of ["public.il_iklim_yillik", "public.pm25_aylik", "public.il_sinirlari"]) await expect(page.getByText(t, { exact: true })).toBeVisible();
    await expect(page.getByText("siddetli_kuraklik_ay", { exact: true })).toBeVisible();
    await expect(page.getByText("kayitli_sel_sayisi", { exact: true })).toBeVisible();
    await expect(page.getByText(/Devlet Su İşleri/).first()).toBeVisible();
    await expect(page.getByText(/Atmospheric Composition Analysis Group/).first()).toBeVisible();
    await expect(page.getByText(/Varsayım: Kayıt kapsamı/).first()).toBeVisible();
  });
});

test.describe("veri yükleme", () => {
  const backup = JSON.parse(readFileSync("public/data/iklim-yedek.json", "utf8"));
  const json = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

  test("Supabase yokken statik yedekle açılır", async ({ page }) => {
    const w = watch(page);
    let backupHits = 0;
    await openApp(page, "", async () => {
      await page.route("**/data/iklim-yedek.json", (r) => {
        backupHits++;
        return r.continue();
      });
    });
    await expect(tab(page, "Harita")).toHaveAttribute("aria-selected", "true");
    expect(backupHits).toBe(1);
    expect(w.errors).toEqual([]);
  });

  test("Supabase geçersiz biçimde yanıt verirse statik yedeğe düşer", async ({ page }) => {
    let supabaseHits = 0;
    let backupHits = 0;
    await openApp(page, "", async () => {
      await page.route("**/data/iklim-yedek.json", (r) => {
        backupHits++;
        return r.continue();
      });
      await page.route(/supabase\.co\/rest/, (r) => {
        supabaseHits++;
        return r.fulfill(json([]));
      });
    });
    await expect(tab(page, "Harita")).toHaveAttribute("aria-selected", "true");
    expect(supabaseHits).toBeGreaterThan(0);
    expect(backupHits).toBe(1);
  });

  test("Supabase geçerli veri verirse kullanılır, önbelleğe yazılır ve yedek istenmez", async ({ page }) => {
    let backupHits = 0;
    await openApp(page, "", async () => {
      await page.route("**/data/iklim-yedek.json", (r) => {
        backupHits++;
        return r.continue();
      });
      await page.route(/supabase\.co\/rest\/v1\/il_iklim_seri/, (r) => r.fulfill(json(backup.climate)));
      await page.route(/supabase\.co\/rest\/v1\/pm25_il_seri/, (r) => r.fulfill(json(backup.pm25)));
    });
    await expect(tab(page, "Harita")).toHaveAttribute("aria-selected", "true");
    expect(backupHits).toBe(0);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("surhatti:remote:v1") !== null)).toBe(true);
  });

  test("hiçbir kaynak yanıt vermezse hata ekranı çıkar", async ({ page }) => {
    await page.route(/arcgisonline|amazonaws|cartocdn/, (r) => r.abort());
    await page.route(/supabase\.co\/rest/, (r) => r.abort());
    await page.route("**/data/iklim-yedek.json", (r) => r.abort());
    await page.goto("/?demo=1");
    await expect(page.getByRole("heading", { name: "Veri yüklenemedi" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Yeniden dene/ })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Çalışma alanı" })).toHaveCount(0);
  });
});

test.describe("Türkiye sınırı", () => {
  const NOTICE = "Yalnızca Türkiye sınırları içinde analiz yapılabilir";

  test("haritada Türkiye dışına tıklamak uyarı verir ve nokta oluşturmaz; içine tıklamak analiz eder", async ({ page }) => {
    await openApp(page);
    const canvas = page.locator("#section-map canvas.maplibregl-canvas").first();
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(2000);
    const box = (await canvas.boundingBox())!;
    // Sol kenar ortası: Ege / Yunanistan açıkları (Türkiye dışı).
    await page.mouse.click(box.x + 12, box.y + box.height * 0.5);
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(page.getByRole("tab", { name: /Özel Nokta/ })).toHaveCount(0);
    expect(params(page).get("pt")).toBeNull();
    // Harita ortası: Orta Anadolu.
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.55);
    await expect.poll(() => params(page).get("pt")).not.toBeNull();
  });

  test("paylaşılan bağlantıdaki Türkiye dışı nokta yok sayılır; içeridekini açar", async ({ page }) => {
    await openApp(page, "pt=40.1800,44.5100&label=Erivan");
    await page.waitForTimeout(1500);
    expect(params(page).get("pt")).toBeNull();
    await openApp(page, "pt=37.0300,27.4300&label=Bodrum");
    await expect.poll(() => params(page).get("pt")).toBe("37.0300,27.4300");
  });

  test("PDF raporu Türkiye dışı noktayı İstanbul'a düşürür", async ({ page }) => {
    await page.route(/arcgisonline|amazonaws|supabase\.co|open-meteo|cartocdn/, (r) => r.abort());
    await page.goto("/rapor?pt=40.1800,44.5100&label=Erivan&demo=1");
    await expect(page.locator("main.rp-page")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("İstanbul");
  });
});

test.describe("600 yıllık eğri: tarihsel olaylar", () => {
  test("yerel olaylar numaralı, küresel referanslar ayrı; yasaklı ifadeler yok", async ({ page }) => {
    const w = watch(page);
    await openApp(page, "city=ankara&section=climate");
    const sec = page.locator("section", { hasText: "600 Yıllık İklim" }).first();
    await expect(sec).toBeVisible();
    await expect(sec.getByText("Küresel referanslar (yerel olay değildir)")).toBeVisible();
    await expect(sec.getByRole("button", { name: /Çubuk I Barajı açıldı/ })).toBeVisible();
    await expect(sec.getByRole("button", { name: /Paris Anlaşması kabul edildi/ })).toBeVisible();
    const txt = (await sec.innerText()).replace(/\s+/g, " ");
    expect(txt).toMatch(/ERA5 yeniden analiz/i);
    expect(txt).not.toMatch(/Gözlem\b/);
    expect(txt).not.toMatch(/1683|−0,81|Küçük Buzul Çağı dibi/);
    await sec.getByRole("button", { name: /Çubuk I Barajı açıldı/ }).click();
    await expect(sec.getByRole("link", { name: "ASKİ: Ankara suyunun tarihçesi" })).toBeVisible();
    expect(w.errors).toEqual([]);
  });

  test("yerel kaydı olmayan ilde uyarı gösterilir", async ({ page }) => {
    await openApp(page, "pt=37.0,35.3&label=Adana&section=climate");
    const sec = page.locator("section", { hasText: "600 Yıllık İklim" }).first();
    await expect(sec.getByText("Bu il için yerel tarihsel olay henüz eklenmedi").first()).toBeVisible();
    await expect(sec.getByRole("button", { name: /IPCC kuruldu/ })).toBeVisible();
  });
});
