import Booking from './schemas/bookings.js';

// Escape special characters so an email can be used safely inside a RegExp.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function createBooking(bookingData) {
    const newBooking = new Booking(bookingData);
    return newBooking.save();
}

export async function getAllBookings() {
    return Booking.find({}).sort({ createdAt: -1 }).lean();
}

export async function getBookingById(id) {
    return Booking.findOne({ id }).lean();
}

/**
 * Return only the bookings where the given email is one of the passengers.
 * The match is case-insensitive and must be the whole email.
 */
export async function getBookingsByPassengerEmail(email) {
    if (!email) return [];
    const exactEmail = new RegExp(`^${escapeRegex(email.trim())}$`, 'i');
    return Booking.find({ 'passengers.email': exactEmail })
        .sort({ createdAt: -1 })
        .lean();
}

/**
 * Update the allowed fields of a booking and return the updated document.
 * Returns null when the booking does not exist.
 */
export async function updateBooking(id, updates) {
    return Booking.findOneAndUpdate({ id }, updates, {
        returnDocument: 'after',
        runValidators: true
    }).lean();
}

/**
 * Delete a booking. Returns the deleted document, or null if it did not exist.
 */
export async function deleteBooking(id) {
    return Booking.findOneAndDelete({ id }).lean();
}
