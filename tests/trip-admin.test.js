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
  });

  it('PUT rejects unknown or identical stations with 400', async () => {
    await request(admin).put('/api/trips/alpine-panorama').send({ startStation: 'nowhere' }).expect(400);
    await request(admin)
      .put('/api/trips/alpine-panorama')
      .send({ startStation: 'nagoya', endStation: 'nagoya' })
      .expect(400);
  });

  it('PUT reassigns schedules and unassigns deselected ones (tripId: null)', async () => {
    // Seed: schedules 1 and 2 belong to alpine-panorama, 3 to coastal-breeze.
    await request(admin).put('/api/trips/alpine-panorama').send({ scheduleIds: [1, 3] }).expect(200);
    const schedules = await getDb().collection('schedules').find({ id: { $in: [1, 2, 3] } }).toArray();
    const byId = Object.fromEntries(schedules.map((s) => [s.id, s.tripId]));
    expect(byId[1]).toBe('alpine-panorama');
    expect(byId[3]).toBe('alpine-panorama');
    expect(byId[2]).toBeNull();
  });

  it('PUT rejects a duration that is not a positive number of hours with 400', async () => {
    for (const duration of ['abc', '-5', '0 hours', '5', 'hours', '2 days']) {
      const res = await request(admin)
        .put('/api/trips/alpine-panorama')
        .send({ duration })
        .expect(400);
      expect(res.body.error).toContain('duration');
    }

    const trip = await getDb().collection('trips').findOne({ id: 'alpine-panorama' });
    expect(trip.duration).not.toBe('abc');
  });

  it('PUT accepts durations in the "<number> hours" format', async () => {
    for (const duration of ['2 hours', '1.5 hours', '1 hour']) {
      const res = await request(admin)
        .put('/api/trips/alpine-panorama')
        .send({ duration })
        .expect(200);
      expect(res.body.trip.duration).toBe(duration);
    }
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
    await request(admin).delete('/api/trips/alpine-panorama').expect(404);
  });

  it('GET / returns the first page with pagination metadata', async () => {
    const res = await request(guest).get('/api/trips').expect(200);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(10);
    expect(res.body.totalItems).toBe(6);
    expect(res.body.totalPages).toBe(1);
    expect(res.body.items).toHaveLength(6);
  });

  it('GET / steps through pages in name order', async () => {
    const first = await request(guest).get('/api/trips?page=1&limit=4').expect(200);
    const second = await request(guest).get('/api/trips?page=2&limit=4').expect(200);
    expect(first.body.items).toHaveLength(4);
    expect(second.body.items).toHaveLength(2);
    expect(first.body.totalPages).toBe(2);

    const names = [...first.body.items, ...second.body.items].map((t) => t.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('GET / returns an empty page past the end', async () => {
    const res = await request(guest).get('/api/trips?page=5').expect(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.totalItems).toBe(6);
  });

  it('GET / rejects invalid page and limit values with 400', async () => {
    for (const query of ['page=0', 'page=-1', 'page=abc', 'page=1.5', 'limit=0', 'limit=101', 'limit=ten']) {
      const res = await request(guest).get(`/api/trips?${query}`).expect(400);
      expect(res.body.error).toBeTruthy();
    }
  });
});
