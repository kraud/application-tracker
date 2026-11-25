import { test, expect } from "./support/fixtures";

test.use({ storageState: { cookies: [], origins: [] } });

test("a signed-out visitor is sent to the login page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
