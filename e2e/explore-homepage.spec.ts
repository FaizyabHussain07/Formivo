import { test, expect } from "@playwright/test";

test.describe("homepage conversion paths", () => {
  test("start free leads to the signup form", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Start free" }).first().click();
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByText("Create your workspace")).toBeVisible();
  });

  test("explore pricing leads to pricing", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Explore pricing" }).first().click();
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
