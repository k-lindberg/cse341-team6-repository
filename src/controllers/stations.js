import { getAllStations, getStationById } from '../models/stations.js';
import { getTripById } from '../models/trips.js';

export const getAllStationsApi = async (req, res) => {
  try {
    const stations = await getAllStations();
    return res.status(200).json(stations);
  } catch (error) {
    console.error('Failed to retrieve stations:', error.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const getStationByIdApi = async (req, res) => {
  try {
    const station = await getStationById(req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Station not found' });
    }
    return res.status(200).json(station);
  } catch (error) {
    console.error('Failed to retrieve station:', error.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTripStationsApi = async (req, res) => {
  try {
    const trip = await getTripById(req.params.id);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    const [startStation, endStation] = await Promise.all([
      getStationById(trip.startStation),
      getStationById(trip.endStation)
    ]);

    return res.status(200).json({
      tripId: trip.id,
      startStation,
      endStation
    });
  } catch (error) {
    console.error('Failed to retrieve trip stations:', error.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
};