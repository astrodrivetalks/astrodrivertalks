// The parts of firebase-admin we use. `npm run build` bundles this file into one ES module, because on Vercel
// the library fails with ERR_REQUIRE_ESM (its CommonJS files require ES modules). Import firebase-admin from here only.
export { cert, getApps, initializeApp } from 'firebase-admin/app';
export { getAuth } from 'firebase-admin/auth';
