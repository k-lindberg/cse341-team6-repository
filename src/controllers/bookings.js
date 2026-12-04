import { getDb } from '../db/connect.js';
import { generateConfirmationCode } from '../includes/helpers.js';
import {
    createBooking as createNewBooking,
    getAllBookings as findAllBookings,
    getBookingById,
    getPaginatedBookings,
    passengerEmailFilter,
    updateBooking as updateBookingById,
    deleteBooking as deleteBookingById
} from '../models/bookings.js';

const TICKET_CLASSES = ['standard', 'premium', 'first'];
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const MAX_LIMIT = 50;

const isAdmin = (req) => req.user?.role === 'admin';

// A user may manage a booking when they are an admin
// or when their email matches one of the passengers.
const canManageBooking = (req, booking) => {
    if (isAdmin(req)) return true;
    const userEmail = req.user?.email?.toLowerCase();
    if (!userEmail) return false;
    return (booking.passengers || []).some(
        (passenger) => passenger.email?.toLowerCase() === userEmail
    );
};

// Turn a query value into a positive integer.
// Returns the default when the value is missing, or null when it is invalid.
const parsePositiveInteger = (value, defaultValue) => {
    if (value === undefined) return defaultValue;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) return null;
    return parsed;
};

// Turn a "YYYY-MM-DD" string into a Date, or return null when it is not valid.
const parseDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) ? null : date;
};

// Read ticketClass, from and to from the query string.
// Returns { error } when a value is invalid, or { conditions, applied } when it is valid.
const buildBookingFilters = (query) => {
    const conditions = {};
    const applied = {};

    if (query.ticketClass !== undefined) {
        const ticketClass = String(query.ticketClass).trim().toLowerCase();
        if (!TICKET_CLASSES.includes(ticketClass)) {
            return { error: `ticketClass must be one of: ${TICKET_CLASSES.join(', ')}` };
        }
        conditions.ticketClass = ticketClass;
        applied.ticketClass = ticketClass;
    }

    if (query.from !== undefined || query.to !== undefined) {
        conditions.createdAt = {};

        if (query.from !== undefined) {
            const from = parseDate(String(query.from));
            if (!from) return { error: 'from must be a date in YYYY-MM-DD format' };
            conditions.createdAt.$gte = from;
            applied.from = query.from;
        }

        if (query.to !== undefined) {
            const to = parseDate(String(query.to));
            if (!to) return { error: 'to must be a date in YYYY-MM-DD format' };
            // Include the whole "to" day: anything before the start of the next day.
            to.setUTCDate(to.getUTCDate() + 1);
            conditions.createdAt.$lt = to;
            applied.to = query.to;
        }

        if (conditions.createdAt.$gte && conditions.createdAt.$lt
            && conditions.createdAt.$gte >= conditions.createdAt.$lt) {
            return { error: 'from must be on or before to' };
        }
    }

    return { conditions, applied };
};

/**
 * GET /api/bookings?page=1&limit=10&ticketClass=premium&from=2026-12-01&to=2026-12-31
 * Admins get every booking. Other signed-in users only get
 * bookings where their email matches a passenger.
 * Results can be filtered by ticket class and booking date range,
 * and are paginated and sorted by booking date (newest first).
 */
export async function getAllBookings(req, res) {
    try {
        const page = parsePositiveInteger(req.query.page, 1);
        const limit = parsePositiveInteger(req.query.limit, 10);

        if (!page || !limit || limit > MAX_LIMIT) {
            return res.status(400).json({
                error: `page and limit must be positive integers. Maximum limit is ${MAX_LIMIT}.`
            });
        }

        const { error, conditions, applied } = buildBookingFilters(req.query);
        if (error) {
            return res.status(400).json({ error });
        }

        // Admins see every booking; other users only see their own.
        // The ticket class and date filters are added on top of that.
        const accessFilter = isAdmin(req) ? {} : passengerEmailFilter(req.user?.email || '');
        const filter = { ...accessFilter, ...conditions };

        const { items, totalItems } = await getPaginatedBookings({ filter, page, limit });

        return res.status(200).json({
            items,
            page,
            pageSize: limit,
            totalItems,
            totalPages: Math.ceil(totalItems / limit),
            filters: applied
        });
    } catch (error) {
        console.error('Error fetching bookings:', error);
        return res.status(500).json({ error: 'Failed to fetch bookings' });
    }
}

