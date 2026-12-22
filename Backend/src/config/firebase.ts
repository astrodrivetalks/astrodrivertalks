import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from './environment.js';

export const isFirebaseConfigured = () => Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);

let app: App | undefined;
/** Firebase Admin auth, initialised on first use. Call isFirebaseConfigured() first. */
export function firebaseAuth() {
  app ??= getApps()[0] ?? initializeApp({
    credential: cert({ projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY }),
  });
  return getAuth(app);
}
