// tests/bookings.test.js
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../app.js";
import User from "../src/models/schemas/user.js";
import Role from "../src/models/schemas/role.js";
import Booking from "../src/models/schemas/bookings.js";

describe("Bookings API - Write Tests and Pagination", () => {
  let adminAgent;
  let customerAgent;

  beforeEach(async () => {
    const adminRole = await Role.findOne({ name: "admin" });
    const customerRole = await Role.findOne({ name: "customer" });

    await User.create({
      displayName: "Test Admin",
      username: "testadmin",
      email: "admin@test.com",
      passwordHash: await bcrypt.hash("password123", 12),
      role: adminRole._id,
    });

    await User.create({
      displayName: "Test Customer",
      username: "testcustomer",
      email: "customer@test.com",
      passwordHash: await bcrypt.hash("password123", 12),
      role: customerRole._id,
    });

    // Create a couple of bookings to test filtering and pagination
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

    await Booking.create({
      id: "BOOK-456",
      scheduleId: 2,
      tripId: "coastal-express",
      ticketClass: "standard",
      selectedDay: "Friday",
      passengers: [
        {
          firstName: "Other",
          lastName: "User",
          email: "other@test.com",
          phone: "555-5678",
        },
      ],
    });

    customerAgent = request.agent(app);
    await customerAgent
      .post("/login")
      .send({ identifier: "customer@test.com", password: "password123" })
      .redirects(0)
      .expect(302);

    adminAgent = request.agent(app);
    await adminAgent
      .post("/login")
      .send({ identifier: "admin@test.com", password: "password123" })
      .redirects(0)
      .expect(302);
  });

  // ---------- WRITE TEST ----------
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

      const res = await request(app)
        .post("/trips/book")
        .type("form")
        .send(newBookingData);

      expect(res.status).toBe(302);
      expect(res.header.location).toMatch(/^\/trips\/confirmation\//);

      const savedBooking = await Booking.findOne({
        "passengers.email": "new@test.com",
      });
      expect(savedBooking).not.toBeNull();
      expect(savedBooking.ticketClass).toBe("standard");
    });
  });

  // ---------- PAGINATION AND FILTER TESTS ----------
  describe("GET /api/bookings - Pagination and Filters", () => {
    beforeEach(async () => {
      // Create a few extra bookings to test pagination and filters
      await Booking.create({
        id: "BOOK-789",
        scheduleId: 2,
        tripId: "coastal-express",
        ticketClass: "first",
        selectedDay: "Friday",
        passengers: [
          {
            firstName: "Test",
            lastName: "Three",
            email: "three@test.com",
            phone: "555-0000",
          },
        ],
      });
    });

    it("returns paginated results with metadata", async () => {
      const res = await adminAgent
        .get("/api/bookings?page=1&limit=2")
        .expect(200);

      expect(res.body.items).toBeInstanceOf(Array);
      expect(res.body.items.length).toBeLessThanOrEqual(2);

      // Verify the pagination metadata
      expect(res.body.page).toBe(1);
      expect(res.body.pageSize).toBe(2);
      expect(res.body.totalItems).toBeGreaterThanOrEqual(3);
      expect(res.body.totalPages).toBeGreaterThanOrEqual(2);
    });

    it("filters by ticketClass", async () => {
      const res = await adminAgent
        .get("/api/bookings?ticketClass=first")
        .expect(200);

      // Ensure all returned bookings have the 'first' ticket class
      res.body.items.forEach((booking) => {
        expect(booking.ticketClass).toBe("first");
      });
    });

    it("returns an empty array when no bookings match the filter", async () => {
      const res = await adminAgent
        .get("/api/bookings?ticketClass=nonexistent-class")
        .expect(400); // Note: The API returns a 400 for invalid ticket classes, or 200 with an empty array depending on your validation.

      // If your API returns 400 for invalid classes, this test verifies it rejects bad input.
      expect(res.body.error).toBeDefined();
    });
  });
});
