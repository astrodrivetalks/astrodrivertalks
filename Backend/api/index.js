// Vercel serverless entry point. `npm run build` compiles src/ to dist/ before this is bundled.
let appPromise; // the Express app plus one MongoDB connection, reused while the instance is warm

async function getApp() {
  const [{ createApp }, { connectDatabase }] = await Promise.all([import('../dist/app.js'), import('../dist/config/database.js')]);
  await connectDatabase();
  return createApp();
}

// Startup errors must still carry CORS headers, or browsers report a bare "CORS error" and hide the real reason.
// The env schema failed, so read CORS_ORIGINS straight from process.env.
function applyCors(req, res) {
  const origin = req.headers.origin;
  const allowed = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return;
  res.setHeader('access-control-allow-origin', origin);
  res.setHeader('access-control-allow-credentials', 'true');
  res.setHeader('vary', 'Origin');
  if (req.method === 'OPTIONS') {
    res.setHeader('access-control-allow-methods', 'GET,HEAD,PUT,PATCH,POST,DELETE');
    res.setHeader('access-control-allow-headers', req.headers['access-control-request-headers'] ?? 'content-type');
  }
}

function sendError(req, res, status, code, message, details) {
  applyCors(req, res);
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
    if (req.method === 'OPTIONS') { applyCors(req, res); res.statusCode = 204; return res.end(); } // let the real request show the error
    if (Array.isArray(err?.fields)) {
      // Names of the failing settings only (never values), so the deployment can be fixed.
      return sendError(req, res, 500, 'CONFIG_ERROR', 'Server configuration is missing or invalid', { check: err.fields });
    }
    return sendError(req, res, 503, 'STARTUP_FAILED', 'Service temporarily unavailable');
  }
  return app(req, res);
}
