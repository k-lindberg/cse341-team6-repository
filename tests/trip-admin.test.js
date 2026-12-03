import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import tripApiRouter from '../src/routes/trip-api.js';
import { getDb } from '../src/db/connect.js';

// Small app that fakes the signed-in user so we can test role checks.
const makeApp = (user) => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = user;
    next();
  });
  app.use('/api/trips', tripApiRouter);
  return app;
};

const admin = makeApp({ username: 'admin', role: 'admin' });
const customer = makeApp({ username: 'cust', role: 'user' });
const guest = makeApp(null);

describe('Trip admin API', () => {
  it('PUT returns 401 when signed out and 403 for non-admins', async () => {
    await request(guest).put('/api/trips/alpine-panorama').send({ name: 'X' }).expect(401);
    await request(customer).put('/api/trips/alpine-panorama').send({ name: 'X' }).expect(403);
  });

  it('PUT updates trip fields and stations for admins', async () => {
    const res = await request(admin)
      .put('/api/trips/alpine-panorama')
      .send({ name: 'Alpine Updated', startStation: 'toyama', endStation: 'nagoya' })
      .expect(200);
    expect(res.body.trip.name).toBe('Alpine Updated');
    expect(res.body.trip.startStation).toBe('toyama');
      
    const updatedTrip = await getDb()
        .collection('trips')
        .findOne({ id: 'alpine-panorama' });
    expect(updatedTrip.name).toBe('Alpine Updated');
    expect(updatedTrip.startStation).toBe('toyama');
    expect(updatedTrip.endStation).toBe('nagoya');
  });

  it('PUT rejects unknown or identical stations with 400', async () => {
    await request(admin).put('/api/trips/alpine-panorama').send({ startStation: 'nowhere' }).expect(400);
    await request(admin)
      .put('/api/trips/alpine-panorama')
      .send({ startStation: 'nagoya', endStation: 'nagoya' })
      .expect(400);
  });

  it('PUT reassigns schedules to the trip', async () => {
    await request(admin).put('/api/trips/alpine-panorama').send({ scheduleIds: [1, 3] }).expect(200);
    const schedules = await getDb().collection('schedules').find({ id: { $in: [1, 2, 3] } }).toArray();
    const byId = Object.fromEntries(schedules.map((s) => [s.id, s.tripId]));
    expect(byId[1]).toBe('alpine-panorama');
    expect(byId[3]).toBe('alpine-panorama');
    expect(byId[2]).toBeNull();
  });

  it('PUT returns 404 for a missing trip', async () => {
    await request(admin).put('/api/trips/does-not-exist').send({ name: 'X' }).expect(404);
  });

  it('GET /options requires admin and returns stations and schedules', async () => {
    await request(customer).get('/api/trips/options').expect(403);
    const res = await request(admin).get('/api/trips/options').expect(200);
    expect(res.body.stations.length).toBeGreaterThan(0);
    expect(res.body.schedules.length).toBeGreaterThan(0);
  });

  it('DELETE is admin-only and removes the trip', async () => {
    await request(guest).delete('/api/trips/alpine-panorama').expect(401);
    await request(customer).delete('/api/trips/alpine-panorama').expect(403);
    await request(admin).delete('/api/trips/alpine-panorama').expect(204);
      
    const deletedTrip = await getDb()
        .collection('trips')
        .findOne({ id: 'alpine-panorama' });
    expect(deletedTrip).toBeNull();

    await request(admin).delete('/api/trips/alpine-panorama').expect(404);
  });
});
