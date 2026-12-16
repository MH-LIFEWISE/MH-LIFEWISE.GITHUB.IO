// =========================================================================
// MH-LIFEWISE — כספת ענן פרטית ומוצפנת (private-vault.js) v2
//
// עקרונות:
// 1. מפתחות AI לעולם לא עולים לענן כטקסט גלוי — רק מוצפנים (AES-GCM עם מפתח
//    שגוזר מסיסמת כספת שבחר המשתמש, PBKDF2-SHA256). הסיסמה לא נשמרת בשום מקום.
// 2. שום מפתח לא עובר לחשבון Google בלי הסכמה מפורשת שמזכירה את החשבון —
//    מפתחות מקומיים/מדור קודם לעולם לא מועלים אוטומטית.
// 3. כל מצב מפתחות מקומי וכתיבה ממתינה מקושרים ל-UID מאומת בלבד; מצב אורח
//    מופרד ולעולם לא מסתנכרן.
// 4. בהתנתקות: מאזינים וטיימרים מבוטלים, סיסמת ההפעלה והמפתחות הפעילים נמחקים.
//
// נתיב הכספת: lifeOsUsers/{uid}/private/vault — חוקי Firestore מאפשרים
// גישה לבעל החשבון בלבד (גם לאדמין אין גישה).
// =========================================================================

export const VAULT_DOC_ID = "vault";
export const ENC_VERSION = 1;
export const PBKDF2_ITERATIONS = 310000;
export const MIN_PASS_LENGTH = 8;

export const LEGACY_AI_KEY = "MH-LIFEWISE_ai_cfg_v1"; // מדור קודם — לא מקושר לחשבון
export const GUEST_AI_KEY = "MH-LIFEWISE_ai_cfg_v1_guest";
export const scopedAiKey = (uid) => `MH-LIFEWISE_ai_cfg_v1_u_${uid}`;
export const scopedSyncFlagKey = (uid) => `MH-LIFEWISE_vault_sync_u_${uid}`; // "enc" | "local"

// ---------------------------------------------------------------------------
// Base64 helpers (browser + Node)
// ---------------------------------------------------------------------------
function b64encode(bytes) {
  if (typeof btoa === "function") {
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  return Buffer.from(bytes).toString("base64");
}
function b64decode(str) {
  if (typeof atob === "function") {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(str, "base64"));
}

// ---------------------------------------------------------------------------
// Encryption (Web Crypto API — דפדפן ו-Node 18+)
// ---------------------------------------------------------------------------
async function deriveAesKey(passphrase, saltBytes, iterations) {
  const subtle = globalThis.crypto.subtle;
  const baseKey = await subtle.importKey(
    "raw",
    new TextEncoder().encode(String(passphrase)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

// מצפין אובייקט סודות (למשל {gemini, groq, openrouter}) — מחזיר מטען בטוח ל-Firestore
export async function encryptSecrets(passphrase, plainObj) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const plainBytes = new TextEncoder().encode(JSON.stringify(plainObj || {}));
  const cipher = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plainBytes);
  return {
    v: ENC_VERSION,
    alg: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iter: PBKDF2_ITERATIONS,
    salt: b64encode(salt),
    iv: b64encode(iv),
    data: b64encode(new Uint8Array(cipher))
  };
}

// מפענח; זורק Error עם code "wrong-passphrase" אם הסיסמה שגויה
export async function decryptSecrets(passphrase, enc) {
  try {
    const key = await deriveAesKey(passphrase, b64decode(enc.salt), Number(enc.iter) || PBKDF2_ITERATIONS);
    const plainBytes = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64decode(enc.iv) },
      key,
      b64decode(enc.data)
    );
    return JSON.parse(new TextDecoder().decode(plainBytes));
  } catch (e) {
    const err = new Error("סיסמת הכספת שגויה או שהנתונים פגומים");
    err.code = "wrong-passphrase";
    throw err;
  }
}

// ---------------------------------------------------------------------------
// נרמול וסניטציה
// ---------------------------------------------------------------------------
export function emptyKeys() {
  return { provider: "auto", gemini: "", groq: "", openrouter: "", updatedAt: "" };
}

