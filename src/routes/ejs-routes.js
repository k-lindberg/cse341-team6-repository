// src/routes/ejs-routes.js
import { Router } from "express";
import { listTripsPage, tripDetailsPage } from "../controllers/trips.js";
import railTripsRouter from "./trips.js"; // <-- Import the trips router (adjust path if needed)
import { bookingsAdminPage } from '../controllers/bookings.js';

const router = Router();

// Mount the trips router FIRST so specific routes like /trips/book
// are handled before the dynamic /trips/:id route.
router.use("/trips", railTripsRouter);

// Trips EJS Pages
router.get("/trips", listTripsPage);
router.get("/trips/:id", tripDetailsPage);

/**
 * @openapi
 * /bookings-admin:
 *   get:
 *    summary: Render the bookings admin page
 *   tags: [Bookings]
 *  responses:
 *    200:
 *    description: Bookings admin page rendered successfully
 *   content:
 *    text/html:
 *    schema:
 *     type: string
 *   500:
 *  description: Unable to render bookings admin page
 * content:
 *  text/html:
 *   schema:
 *    type: string
 */
router.get('/bookings-admin', bookingsAdminPage);

export default router;
