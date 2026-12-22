import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

/** Starts a throwaway MongoDB and an app instance connected to it. */
export async function startTestApp() {
  const mongo = await MongoMemoryServer.create();
  Object.assign(process.env, {
    MONGODB_URI: mongo.getUri(),
    JWT_SECRET: 'test-secret',
    NODE_ENV: 'test',
  });

  // Imported after the variables are set, because config reads them on load.
  const { createApp } = await import('../src/app.js');
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  return {
    api: request(createApp()),
    async stop() {
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
}
