import { expect, login, test } from "./fixtures";

test("a guest picks a location on the map and keeps it after login", async ({
  page,
  api,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Book Ride" }).click();
  await expect(page).toHaveURL("/book-ride");

  await page.getByRole("button", { name: "Request Ride Now" }).click();
  await expect(page.getByText("Pickup latitude is required")).toBeVisible();
  await expect(page.getByText("Price is required")).toBeVisible();

  await page.getByRole("button", { name: "Select on Map" }).first().click();
  await expect(page.getByText("Select Pickup Location", { exact: true })).toBeVisible();
  const confirm = page.getByRole("button", { name: "Confirm Location" });
  await expect(confirm).toBeDisabled();
  const map = page.getByRole("region", { name: "Map" });
  await expect(map).toBeVisible();
  await expect.poll(() => api.mapStyleRequests).toBeGreaterThan(0);
  await map.click({ position: { x: 200, y: 150 } });
  await expect(page.getByText(/Selected: 23\.\d+, 90\.\d+/)).toBeVisible();
  await confirm.click();
  await expect(page.getByPlaceholder("e.g., 23.8103")).toHaveValue(/^23\./);
  await expect(page.getByPlaceholder("e.g., 90.4125")).toHaveValue(/^90\./);

  await page.getByPlaceholder("e.g., 23.7515").fill("23.7515");
  await page.getByPlaceholder("e.g., 90.3753").fill("90.3753");
  await page.getByPlaceholder("25.00").fill("30");
  await page.getByRole("button", { name: "Request Ride Now" }).click();
  await expect(page).toHaveURL("/login?redirect=%2Fbook-ride");

  await page.getByRole("button", { name: "Demo Rider" }).click();
  await expect(page).toHaveURL("/book-ride");
  await expect(page.getByPlaceholder("e.g., 23.7515")).toHaveValue("23.7515");
  await expect(page.getByPlaceholder("25.00")).toHaveValue("30");
});

test("a rider requests a ride, sees it on the map and cancels it", async ({
  page,
  api,
}) => {
  await login(page, "rider@example.com");
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Book Ride" })
    .click();
  // The home page has the same form, so wait for the route change.
  await expect(page).toHaveURL("/book-ride");
  await page.getByPlaceholder("e.g., 23.8103").fill("23.8103");
  await page.getByPlaceholder("e.g., 90.4125").fill("90.4125");
  await page.getByPlaceholder("e.g., 23.7515").fill("23.7515");
  await page.getByPlaceholder("e.g., 90.3753").fill("90.3753");
  await page.getByPlaceholder("25.00").fill("30");
  await page.getByRole("button", { name: "Request Ride Now" }).click();

  await expect(page.getByText("Live Map")).toBeVisible();
  await expect(page.getByRole("region", { name: "Map" })).toBeVisible();
  await expect(page.locator(".mapboxgl-marker")).toHaveCount(2);
  await expect.poll(() => api.mapStyleRequests).toBeGreaterThan(0);
  expect(api.writes.at(-1)).toEqual({
    request: "POST /rides/request",
    body: {
      pickupLocation: { lat: "23.8103", lng: "90.4125" },
      destination: { lat: "23.7515", lng: "90.3753" },
      price: 30,
    },
  });

  await page.getByRole("button", { name: "Cancel Ride" }).click();
  await expect(page.getByText("Request Your Ride")).toBeVisible();
  expect(api.writes.at(-1)?.request).toBe("PATCH /rides/cancel/ride-new");
});

test("a driver shows interest in a ride", async ({ page, api }) => {
  await login(page, "driver@example.com");
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Find Rides" })
    .click();
  await expect(page).toHaveURL("/driver/find-rides");
  await expect(page.getByText("$42", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show Interest" }).click();
  await expect(
    page.getByRole("button", { name: "Interested", exact: true }),
  ).toBeDisabled();
  expect(api.writes.at(-1)?.request).toBe("PATCH /rides/interested/ride-open");
});

test("polling after an error keeps the guest's form input", async ({
  page,
  api,
}) => {
  await page.goto("/book-ride");
  const price = page.getByPlaceholder("25.00");
  await price.fill("30");
  const requests = api.rideRequests;
  await expect.poll(() => api.rideRequests).toBeGreaterThan(requests + 1);
  await expect(price).toHaveValue("30");
});
