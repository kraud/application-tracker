import { test as setup, expect } from "@playwright/test";
import { AUTH_STATE, EMAIL, PASSWORD } from "./support/env";

setup("signs in with email and password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByPlaceholder("Search applications...")).toBeVisible();
  await page.context().storageState({ path: AUTH_STATE });
});
