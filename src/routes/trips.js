// src/routes/trips.js
import { Router } from "express";
import { bookingPage, processBookingRequest } from "./book.js";
import confirmationPage from "./confirm.js";
import { bookingPage, processBookingRequest } from '../controllers/bookings.js';
import listTripsPage from './list.js';
import tripDetailsPage from './details.js';

const router = Router();

// Booking routes (owned by Feature Set 3 teammate)
router.get("/booking/:scheduleId", bookingPage);
router.post("/book", processBookingRequest);

// Confirmation page
router.get("/confirmation/:confirmationId", confirmationPage);
// Trip details page
router.get('/:tripId', tripDetailsPage);

// Book ticket
router.get('/booking/:scheduleId', bookingPage);
router.post('/book', processBookingRequest);

// Booking confirmation page
router.get('/confirmation/:bookingId', confirmationPage);

export default router;
