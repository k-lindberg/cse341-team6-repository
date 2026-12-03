import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../src/models/schemas/user.js';
import Role from '../src/models/schemas/role.js';

// Test accounts. Each test starts with exactly these three users.
const PASSWORD = 'Test-password-123';
const ACCOUNTS = {
  admin: { displayName: 'Ada Admin', username: 'ada', email: 'ada@example.com', role: 'admin' },
  sam: { displayName: 'Sam Customer', username: 'sam', email: 'sam@example.com', role: 'customer' },
  kim: { displayName: 'Kim Customer', username: 'kim', email: 'kim@example.com', role: 'customer' }
};

let passwordHash;
const ids = {};

// Hash once with a low cost so the tests stay fast.
beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
});

// Reset users before every test so no test depends on another.
beforeEach(async () => {
  await User.deleteMany({});
  for (const [key, account] of Object.entries(ACCOUNTS)) {
    const role = await Role.findOneAndUpdate(
      { name: account.role },
      { name: account.role },
      { upsert: true, returnDocument: 'after' }
    );
    const user = await User.create({
      displayName: account.displayName,
      username: account.username,
      email: account.email,
      passwordHash,
      role: role._id
    });
    ids[key] = user._id.toString();
  }
});

// Sign in through the real /login route and keep the session cookie.
const signIn = async (key) => {
  const agent = request.agent(app);
  await agent
    .post('/login')
    .type('form')
    .send({ identifier: ACCOUNTS[key].username, password: PASSWORD })
    .expect(302);
  return agent;
};

// Fields that must never appear in an API response.
const expectNoPrivateFields = (user) => {
  expect(user).not.toHaveProperty('passwordHash');
  expect(user).not.toHaveProperty('password');
  expect(user).not.toHaveProperty('_id');
  expect(user).not.toHaveProperty('__v');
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
