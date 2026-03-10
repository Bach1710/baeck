import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyAWuBg3H6YEzthKKjMeYbTSR-tldDEYB1Y",
  authDomain: "web-5a372.firebaseapp.com",
  projectId: "web-5a372",
  storageBucket: "web-5a372.firebasestorage.app",
  messagingSenderId: "884645596417",
  appId: "1:884645596417:web:2e2f2d962ac0d0851ddf00",
  measurementId: "G-M0DE6R8B76",
};

const isConfigured = true; // Always configured now that we have defaults

if (!isConfigured) {
  console.warn('Firebase is not configured. Please set your Firebase environment variables in the Settings menu.');
}

const app = initializeApp(firebaseConfig);

// Debug log to verify configuration (masked)
console.log('Firebase initialized with API key starting with:', firebaseConfig.apiKey.substring(0, 8) + '...');

export const auth = getAuth(app);
export const db = getFirestore(app);

// Enable offline persistence
if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled in one tab at a a time.
      console.warn('Firestore persistence failed: multiple tabs open');
    } else if (err.code === 'unimplemented') {
      // The current browser does not support all of the features required to enable persistence
      console.warn('Firestore persistence is not supported by this browser');
    }
  });
}

export const storage = getStorage(app);
export { isConfigured };
