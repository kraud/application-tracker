import { test, expect, rowOf, holdServerActions } from "./support/fixtures";
import { getApplicationRows, seedApplication } from "./support/db";

test("a status change shows at once, with an indicator until it is saved", async ({ page, userId }) => {
  await seedApplication(userId, { company: "Globex", position_title: "Backend Engineer" });
  await page.goto("/dashboard");
  const status = page.getByRole("combobox", { name: "Status for Globex" });
  const indicator = rowOf(page, "Globex").getByRole("status", { name: "Saving status" });
  const actions = await holdServerActions(page);

  await status.click();
  await page.getByRole("option", { name: "Interviewing" }).click();
  await expect(status).toContainText("Interviewing");
  await expect(indicator).toBeVisible();

  await actions.release();
  await expect(indicator).toHaveCount(0);
  await expect(status).toContainText("Interviewing");
  expect((await getApplicationRows(userId))[0].status).toBe("Interviewing");
});

test("a status change that fails goes back and says so", async ({ page, userId }) => {
  await seedApplication(userId, { company: "Globex", position_title: "Backend Engineer" });
  await page.goto("/dashboard");
  const status = page.getByRole("combobox", { name: "Status for Globex" });
  const actions = await holdServerActions(page);

  await status.click();
  await page.getByRole("option", { name: "Offer" }).click();
  await actions.fail();

  await expect(page.getByText("Could not update the status")).toBeVisible();
  await expect(status).toContainText("Applied");
});

test("the form shows that it is saving, and survives a failure", async ({ page, userId }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Add Application" }).click();
  await page.getByLabel("Company *").fill("Globex");
  await page.getByLabel("Position *").fill("Backend Engineer");
  const actions = await holdServerActions(page);

  await page.getByRole("button", { name: "Add Application" }).click();
  await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await actions.fail();
  await expect(page.getByText("Could not save the application")).toBeVisible();
  await expect(page.getByLabel("Position *")).toHaveValue("Backend Engineer");

  await actions.release();
  await page.getByRole("button", { name: "Add Application" }).click();
  await expect(rowOf(page, "Globex")).toBeVisible();
  expect(await getApplicationRows(userId)).toHaveLength(1);
});
