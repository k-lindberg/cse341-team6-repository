// tests/setup.js
process.env.SESSION_SECRET = "test-secret-do-not-use-in-production";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import { initializeDatabase } from "../src/db/initialize.js";
import { connectToDb, closeDb } from "../src/db/connect.js";

const mongoUri = inject("MONGODB_TEST_URI");

beforeAll(async () => {
  // 1. Connect Mongoose
  await mongoose.connect(mongoUri);

  // 2. Connect Native Driver to the EXACT same database
  const dbName = mongoose.connection.name;
  await connectToDb({ connectionString: mongoUri, databaseName: dbName });
});

beforeEach(async () => {
  // Drop the database using Mongoose
  await mongoose.connection.db.dropDatabase();

  // Seed the database using the native driver (which points to the same DB now)
  await initializeDatabase(mongoose.connection.db);
});

afterAll(async () => {
  await mongoose.disconnect();
  await closeDb();
});
