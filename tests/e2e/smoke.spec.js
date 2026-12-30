import { test, expect } from "@playwright/test";

test("basic move e2-e4 and AI response", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".board")).toBeVisible();
  await expect(page.locator(".square[data-square='e2']")).toBeVisible();

  await page.locator(".square[data-square='e2']").click();
  await page.locator(".square[data-square='e4']").click();

  const status = page.locator("#status");
  await expect(status).not.toHaveText("Your turn", { timeout: 15000 });
});
