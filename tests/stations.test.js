import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/stations', () => {
  test('returns a successful JSON response', async () => {
    const response = await request(app).get('/api/stations');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toBeInstanceOf(Array);
  });

  test('returns all 12 stations from the starter data', async () => {
    const response = await request(app).get('/api/stations');

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(12);
    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'nagoya',
          name: 'Nagoya Station',
          region: 'central'
        })
      ])
    );
  });

  test('returns the important fields for every station', async () => {
    const response = await request(app).get('/api/stations');

    response.body.forEach((station) => {
      expect(station).toHaveProperty('id');
      expect(station).toHaveProperty('name');
      expect(station).toHaveProperty('prefecture');
      expect(station).toHaveProperty('region');
      expect(station.facilities).toBeInstanceOf(Array);
    });
  });
});

describe('GET /api/stations/:id', () => {
  test('returns a station by id', async () => {
    const response = await request(app).get('/api/stations/nagoya');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: 'nagoya',
      name: 'Nagoya Station',
      prefecture: 'Aichi',
      region: 'central'
    });
    expect(response.body.facilities).toContain('tourist_info');
  });

  test('returns 404 for a station that does not exist', async () => {
    const response = await request(app).get('/api/stations/nonexistent-station');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Station not found' });
  });
});