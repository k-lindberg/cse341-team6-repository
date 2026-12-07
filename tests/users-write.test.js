import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../src/models/schemas/user.js';
import { PRIVATE_USER_FIELDS, createTestUsers, signIn } from './helpers/auth.js';

let ids = {};

// Every test starts with the same three users (admin, sam, kim).
beforeEach(async () => {
  ids = await createTestUsers();
});

// Read a user straight from the database, with the role name populated.
const findUser = (id) => User.findById(id).populate('role', 'name').lean();

const expectNoPrivateFields = (user) => {
  for (const field of PRIVATE_USER_FIELDS) {
    expect(user).not.toHaveProperty(field);
  }
};

describe('PUT /users/api/:id (update a user)', () => {
  test('returns 401 when not signed in', async () => {
    const response = await request(app)
      .put(`/users/api/${ids.sam}`)
      .send({ displayName: 'Signed Out' });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Authentication required');
    expect((await findUser(ids.sam)).displayName).toBe('Sam Customer');
  });

  test("an admin can update another user's details and the change is saved", async () => {
    const agent = await signIn('admin');
    const response = await agent
      .put(`/users/api/${ids.sam}`)
      .send({ displayName: 'Samuel Customer', email: 'samuel@example.com' });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('User updated successfully.');
    expect(response.body.user).toMatchObject({
      id: ids.sam,
      displayName: 'Samuel Customer',
      email: 'samuel@example.com',
      role: 'customer'
    });
    expectNoPrivateFields(response.body.user);

    const saved = await findUser(ids.sam);
    expect(saved.displayName).toBe('Samuel Customer');
    expect(saved.email).toBe('samuel@example.com');
  });

  test('a standard user can update their own record', async () => {
    const agent = await signIn('sam');
    const response = await agent
      .put(`/users/api/${ids.sam}`)
      .send({ displayName: 'Sam Updated' });

    expect(response.status).toBe(200);
    expect(response.body.user.displayName).toBe('Sam Updated');
    expect((await findUser(ids.sam)).displayName).toBe('Sam Updated');
  });

  test("a standard user gets 403 when updating someone else's record", async () => {
    const agent = await signIn('sam');
    const response = await agent
      .put(`/users/api/${ids.kim}`)
      .send({ displayName: 'Not Kim' });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Forbidden');
    expect((await findUser(ids.kim)).displayName).toBe('Kim Customer');
  });

  test('a standard user cannot change their own role', async () => {
    const agent = await signIn('sam');
    const response = await agent
      .put(`/users/api/${ids.sam}`)
      .send({ role: 'admin' });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Only admins can change user roles.');
    expect((await findUser(ids.sam)).role.name).toBe('customer');
  });

  test("an admin can change a user's role", async () => {
    const agent = await signIn('admin');
    const response = await agent
      .put(`/users/api/${ids.kim}`)
      .send({ role: 'admin' });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('admin');
    expect((await findUser(ids.kim)).role.name).toBe('admin');
  });

  test('returns 400 for a role that does not exist', async () => {
    const agent = await signIn('admin');
    const response = await agent
      .put(`/users/api/${ids.kim}`)
      .send({ role: 'superuser' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Invalid role.');
    expect((await findUser(ids.kim)).role.name).toBe('customer');
  });

  test('returns 400 when a text field is empty', async () => {
    const agent = await signIn('admin');
    const response = await agent
      .put(`/users/api/${ids.sam}`)
      .send({ displayName: '   ' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('displayName must be a non-empty string.');
    expect((await findUser(ids.sam)).displayName).toBe('Sam Customer');
  });

  test('ignores fields that are not allowed, such as passwordHash', async () => {
    const before = await User.findById(ids.sam).lean();
    const agent = await signIn('admin');
    const response = await agent
      .put(`/users/api/${ids.sam}`)
      .send({ passwordHash: 'not-a-real-hash' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('No valid fields were provided for updating.');

    const after = await User.findById(ids.sam).lean();
    expect(after.passwordHash).toBe(before.passwordHash);
  });

  test('returns 409 when the email already belongs to another user', async () => {
    const agent = await signIn('admin');
    const response = await agent
      .put(`/users/api/${ids.sam}`)
      .send({ email: 'kim@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('That username or email is already in use.');
    expect((await findUser(ids.sam)).email).toBe('sam@example.com');
  });

  test('returns 404 for a valid id that does not exist', async () => {
    const agent = await signIn('admin');
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await agent
      .put(`/users/api/${missingId}`)
      .send({ displayName: 'Nobody' });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('User not found.');
  });

  test('returns 400 for an id that is not a valid ObjectId', async () => {
    const agent = await signIn('admin');
    const response = await agent
      .put('/users/api/not-a-real-id')
      .send({ displayName: 'Nobody' });

    expect(response.status).toBe(400);
  });
});

describe('DELETE /users/api/:id (delete a user)', () => {
  test('returns 401 when not signed in', async () => {
    const response = await request(app).delete(`/users/api/${ids.sam}`);

    expect(response.status).toBe(401);
    expect(await findUser(ids.sam)).not.toBeNull();
  });

  test('an admin can delete another user and the record is removed', async () => {
    const agent = await signIn('admin');
    const response = await agent.delete(`/users/api/${ids.kim}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('User deleted successfully.');
    expect(await findUser(ids.kim)).toBeNull();
    expect(await User.countDocuments()).toBe(2);
  });

  test('a standard user can delete their own account', async () => {
    const agent = await signIn('sam');
    const response = await agent.delete(`/users/api/${ids.sam}`);

    expect(response.status).toBe(200);
    expect(await findUser(ids.sam)).toBeNull();
  });

  test("a standard user gets 403 when deleting someone else's account", async () => {
    const agent = await signIn('sam');
    const response = await agent.delete(`/users/api/${ids.kim}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Forbidden');
    expect(await findUser(ids.kim)).not.toBeNull();
  });

  test('returns 404 for a valid id that does not exist', async () => {
    const agent = await signIn('admin');
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await agent.delete(`/users/api/${missingId}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('User not found.');
    expect(await User.countDocuments()).toBe(3);
  });
});
