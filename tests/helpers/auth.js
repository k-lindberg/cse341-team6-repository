// Shared auth helpers for Supertest API tests.
//
// The seed data has roles but no users, so tests create their own known
// accounts. Call createTestUsers() in a beforeEach (tests/setup.js drops the
// database before every test), then signIn() to get a Supertest agent that
// keeps the session cookie from the real POST /login route.
import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../../app.js';
import User from '../../src/models/schemas/user.js';
import Role from '../../src/models/schemas/role.js';

// Test-only password. Never put a real user's password in a test file.
export const TEST_PASSWORD = 'Test-password-123';

// Every test starts with exactly these accounts.
export const TEST_ACCOUNTS = {
  admin: { displayName: 'Ada Admin', username: 'ada', email: 'ada@example.com', role: 'admin' },
  sam: { displayName: 'Sam Customer', username: 'sam', email: 'sam@example.com', role: 'customer' },
  kim: { displayName: 'Kim Customer', username: 'kim', email: 'kim@example.com', role: 'customer' }
};

// Hash once per test file with a low cost so tests stay fast.
let passwordHashPromise;
export const getTestPasswordHash = () => {
  passwordHashPromise ??= bcrypt.hash(TEST_PASSWORD, 4);
  return passwordHashPromise;
};

/**
 * Create the TEST_ACCOUNTS users and return their ids, e.g. { admin, sam, kim }.
 * Also rebuilds the User indexes, because dropping the database removes the
 * unique indexes on username and email.
 */
export const createTestUsers = async () => {
  const passwordHash = await getTestPasswordHash();
  await User.deleteMany({});
  await User.createIndexes();

  const ids = {};
  for (const [key, account] of Object.entries(TEST_ACCOUNTS)) {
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
  return ids;
};

/**
 * Sign in through the real POST /login route as one of TEST_ACCOUNTS
 * ('admin', 'sam' or 'kim') and return the agent holding the session cookie.
 */
export const signIn = async (key) => {
  const agent = request.agent(app);
  await agent
    .post('/login')
    .type('form')
    .send({ identifier: TEST_ACCOUNTS[key].username, password: TEST_PASSWORD })
    .expect(302);
  return agent;
};

// Fields that must never appear in a user API response.
export const PRIVATE_USER_FIELDS = ['passwordHash', 'password', '_id', '__v'];
