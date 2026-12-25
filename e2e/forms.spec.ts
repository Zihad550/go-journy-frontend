import { expect, test } from "./fixtures";

test("login shows validation messages and sends nothing", async ({
  page,
  api,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByText("Invalid email address")).toBeVisible();
  await expect(page.getByText("Password is too short")).toBeVisible();
  expect(api.writes).toEqual([]);
});

test("login shows a wrong password message", async ({ page, allowError }) => {
  allowError(/status of 403.*\/auth\/login/);
  await page.goto("/login");
  await page.getByLabel("Email").fill("rider@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByText("Invalid credentials")).toBeVisible();
  await expect(page).toHaveURL("/login");
});

test("register validates, then opens the OTP page", async ({ page, api }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Submit" }).click();
  for (const message of [
    "Name is too short",
    "Invalid email address",
    "Phone is too short",
    "Address is too short",
    "Password is too short",
    "Confirm Password is too short",
  ]) {
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  }

  await page.getByLabel("Name", { exact: true }).fill("New Rider");
  await page.getByLabel("Email", { exact: true }).fill("new@example.com");
  await page.getByPlaceholder("Enter phone number").fill("+8801712345678");
  await page.getByLabel("Address", { exact: true }).fill("12 Test Street, Dhaka");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm Password").fill("password124");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("Password do not match")).toBeVisible();
  expect(api.writes).toEqual([]);

  await page.getByLabel("Confirm Password").fill("password123");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page).toHaveURL("/verify-otp");
  expect(api.writes[0]).toEqual({
    request: "POST /auth/register",
    body: {
      name: "New Rider",
      email: "new@example.com",
      phone: "+8801712345678",
      address: "12 Test Street, Dhaka",
      password: "password123",
    },
  });

  await page.getByRole("button", { name: "Send Verification Code" }).click();
  await expect(page.getByText("Enter verification code")).toBeVisible();
  await page.getByRole("button", { name: "Verify & Continue" }).click();
  await expect(
    page.getByText("Your one-time password must be 6 characters."),
  ).toBeVisible();
  await page.getByRole("textbox").fill("123456");
  await page.getByRole("button", { name: "Verify & Continue" }).click();
  await expect(page).toHaveURL("/login");
  expect(api.writes.at(-1)).toEqual({
    request: "POST /auth/otp/verify",
    body: { email: "new@example.com", otp: "123456" },
  });
});

test("forgot password validates and confirms", async ({ page, api }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("wrong");
  await page.getByRole("button", { name: "Send reset instructions" }).click();
  await expect(
    page.getByText("Please enter a valid email address"),
  ).toBeVisible();
  expect(api.writes).toEqual([]);
  await page.getByLabel("Email").fill("rider@example.com");
  await page.getByRole("button", { name: "Send reset instructions" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
});

test("reset password rejects two different passwords", async ({
  page,
  api,
}) => {
  await page.goto("/reset-password?token=abc");
  await page.getByLabel("New Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm New Password").fill("password124");
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.getByText("Passwords don't match")).toBeVisible();
  expect(api.writes).toEqual([]);
  await page.getByLabel("Confirm New Password").fill("password123");
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page).toHaveURL("/login");
});

test("contact form validates and sends through EmailJS", async ({
  page,
  api,
}) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send Message" }).click();
  for (const message of [
    "Name is required",
    "Please enter a valid email address",
    "Subject is required",
    "Message must be at least 10 characters",
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
  expect(api.emails).toEqual([]);

  await page.getByLabel("Full Name").fill("Test User");
  await page.getByLabel("Email Address").fill("test@example.com");
  await page.getByLabel("Subject").fill("Question");
  await page
    .getByLabel("Message", { exact: true })
    .fill("This is a long enough message.");
  await page.getByRole("button", { name: "Send Message" }).click();
  await expect(page.getByText(/Message sent successfully/)).toBeVisible();
  expect(api.emails).toEqual([
    expect.objectContaining({
      service_id: "e2e_service",
      template_id: "e2e_template",
      user_id: "e2e_key",
      template_params: {
        name: "Test User",
        email: "test@example.com",
        subject: "Question",
        message: "This is a long enough message.",
      },
    }),
  ]);
});

test("newsletter form sends through EmailJS", async ({ page, api }) => {
  await page.goto("/");
  await page
    .getByPlaceholder("Enter your email address")
    .fill("test@example.com");
  await page.getByRole("button", { name: "Subscribe" }).click();
  await expect(page.getByText(/Thanks for subscribing/)).toBeVisible();
  expect(api.emails).toEqual([
    expect.objectContaining({ template_id: "e2e_newsletter" }),
  ]);
});
