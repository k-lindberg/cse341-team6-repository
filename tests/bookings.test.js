// tests/bookings.test.js
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../app.js";
import User from "../src/models/schemas/user.js";
import Role from "../src/models/schemas/role.js";
import Booking from "../src/models/schemas/bookings.js";

describe("Bookings API - Write Tests", () => {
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

    customerAgent = request.agent(app);
    await customerAgent
      .post("/login")
      .send({ identifier: "customer@test.com", password: "password123" })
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
});
