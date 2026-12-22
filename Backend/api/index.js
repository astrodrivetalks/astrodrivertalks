// Vercel serverless entry point. `npm run build` compiles src/ to dist/ before this is bundled.
import { createApp } from '../dist/app.js';
import { connectDatabase } from '../dist/config/database.js';

const app = createApp();
let ready; // one MongoDB connection per warm instance, reused across requests

export default async function handler(req, res) {
  try {
    ready ??= connectDatabase();
    await ready;
  } catch (err) {
    ready = undefined; // retry on the next request instead of caching the failure
    console.error('MongoDB connection failed', err);
    res.statusCode = 503;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ success: false, error: { code: 'DB_UNAVAILABLE', message: 'Service temporarily unavailable' } }));
    return;
  }
  return app(req, res);
}
