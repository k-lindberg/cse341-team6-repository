import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips', () => {
    test('returns a successful JSON response', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toHaveProperty('items');
        expect(response.body.items).toBeInstanceOf(Array);
    });

    test('returns the trips from the starter data', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(6);
        expect(response.body.items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'alpine-panorama',
                    name: 'Alpine Panorama Express',
                    region: 'central'
                })
            ])
        );
    });

    test('returns a trip by id', async () => {
        const response = await request(app).get('/api/trips/alpine-panorama');

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            id: 'alpine-panorama',
            name: 'Alpine Panorama Express',
            region: 'central',
            bestSeason: 'autumn'
        });
    });

    test('returns 404 for a trip that does not exist', async () => {
        const response = await request(app).get('/api/trips/nonexistent-trip');

        expect(response.status).toBe(404);
        expect(response.body).toEqual({ error: 'Trip not found' });
    });

    test('returns pagination metadata', async () => {
        const response = await request(app).get('/api/trips?page=1&limit=2');

        expect(response.status).toBe(200);

        expect(response.body).toMatchObject({
            page: 1,
            pageSize: 2,
            totalItems: 6,
            totalPages: 3
        });
        
        expect(response.body.items).toHaveLength(2);

    });

    test('filters trips by region', async () => {
        const response = await request(app).get('/api/trips?region=central');

        expect(response.status).toBe(200);
        expect(response.body.items.length).toBeGreaterThan(0);
        response.body.items.forEach(trip => {
            expect(trip.region).toBe('central');
        });
    });

    test('filters trips by season', async () => {
        const response = await request(app).get('/api/trips?season=autumn');

        expect(response.status).toBe(200);
        expect(response.body.items.length).toBeGreaterThan(0);
        response.body.items.forEach(trip => {
            expect(trip.bestSeason).toBe('autumn');
        });
    });

    test('searches trips by keyword', async () => {
        const response = await request(app).get('/api/trips?search=alpine');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'alpine-panorama',
                    name: 'Alpine Panorama Express'
                })
            ])
        );
    });

    test('returns no trips when no matches are found', async () => {
        const response = await request(app).get('/api/trips?search=nonexistent');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(0);
    });

    test('returns partial last page of results', async () => {
        const response = await request(app).get('/api/trips?page=2&limit=5');

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            page: 2,
            pageSize: 5,
            totalItems: 6,
            totalPages: 2
        });

        expect(response.body.items).toHaveLength(1);
    });
});
