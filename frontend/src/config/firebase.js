import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export let firebaseApp = null;
export let analytics = null;

// Initialize Firebase safely inside a try/catch so missing config or adblockers never crash the app
try {
  if (firebaseConfig.apiKey && firebaseConfig.apiKey !== 'undefined') {
    firebaseApp = initializeApp(firebaseConfig);

    if (typeof window !== 'undefined') {
      isSupported()
        .then((supported) => {
          if (supported && firebaseConfig.measurementId) {
            analytics = getAnalytics(firebaseApp);
          }
        })
        .catch(() => {});
    }
  }
} catch (err) {
  console.warn('[Firebase] Initialization skipped or failed safely:', err.message);
}


