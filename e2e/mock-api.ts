import type { Page, Route } from "@playwright/test";

export type Role = "RIDER" | "DRIVER" | "ADMIN" | "SUPER_ADMIN";

const CREATED_AT = "2026-01-15T10:00:00.000Z";

const user = (name: string, role: Role) => ({
  _id: `user-${name.toLowerCase()}`,
  name: `${name} Tester`,
  email: `${name.toLowerCase()}@example.com`,
  role,
  isActive: "ACTIVE",
  isDeleted: false,
  isVerified: true,
  auths: [],
  address: "12 Test Street, Dhaka",
  phone: "+8801712345678",
  createdAt: CREATED_AT,
});

const USERS = {
  "rider@example.com": user("Rider", "RIDER"),
  "driver@example.com": user("Driver", "DRIVER"),
  "admin@example.com": user("Admin", "ADMIN"),
  "super@example.com": user("Super", "SUPER_ADMIN"),
};

export type Email = keyof typeof USERS;

const DRIVER = {
  _id: "driver-1",
  user: USERS["driver@example.com"],
  availability: "online",
  driverStatus: "approved",
  vehicle: { name: "Toyota Axio", model: "2020" },
  experience: 4,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

type Ride = Omit<ReturnType<typeof ride>, "driver"> & { driver?: unknown };

const ride = (id: string, status: string, price: number) => ({
  _id: id,
  rider: USERS["rider@example.com"],
  driver: DRIVER,
  interestedDrivers: [] as string[],
  pickupLocation: { lat: "23.8103", lng: "90.4125" },
  destination: { lat: "23.7515", lng: "90.3753" },
  price,
  status,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
});

const REVIEW = {
  _id: "review-1",
  rating: 5,
  comment: "Very careful driver",
  createdAt: CREATED_AT,
  rider: { name: "Rider Tester" },
  driver: {
    _id: DRIVER._id,
    user: { name: "Driver Tester", email: "driver@example.com" },
    vehicle: DRIVER.vehicle,
  },
  ride: {
    _id: "ride-completed",
    createdAt: CREATED_AT,
    pickupLocation: { lat: 23.8103, lng: 90.4125 },
    destination: { lat: 23.7515, lng: 90.3753 },
  },
};

const ratings = {
  averageRating: 4.5,
  totalReviews: 2,
  ratingDistribution: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 1 },
};

const page_info = (total: number) => ({
  page: 1,
  limit: 20,
  total,
  totalPages: 1,
});

/** The state of the fake backend. A test can change it. */
export class MockApi {
  session: (typeof USERS)[Email] | null = null;
  rides: Ride[] = [ride("ride-completed", "completed", 25)];
  availableRides: Ride[] = [
    { ...ride("ride-open", "requested", 42), driver: undefined },
  ];
  driverProfile: typeof DRIVER | null = DRIVER;
  /** Each write request, as "METHOD /path", with its JSON body. */
  writes: { request: string; body: unknown }[] = [];
  /** Requests that have no mock. The fixture fails the test for these. */
  unmocked: string[] = [];
  /** EmailJS sends. */
  emails: unknown[] = [];
  mapStyleRequests = 0;
  profileRequests = 0;
  rideRequests = 0;

