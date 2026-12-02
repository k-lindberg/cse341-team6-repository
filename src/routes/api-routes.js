// src/routes/api-routes.js
import { Router } from "express";
import { getAllTripsApi, getTripByIdApi } from "../controllers/trips.js";
import { getAllBookings, getMyBookings } from '../controllers/bookings.js';

const router = Router();

// ===== TRIPS API =====

/**
 * @openapi
 * /api/trips:
 *   get:
 *     summary: Get all trips
 *     tags: [Trips]
 *     parameters:
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *         description: Optional region filter
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *         description: Optional best-season filter
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Optional search term to filter trips by name or description
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number for pagination (default is 1)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page for pagination (default is 10, maximum is 100)
 *     responses:
 *       200:
 *         description: A list of trips
 *       500:
 *         description: Unable to retrieve trips
 */
router.get("/trips", getAllTripsApi);

/**
 * @openapi
 * /api/trips/{id}:
 *   get:
 *     summary: Get a trip by ID
 *     tags: [Trips]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: A single trip
 *       404:
 *         description: Trip not found
 *       500:
 *         description: Unable to retrieve trip
 */
router.get("/trips/:id", getTripByIdApi);

/**
 * @openapi
 * /bookings:
 *   get:
 *     summary: Get all bookings
 *     tags: [Bookings]
 *     responses:
 *       200:
 *         description: A list of bookings  
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Booking'
 *       500:
 *         description: Unable to retrieve bookings
 *          content:
 *           application/json:
 *             schema:
 *              type: object
 *              properties:
 *                error:
 *                  type: string
 */
router.get('/bookings', getAllBookings);

/**
 * @openapi
 * /bookings/my:    
 *  get:
 *   summary: Get bookings for the logged-in user
 *  tags: [Bookings]
 *  responses:
 *    200:
 *    description: A list of bookings for the logged-in user
 *   content:
 *    application/json:
 *    schema:
 *    type: array
 *  items:
 *    $ref: '#/components/schemas/Booking'
 *   401:
 *  description: Unauthorized - User not logged in
 *  content:
 *  application/json:
 *   schema:
 *  type: object
 * properties:
 * error:
 * type: string
 *  500:
 * description: Unable to retrieve bookings for the logged-in user
 * content:
 * application/json:
 * schema:
 * type: object
 * properties:
 * error:
 * type: string
 */
router.get('/bookings/me', getMyBookings);

export default router;
