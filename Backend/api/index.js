// Vercel serverless entry point. `npm run build` compiles src/ to dist/ before this is bundled.
let appPromise; // the Express app plus one MongoDB connection, reused while the instance is warm

async function getApp() {
  const [{ createApp }, { connectDatabase }] = await Promise.all([import('../dist/app.js'), import('../dist/config/database.js')]);
  await connectDatabase();
  return createApp();
}

function sendError(res, status, code, message, details) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ success: false, error: { code, message, ...(details ? { details } : {}) } }));
}

export default async function handler(req, res) {
  let app;
  try {
    appPromise ??= getApp();
    app = await appPromise;
  } catch (err) {
    appPromise = undefined; // retry on the next request instead of caching the failure
    console.error('Startup failed:', err);
    if (Array.isArray(err?.fields)) {
      // Names of missing settings only (never values), so the deployment can be fixed.
      return sendError(res, 500, 'CONFIG_ERROR', 'Server configuration is incomplete', { missing: err.fields });
    }
    return sendError(res, 503, 'STARTUP_FAILED', 'Service temporarily unavailable');
  }
  return app(req, res);
}
