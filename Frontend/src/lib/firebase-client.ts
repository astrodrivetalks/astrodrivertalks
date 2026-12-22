'use client';

import { getApps, initializeApp } from 'firebase/app';
import { inMemoryPersistence, initializeAuth, type Auth } from 'firebase/auth';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseWebConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let auth: Auth | undefined;
/**
 * Firebase is used only to send and check the SMS code. Its session is kept in memory and
 * discarded: the app's own session (httpOnly cookies) is created by the backend.
 */
export function firebaseAuth() {
  if (!auth) {
    const app = getApps()[0] ?? initializeApp(config);
    auth = initializeAuth(app, { persistence: inMemoryPersistence });
    auth.languageCode = 'en';
  }
  return auth;
}
