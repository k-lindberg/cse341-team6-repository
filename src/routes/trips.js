// src/routes/trips.js
import { Router } from "express";
import confirmationPage from "./confirm.js";
import { bookingPage, processBookingRequest } from '../controllers/bookings.js';

const router = Router();

// Booking routes (owned by Feature Set 3 teammate)
router.get("/booking/:scheduleId", bookingPage);
router.post("/book", processBookingRequest);

// Booking confirmation page
router.get('/confirmation/:bookingId', confirmationPage);

export default router;
