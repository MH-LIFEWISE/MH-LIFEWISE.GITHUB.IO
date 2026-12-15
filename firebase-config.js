// =========================================================================
// הגדרות חיבור Firebase — MH-LIFEWISE (mh-lifewise)
// =========================================================================

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCLhMin23eBGsPxZOf0psKHh3Y99miYe00",
  authDomain: "mh-lifewise.firebaseapp.com",
  projectId: "mh-lifewise",
  storageBucket: "mh-lifewise.firebasestorage.app",
  messagingSenderId: "1022361172213",
  appId: "1:1022361172213:web:28c714fa24ff554966edbc",
  measurementId: "G-X9JT0W3GHX"
};

// Configure the web app here at deployment time, not in the visitor UI.
// A Firebase web configuration is public; access is controlled by the deployed rules.
export function getActiveFirebaseConfig() {
  const cfg = DEFAULT_FIREBASE_CONFIG;
  return cfg && cfg.apiKey && cfg.authDomain && cfg.projectId ? cfg : null;
}

export function isFirebaseConfigured() {
  return Boolean(getActiveFirebaseConfig());
}
