import { test, expect, rowOf, PDF } from "./support/fixtures";
import { getApplicationRows, seedApplication } from "./support/db";

test("create an application with files, edit it, then delete it", async ({ page, userId }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Add Application" }).click();

  await page.getByLabel("Company *").fill("Acme Corp");
  await page.getByLabel("Position *").fill("Staff Engineer");
  await page.getByLabel("Notes").fill("Referred by a friend");
  const files = page.locator('input[type="file"]');
  await files.nth(0).setInputFiles(PDF);
  await files.nth(1).setInputFiles(PDF);
  await page.getByRole("button", { name: "Add Application" }).click();

  const row = rowOf(page, "Acme Corp");
  await expect(row).toContainText("Staff Engineer");
  await expect(row.getByRole("button", { name: "CV", exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "CL", exact: true })).toBeVisible();

  const popup = page.waitForEvent("popup");
  await row.getByRole("button", { name: "CV", exact: true }).click();
  await (await popup).close();

  await row.getByRole("button", { name: "Edit Acme Corp application" }).click();
  await page.getByLabel("Position *").fill("Principal Engineer");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(row).toContainText("Principal Engineer");

  await row.getByRole("button", { name: "Delete Acme Corp application" }).click();
  await expect(page.getByText("No applications yet")).toBeVisible();
  expect(await getApplicationRows(userId)).toEqual([]);
});

test("search, status, company and archived filters narrow the table", async ({ page, userId }) => {
  await seedApplication(userId, { company: "Globex", position_title: "Backend Engineer" });
  await seedApplication(userId, {
    company: "Initech",
    position_title: "Frontend Engineer",
    status: "Interviewing",
  });
  await seedApplication(userId, {
    company: "Umbrella",
    position_title: "Data Analyst",
    status: "Archived",
  });
  await page.goto("/dashboard");

  await expect(rowOf(page, "Globex")).toBeVisible();
  await expect(rowOf(page, "Umbrella")).toHaveCount(0);
  await page.getByRole("switch").click();
  await expect(rowOf(page, "Umbrella")).toBeVisible();

  await page.getByPlaceholder("Search applications...").fill("frontend");
  await expect(rowOf(page, "Initech")).toBeVisible();
  await expect(rowOf(page, "Globex")).toHaveCount(0);
  await page.getByPlaceholder("Search applications...").fill("");

  await page.getByRole("combobox").filter({ hasText: /all statuses/i }).click();
  await page.getByRole("option", { name: "Interviewing" }).click();
  await expect(rowOf(page, "Initech")).toBeVisible();
  await expect(rowOf(page, "Globex")).toHaveCount(0);
  await page.getByRole("combobox").filter({ hasText: "Interviewing" }).first().click();
  await page.getByRole("option", { name: "All statuses" }).click();

  await page.getByPlaceholder("Filter companies...").click();
  await page.getByRole("option", { name: "Globex" }).click();
  await page.keyboard.press("Escape");
  await expect(rowOf(page, "Globex")).toBeVisible();
  await expect(rowOf(page, "Initech")).toHaveCount(0);
});
