import type { Locator } from "@playwright/test";
import { test, expect, rowOf } from "./support/fixtures";
import { seedApplication } from "./support/db";

const LONG_COMPANY = "The Extraordinarily Long Named International Consolidated Holdings Company";
const LONG_POSITION =
  "Senior Principal Full Stack Software Engineer for Distributed Platforms, Developer Experience and Internal Tooling (Remote, Europe)";

const isTruncated = (el: Locator) => el.evaluate((node) => node.scrollWidth > node.clientWidth);
const width = async (el: Locator) => (await el.boundingBox())!.width;

for (const size of [
  { width: 1280, height: 800 },
  { width: 1512, height: 982 },
  { width: 2560, height: 1440 },
]) {
  test(`long names are cut off and the table fits at ${size.width}px`, async ({ page, userId }) => {
    await page.setViewportSize(size);
    await seedApplication(userId, { company: LONG_COMPANY, position_title: LONG_POSITION });
    await page.goto("/dashboard");
    await expect(page.getByRole("row")).toHaveCount(2);

    const container = page.locator('[data-slot="table-container"]');
    expect(await isTruncated(container)).toBe(false);
    expect(await isTruncated(page.getByRole("button", { name: LONG_POSITION }))).toBe(
      // The widest screen has room for more of the title, but this one is longer still.
      true,
    );
  });
}

test("hovering a cut-off name shows it in full", async ({ page, userId }) => {
  await seedApplication(userId, { company: LONG_COMPANY, position_title: LONG_POSITION });
  await seedApplication(userId, { company: "Globex", position_title: "Designer" });
  await page.goto("/dashboard");
  const tooltip = page.locator('[data-slot="tooltip-content"]');

  await rowOf(page, "Globex").getByText("Globex", { exact: true }).hover();
  await page.waitForTimeout(1200);
  await expect(tooltip).toHaveCount(0);

  await page.getByText(LONG_COMPANY, { exact: true }).hover();
  await expect(tooltip).toHaveText(LONG_COMPANY);
  await page.getByRole("button", { name: LONG_POSITION }).hover();
  await expect(tooltip).toHaveText(LONG_POSITION);
});

test("columns are only as wide as their content needs", async ({ page, userId }) => {
  await seedApplication(userId, { company: "Globex", position_title: "Designer" });
  await page.setViewportSize({ width: 1512, height: 982 });
  await page.goto("/dashboard");
  const title = page.getByRole("button", { name: "Designer" });
  expect(await isTruncated(title)).toBe(false);
  expect(await width(title)).toBeLessThan(200);
});

test("the page uses more of a large screen and keeps its laptop width", async ({ page }) => {
  const main = page.getByRole("main");
  await page.setViewportSize({ width: 1512, height: 982 });
  await page.goto("/dashboard");
  expect(await width(main)).toBeLessThanOrEqual(1230);
  await page.setViewportSize({ width: 2560, height: 1440 });
  expect(await width(main)).toBeGreaterThanOrEqual(1900);
});

test("the form puts the contact fields side by side and gives notes room", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Add Application" }).click();
  const person = page.getByLabel("Contact Person");
  const email = page.getByLabel("Contact Email");
  await expect(email).toBeVisible();
  await expect
    .poll(async () => (await person.boundingBox())!.y - (await email.boundingBox())!.y)
    .toBe(0);
  expect((await page.getByLabel("Notes").boundingBox())!.height).toBeGreaterThanOrEqual(160);
});
