import { test as base, expect, type Page, type Route } from "@playwright/test";
import { ensureTestUser, resetUserData } from "./db";

/** Every test starts with an empty account. */
export const test = base.extend<{ userId: string }>({
  userId: [
    async ({}, use) => {
      const id = await ensureTestUser();
      await resetUserData(id);
      await use(id);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Holds back server actions (the app's saves) until `release()` or `fail()`,
 * so a test can look at the screen while a save is in flight.
 */
export async function holdServerActions(page: Page) {
  const held: Route[] = [];
  let open = false;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const isAction = request.method() === "POST" && !!request.headers()["next-action"];
    if (!isAction || open) return route.fallback();
    held.push(route);
  });
  return {
    async release() {
      open = true;
      await Promise.all(held.splice(0).map((route) => route.fallback()));
    },
    async fail() {
      await expect.poll(() => held.length).toBeGreaterThan(0);
      await Promise.all(held.splice(0).map((route) => route.abort()));
    },
  };
}

/** The table row of one company. */
export function rowOf(page: Page, company: string) {
  return page.getByRole("row").filter({ hasText: company });
}

export const PDF = {
  name: "document.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"),
};
