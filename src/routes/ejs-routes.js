import { Router } from 'express';
import { bookingsAdminPage } from '../controllers/bookings.js';
import { requirePageLogin } from '../middleware/auth.js';

const router = Router();

// Booking admin page: signed-out users are redirected to /login.
// What each user can see is decided by the /api/bookings controller.
router.get('/bookings-admin', requirePageLogin, bookingsAdminPage);

export default router;
