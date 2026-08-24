import { getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, setPersistence, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseEnabled = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let auth: Auth | null = null;
let db: Firestore | null = null;
let authPersistenceReady: Promise<void> = Promise.resolve();

if (firebaseEnabled) {
  const app = getApps()[0] ?? initializeApp(config);
  auth = getAuth(app);
  // Explicitly request browser persistence so a signed-in account survives a
  // hard reload instead of depending on the SDK's environment default.
  authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch(() => undefined);
  db = getFirestore(app);
}

export { auth, authPersistenceReady, db };
