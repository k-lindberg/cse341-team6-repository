// src/models/trips.js
import trip from "./schemas/trips.js";
import { getDb } from "../db/connect.js";

export async function getTripById(id) {
  return trip.findOne({ id }).lean();
}

export async function getAllTrips(filter = {}, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    return trip.find(filter).skip(skip).limit(limit).lean();
}

export async function countTrips(filter = {}) {
    return trip.countDocuments(filter);
}

export async function getTripFilterOptions() {
  const [regions, seasons] = await Promise.all([
    trip.distinct("region"),
    trip.distinct("bestSeason"),
  ]);
  return { regions, seasons };
}

export async function getSchedulesByTripId(tripId) {
  const db = getDb();
  return db.collection("schedules").find({ tripId }).toArray();
// Data access for the trip admin feature (Feature Set 5).
// Trips, stations and schedules are looked up by their seed `id` field,
// matching the existing trip routes.
import { getDb } from "../db/connect.js";

export async function getAllTrips() {
  return getDb().collection("trips").find({}).toArray();
}

export async function getTripById(id) {
  return getDb().collection("trips").findOne({ id });
}

export async function getAllStations() {
  return getDb()
    .collection("stations")
    .find({}, { projection: { _id: 0, id: 1, name: 1, region: 1 } })
    .sort({ name: 1 })
    .toArray();
}

export async function getAllSchedules() {
  return getDb()
    .collection("schedules")
    .find({}, { projection: { _id: 0 } })
    .sort({ id: 1 })
    .toArray();
}

export async function countStations(ids) {
  return getDb().collection("stations").countDocuments({ id: { $in: ids } });
}

export async function countSchedules(ids) {
  return getDb().collection("schedules").countDocuments({ id: { $in: ids } });
}

/**
 * Update a trip's editable fields and (optionally) reassign its schedules.
 * Schedules in `scheduleIds` are assigned to this trip. Schedules that
 * belonged to this trip but were deselected become unassigned (tripId: null)
 * so they are not lost and can be reassigned later.
 * Returns the updated trip, or null if the trip does not exist.
 */
export async function updateTrip(id, fields, scheduleIds) {
  const db = getDb();
  const result = await db
    .collection("trips")
    .findOneAndUpdate({ id }, { $set: fields }, { returnDocument: "after" });

  if (!result) return null;

  if (Array.isArray(scheduleIds)) {
    await db
      .collection("schedules")
      .updateMany(
        { tripId: id, id: { $nin: scheduleIds } },
        { $set: { tripId: null } }
      );
    await db
      .collection("schedules")
      .updateMany({ id: { $in: scheduleIds } }, { $set: { tripId: id } });
  }

  return result;
}

/** Delete a trip and the schedules that belonged to it. */
export async function deleteTrip(id) {
  const db = getDb();
  const result = await db.collection("trips").deleteOne({ id });
  if (result.deletedCount === 0) return false;
  await db.collection("schedules").deleteMany({ tripId: id });
  return true;
}
