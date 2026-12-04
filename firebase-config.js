// =========================================================================
// הגדרות חיבור Firebase (אופציונלי — האתר עובד מלא גם בלי Firebase!)
// אם תרצה סנכרון ענן בזמן אמת בין הטלפון למחשב:
// 1. צור פרויקט חינמי ב-https://console.firebase.google.com
// 2. הפעל Authentication (Google) ו-Firestore Database
// 3. הדבק כאן את פרטי ה-firebaseConfig שלך (או ישירות מתוך כפתור "☁️ ענן וגיבוי" באתר)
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

// כתובות המייל המאושרות לניהול ועריכה בענן
export const ADMIN_EMAILS = [
  "meirhadad74@gmail.com",
  "meirhadad75@gmail.com"
];

export function getActiveFirebaseConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem("mh_life_firebase_cfg_v1") || "null");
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
