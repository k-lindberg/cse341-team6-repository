// W06 Feature Set 2, Task 3: pagination, role filtering and keyword search
// for GET /users/api.
//
// Every request goes through the real Express app with Supertest, signed in
// through the real POST /login route. tests/setup.js resets the temporary
// MongoDB Memory Server before each test, and createTestUsers() then adds the
// three known accounts: ada (admin), kim and sam (customers).
//
// The list is sorted by username, ascending, by default, so with no extra
// users the order is always: ada, kim, sam.
import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import User from '../src/models/schemas/user.js';
import Role from '../src/models/schemas/role.js';
import {
  PRIVATE_USER_FIELDS,
  createTestUsers,
  getTestPasswordHash,
  signIn
} from './helpers/auth.js';

beforeEach(async () => {
  await createTestUsers();
});

// Add `count` extra customers named rider01, rider02, ... so the list has
// enough users to span several pages. Found later by username, never by id.
const addExtraCustomers = async (count) => {
  const passwordHash = await getTestPasswordHash();
  const customerRole = await Role.findOne({ name: 'customer' });
  const users = [];
  for (let i = 1; i <= count; i += 1) {
    const n = String(i).padStart(2, '0');
    users.push({
      displayName: `Rider ${n}`,
      username: `rider${n}`,
      email: `rider${n}@example.com`,
      passwordHash,
      role: customerRole._id
    });
  }
  await User.insertMany(users);
};

const usernames = (response) => response.body.data.map((user) => user.username);

describe('GET /users/api pagination', () => {
  test('returns 401 when not signed in', async () => {
    const response = await request(app).get('/users/api?page=1&limit=2');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Authentication required');
  });

  test('page 1 returns the first `limit` users and pagination details', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?page=1&limit=2');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['ada', 'kim']);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false
    });
  });

  test('the last page can be partial and has no next page', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?page=2&limit=2');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['sam']);
    expect(response.body.pagination).toMatchObject({
      page: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('defaults to page 1 with 10 users per page across several pages', async () => {
    await addExtraCustomers(12); // 3 known users + 12 riders = 15 users
    const agent = await signIn('admin');

    const first = await agent.get('/users/api');
    expect(first.status).toBe(200);
    expect(first.body.data).toHaveLength(10);
    expect(first.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 15,
      totalPages: 2
    });

    const second = await agent.get('/users/api?page=2');
    expect(second.status).toBe(200);
    expect(second.body.data).toHaveLength(5);

    // No user appears on both pages, and together they cover everyone.
    const all = [...usernames(first), ...usernames(second)];
    expect(new Set(all).size).toBe(15);
  });

  test('a page past the end returns an empty list, not an error', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?page=5&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination.hasNextPage).toBe(false);
  });

  test.each([
    ['page=0', 'page=0&limit=2'],
    ['a non-numeric page', 'page=abc'],
    ['limit above 50', 'limit=51']
  ])('rejects %s with 400', async (_label, query) => {
    const agent = await signIn('admin');
    const response = await agent.get(`/users/api?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('pagination');
  });

  test('paginated results never expose password hashes or private fields', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?page=1&limit=3');

    expect(response.status).toBe(200);
    for (const user of response.body.data) {
      for (const field of PRIVATE_USER_FIELDS) {
        expect(user).not.toHaveProperty(field);
      }
    }
  });
});

describe('GET /users/api role filter', () => {
  test('role=admin returns only admins', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?role=admin');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['ada']);
    expect(response.body.data.every((user) => user.role === 'admin')).toBe(true);
    expect(response.body.query.role).toBe('admin');
    expect(response.body.pagination.totalItems).toBe(1);
  });

  test('role=customer returns only customers', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?role=customer');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['kim', 'sam']);
    expect(response.body.data.every((user) => user.role === 'customer')).toBe(true);
  });

  test('the role filter works together with pagination', async () => {
    await addExtraCustomers(12); // 14 customers in total
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?role=customer&page=2&limit=10');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(4);
    expect(response.body.pagination).toMatchObject({ totalItems: 14, totalPages: 2 });
    expect(usernames(response)).not.toContain('ada');
  });

  test('an unknown role returns 400', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?role=superuser');

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('role');
  });
});

describe('GET /users/api keyword search (q)', () => {
  test('matches display names, case-insensitively', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?q=CUSTOMER');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['kim', 'sam']);
    expect(response.body.query.q).toBe('CUSTOMER');
  });

  test('matches usernames', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?q=ada');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['ada']);
  });

  test('matches email addresses', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?q=kim@example.com');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['kim']);
  });

  test('search and role filter combine', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?q=example.com&role=admin');

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['ada']);
  });

  test('a search with no matches returns an empty list with zero totals', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?q=nobody-matches-this');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toMatchObject({
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false
    });
  });

  test('an empty search string returns 400', async () => {
    const agent = await signIn('admin');
    const response = await agent.get('/users/api?q=');

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('q');
  });

  test('a standard user cannot find other users by searching', async () => {
    const agent = await signIn('sam');

    const other = await agent.get('/users/api?q=kim');
    expect(other.status).toBe(200);
    expect(other.body.data).toEqual([]);

    const self = await agent.get('/users/api?q=sam');
    expect(self.status).toBe(200);
    expect(usernames(self)).toEqual(['sam']);
  });
});
