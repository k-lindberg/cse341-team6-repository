
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('Trip and Schedule Relationships', () => {
    test('returns only schedules belonging to the requested trip', async () => {
        const tripId = 'alpine-panorama';

        const response = await request(app)
            .get(`/api/trips/${tripId}/schedules`);

        expect(response.status).toBe(200);
        expect(response.body.length).toBeGreaterThan(0);

        response.body.forEach((schedule) => {
            expect(schedule.tripId).toBe(tripId);
        });
    });

    test('does not return schedules belonging to another trip', async () => {
        const tripId = 'coastal-breeze';

        const response = await request(app)
            .get(`/api/trips/${tripId}/schedules`);

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(2);

        response.body.forEach((schedule) => {
            expect(schedule.tripId).toBe(tripId);
        });
    });
});
