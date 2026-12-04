// =========================================================================
// הגדרות חיבור Firebase (אופציונלי — האתר עובד מלא מקומית גם בלי זה!)
// אם תרצה סנכרון חי בענן בין הטלפון למחשב:
// 1. צור פרויקט חינמי ב-https://console.firebase.google.com
// 2. הפעל Authentication -> Google ו-Firestore Database
// 3. הדבק כאן את אובייקט ה-firebaseConfig (או הזן ישירות בחלון "⚙️ הגדרות וענן" באתר)
// =========================================================================

export const DEFAULT_FIREBASE_CONFIG = {
  const firebaseConfig = {
  apiKey: "AIzaSyCLhMin23eBGsPxZOf0psKHh3Y99miYe00",
  authDomain: "mh-lifewise.firebaseapp.com",
  projectId: "mh-lifewise",
  storageBucket: "mh-lifewise.firebasestorage.app",
  messagingSenderId: "1022361172213",
  appId: "1:1022361172213:web:28c714fa24ff554966edbc",
  measurementId: "G-X9JT0W3GHX"
};

export const ADMIN_EMAILS = [
  "meirhadad74@gmail.com",
  "meirhadad75@gmail.com"
];

export function isValidFirebaseConfig(cfg) {
  return Boolean(
    cfg &&
    typeof cfg === "object" &&
    cfg.apiKey &&
    !String(cfg.apiKey).startsWith("PASTE_") &&
    cfg.authDomain &&
    cfg.projectId
  );
}