export function sanitizeKeys(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const provider = ["auto", "gemini", "groq", "openrouter", "free"].includes(src.provider) ? src.provider : "auto";
  return {
    provider,
    gemini: String(src.gemini || "").trim().slice(0, 300),
    groq: String(src.groq || "").trim().slice(0, 300),
    openrouter: String(src.openrouter || "").trim().slice(0, 300),
    updatedAt: String(src.updatedAt || "").slice(0, 64)
  };
}

export function sanitizeUiPrefs(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const prefs = {};
  if (src.theme === "light" || src.theme === "dark") prefs.theme = src.theme;
  return prefs;
}

export function tsMs(isoStr) {
  const t = Date.parse(isoStr || "");
  return Number.isFinite(t) ? t : 0;
}

// רשומת אחסון מקומית: plain או enc
function makePlainRecord(keys) {
  return { kind: "plain", ...sanitizeKeys(keys) };
}
function makeEncRecord(provider, enc, updatedAt) {
  return { kind: "enc", provider: String(provider || "auto").slice(0, 40), enc, updatedAt: String(updatedAt || "") };
}

// מטען הכספת ל-Firestore — צורה אחת בלבד: { aiCfg:{provider,enc,updatedAt}, uiPrefs, updatedAt }
export function buildVaultPayload({ provider, enc, uiPrefs, updatedAt }) {
  return {
    aiCfg: { provider: String(provider || "auto").slice(0, 40), enc, updatedAt: String(updatedAt || "") },
    uiPrefs: sanitizeUiPrefs(uiPrefs),
    updatedAt: String(updatedAt || "")
  };
}

export function normalizeRemoteVault(raw) {
  if (!raw || typeof raw !== "object") return null;
  const ai = raw.aiCfg && typeof raw.aiCfg === "object" ? raw.aiCfg : {};
  if (!ai.enc || typeof ai.enc !== "object" || !ai.enc.data) return null; // כספת ללא הצפנה — לא קוראים
  return {
    provider: String(ai.provider || "auto"),
    enc: ai.enc,
    uiPrefs: sanitizeUiPrefs(raw.uiPrefs || {}),
    updatedAt: String(raw.updatedAt || ai.updatedAt || "")
  };
}

