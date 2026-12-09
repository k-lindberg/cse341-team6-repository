import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import {
  PRIVATE_USER_FIELDS,
  createTestUsers,
  getTestPasswordHash,
  signIn
} from './helpers/auth.js';

let ids = {};
let passwordHash;

// Reset users before every test so no test depends on another.
beforeEach(async () => {
  ids = await createTestUsers();
  passwordHash = await getTestPasswordHash();
});

// Fields that must never appear in an API response.
const expectNoPrivateFields = (user) => {
  for (const field of PRIVATE_USER_FIELDS) {
    expect(user).not.toHaveProperty(field);
  }
};

describe('GET /users/api (list users)', () => {
  test('returns 401 when not signed in', async () => {
    const response = await request(app).get('/users/api');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Authentication required');
  });

  test('an admin receives every user with the public fields', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.users).toHaveLength(3);
    expect(response.body.users.map((u) => u.username).sort()).toEqual(['ada', 'kim', 'sam']);

    const sam = response.body.users.find((u) => u.username === 'sam');
    expect(sam).toMatchObject({
      id: ids.sam,
      displayName: 'Sam Customer',
      email: 'sam@example.com',
      role: 'customer'
    });
  });

  test('a standard user receives only their own record', async () => {
    const agent = await signIn('sam');
    const response = await agent.get('/users/api');

    expect(response.status).toBe(200);
    expect(response.body.users).toHaveLength(1);
    expect(response.body.users[0]).toMatchObject({ id: ids.sam, username: 'sam' });
  });

  test('never exposes password hashes or internal fields', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api');

    expect(response.status).toBe(200);
    response.body.users.forEach(expectNoPrivateFields);
    expect(JSON.stringify(response.body)).not.toContain(passwordHash);
  });
});

describe('GET /users/api/:id (one user)', () => {
  test('returns 401 when not signed in', async () => {
    const response = await request(app).get(`/users/api/${ids.sam}`);

    expect(response.status).toBe(401);
  });

  test('an admin can read any user', async () => {
    const agent = await signIn('admin');
    const response = await agent.get(`/users/api/${ids.kim}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: ids.kim,
      displayName: 'Kim Customer',
      username: 'kim',
      email: 'kim@example.com',
      role: 'customer'
    });
    expectNoPrivateFields(response.body.user);
  });

  test('a standard user can read their own record', async () => {
    const agent = await signIn('sam');
    const response = await agent.get(`/users/api/${ids.sam}`);

    expect(response.status).toBe(200);
    expect(response.body.user.username).toBe('sam');
    expectNoPrivateFields(response.body.user);
  });

  test("a standard user gets 403 for someone else's record", async () => {
    const agent = await signIn('sam');
    const response = await agent.get(`/users/api/${ids.kim}`);

    expect(response.status).toBe(403);
    expect(response.body).not.toHaveProperty('user');
  });

  test('returns 404 for a valid id that does not exist', async () => {
    const agent = await signIn('admin');
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await agent.get(`/users/api/${missingId}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('User not found.');
  });

  test('returns 400 for an id that is not a valid ObjectId', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api/not-a-real-id');

    expect(response.status).toBe(400);
  });
});
