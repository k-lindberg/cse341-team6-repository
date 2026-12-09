import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

describe('Trip and station relationship in the database', () => {
  test('every seeded trip references real start and end stations', async () => {
    const db = getDb();
    const trips = await db.collection('trips').find({}).toArray();
    const stations = await db.collection('stations').find({}).toArray();
    const stationIds = stations.map((station) => station.id);

    expect(trips).toHaveLength(6);
    trips.forEach((trip) => {
      expect(stationIds).toContain(trip.startStation);
      expect(stationIds).toContain(trip.endStation);
    });
  });
});

describe('GET /api/trips/:id/stations', () => {
  test('returns the origin and destination stations for a known trip', async () => {
    const response = await request(app).get('/api/trips/alpine-panorama/stations');

    expect(response.status).toBe(200);
    expect(response.body.tripId).toBe('alpine-panorama');
    expect(response.body.startStation).toMatchObject({
      id: 'nagoya',
      name: 'Nagoya Station',
      region: 'central'
    });
    expect(response.body.endStation).toMatchObject({
      id: 'toyama',
      name: 'Toyama Station',
      region: 'central'
    });
  });

  test('returns stations that match the records in the database', async () => {
    const db = getDb();
    const trip = await db.collection('trips').findOne({ id: 'romantic-gorge' });
    const startRecord = await db.collection('stations').findOne({ id: trip.startStation });
    const endRecord = await db.collection('stations').findOne({ id: trip.endStation });

    const response = await request(app).get('/api/trips/romantic-gorge/stations');

    expect(response.status).toBe(200);
    expect(response.body.startStation.name).toBe(startRecord.name);
    expect(response.body.endStation.name).toBe(endRecord.name);
  });

  test('returns 404 for a trip that does not exist', async () => {
    const response = await request(app).get('/api/trips/nonexistent-trip/stations');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Trip not found' });
  });
});