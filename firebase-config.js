// =========================================================================
// הגדרות חיבור Firebase (אופציונלי — האתר עובד מלא מקומית גם בלי זה!)
// אם תרצה סנכרון חי בענן בין הטלפון למחשב:
// 1. צור פרויקט חינמי ב-https://console.firebase.google.com
// 2. הפעל Authentication -> Google ו-Firestore Database
// 3. הדבק כאן את אובייקט ה-firebaseConfig (או הזן ישירות בחלון "⚙️ הגדרות וענן" באתר)
// =========================================================================

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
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
