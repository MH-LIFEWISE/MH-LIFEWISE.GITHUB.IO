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

// כתובות המייל של מנהל האתר (אדמין) — יכול לערוך לעצמו, לאתר הכללי ולמשתמשים אחרים
export const ADMIN_EMAILS = [
  "meirhadad74@gmail.com",
  "meirhadad75@gmail.com"
];

export function isAdminEmail(email = "") {
  const clean = String(email || "").toLowerCase().trim();
  return ADMIN_EMAILS.some((e) => e.toLowerCase().trim() === clean);
}

export function getActiveFirebaseConfig() {
  try {
    const raw = localStorage.getItem("MH-LIFEWISE_firebase_cfg_v1") || localStorage.getItem("mh_life_firebase_cfg_v1") || "null";
    const saved = JSON.parse(raw);
    if (saved && saved.apiKey && saved.projectId) return saved;
  } catch (_) {}
  if (DEFAULT_FIREBASE_CONFIG.apiKey && DEFAULT_FIREBASE_CONFIG.projectId) {
    return DEFAULT_FIREBASE_CONFIG;
  }
  return null;
}

export function isFirebaseConfigured() {
  return Boolean(getActiveFirebaseConfig());
}
