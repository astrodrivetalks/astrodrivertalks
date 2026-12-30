// Vercel serverless entry point. `npm run build` compiles src/ to dist/ before this is bundled.
let appPromise; // the Express app plus one MongoDB connection, reused while the instance is warm

async function getApp() {
  const [{ createApp }, { connectDatabase }, { syncPermissionCatalog }, { syncMainRoles }, { syncAstrobot }] = await Promise.all([
    import('../dist/app.js'), import('../dist/config/database.js'), import('../dist/modules/roles/role.model.js'), import('../dist/modules/roles/main-roles.js'), import('../dist/modules/catalog/astrobot.js'),
  ]);
  await connectDatabase();
  syncPermissionCatalog().then(syncMainRoles).catch((err) => console.error('Permission catalog sync failed:', err?.message));
  syncAstrobot().catch((err) => console.error('Adding AstroBot failed:', err?.message));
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

// Strips anything that could be a secret: connection strings/URLs, long tokens, key blocks.
const scrub = (text) =>
  String(text ?? '')
    .replace(/-----BEGIN[\s\S]*?-----END[^-]*-----/g, '<key>')
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s"'`]+/gi, '<uri>')
    .replace(/[A-Za-z0-9_\-+/=]{32,}/g, '<redacted>')
    .slice(0, 240);

// A safe, actionable reason for a startup failure: error class and a fixed hint, never values or URIs.
function startupHint(err) {
  const name = err?.name ?? 'Error';
  const text = `${err?.code ?? ''} ${err?.message ?? ''}`;
  if (name === 'MongoParseError' || /Invalid scheme|URI (must|malformed)|Invalid connection string/i.test(text))
    return { reason: name, hint: 'MONGODB_URI is malformed. Paste it without quotes or spaces, starting with mongodb+srv://' };
  if (/querySrv|queryTxt|ENOTFOUND|EAI_AGAIN|ETIMEOUT/i.test(text))
    return { reason: name, hint: 'The MongoDB host in MONGODB_URI was not found. Check the cluster address' };
  if (/auth(entication)? failed|bad auth|code 18/i.test(text))
    return { reason: name, hint: 'MongoDB rejected the username or password in MONGODB_URI' };
  if (name === 'MongoServerSelectionError' || name === 'MongoNetworkError' || /ECONNREFUSED|ETIMEDOUT/i.test(text))
    return { reason: name, hint: 'Cannot reach MongoDB. In Atlas → Network Access allow 0.0.0.0/0' };
  if (err?.code === 'ERR_MODULE_NOT_FOUND') return { reason: name, hint: 'Build output is missing. Check that the build ran (npm run build)' };
  return { reason: name, message: scrub(err?.message), ...(err?.code ? { errorCode: String(err.code) } : {}) };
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
    return sendError(req, res, 503, 'STARTUP_FAILED', 'Service temporarily unavailable', startupHint(err));
  }
  return app(req, res);
}
