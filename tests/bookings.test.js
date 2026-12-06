// tests/bookings.test.js
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../app.js";
import User from "../src/models/schemas/user.js";
import Role from "../src/models/schemas/role.js";
import Booking from "../src/models/schemas/bookings.js";

describe("Bookings API", () => {
  let adminAgent;
  let customerAgent;
  let customerUser;

  beforeEach(async () => {
    // 1. Get seeded roles
    const adminRole = await Role.findOne({ name: "admin" });
    const customerRole = await Role.findOne({ name: "customer" });

    // 2. Create a known admin
    await User.create({
      displayName: "Test Admin",
      username: "testadmin",
      email: "admin@test.com",
      passwordHash: await bcrypt.hash("password123", 12),
      role: adminRole._id,
    });

    // 3. Create a known customer
    customerUser = await User.create({
      displayName: "Test Customer",
      username: "testcustomer",
      email: "customer@test.com",
      passwordHash: await bcrypt.hash("password123", 12),
      role: customerRole._id,
    });

    // 4. Create a known booking for the customer
    await Booking.create({
      id: "BOOK-123",
      scheduleId: 1,
      tripId: "alpine-panorama",
      ticketClass: "first",
      selectedDay: "Monday",
      passengers: [
        {
          firstName: "Test",
          lastName: "Customer",
          email: "customer@test.com",
          phone: "555-1234",
        },
      ],
    });

    // 5. Create a known booking for someone else
    await Booking.create({
      id: "BOOK-456",
      scheduleId: 1,
      tripId: "alpine-panorama",
      ticketClass: "standard",
      selectedDay: "Tuesday",
      passengers: [
        {
          firstName: "Other",
          lastName: "User",
          email: "other@test.com",
          phone: "555-5678",
        },
      ],
    });

    // 6. Log in as admin
    adminAgent = request.agent(app);
    await adminAgent
      .post("/login")
      .send({ identifier: "admin@test.com", password: "password123" })
      .expect(302);

    // 7. Log in as customer
    customerAgent = request.agent(app);
    await customerAgent
      .post("/login")
      .send({ identifier: "customer@test.com", password: "password123" })
      .expect(302);
  });

  // ---------- READ TESTS ----------
  describe("GET /api/bookings", () => {
    it("returns a list of all bookings", async () => {
      const res = await request(app).get("/api/bookings").expect(200);

      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ---------- AUTH TESTS ----------
  describe("GET /api/bookings/me", () => {
    it("returns 401 when unauthenticated", async () => {
      await request(app).get("/api/bookings/me").expect(401);
      // Note: If your app returns 401 JSON via middleware, this works.
      // If it redirects to /login, change this to .expect(302).
    });

    it("returns only the logged-in customer's bookings", async () => {
      const res = await customerAgent.get("/api/bookings/me").expect(200);

      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBe(1);
      expect(res.body[0].id).toBe("BOOK-123");
      expect(res.body[0].passengers[0].email).toBe("customer@test.com");
    });
  });

  // ---------- WRITE TESTS ----------
  describe("POST /trips/book", () => {
    it("creates a new booking and redirects", async () => {
      const newBookingData = {
        scheduleId: 1,
        tripId: "alpine-panorama",
        ticketClass: "standard",
        selectedDay: "Wednesday",
        "passengers[0][firstName]": "New",
        "passengers[0][lastName]": "Passenger",
        "passengers[0][email]": "new@test.com",
        "passengers[0][phone]": "555-9999",
      };

      // HTML forms send urlencoded data, not JSON
      const res = await request(app)
        .post("/trips/book")
        .type("form")
        .send(newBookingData);

      // Expect a redirect to the confirmation page
      expect(res.status).toBe(302);
      expect(res.header.location).toMatch(/^\/trips\/confirmation\//);

      // Verify the database was updated
      const savedBooking = await Booking.findOne({
        "passengers.email": "new@test.com",
      });
      expect(savedBooking).not.toBeNull();
      expect(savedBooking.ticketClass).toBe("standard");
    });
  });
});