// ---------------------------------------------------------------------------
// בקר הכספת — כל הלוגיקה, ללא תלות ב-DOM
// ---------------------------------------------------------------------------
// callbacks: onStatus({status,message}), onKeysApplied(keys|null),
//            onConsentRequired({email, hasLocalKeys}), onUnlockRequired({email}),
//            onError(err)
export function createVaultController({ storage, nowIso = () => new Date().toISOString(), callbacks = {} } = {}) {
  const cb = {
    onStatus: () => {}, onKeysApplied: () => {}, onConsentRequired: () => {},
    onUnlockRequired: () => {}, onError: () => {}, ...callbacks
  };

  const S = {
    fsMod: null, db: null,          // חיבור Firestore (אופציונלי)
    uid: null, email: "",           // משתמש מאומת נוכחי
    keys: null,                     // מפתחות פעילים מפוענחים (זיכרון בלבד)
    pass: null,                     // סיסמת הפעלה (זיכרון בלבד)
    locked: false,                  // יש כספת מוצפנת אבל אין סיסמה בהפעלה
    syncMode: "",                   // "enc" | "local" | "" (לא ידוע עדיין)
    remote: null,                   // סנפשוט מרוחק אחרון (מנורמל)
    localEnc: null,                 // רשומת enc מקומית אחרונה
    unsub: null,                    // unsubscribe של onSnapshot
    saveTimer: null,                // דיבאונס לדחיפה
    pendingUid: null,               // ה-UID שתוזמנה עבורו כתיבה
    pendingKeys: null,              // מפתחות ממתינים לדחיפה
    pushInFlight: false,            // כתיבה מוצפנת פעילה כרגע
    consentShownFor: "",            // uid שכבר הוצגה לו הסכמה (בסשן)
    destroyed: false
  };

  const readStore = (k) => { try { const r = storage.getItem(k); return r ? JSON.parse(r) : null; } catch { return null; } };
  const writeStore = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const removeStore = (k) => { try { storage.removeItem(k); } catch (_) {} };

  function setStatus(status, message = "") { cb.onStatus({ status, message }); }

  function applyKeys(keys) {
    S.keys = keys ? sanitizeKeys(keys) : null;
    cb.onKeysApplied(S.keys ? { ...S.keys } : null);
  }

  // --- אתחול אורח: אימוץ מפתחות מדור קודם מקומית בלבד (לעולם לא לענן) ---
  function adoptLegacyToGuest() {
    const legacy = readStore(LEGACY_AI_KEY);
    if (legacy && !readStore(GUEST_AI_KEY)) {
      writeStore(GUEST_AI_KEY, makePlainRecord(legacy));
    }
    if (legacy) removeStore(LEGACY_AI_KEY);
  }

  function loadGuest() {
    adoptLegacyToGuest();
    const rec = readStore(GUEST_AI_KEY);
    applyKeys(rec && rec.kind === "plain" ? rec : null);
    S.syncMode = "";
    S.locked = false;
    setStatus("guest");
  }

  // --- פירוק מלא של מצב חשבון קודם (גם במעבר מהיר בין חשבונות) ---
  function teardown() {
    if (S.unsub) { try { S.unsub(); } catch (_) {} S.unsub = null; }
    if (S.saveTimer) { clearTimeout(S.saveTimer); S.saveTimer = null; }
    S.pendingUid = null;
    S.pendingKeys = null;
    S.pushInFlight = false;
    S.pass = null;
    S.locked = false;
    S.remote = null;
    S.localEnc = null;
    applyKeys(null); // מנקה מפתחות פעילים מהזיכרון ומהטופס
  }

  function attachCloud(fsMod, db) { S.fsMod = fsMod; S.db = db; }

  function vaultRef(uid) {
    return S.fsMod.doc(S.db, "lifeOsUsers", uid, "private", VAULT_DOC_ID);
  }

  function currentTheme() {
    try { return storage.getItem("MH-LIFEWISE_theme_v1") === "light" ? "light" : "dark"; } catch { return "dark"; }
  }

  // --- כתיבה מקומית לפי מצב ---
  function persistLocal() {
    if (!S.uid) {
      if (S.keys) writeStore(GUEST_AI_KEY, makePlainRecord(S.keys));
      return;
    }
    if (S.syncMode === "enc" && S.localEnc) {
      writeStore(scopedAiKey(S.uid), S.localEnc);
    } else if (S.syncMode === "local" && S.keys) {
      writeStore(scopedAiKey(S.uid), makePlainRecord(S.keys));
    }
  }

  // --- דחיפה לענן (תמיד מוצפן, תמיד ל-UID שתוזמן) ---
  async function pushNow() {
    if (S.saveTimer) { clearTimeout(S.saveTimer); S.saveTimer = null; }
    const uid = S.pendingUid;
    const keys = S.pendingKeys;
    S.pendingUid = null;
    S.pendingKeys = null;
    // בידוד: הכתיבה מתבטלת אם החשבון התחלף או הסנכרון כובה מאז התזמון
    if (!uid || uid !== S.uid || S.syncMode !== "enc" || !S.pass || !S.fsMod || !S.db || !keys) return false;
    S.pushInFlight = true;
    try {
      setStatus("syncing");
      const updatedAt = nowIso();
      const enc = await encryptSecrets(S.pass, { gemini: keys.gemini, groq: keys.groq, openrouter: keys.openrouter });
      if (uid !== S.uid) return false; // החשבון התחלף באמצע ההצפנה
      const payload = buildVaultPayload({ provider: keys.provider, enc, uiPrefs: { theme: currentTheme() }, updatedAt });
      await S.fsMod.setDoc(vaultRef(uid), payload);
      if (uid !== S.uid) return false;
      S.localEnc = makeEncRecord(keys.provider, enc, updatedAt);
      persistLocal();
      setStatus("synced");
      return true;
    } catch (err) {
      setStatus("error", err?.code || err?.message || "");
      cb.onError(err);
      return false;
    } finally {
      S.pushInFlight = false;
    }
  }

  function schedulePush() {
    if (!S.uid || S.syncMode !== "enc" || !S.pass) return;
    S.pendingUid = S.uid;      // קשירת הכתיבה הממתינה ל-UID המאומת הנוכחי
    S.pendingKeys = { ...S.keys };
    if (S.saveTimer) clearTimeout(S.saveTimer);
    S.saveTimer = setTimeout(() => { pushNow(); }, 600);
  }

  // --- מנויים ---
  async function handleRemoteSnapshot(remote) {
    if (!S.uid) return;
    if (!remote) {
      // אין כספת בענן
      if (S.syncMode === "enc" && S.pass && S.keys) {
        S.pendingUid = S.uid; S.pendingKeys = { ...S.keys };
        await pushNow();
        return;
      }
      if (S.syncMode !== "local" && S.consentShownFor !== S.uid) {
        const guestRec = readStore(GUEST_AI_KEY);
        const hasLocalKeys = Boolean((S.keys && (S.keys.gemini || S.keys.groq || S.keys.openrouter)) || guestRec);
        if (hasLocalKeys) {
          // מפתחות קיימים בדפדפן — נדרשת הסכמה מפורשת לפני כל קשירה לחשבון
          S.consentShownFor = S.uid;
          cb.onConsentRequired({ email: S.email, hasLocalKeys });
        }
        // בלי מפתחות קיימים לא מפריעים בחלון קופץ — כפתור ההפעלה מחכה בכרטיס
        setStatus("local-only");
      }
      return;
    }
    S.remote = remote;
    // כספת קיימת => המשתמש כבר אישר סנכרון בעבר
    if (S.syncMode !== "enc") { S.syncMode = "enc"; writeStore(scopedSyncFlagKey(S.uid), "enc"); }

    if (S.pass) {
      await decryptAndApply(remote);
      return;
    }
    // אין סיסמה בהפעלה: אם יש עותק מקומי "זכור אותי" חדש לפחות כמו המרוחק — משתמשים בו בלי לנעול
    const localRec = readStore(scopedAiKey(S.uid));
    if (localRec && localRec.kind === "plain" && tsMs(localRec.updatedAt) >= tsMs(remote.updatedAt)) {
      applyKeys(localRec);
      setStatus("synced");
      return;
    }
    S.locked = true;
    applyKeys(null);
    setStatus("locked");
    cb.onUnlockRequired({ email: S.email });
  }

  async function decryptAndApply(remote) {
    try {
      const plain = await decryptSecrets(S.pass, remote.enc);
      if (!S.uid) return;
      S.localEnc = makeEncRecord(remote.provider, remote.enc, remote.updatedAt);
      persistLocal();
      applyKeys({ ...plain, provider: remote.provider, updatedAt: remote.updatedAt });
      S.locked = false;
      setStatus("synced");
    } catch (err) {
      if (S.pendingUid || S.pushInFlight) {
        // כתיבה עם הסיסמה הנוכחית עדיין בהליך — הסנפשוט כנראה מיושן (נכתב
        // לפני הכתיבה שלנו); לא נועלים. ההד של הכתיבה יאשר את המצב.
        return;
      }
      // הסיסמה בהפעלה לא מתאימה לכספת המרוחקת (הוחלפה במכשיר אחר?)
      S.pass = null;
      S.locked = true;
      setStatus("locked");
      cb.onUnlockRequired({ email: S.email });
    }
  }

  function subscribeVault() {
    if (!S.uid || !S.fsMod || !S.db) return;
    if (S.unsub) { try { S.unsub(); } catch (_) {} S.unsub = null; }
    S.unsub = S.fsMod.onSnapshot(
      vaultRef(S.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata?.hasPendingWrites) return;
        handleRemoteSnapshot(snap.exists() ? normalizeRemoteVault(snap.data()) : null)
          .catch((err) => { setStatus("error", err?.code || err?.message || ""); cb.onError(err); });
      },
      (err) => { setStatus("error", err?.code || err?.message || ""); cb.onError(err); }
    );
  }

  return {
    // --- מצב ---
    getActiveKeys() { return !S.locked && S.keys ? { ...S.keys } : emptyKeys(); },
    hasActiveKeys() { return Boolean(S.keys && (S.keys.gemini || S.keys.groq || S.keys.openrouter)); },
    isLocked() { return S.locked; },
    getSyncMode() { return S.syncMode || (S.uid ? "" : ""); },
    isSignedIn() { return Boolean(S.uid); },
    getUid() { return S.uid; },
    hasPendingWrites() { return Boolean(S.saveTimer || S.pendingUid); },

    initGuest() { teardown(); S.uid = null; S.email = ""; loadGuest(); },
    attachCloud,

    // --- כניסה / יציאה ---
    async handleSignIn(user) {
      teardown();
      S.uid = user.uid;
      S.email = String(user.email || "");
      S.syncMode = (() => { try { return storage.getItem(scopedSyncFlagKey(S.uid)) || ""; } catch { return ""; } })();
      const rec = readStore(scopedAiKey(S.uid));
      if (rec && rec.kind === "plain") {
        applyKeys(rec); // עותק "זכור אותי" מקומי של החשבון הזה בלבד
        setStatus(S.syncMode === "enc" ? "syncing" : "local-only");
      } else if (rec && rec.kind === "enc") {
        S.localEnc = rec;
        S.locked = true;
        setStatus("locked");
      } else {
        setStatus("local-only");
      }
      subscribeVault();
    },

    handleSignOut() {
      teardown();
      S.uid = null;
      S.email = "";
      loadGuest(); // מצב אורח נקי — בלי מפתחות של החשבון שהתנתק
    },

    // --- שמירת מפתחות מה-UI ---
    // מחזיר "saved" | "needs-unlock" | "needs-consent"
    async saveKeys(newKeys) {
      const keys = sanitizeKeys({ ...newKeys, updatedAt: nowIso() });
      if (!S.uid) {
        applyKeys(keys);
        persistLocal();
        setStatus("guest");
        return "saved";
      }
      if (S.syncMode === "enc") {
        if (!S.pass || S.locked) return "needs-unlock";
        applyKeys(keys);
        schedulePush();
        return "saved";
      }
      if (S.syncMode === "local") {
        applyKeys(keys);
        persistLocal();
        setStatus("local-only");
        return "saved";
      }
      // Keep candidate keys in the form until an explicit storage choice is made.
      return "needs-consent";
    },

    // --- הסכמה מפורשת: הפעלת סנכרון מוצפן לחשבון הנוכחי ---
    async enableSync({ passphrase, includeGuestKeys = false, newKeys = null }) {
      if (!S.uid) throw new Error("נדרש חשבון מחובר");
      if (S.locked || S.remote || S.localEnc) throw new Error("כבר קיים גיבוי מוצפן. יש לשחזר אותו במקום ליצור גיבוי חדש.");
      if (!passphrase || String(passphrase).length < MIN_PASS_LENGTH) {
        const e = new Error(`סיסמת הכספת חייבת להיות לפחות ${MIN_PASS_LENGTH} תווים`);
        e.code = "weak-passphrase";
        throw e;
      }
      // Do not replace an existing backup before the server confirms that the slot is empty.
      const uid = S.uid;
      if (!S.fsMod?.getDocFromServer || !S.db) throw new Error("לא ניתן לוודא את מצב הגיבוי מול הענן. נסה שוב כשיש חיבור.");
      const current = await S.fsMod.getDocFromServer(vaultRef(uid));
      if (uid !== S.uid || S.locked || S.remote || S.localEnc || current.exists())
        throw new Error("לא נוצר גיבוי חדש. החשבון השתנה או שכבר קיים גיבוי בענן.");
      // Explicitly entered keys take precedence over an older guest copy.
      let keys = newKeys ? sanitizeKeys(newKeys) : (S.keys && (S.keys.gemini || S.keys.groq || S.keys.openrouter)) ? S.keys : null;
      if (includeGuestKeys) {
        if (!keys) {
          const g = readStore(GUEST_AI_KEY);
          if (g && g.kind === "plain" && (g.gemini || g.groq || g.openrouter)) keys = sanitizeKeys(g);
        }
        removeStore(GUEST_AI_KEY);
        removeStore(LEGACY_AI_KEY);
      }
      keys = sanitizeKeys({ ...(keys || {}), updatedAt: nowIso() });
      S.pass = String(passphrase);
      S.syncMode = "enc";
      writeStore(scopedSyncFlagKey(S.uid), "enc");
      applyKeys(keys);
      S.pendingUid = S.uid;
      S.pendingKeys = { ...keys };
      const ok = await pushNow();
      return ok;
    },

    // --- הסכמה מפורשת: קישור מקומי בלבד לחשבון הנוכחי (בלי ענן) ---
    bindLocalOnly({ includeGuestKeys = false, newKeys = null } = {}) {
      if (!S.uid || S.locked || S.syncMode === "enc") return;
      let keys = newKeys ? sanitizeKeys(newKeys) : (S.keys && (S.keys.gemini || S.keys.groq || S.keys.openrouter)) ? S.keys : null;
      if (includeGuestKeys) {
        if (!keys) {
          const g = readStore(GUEST_AI_KEY);
          if (g && g.kind === "plain" && (g.gemini || g.groq || g.openrouter)) keys = sanitizeKeys(g);
        }
        removeStore(GUEST_AI_KEY);
        removeStore(LEGACY_AI_KEY);
      }
      S.syncMode = "local";
      writeStore(scopedSyncFlagKey(S.uid), "local");
      applyKeys(sanitizeKeys({ ...(keys || {}), updatedAt: nowIso() }));
      persistLocal();
      setStatus("local-only");
    },

    dismissConsent() {
      // "לא עכשיו" — לא מקשרים כלום; המפתחות המקומיים נשארים באורח בלבד
      if (S.uid) { S.consentShownFor = S.uid; }
      setStatus("local-only");
    },

    // --- ביטול נעילה עם סיסמת כספת ---
    async unlock(passphrase) {
      const source = S.remote || (S.localEnc ? { provider: S.localEnc.provider, enc: S.localEnc.enc, updatedAt: S.localEnc.updatedAt } : null);
      if (!source) { const e = new Error("אין כספת נעולה"); e.code = "no-vault"; throw e; }
      const uid = S.uid;
      const plain = await decryptSecrets(String(passphrase), source.enc); // זורק wrong-passphrase
      if (!uid || uid !== S.uid) throw new Error("החשבון השתנה לפני השלמת השחזור.");
      S.pass = String(passphrase);
      S.locked = false;
      S.syncMode = "enc";
      if (S.uid) writeStore(scopedSyncFlagKey(S.uid), "enc");
      const updatedAt = nowIso();
      const keys = sanitizeKeys({ ...plain, provider: source.provider, updatedAt: source.updatedAt || updatedAt });
      applyKeys(keys);
      S.localEnc = makeEncRecord(keys.provider, source.enc, source.updatedAt || updatedAt);
      persistLocal();
      // אם המקומי היה חדש יותר מהמרוחק (עריכה אופליין) — דוחפים
      if (S.remote && tsMs(keys.updatedAt) > tsMs(S.remote.updatedAt)) schedulePush();
      if (!S.remote && S.uid) { S.pendingUid = S.uid; S.pendingKeys = { ...keys }; await pushNow(); }
      setStatus("synced");
      return true;
    },

    // ניסיון שמירה חוזר אחרי unlock
    async retryPendingSave() {
      if (S.keys && S.uid && S.syncMode === "enc" && S.pass) { schedulePush(); return true; }
      return false;
    },

    // --- ביטול סנכרון ---
    async disableSync({ deleteRemote = false } = {}) {
      if (!S.uid) return;
      if (S.syncMode === "enc" && S.locked) { const e = new Error("יש לבטל נעילה קודם"); e.code = "locked"; throw e; }
      if (deleteRemote && S.fsMod && S.db) {
        await S.fsMod.deleteDoc(vaultRef(S.uid));
        S.remote = null;
      }
      S.syncMode = "local";
      writeStore(scopedSyncFlagKey(S.uid), "local");
      S.localEnc = null;
      persistLocal();
      setStatus("local-only");
    },

    // עדכון העדפות לא-סודיות (ערכת צבעים) — רוכבות על הכספת אם קיימת
    noteUiPrefsChanged() {
      if (S.uid && S.syncMode === "enc" && S.pass && S.keys) schedulePush();
    },

    async flush() { if (S.saveTimer) await pushNow(); },
    destroy() { S.destroyed = true; teardown(); }
  };
}
