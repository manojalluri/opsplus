import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDatabase(env.mongoUri);
  console.log('Connected to MongoDB');
  createApp().listen(env.port, () => console.log(`API listening on http://localhost:${env.port}`));
} catch (error) {
  console.error(`Could not start the server: ${error.message}`);
  process.exit(1);
}
