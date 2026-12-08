// src/controllers/trips-admin.js
// Controller functions for the protected trip admin API (Feature Set 5).
import {
  getTripsPage,
  countTrips,
  getAllStations,
  getAllSchedules,
  countStations,
  countSchedules,
  updateTrip,
  deleteTrip,
} from "../models/trips.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

/**
 * Read an optional positive-integer query parameter.
 * Returns { value } when valid (or the default when missing),
 * or { error } so the controller can send a 400.
 */
function readPositiveInt(raw, name, fallback, max) {
  if (raw === undefined || raw === "") return { value: fallback };
  // Only plain digits are allowed, so "2.5", "-1", "abc" and "1e3" fail.
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    return { error: `${name} must be a positive integer` };
  }
  const value = Number(raw);
  if (value < 1) return { error: `${name} must be a positive integer` };
  if (max && value > max) {
    return { error: `${name} must be between 1 and ${max}` };
  }
  return { value };
}

const MAX_SEARCH_LENGTH = 100;

/** Escape regex special characters so user text is matched literally. */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Read an optional text filter from the query string.
 * Returns { value } (trimmed, or undefined when missing/blank)
 * or { error } so the controller can send a 400.
 */
function readText(raw, name) {
  if (raw === undefined) return { value: undefined };
  // ?search=a&search=b arrives as an array, which we do not support.
  if (typeof raw !== "string") return { error: `${name} must be a single value` };
  const value = raw.trim();
  if (value.length > MAX_SEARCH_LENGTH) {
    return { error: `${name} must be ${MAX_SEARCH_LENGTH} characters or fewer` };
  }
  return { value: value || undefined };
}

/**
 * Build the MongoDB filter for the trip list.
 * - search: case-insensitive partial match on name or description
 * - region: case-insensitive exact match on region
 */
function buildTripFilter(search, region) {
  const filter = {};
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: pattern }, { description: pattern }];
  }
  if (region) {
    filter.region = new RegExp(`^${escapeRegex(region)}$`, "i");
  }
  return filter;
}

/**
 * GET /api/trips?page=1&limit=10&search=alpine&region=central
 * Returns one page of trips plus pagination metadata. The response shape
 * matches the Feature Set 1 trip list ({ items, page, pageSize, totalItems,
 * totalPages }) so both pages can share the same API.
 * search and region are optional; totals count only the matching trips.
 */
export async function listTrips(req, res) {
  try {
    const page = readPositiveInt(req.query.page, "page", 1);
    if (page.error) return res.status(400).json({ error: page.error });

    const limit = readPositiveInt(req.query.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);
    if (limit.error) return res.status(400).json({ error: limit.error });

    const search = readText(req.query.search, "search");
    if (search.error) return res.status(400).json({ error: search.error });

    const region = readText(req.query.region, "region");
    if (region.error) return res.status(400).json({ error: region.error });

    const filter = buildTripFilter(search.value, region.value);
    const [items, totalItems] = await Promise.all([
      getTripsPage(filter, page.value, limit.value),
      countTrips(filter),
    ]);

    return res.status(200).json({
      items,
      page: page.value,
      pageSize: limit.value,
      totalItems,
      totalPages: Math.ceil(totalItems / limit.value),
      search: search.value || "",
      region: region.value || "",
    });
  } catch (error) {
    console.error("Error fetching trips:", error);
    return res.status(500).json({ error: "Failed to fetch trips" });
  }
}

/** Existing stations and schedules the admin can choose from when editing. */
export async function getTripOptions(req, res) {
  try {
    const [stations, schedules] = await Promise.all([
      getAllStations(),
      getAllSchedules(),
    ]);
    return res.status(200).json({ stations, schedules });
  } catch (error) {
    console.error("Error fetching trip options:", error);
    return res.status(500).json({ error: "Failed to fetch trip options" });
  }
}

const TEXT_FIELDS = ["name", "description", "region", "duration"];

// Durations are stored like the seed data: "<number> hours", e.g. "2 hours",
// "1.5 hours" or "1 hour". The number must be greater than zero.
const DURATION_PATTERN = /^(\d+(?:\.\d+)?) hours?$/i;

const isValidDuration = (value) => {
  const match = DURATION_PATTERN.exec(value);
  return Boolean(match) && Number(match[1]) > 0;
};

/** Validate the request body and build the $set object. */
async function buildUpdate(body) {
  const fields = {};

  for (const key of TEXT_FIELDS) {
    if (body[key] !== undefined) {
      if (typeof body[key] !== "string" || !body[key].trim()) {
        return { error: `${key} must be a non-empty string` };
      }
      fields[key] = body[key].trim();
    }
  }

  if (fields.duration !== undefined && !isValidDuration(fields.duration)) {
    return { error: 'duration must be a positive number of hours, e.g. "2 hours" or "1.5 hours"' };
  }

  if (body.distance !== undefined) {
    const distance = Number(body.distance);
    if (!Number.isFinite(distance) || distance <= 0) {
      return { error: "distance must be a positive number" };
    }
    fields.distance = distance;
  }

  for (const key of ["startStation", "endStation"]) {
    if (body[key] !== undefined) fields[key] = String(body[key]);
  }
  const stationIds = [fields.startStation, fields.endStation].filter(Boolean);
  if (stationIds.length) {
    if (fields.startStation && fields.startStation === fields.endStation) {
      return { error: "Start and end stations must be different" };
    }
    if ((await countStations(stationIds)) !== stationIds.length) {
      return { error: "Unknown station selected" };
    }
  }

  let scheduleIds;
  if (body.scheduleIds !== undefined) {
    if (!Array.isArray(body.scheduleIds)) {
      return { error: "scheduleIds must be an array" };
    }
    scheduleIds = body.scheduleIds.map(Number);
    if (scheduleIds.some((n) => !Number.isInteger(n))) {
      return { error: "scheduleIds must be numbers" };
    }
    if ((await countSchedules(scheduleIds)) !== scheduleIds.length) {
      return { error: "Unknown schedule selected" };
    }
  }

  if (!Object.keys(fields).length && scheduleIds === undefined) {
    return { error: "No valid fields to update" };
  }

  return { fields, scheduleIds };
}

export async function updateTripById(req, res) {
  try {
    const { fields, scheduleIds, error } = await buildUpdate(req.body || {});
    if (error) return res.status(400).json({ error });

    const trip = await updateTrip(req.params.id, fields, scheduleIds);
    if (!trip) return res.status(404).json({ error: "Trip not found" });

    return res.status(200).json({ trip });
  } catch (error) {
    console.error("Error updating trip:", error);
    return res.status(500).json({ error: "Failed to update trip" });
  }
}

export async function deleteTripById(req, res) {
  try {
    const deleted = await deleteTrip(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Trip not found" });
    return res.status(204).send();
  } catch (error) {
    console.error("Error deleting trip:", error);
    return res.status(500).json({ error: "Failed to delete trip" });
  }
}
