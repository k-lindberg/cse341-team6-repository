import { Router } from 'express';
import {
    getAllBookings,
    updateBookingApi,
    deleteBookingApi
} from '../controllers/bookings.js';
import { requireApiLogin } from '../middleware/auth.js';

const router = Router();

/**
 * @openapi
 * /api/bookings:
 *   get:
 *     summary: Get bookings for the signed-in user
 *     description: Admins receive every booking. Other users receive only bookings where their email matches a passenger.
 *     tags: [Bookings]
 *     responses:
 *       200:
 *         description: A list of bookings
 *       401:
 *         description: Authentication required
 *       500:
 *         description: Unable to retrieve bookings
 */
router.get('/bookings', requireApiLogin, getAllBookings);

/**
 * @openapi
 * /api/bookings/{id}:
 *   put:
 *     summary: Update a booking's ticket class and/or day
 *     description: Admins can update any booking. Other users can only update bookings where they are a passenger.
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               ticketClass:
 *                 type: string
 *                 enum: [standard, premium, first]
 *               selectedDay:
 *                 type: string
 *                 example: monday
 *     responses:
 *       200:
 *         description: The updated booking
 *       400:
 *         description: Invalid input
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Not allowed to update this booking
 *       404:
 *         description: Booking not found
 *       500:
 *         description: Unable to update booking
 *   delete:
 *     summary: Delete a booking
 *     description: Admins can delete any booking. Other users can only delete bookings where they are a passenger.
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Booking deleted
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Not allowed to delete this booking
 *       404:
 *         description: Booking not found
 *       500:
 *         description: Unable to delete booking
 */
router.put('/bookings/:id', requireApiLogin, updateBookingApi);
router.delete('/bookings/:id', requireApiLogin, deleteBookingApi);

export default router;
