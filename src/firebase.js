// firebase.js

import { initializeApp } from "firebase/app"
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore"
import { connectAuthEmulator, getAuth } from "firebase/auth";

// `npm run dev:local`: pakai emulator di komputer ini, bukan data asli.
const useEmulators =
  import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === "true";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(
  useEmulators
    ? {
        apiKey: "demo-key",
        authDomain: "demo-findash.firebaseapp.com", // wajib untuk popup Google
        projectId: "demo-findash",
        appId: "demo-app",
      }
    : firebaseConfig
);

// Cache IndexedDB persisten: data tampil instan dari cache saat reload, dan
// listener yang tersambung ulang (< 30 menit) hanya ditagih untuk dokumen yang
// berubah, bukan seluruh koleksi. Multi-tab manager agar beberapa tab berbagi cache.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
export const auth = getAuth(app);

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
