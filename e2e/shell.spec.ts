import { expect, test } from "@playwright/test";

test.describe("public shell", () => {
  test("dark theme is the default and can be switched to light", async ({ page, isMobile }) => {
    test.skip(isMobile, "the theme toggle lives in the desktop navbar");
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Switch to light theme" }).first().click();
    await expect(html).not.toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Switch to dark theme" }).first()).toBeVisible();
  });

  test("home page renders with landmarks and no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.goto("/");
    await expect(page).toHaveTitle(/Formivo/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("skip link moves focus to main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
  });

  test("cookie banner asks once and remembers the choice", async ({ page }) => {
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "Cookies and analytics" });
    await expect(dialog).toBeVisible();

    await page.getByRole("button", { name: "Accept analytics" }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await expect(page.getByRole("dialog", { name: "Cookies and analytics" })).toBeHidden();
  });

  test("security headers are set", async ({ request }) => {
    const response = await request.get("/");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
    expect(response.headers()["x-powered-by"]).toBeUndefined();
    expect(response.headers()["content-security-policy"]).toContain("default-src 'self'");
  });

  test("private areas are not cacheable", async ({ request }) => {
    for (const path of ["/dashboard", "/admin", "/settings"]) {
      const response = await request.get(path);
      expect(response.headers()["cache-control"], path).toContain("no-store");
    }
  });

  test("unknown routes return 404", async ({ page }) => {
    const response = await page.goto("/does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("every navigation and footer link resolves", async ({ page, request }) => {
    await page.goto("/");
    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("header a[href], footer a[href]")).map((anchor) =>
        anchor.getAttribute("href"),
      ),
    );
    const internal = [
      ...new Set(
        hrefs
          .filter((href): href is string => Boolean(href?.startsWith("/")))
          .map((href) => href.split("#")[0] ?? "/")
          .filter((href) => href !== ""),
      ),
    ];

    const broken: string[] = [];
    for (const href of internal) {
      const response = await request.get(href);
      if (response.status() >= 400) broken.push(`${href} -> ${response.status()}`);
    }

    expect(broken).toEqual([]);
  });
});

test.describe("application shells", () => {
  test("developer routes send guests to sign in", async ({ page }) => {
    await page.goto("/forms");
    await expect(page).toHaveURL(
      (url) => url.pathname === "/login" && url.searchParams.get("next") === "/forms",
    );
    await expect(page.getByText("Sign in to Formivo")).toBeVisible();
  });

  test("client routes send guests to sign in", async ({ page }) => {
    await page.goto("/client");
    await expect(page).toHaveURL(
      (url) => url.pathname === "/login" && url.searchParams.get("next") === "/client",
    );
  });

  test("login page collects credentials", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Sign in to Formivo")).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByText("Authentication is not available yet")).toHaveCount(0);
  });
});

test("mobile menu opens, navigates, and closes with Escape", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open main menu" });
  await toggle.click();
  await expect(page.getByRole("button", { name: "Close main menu" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open main menu" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await toggle.click();
  await page
    .getByRole("navigation", { name: "main menu" })
    .getByRole("link", { name: "Pricing" })
    .click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /Pay for forms and submissions/ }),
  ).toBeVisible();
});
