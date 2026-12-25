import { test as base, expect, type Page } from "@playwright/test";
import { type Email, MockApi } from "./mock-api";

interface Fixtures {
  api: MockApi;
  /** Accept console errors that match, for a test that expects them. */
  allowError: (pattern: RegExp) => void;
}

export const test = base.extend<Fixtures>({
  api: [
    async ({ page }, provide) => {
      const api = new MockApi();
      await api.install(page);
      await provide(api);
      expect(api.unmocked).toEqual([]);
    },
    { auto: true },
  ],
  allowError: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      const allowed: RegExp[] = [
        // The API answers a guest with 404, and Chromium logs each one. withAuth
        // also mounts a protected page while the profile request is pending.
        /status of 404.*\/api\/v1\//,
      ];
      page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        errors.push(`${message.text()} (${message.location().url})`);
      });
      await provide((pattern) => allowed.push(pattern));
      const unexpected = errors.filter(
        (error) => !allowed.some((pattern) => pattern.test(error)),
      );
      expect(unexpected).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Logs in through the real form. Only the API answer is a mock. */
export const login = async (page: Page, email: Email) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByText("Logged in successfully")).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "User menu" })).toBeVisible();
};

export const openUserMenuItem = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "User menu" }).click();
  await page.getByRole("menuitem", { name }).click();
};
