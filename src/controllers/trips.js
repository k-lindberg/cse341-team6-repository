// src/controllers/trips.js
import {
  getTripById,
  getAllTrips,
  countTrips,
  getTripFilterOptions,
  getSchedulesByTripId,
} from "../models/trips.js";

// ===== EJS PAGE CONTROLLERS =====

export const listTripsPage = async (req, res) => {
  try {
    const { regions, seasons } = await getTripFilterOptions();

    return res.render("trips/list", {
      title: "Scenic Train Trips",
      regions,
      seasons,
    });
  } catch (error) {
    console.error("Error rendering trips list page:", error.message);
    return res
      .status(500)
      .render("errors/500", {
        title: "Server Error",
        error: error.message,
        stack: "",
      });
  }
};

export const tripDetailsPage = async (req, res) => {
  try {
    const trip = await getTripById(req.params.id);
    if (!trip) {
      return res
        .status(404)
        .render("errors/404", {
          title: "Page Not Found",
          error: "Trip not found",
          stack: "",
        });
    }

    // NEW: load schedules so details.ejs can render booking options
    const schedules = await getSchedulesByTripId(trip.id);

    return res.render("trips/details", {
      title: "Trip Details",
      details: { ...trip, schedules },
    });
  } catch (error) {
    console.error("Error rendering trip details page:", error.message);
    return res
      .status(500)
      .render("errors/500", {
        title: "Server Error",
        error: error.message,
        stack: "",
      });
  }
};

// ===== API CONTROLLERS =====

export const getAllTripsApi = async (req, res) => {
  try {
    // NEW: build a filter from optional query params
      const filter = {};
      
      const region = req.query.region?.trim();
      if (region && region !== "all") {
        filter.region = region;
      }

      const season = req.query.season?.trim();
      if (season && season !== "all") {
        filter.bestSeason = season;
      }
      
      const search =
          typeof req.query.search === "string" ? req.query.search.trim() : "";

      if (search) {
          const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

          filter.$or = [
              { name: { $regex: escapedSearch, $options: "i" } },
              { description: { $regex: escapedSearch, $options: "i" } },
          ];
      }

      const parsePositiveInteger = (value, fallback) => {
          const parsed = Number(value);
          return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
      };

      const page = parsePositiveInteger(req.query.page, 1);
      const limit = Math.min(parsePositiveInteger(req.query.limit, 10), 100);

      const trips = await getAllTrips(filter, page, limit);
      const totalItems = await countTrips(filter);
      const totalPages = Math.ceil(totalItems / limit);
      return res.status(200).json({
          items: trips,
          page,
          pageSize: limit,
          totalItems,
          totalPages,
      });
  } catch (error) {
    console.error("Failed to retrieve trips:", error.message);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const getTripByIdApi = async (req, res) => {
  try {
    const trip = await getTripById(req.params.id);
    if (!trip) {
      return res.status(404).json({ error: "Trip not found" });
    }
    return res.status(200).json(trip);
  } catch (error) {
    console.error("Failed to retrieve trip:", error.message);
    return res.status(500).json({ error: "Internal server error" });
  }
};
