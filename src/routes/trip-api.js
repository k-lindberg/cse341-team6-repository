import { Router } from 'express';
import { requireApiRole } from '../middleware/auth.js';
import {
    listTrips,
    getTripOptions,
    updateTripById,
    deleteTripById,
} from '../controllers/trips-admin.js';

const router = Router();

// GET all trips (public list used by the admin table)
router.get('/', listTrips);

// GET stations + schedules to choose from when editing (admin only)
router.get('/options', requireApiRole('admin'), getTripOptions);

// PUT update a trip (admin only): 200 / 400 / 401 / 403 / 404
router.put('/:id', requireApiRole('admin'), updateTripById);

// DELETE a trip and its schedules (admin only): 204 / 401 / 403 / 404
router.delete('/:id', requireApiRole('admin'), deleteTripById);

export default router;
