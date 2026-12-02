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
}
