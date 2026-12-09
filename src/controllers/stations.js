import { getAllStations, getStationById } from '../models/stations.js';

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