/**
 * PUT /api/bookings/:id
 * Only ticketClass and selectedDay can be changed.
 */
export async function updateBookingApi(req, res) {
    try {
        const updates = {};
        const { ticketClass, selectedDay } = req.body ?? {};

        if (ticketClass !== undefined) {
            if (typeof ticketClass !== 'string' || !TICKET_CLASSES.includes(ticketClass.toLowerCase())) {
                return res.status(400).json({ error: `ticketClass must be one of: ${TICKET_CLASSES.join(', ')}` });
            }
            updates.ticketClass = ticketClass.toLowerCase();
        }

        if (selectedDay !== undefined) {
            if (typeof selectedDay !== 'string' || !DAYS.includes(selectedDay.toLowerCase())) {
                return res.status(400).json({ error: 'selectedDay must be a day of the week' });
            }
            updates.selectedDay = selectedDay.toLowerCase();
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'Provide ticketClass and/or selectedDay to update' });
        }

        const booking = await getBookingById(req.params.id);
        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        if (!canManageBooking(req, booking)) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        const updated = await updateBookingById(req.params.id, updates);
        return res.status(200).json(updated);
    } catch (error) {
        console.error('Error updating booking:', error);
        return res.status(500).json({ error: 'Failed to update booking' });
    }
}

/**
 * DELETE /api/bookings/:id
 */
export async function deleteBookingApi(req, res) {
    try {
        const booking = await getBookingById(req.params.id);
        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        if (!canManageBooking(req, booking)) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        await deleteBookingById(req.params.id);
        return res.status(200).json({ message: 'Booking deleted', id: req.params.id });
    } catch (error) {
        console.error('Error deleting booking:', error);
        return res.status(500).json({ error: 'Failed to delete booking' });
    }
}

export async function processBookingRequest(req, res) {
    try {
        const bookingData = {
            ...req.body,
            id: generateConfirmationCode()
        };
        const booking = await createNewBooking(bookingData);

        return res.redirect(`/trips/confirmation/${booking.id}`);
    } catch (error) {
        console.error('Error processing booking request:', error);
        return res.status(500).json({ error: 'Failed to process booking request' });
    }
}

export async function bookingPage(req, res) {
    const { scheduleId } = req.params;

    const db = getDb();
    
    // Future refactor after Trips/Schedules model functions exist
    // const schedule = await getScheduleById(scheduleId);

    const schedule = await db.collection('schedules')
        .findOne({ id: Number(scheduleId) });
    
    // Future refactor after Trips/Schedules model functions exist
    // const trip = await getTripById(schedule.tripId);
    
    const trip = await db.collection('trips')
        .findOne({ id: schedule.tripId });
    const ticketClasses = await db.collection('ticketClasses').find({}).toArray();
    const ticketOptions = ticketClasses.map((ticketClass) => ({
        class: ticketClass.class,
        name: ticketClass.name,
        price: trip.distance * ticketClass.pricePerKm,
        amenities: ticketClass.amenities,
        description: ticketClass.description
    }));

    res.render('trips/book', {
        title: 'Book Trip',
        schedule,
        ticketOptions
    });
}

export function bookingsAdminPage(req, res) {
    res.render('bookings', {
        title: 'Bookings Admin',
    });
}

export async function getMyBookings(req, res) {
    try {
        const userEmail = req.session.user?.email;
        const bookings = await findAllBookings({});
        const myBookings = bookings.filter(booking => booking.passengers?.some(passenger => passenger.email === userEmail));
        return res.status(200).json(myBookings);
    } catch (error) {
        console.error('Error fetching user bookings:', error);
        return res.status(500).json({ error: 'Failed to fetch user bookings' });
    }
}