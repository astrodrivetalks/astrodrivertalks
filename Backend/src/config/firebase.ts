import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ServiceAccount } from 'firebase-admin/app';
import type { Auth } from 'firebase-admin/auth';
import { env } from './environment.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** The service-account key file, when there is one. A relative path is taken from the Backend folder. */
const keyFile = env.GOOGLE_APPLICATION_CREDENTIALS && path.resolve(backendRoot, env.GOOGLE_APPLICATION_CREDENTIALS);
const hasKeyFile = Boolean(keyFile && existsSync(keyFile));
if (keyFile && !hasKeyFile) console.warn(`GOOGLE_APPLICATION_CREDENTIALS: ${keyFile} not found, using FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY instead.`);

export const isFirebaseConfigured = () => hasKeyFile || Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);

/** From the key file, or from FIREBASE_* where files can't be uploaded (e.g. Vercel). */
function serviceAccount(): ServiceAccount {
  if (!hasKeyFile) return { projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY };
  const key = JSON.parse(readFileSync(keyFile!, 'utf8')) as { project_id: string; client_email: string; private_key: string };
  if (env.FIREBASE_PROJECT_ID && env.FIREBASE_PROJECT_ID !== key.project_id) {
    throw new Error(`FIREBASE_PROJECT_ID is ${env.FIREBASE_PROJECT_ID}, but the key file belongs to ${key.project_id}`);
  }
  return { projectId: key.project_id, clientEmail: key.client_email, privateKey: key.private_key };
}

let auth: Promise<Auth> | undefined;
/**
 * Firebase Admin auth, loaded and initialised on first use. firebase-admin is imported lazily so that a
 * problem with it (or its dependencies) can only affect phone and Google sign-in, never the API's startup.
 * Call isFirebaseConfigured() first.
 */
export function firebaseAuth(): Promise<Auth> {
  auth ??= (async () => {
    const [{ cert, getApps, initializeApp }, { getAuth }] = await Promise.all([import('firebase-admin/app'), import('firebase-admin/auth')]);
    const app = getApps()[0] ?? initializeApp({ credential: cert(serviceAccount()) });
    return getAuth(app);
  })().catch((err) => { auth = undefined; throw err; });
  return auth;
}
