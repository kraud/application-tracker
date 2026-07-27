import { test, expect } from "@playwright/test";

const EMAIL = process.env.E2E_USER_EMAIL!;
const PASSWORD = process.env.E2E_USER_PASSWORD!;

test("happy path: login → create → delete", async ({ page }) => {
  // 1. Login via seeded test user
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();

  // 2. Dashboard loads — wait for New Application button
  await page.getByRole("button", { name: /new application/i }).click();

  // 3. Fill the form
  await page.getByLabel("Company *").fill("Acme Corp");
  await page.getByLabel("Position *").fill("Staff Engineer");
  await page.getByRole("button", { name: "Add Application" }).click();

  // 4. Row appears
  await expect(page.getByText("Acme Corp")).toBeVisible();

  // 5. Delete the row (no confirm dialog — deletes immediately)
  await page.getByRole("button", { name: /delete acme corp application/i }).click();
  await expect(page.getByText("Acme Corp")).toHaveCount(0);
});
