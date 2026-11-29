
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips/:id/schedules', () => {
    test('returns a successful JSON response', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama/schedules');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toBeInstanceOf(Array);
    });

    test('returns schedules from the seeded data', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama/schedules');

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(2);
    });

    test('returns schedules with the required fields', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama/schedules');

        expect(response.status).toBe(200);
        expect(response.body.length).toBeGreaterThan(0);

        expect(response.body[0]).toEqual(
            expect.objectContaining({
                id: expect.any(Number),
                tripId: 'alpine-panorama',
                departureTime: expect.any(String),
                arrivalTime: expect.any(String),
                daysOfWeek: expect.any(Array),
                status: expect.any(Boolean)
            })
        );
    });

    test('returns an empty array when a trip has no schedules', async () => {
        const response = await request(app)
            .get('/api/trips/nonexistent-trip/schedules');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });
});
