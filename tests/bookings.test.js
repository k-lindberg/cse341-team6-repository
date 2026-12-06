// tests/bookings.test.js
import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../app.js";
import User from "../src/models/schemas/user.js";
import Role from "../src/models/schemas/role.js";
import Booking from "../src/models/schemas/bookings.js";

describe("Bookings API - Read Tests", () => {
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

    adminAgent = request.agent(app);
    await adminAgent
      .post("/login")
      .send({ identifier: "admin@test.com", password: "password123" })
      .expect(302);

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

  describe("GET /api/bookings/me", () => {
    it("returns 401 when unauthenticated", async () => {
      await request(app).get("/api/bookings/me").expect(401);
    });

    it("returns only the logged-in customer's bookings", async () => {
      const res = await customerAgent.get("/api/bookings/me").expect(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBe(1);
      expect(res.body[0].id).toBe("BOOK-123");
      expect(res.body[0].passengers[0].email).toBe("customer@test.com");
    });
  });
});
