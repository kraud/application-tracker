import { test, expect, rowOf, PDF } from "./support/fixtures";
import { seedLatexCv } from "./support/db";
import { BASE_URL } from "./support/env";

test("upload a CV to the library, attach it to an application, delete it", async ({ page }) => {
  await page.goto("/dashboard/cvs");
  await page.getByRole("button", { name: "Upload CV" }).first().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox").first().fill("General CV");
  await sheet.locator('input[type="file"]').setInputFiles(PDF);
  await sheet.getByRole("button", { name: /upload|save/i }).last().click();
  await expect(page.getByRole("heading", { name: "General CV" })).toBeVisible();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Add Application" }).click();
  await page.getByLabel("Company *").fill("Hooli");
  await page.getByLabel("Position *").fill("Engineer");
  await page.getByRole("combobox").filter({ hasText: "Upload new file" }).click();
  await page.getByRole("option", { name: "[PDF] General CV" }).click();
  await page.getByRole("button", { name: "Add Application" }).click();
  await expect(rowOf(page, "Hooli").getByRole("button", { name: "CV", exact: true })).toBeVisible();

  // The picked library CV must not carry over to the next application.
  await page.getByRole("button", { name: "New Application", exact: true }).click();
  await expect(page.getByRole("combobox").filter({ hasText: "Upload new file" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/dashboard/cvs");
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No CVs yet")).toBeVisible();
});

test("the custom CV wizard pre-fills a new application", async ({ page, userId }) => {
  await seedLatexCv(
    userId,
    "LaTeX CV",
    "\\documentclass{article}\\begin{document}Built web apps.\\end{document}",
  );
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("menuitem", { name: /custom cv/i }).click();

  await page.getByPlaceholder("https://...").fill(`${BASE_URL}/login`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("combobox").filter({ hasText: "Choose a CV" }).click();
  await page.getByRole("option", { name: "LaTeX CV" }).click();
  await page.getByRole("button", { name: "Suggest changes" }).click();
  await page.getByRole("button", { name: "Select all" }).click();
  await page.getByRole("button", { name: /implement \d+ change/i }).click();
  await page.getByRole("button", { name: "Create application" }).click();

  await expect(page.getByRole("heading", { name: "New Application" })).toBeVisible();
  await expect(page.getByLabel("Job URL")).toHaveValue(`${BASE_URL}/login`);
  await expect(page.getByLabel("Position *")).toHaveValue("Senior Frontend Engineer");
  await expect(page.getByLabel("Company *")).toHaveValue("Acme Corp");
});
