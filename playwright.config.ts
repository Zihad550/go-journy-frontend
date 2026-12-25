import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4326";
// A separate folder, so that the test build does not replace dist.
const outDir = "node_modules/.cache/e2e-dist";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  // mapbox-gl with software WebGL is slow on a busy machine.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    launchOptions: {
      // Software WebGL, because mapbox-gl needs WebGL.
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm exec vite build --outDir ${outDir} --emptyOutDir && pnpm exec vite preview --outDir ${outDir} --host 127.0.0.1 --port 4326 --strictPort`,
    url: baseURL,
    // Vite puts these fake values into the build. The tests mock each request.
    env: {
      VITE_API_BASE_URL: `${baseURL}/api/v1`,
      VITE_MAPBOX_ACCESS_TOKEN: "pk.e2e-fake-token",
      VITE_APP_RIDE_REFETCH: "1500",
      VITE_APP_EMAILJS_SERVICE_ID: "e2e_service",
      VITE_APP_EMAILJS_TEMPLATE_ID: "e2e_template",
      VITE_APP_EMAILJS_NEWSLETTER_TEMPLATE_ID: "e2e_newsletter",
      VITE_APP_EMAILJS_KEY: "e2e_key",
      VITE_DEMO_DRIVER_EMAIL: "driver@example.com",
      VITE_DEMO_DRIVER_PASSWORD: "password123",
      VITE_DEMO_RIDER_EMAIL: "rider@example.com",
      VITE_DEMO_RIDER_PASSWORD: "password123",
      VITE_DEMO_ADMIN_EMAIL: "admin@example.com",
      VITE_DEMO_ADMIN_PASSWORD: "password123",
    },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
