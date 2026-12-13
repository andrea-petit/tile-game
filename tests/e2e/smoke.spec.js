import { expect, test } from "@playwright/test";

test.describe("TRIADA — smoke", () => {
  test("carga el menú, valida el nickname y permite pausar", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/");
    await page.bringToFront();
    await expect(page).toHaveTitle(/TRIADA/);
    await expect(page.locator("#start-screen")).toBeVisible();
    await expect(page.locator("#webgl-fallback")).toBeHidden();

    await page.locator("#nickname-form button[type=submit]").click();
    await expect(page.locator("#nickname-error")).toContainText("2 y 14");

    await page.locator("#nickname").fill("Nova");
    await page.locator("#nickname-form button[type=submit]").click();

    await expect(page.locator("#game-hud")).toBeVisible();
    await expect(page.locator("#game-score")).toHaveText("0");
    await expect(page.locator("#health-value")).toHaveText("100");
    await expect(page.locator("#sector-banner")).toBeHidden({ timeout: 20_000 });

    await page.keyboard.press("p");
    await expect(page.locator("#pause-screen")).toBeVisible();
    await page.keyboard.press("p");
    await expect(page.locator("#pause-screen")).toBeHidden();

    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("triada.nickname")))
      .toBe("Nova");

    expect(pageErrors).toEqual([]);
  });

  test("el sector 05 arranca con la oleada básica y sin el jefe", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    // Desbloquea toda la campaña: el menú selecciona el último sector.
    await page.addInitScript(() => {
      localStorage.setItem("triada.campaign.v1", JSON.stringify({ unlocked: 5, bestSector: 5 }));
      localStorage.setItem("triada.nickname", "Nova");
    });

    await page.goto("/");
    await page.bringToFront();
    await expect(page.locator("#start-screen")).toBeVisible();
    await expect(page.locator(".sector-node[data-sector='4']")).toHaveClass(/is-selected/);
    await page.locator("#nickname").fill("Nova");
    await page.locator("#nickname-form button[type=submit]").click();

    await expect(page.locator("#game-hud")).toBeVisible();
    await expect(page.locator("#sector-banner")).toBeHidden({ timeout: 20_000 });
    // Fase 1: 4 hostiles de la primera oleada, 8 en total, sin barra de jefe.
    await expect(page.locator("#enemy-total")).toHaveText("/8");
    await expect(page.locator("#enemy-count")).toHaveText("4");
    await expect(page.locator("#hostile-status")).toContainText("Oleada 1/2");
    await expect(page.locator("#boss-bar")).toBeHidden();

    expect(pageErrors).toEqual([]);
  });
});
