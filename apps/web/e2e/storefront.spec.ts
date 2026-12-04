import { test, expect, type Page } from "@playwright/test";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin123";

async function waitForHydration(page: Page) {
  await page.waitForLoadState("networkidle");
  await expect(
    page
      .locator("header")
      .getByRole("link", { name: "Login" })
      .or(page.locator("header").getByRole("button", { name: "Logout" }))
  ).toBeVisible();
}

test.describe("Maranatha E2E", () => {
  test("home and products page render SSR product cards", async ({ page }) => {
    await page.goto("/");
    const homeCards = page.locator('main a[href^="/products/"]');
    await expect(homeCards.first()).toBeVisible();

    await page.goto("/products");
    const productCards = page.locator('main a[href^="/products/"]');
    await expect(productCards.first()).toBeVisible();
  });

  test("add to cart updates badge and persists qty across reload", async ({ page }) => {
    await page.goto("/products");
    await waitForHydration(page);
    await page.locator('main a[href^="/products/"]').first().click();
    await expect(page).toHaveURL(/\/products\/\d+$/);
    await waitForHydration(page);

    await page.getByRole("button", { name: "Tambah ke Cart" }).click();
    const badge = page.getByTestId("cart-badge");
    await expect(badge).toHaveText("1");

    await page.reload();
    await expect(badge).toHaveText("1");
  });

  test("checkout creates pending order and admin approve marks it paid", async ({ page }) => {
    await page.goto("/products");
    await waitForHydration(page);
    await page.locator('main a[href^="/products/"]').first().click();
    await expect(page).toHaveURL(/\/products\/\d+$/);
    await waitForHydration(page);

    await page.getByRole("button", { name: "Tambah ke Cart" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");

    await page.goto("/checkout");
    await waitForHydration(page);
    await page.locator("#name").fill("Budi E2E");
    await page.locator("#email").fill("budi.e2e@example.com");
    await page.locator("#phone").fill("08123456789");
    await page.locator("#address").fill("Jl. Surya Sumantri No. 65, Bandung");
    await page.locator('form button[type="submit"]').click();

    await expect(page).toHaveURL(/\/order\/ORD-[A-Z0-9]{8}$/);
    const orderCode = page.url().split("/").pop()!;

    await expect(page.getByText("Menunggu Pembayaran")).toBeVisible();
    await expect(page.getByText("Instruksi Pembayaran")).toBeVisible();

    await page.goto("/admin");
    await waitForHydration(page);
    await page.locator("#password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Masuk" }).click();

    const orderCard = page.locator("div.p-4", { hasText: orderCode });
    await expect(orderCard).toBeVisible();
    await orderCard.getByRole("button", { name: "Approve" }).click();
    await expect(orderCard).toBeHidden();

    await page.goto(`/order/${orderCode}`);
    await expect(page.getByText("Sudah Dibayar")).toBeVisible();
  });

  test("member register, login, and logout flow", async ({ page }) => {
    const email = `e2e-${Date.now()}@example.com`;
    const name = "Member E2E";

    await page.goto("/register");
    await waitForHydration(page);
    await page.locator("#name").fill(name);
    await page.locator("#email").fill(email);
    await page.locator("#password").fill("secret123");
    await page.getByRole("button", { name: "Daftar" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("header").getByText(name)).toBeVisible();
    await page.getByRole("button", { name: "Logout" }).click();

    const loginLink = page.locator("header").getByRole("link", { name: "Login" });
    await expect(loginLink).toBeVisible();

    await loginLink.click();
    await expect(page).toHaveURL(/\/login$/);
    await waitForHydration(page);
    await page.locator("#email").fill(email);
    await page.locator("#password").fill("secret123");
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("header").getByText(name)).toBeVisible();
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(loginLink).toBeVisible();
  });
});
