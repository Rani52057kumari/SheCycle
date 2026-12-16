import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { startNotificationJob } from './jobs/notificationJob.js';
import { createApp } from './app.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });
const port = Number(process.env.PORT) || 5000;

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be set to a random value of at least 32 characters.');
  await connectDatabase(process.env.MONGODB_URI);
  startNotificationJob();
  const app = createApp();
  app.listen(port, () => console.log(`SheCycle API listening on http://localhost:${port}`));
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  process.exitCode = 1;
}
