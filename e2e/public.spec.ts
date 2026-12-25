import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { level: 1, name });

const PUBLIC_PAGES: [path: string, title: RegExp][] = [
  ["/about", /Connecting Communities Through Safe Rides/],
  ["/features", /What Makes\s*Go Journy Special/],
  ["/contact", /Get in Touch/],
  ["/privacy", /Privacy Policy/],
  ["/help", /Frequently Asked Questions/],
  ["/login", /Login to your account/],
  ["/register", /Register your account/],
  ["/forgot-password", /Forgot your password/],
  ["/reset-password", /Invalid Reset Link/],
  ["/reset-password?token=abc", /Reset your password/],
];

for (const [path, title] of PUBLIC_PAGES) {
  test(`${path} loads directly`, async ({ page }) => {
    await page.goto(path);
    await expect(heading(page, title)).toBeVisible();
  });
}

test("home shows all sections with data from the API", async ({
  page,
  api,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const stats = page.getByRole("list", { name: "Platform statistics" });
  await expect(stats.getByText("7,654+", { exact: true })).toBeVisible();

  const testimonial = page.getByText("Very careful driver");
  await testimonial.scrollIntoViewIfNeeded();
  await expect(testimonial).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Stay Updated" }),
  ).toBeVisible();
  // Guard against an endless refetch of the failed profile query.
  expect(api.profileRequests).toBeLessThan(5);
});

test("home tabs switch between rider and driver steps", async ({ page }) => {
  await page.goto("/");
  // TabsTrigger drops its aria-label, so the tabs have no name on desktop.
  const rider = page.getByRole("tab").nth(0);
  const driver = page.getByRole("tab").nth(1);
  await expect(rider).toHaveAttribute("aria-selected", "true");
  await driver.click();
  await expect(driver).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText("Per Hour")).toBeVisible();
  await expect(panel.getByText("Average Wait")).toHaveCount(0);
});

test("header, footer and page links move between pages", async ({ page }) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  const footer = page.getByRole("contentinfo");

  for (const [name, path, title] of [
    ["About", "/about", /Connecting Communities/],
    ["Help", "/help", /Frequently Asked Questions/],
    ["Contact", "/contact", /Get in Touch/],
    ["Privacy", "/privacy", /Privacy Policy/],
  ] as const) {
    await header.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(heading(page, title)).toBeVisible();
  }

  await header.getByRole("link", { name: "Book Ride" }).click();
  await expect(page).toHaveURL("/book-ride");
  await expect(page.getByText("Request Your Ride")).toBeVisible();

  for (const [name, path, title] of [
    ["About Us", "/about", /Connecting Communities/],
    ["Features", "/features", /What Makes/],
    ["Contact", "/contact", /Get in Touch/],
    ["Privacy", "/privacy", /Privacy Policy/],
    ["Help", "/help", /Frequently Asked Questions/],
  ] as const) {
    await footer.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(heading(page, title)).toBeVisible();
  }

  await header.getByRole("link", { name: "Sign Up" }).click();
  await expect(page).toHaveURL("/register");
  await page.getByRole("link", { name: "Login" }).click();
  await expect(page).toHaveURL("/login");
  await page.getByRole("link", { name: "Reset password" }).click();
  await expect(page).toHaveURL("/forgot-password");
  await expect(heading(page, /Forgot your password/)).toBeVisible();
});

test("back and forward restore the page", async ({ page }) => {
  await page.goto("/about");
  const header = page.getByRole("banner");
  await header.getByRole("link", { name: "Help", exact: true }).click();
  await expect(heading(page, /Frequently Asked/)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/about");
  await expect(heading(page, /Connecting Communities/)).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL("/help");
  await expect(heading(page, /Frequently Asked/)).toBeVisible();
});

test("an unknown path shows the router's 404 screen", async ({
  page,
  allowError,
}) => {
  // The app has no not-found route, so React Router logs the 404.
  allowError(/No route matches URL|ErrorResponse/);
  await page.goto("/no-such-page");
  await expect(page.getByText("404 Not Found")).toBeVisible();
});

test.describe("phone viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the mobile menu navigates", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    await expect(
      header.getByRole("link", { name: "About", exact: true }),
    ).toBeHidden();
    await header.getByRole("button", { name: "mobile menu" }).click();
    const menu = page.getByRole("dialog");
    await menu.getByRole("link", { name: "About", exact: true }).click();
    await expect(page).toHaveURL("/about");
    await expect(heading(page, /Connecting Communities/)).toBeVisible();
  });
});

test("the theme switch changes the theme and keeps it", async ({ page }) => {
  await page.goto("/about");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.getByRole("menuitem", { name: "Dark" }).click();
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.getByRole("menuitem", { name: "Light" }).click();
  await expect(html).toHaveClass(/light/);
});

test("help search filters questions and opens an answer", async ({ page }) => {
  await page.goto("/help");
  await page.getByPlaceholder("Search for answers...").fill("schedule a ride");
  const question = page.getByRole("button", {
    name: "Can I schedule a ride in advance?",
  });
  await expect(question).toBeVisible();
  await expect(
    page.getByRole("button", { name: "How do I become a driver?" }),
  ).toHaveCount(0);
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "true");
});

test("payment result pages load", async ({ page }) => {
  await page.goto("/payment/success?transactionId=tx-1&amount=25");
  await expect(page.getByText("Processing Payment")).toBeVisible();
  await expect(page.getByText("Payment Successful!")).toBeVisible();
  await expect(page.getByText("tx-1")).toBeVisible();
  await page.goto("/payment/fail");
  await expect(page.getByText("Payment Failed", { exact: true })).toBeVisible();
  await page.goto("/payment/cancel");
  await expect(
    page.getByText("Payment Cancelled", { exact: true }),
  ).toBeVisible();
});
