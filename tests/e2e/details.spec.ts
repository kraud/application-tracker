import { test, expect } from "./support/fixtures";
import { seedApplication } from "./support/db";

test("an application can be read without entering edit mode", async ({ page, userId }) => {
  await seedApplication(userId, {
    company: "Globex",
    position_title: "Backend Engineer",
    contact_name: "Dana Smith",
    notes: "Second interview on Friday",
  });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "View Globex application" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Dana Smith");
  await expect(dialog).toContainText("Second interview on Friday");
  await expect(dialog.getByRole("textbox")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "Backend Engineer" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { name: "Edit Application" })).toBeVisible();
  await expect(page.getByLabel("Position *")).toHaveValue("Backend Engineer");
});