  async install(page: Page) {
    // Each other external host is blocked and reported.
    await page.route(
      (url) => url.hostname !== "127.0.0.1",
      (route) => {
        this.unmocked.push(route.request().url());
        return route.abort();
      },
    );
    await page.routeWebSocket(/.*/, (socket) => {
      this.unmocked.push(socket.url());
      return socket.close();
    });
    await page.route("https://api.emailjs.com/**", (route) => {
      this.emails.push(route.request().postDataJSON());
      return route.fulfill({ contentType: "text/plain", body: "OK" });
    });
    await page.route(/^https:\/\/(api|events)\.mapbox\.com\//, (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname.startsWith("/styles/v1/")) {
        this.mapStyleRequests += 1;
        return route.fulfill({
          json: {
            version: 8,
            sources: {},
            layers: [
              {
                id: "background",
                type: "background",
                paint: { "background-color": "#dddddd" },
              },
            ],
          },
        });
      }
      return route.fulfill({ status: 204 });
    });
    await page.route("**/api/v1/**", (route) => this.handle(route));
  }

  private handle(route: Route) {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    const key = `${request.method()} ${path}`;
    const ok = (data: unknown, extra = {}) =>
      route.fulfill({
        json: { success: true, statusCode: 200, message: "OK", data, ...extra },
      });
    const fail = (status: number, message: string) =>
      route.fulfill({ status, json: { success: false, message } });

    if (path === "/users/profile") this.profileRequests += 1;
    if (key === "GET /rides") this.rideRequests += 1;
    if (request.method() !== "GET") {
      this.writes.push({ request: key, body: request.postDataJSON() });
    }

    const isPublic =
      path.startsWith("/auth/") ||
      path === "/reviews/featured" ||
      path === "/analytics/public/stats";
    // The real backend also sends 404 when there is no token.
    if (!isPublic && !this.session) return fail(404, "You are not authorized!");

    switch (key) {
      case "POST /auth/login": {
        const { email, password } = request.postDataJSON();
        if (password !== "password123") {
          return fail(403, "Password does not match");
        }
        this.session = USERS[email as Email];
        return ok({ accessToken: "fake" });
      }
      case "POST /auth/logout":
        this.session = null;
        return ok(null);
      case "POST /auth/register":
        return ok({ accessToken: "fake", isVerified: false });
      case "POST /auth/forgot-password":
      case "POST /auth/otp/send":
      case "POST /auth/otp/verify":
      case "PATCH /auth/reset-password":
        return ok(null);
      case "GET /users/profile":
        return ok(this.session);
      case "GET /drivers/profile":
        return this.driverProfile
          ? ok(this.driverProfile)
          : fail(404, "Driver not found");
      case "PATCH /drivers/register":
        this.driverProfile = { ...DRIVER, driverStatus: "pending" };
        return ok(this.driverProfile);
      case "GET /drivers":
        return ok([DRIVER]);
      case "GET /drivers/earnings":
        return ok([{ _id: null, earnings: 1234.5 }]);
      case "GET /rides":
        return ok(this.rides);
      case "GET /rides/available":
        return ok(this.availableRides);
      case "POST /rides/request": {
        const requested = {
          ...ride("ride-new", "requested", request.postDataJSON().price),
          driver: undefined,
        };
        this.rides = [requested, ...this.rides];
        return ok(requested);
      }
      case "PATCH /rides/cancel/ride-new":
        this.rides = this.rides.map((item) =>
          item._id === "ride-new" ? { ...item, status: "cancelled" } : item,
        );
        return ok(null);
      case "PATCH /rides/interested/ride-open":
        this.availableRides = this.availableRides.map((item) => ({
          ...item,
          interestedDrivers: [DRIVER._id],
        }));
        return ok(null);
      case "GET /reviews/featured":
        return ok([REVIEW]);
      case "GET /reviews/my-reviews":
        return ok([REVIEW], {
          meta: { page: 1, limit: 12, total: 1, totalPage: 1 },
        });
      case "GET /analytics/public/stats":
        return ok({
          users: 7654,
          drivers: 321,
          cities: 12,
          rating: 4.8,
          rides: 9000,
          totalDriverEarnings: 50000,
          rider: [
            { value: "7,654+", label: "Happy Riders" },
            { value: "4.8★", label: "Average Rating" },
            { value: "<5min", label: "Average Wait" },
          ],
          driver: [
            { value: "$20+", label: "Per Hour" },
            { value: "321+", label: "Active Drivers" },
            { value: "24/7", label: "Support" },
          ],
        });
      case "GET /analytics/rider-analytics":
        return ok({
          overview: {
            totalRides: 3,
            completedRides: 2,
            cancelledRides: 1,
            totalSpent: 75.5,
            averageRideCost: 25.17,
            completionRate: 66.7,
          },
          spendingTrends: [
            {
              _id: { year: 2026, month: 1 },
              totalSpent: 75.5,
              rideCount: 3,
              averageCost: 25.17,
            },
          ],
          favoriteLocations: {
            pickupLocations: [
              { location: { lat: "23.8103", lng: "90.4125" }, count: 2 },
            ],
            destinationLocations: [
              { location: { lat: "23.7515", lng: "90.3753" }, count: 2 },
            ],
          },
          driverRatings: { ...ratings, recentReviews: [] },
          rideHistory: [],
        });
      case "GET /analytics/driver-analytics":
        return ok({
          overview: {
            totalRides: 8,
            completedRides: 7,
            cancelledRides: 1,
            totalEarnings: 987.65,
            averageRideEarnings: 141.09,
            completionRate: 87.5,
          },
          earningsTrends: [
            {
              _id: { year: 2026, month: 1 },
              totalEarnings: 987.65,
              rideCount: 7,
              averageEarnings: 141.09,
            },
          ],
          riderRatings: { ...ratings, recentReviews: [] },
          rideHistory: [],
        });
      case "GET /analytics/admin/overview":
        return ok({
          totalUsers: 4321,
          totalDrivers: 55,
          totalRides: 777,
          totalRevenue: 65432.1,
          activeDrivers: 5,
          completedRides: 700,
          pendingRides: 7,
          cancelledRides: 70,
        });
      case "GET /analytics/admin/drivers":
        return ok({
          driversByStatus: { pending: 1, approved: 2, rejected: 1 },
          driversByAvailability: { online: 2, offline: 2 },
          topDriversByRides: [],
        });
      // The analytics page and the ride oversight page both use this path.
      case "GET /analytics/admin/rides":
        return ok({
          ridesByStatus: {
            requested: 1,
            accepted: 1,
            in_transit: 1,
            completed: 5,
            cancelled: 1,
          },
          ridesByTimeOfDay: [{ hour: 9, count: 3 }],
          averageRidePrice: 25,
          totalDistance: 100,
          statusDistribution: [{ _id: "completed", count: 5 }],
          revenueAnalytics: {
            totalRevenue: 555.55,
            totalRides: 9,
            averageRidePrice: 61.73,
          },
          trendData: [],
          topDrivers: [],
        });
      case "GET /analytics/admin/revenue-trend":
        return ok({
          daily: [{ date: "2026-01-15", value: 100 }],
          weekly: [{ date: "2026-01-12", value: 100 }],
          monthly: [{ date: "2026-01-01", value: 100 }],
        });
      case "GET /rides/admin/overview":
        return ok({ rides: this.rides, pagination: page_info(1) });
      case "GET /rides/admin/active":
        return ok([]);
      case "GET /rides/admin/issues":
        return ok({ issues: [], pagination: page_info(0) });
      case "GET /users":
        return ok(Object.values(USERS), {
          meta: { page: 1, limit: 10, total: 4, totalPage: 1 },
        });
      default:
        this.unmocked.push(key);
        return fail(500, `No mock for ${key}`);
    }
  }
}
