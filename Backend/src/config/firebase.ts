import type { Auth } from 'firebase-admin/auth';
import { env } from './environment.js';

export const isFirebaseConfigured = () => Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);

let auth: Promise<Auth> | undefined;
/**
 * Firebase Admin auth, loaded and initialised on first use. firebase-admin is imported lazily so that a
 * problem with it (or its dependencies) can only affect phone sign-in, never the API's startup.
 * Call isFirebaseConfigured() first.
 */
export function firebaseAuth(): Promise<Auth> {
  auth ??= (async () => {
    const [{ cert, getApps, initializeApp }, { getAuth }] = await Promise.all([import('firebase-admin/app'), import('firebase-admin/auth')]);
    const app = getApps()[0] ?? initializeApp({
      credential: cert({ projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY }),
    });
    return getAuth(app);
  })().catch((err) => { auth = undefined; throw err; });
  return auth;
}
