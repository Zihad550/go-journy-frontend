import type { Page } from "@playwright/test";
import { expect, login, openUserMenuItem, test } from "./fixtures";

const sidebar = (page: Page, name: string) =>
  page
    .locator('[data-sidebar="sidebar"]')
    .getByRole("link", { name, exact: true });

for (const path of [
  "/rider/analytics",
  "/driver/earnings",
  "/admin/user-management",
  "/driver-registration",
]) {
  test(`a guest on ${path} goes to the login page`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
    await expect(
      page.getByRole("heading", { name: "Login to your account" }),
    ).toBeVisible();
  });
}

for (const [email, path] of [
  ["rider@example.com", "/driver/analytics"],
  ["rider@example.com", "/admin/analytics"],
  ["driver@example.com", "/rider/analytics"],
  ["driver@example.com", "/admin/analytics"],
  ["admin@example.com", "/rider/analytics"],
  ["admin@example.com", "/driver/analytics"],
] as const) {
  test(`${email} cannot open ${path}`, async ({ page, allowError }) => {
    // The app has no /unauthorized route, so React Router logs a 404.
    allowError(/No route matches URL|ErrorResponse/);
    await login(page, email);
    await page.goto(path);
    await expect(page).toHaveURL("/unauthorized");
    await expect(page.getByText("404 Not Found")).toBeVisible();
  });
}

test("a rider opens each dashboard page", async ({ page }) => {
  await login(page, "rider@example.com");
  await openUserMenuItem(page, "Dashboard");
  await expect(page).toHaveURL("/rider/analytics");
  await expect(page.getByText("$75.50").first()).toBeVisible();

  await sidebar(page, "Ride History").click();
  await expect(page).toHaveURL("/rider/ride-history");
  await expect(page.getByText("Total Rides")).toBeVisible();
  await expect(page.getByText("$25", { exact: true })).toBeVisible();

  await sidebar(page, "My Reviews").click();
  await expect(page).toHaveURL("/rider/my-reviews");
  await expect(page.getByText("Very careful driver")).toBeVisible();
});

test("a driver opens each dashboard page", async ({ page }) => {
  await login(page, "driver@example.com");
  await openUserMenuItem(page, "Dashboard");
  await expect(page).toHaveURL("/driver/analytics");
  await expect(
    page.getByRole("heading", { name: "Driver Analytics" }),
  ).toBeVisible();
  await expect(page.getByText("$987.65").first()).toBeVisible();

  await sidebar(page, "Ride History").click();
  await expect(page).toHaveURL("/driver/ride-history");
  await expect(page.getByText("Track all rides you've driven")).toBeVisible();

  await sidebar(page, "Earnings").click();
  await expect(page).toHaveURL("/driver/earnings");
  await expect(page.getByText("$1,234.50").first()).toBeVisible();

  await sidebar(page, "Find Rides").click();
  await expect(page).toHaveURL("/driver/find-rides");
  await expect(page.getByText("Available Ride Requests")).toBeVisible();
});

for (const email of ["admin@example.com", "super@example.com"] as const) {
  test(`${email} opens each admin page`, async ({ page }) => {
    await login(page, email);
    await openUserMenuItem(page, "Dashboard");
    await expect(page).toHaveURL("/admin/analytics");
    await expect(
      page.getByRole("heading", { name: "Analytics Dashboard" }),
    ).toBeVisible();
    await expect(page.getByText("4321")).toBeVisible();

    await sidebar(page, "Ride Oversight").click();
    await expect(page).toHaveURL("/admin/ride-oversight");
    await expect(page.getByRole("cell", { name: "$25.00" })).toBeVisible();
    await page.getByRole("button", { name: "Details" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByRole("button", { name: "Analytics", exact: true }).click();
    await expect(page.getByText("555.55")).toBeVisible();

    await sidebar(page, "User Management").click();
    await expect(page).toHaveURL("/admin/user-management");
    await page.getByPlaceholder(/Search users/).fill("driver@");
    await expect(page.getByRole("row")).toHaveCount(2);
    await expect(
      page.getByRole("cell", { name: /driver@example.com/ }),
    ).toBeVisible();

    await sidebar(page, "Driver Registration Management").click();
    await expect(page).toHaveURL("/admin/driver-management");
    await expect(
      page.getByRole("heading", { name: "Driver Management" }),
    ).toBeVisible();
    await expect(page.getByText("Driver Tester")).toBeVisible();
  });
}

test("the profile page switches tabs and logout ends the session", async ({
  page,
}) => {
  await login(page, "rider@example.com");
  await openUserMenuItem(page, "Profile");
  await expect(page).toHaveURL("/profile");
  await expect(page.getByLabel("Full Name")).toHaveValue("Rider Tester");
  await page.getByRole("tab", { name: "Change Password" }).click();
  await page.getByRole("button", { name: "Change Password" }).click();
  await expect(page.getByText("Current password is required")).toBeVisible();
  await page.getByRole("link", { name: "Back to Home" }).click();
  await expect(page).toHaveURL("/");
  await openUserMenuItem(page, "Logout");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Login" }),
  ).toBeVisible();
  await page.goto("/rider/analytics");
  await expect(page).toHaveURL("/login");
});

test("a rider registers as a driver", async ({ page, api, allowError }) => {
  // A rider without an application has no driver profile.
  allowError(/status of 404.*\/drivers\/profile/);
  api.driverProfile = null;
  await login(page, "rider@example.com");
  await openUserMenuItem(page, "Become a Driver");
  await expect(page).toHaveURL("/driver-registration");
  const submit = page.locator('button[type="submit"]');
  await submit.click();
  await expect(page.getByText("Vehicle name is required")).toBeVisible();
  await expect(page.getByText("Vehicle model is required")).toBeVisible();
  await expect(page.getByText("Experience is required")).toBeVisible();
  await page.getByLabel("Vehicle Name").fill("Toyota Axio");
  await page.getByLabel("Vehicle Model").fill("2020");
  await page.getByLabel(/Experience/).fill("4");
  await submit.click();
  await expect(page.getByText("Pending Review")).toBeVisible();
  expect(api.writes.at(-1)).toEqual({
    request: "PATCH /drivers/register",
    body: { vehicle: { name: "Toyota Axio", model: "2020" }, experience: 4 },
  });
});
