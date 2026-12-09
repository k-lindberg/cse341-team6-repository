import { getDb } from '../db/connect.js';

export async function getAllStations() {
  const db = getDb();
  return db.collection('stations').find({}).toArray();
}

export async function getStationById(id) {
  const db = getDb();
  return db.collection('stations').findOne({ id });
}