// Device-only AI keys and read-only recovery of the existing password-encrypted backup.
export const VAULT_DOC_ID = "vault";
export const ENC_VERSION = 1;
export const PBKDF2_ITERATIONS = 310000;

export const LEGACY_AI_KEY = "MH-LIFEWISE_ai_cfg_v1"; // מדור קודם — לא מקושר לחשבון
export const GUEST_AI_KEY = "MH-LIFEWISE_ai_cfg_v1_guest";
export const scopedAiKey = (uid) => `MH-LIFEWISE_ai_cfg_v1_u_${uid}`;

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

export function normalizeRemoteVault(raw) {
  if (!raw || typeof raw !== "object") return null;
  const ai = raw.aiCfg && typeof raw.aiCfg === "object" ? raw.aiCfg : {};
  if (!ai.enc || typeof ai.enc !== "object" || !ai.enc.data) return null; // כספת ללא הצפנה — לא קוראים
  return {
    provider: String(ai.provider || "auto"),
    enc: ai.enc,
    updatedAt: String(raw.updatedAt || ai.updatedAt || "")
  };
}

// A device-local record contains ciphertext and a non-extractable Web Crypto key.
// This avoids plaintext in new browser storage records. It does not protect
// against untrusted scripts on this origin or someone who controls this profile.
const DEVICE_DB = "MH-LIFEWISE_ai_device_v1";
const DEVICE_STORE = "keys";
const bytes = (text) => new TextEncoder().encode(text);
const deviceSlot = (uid) => JSON.stringify(uid ? ["account", uid] : ["guest"]);
const hasKeys = (keys) => Boolean(keys?.gemini || keys?.groq || keys?.openrouter);

function openDeviceDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DEVICE_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DEVICE_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDeviceKeys(slot) {
  const db = await openDeviceDb();
  try {
    const record = await new Promise((resolve, reject) => {
      const req = db.transaction(DEVICE_STORE).objectStore(DEVICE_STORE).get(slot);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (record === undefined) return null;
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: record.iv, additionalData: bytes(slot) }, record.key, record.data
    );
    return sanitizeKeys(JSON.parse(new TextDecoder().decode(plain)));
  } finally { db.close(); }
}

async function writeDeviceKeys(slot, keys, stillCurrent) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytes(slot) }, key, bytes(JSON.stringify(keys)));
  const db = await openDeviceDb();
  try {
    if (!stillCurrent()) return false;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DEVICE_STORE, "readwrite");
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      tx.objectStore(DEVICE_STORE).put({ key, iv, data }, slot);
    });
    return stillCurrent();
  } finally { db.close(); }
}

// Keys used by AI come only from this verified account's device slot, or from
// the separate guest slot. The legacy vault may only supply an explicit import
// preview: it cannot lock, replace or sync these keys in the background.
export function createVaultController({ storage, nowIso = () => new Date().toISOString(), callbacks = {} } = {}) {
  let fsMod, db, uid, unsub, remote, localBackup, keys, loading, saving;
  let cloudUnavailable = false, readFailed = false, generation = 0;
  const readStore = (k) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };
  const source = () => remote || localBackup;
  const notify = () => callbacks.onStatus?.({ hasBackup: Boolean(source()), cloudUnavailable, readFailed, loading, saving });
  const apply = (value) => {
    keys = sanitizeKeys(value);
    callbacks.onKeysApplied?.();
  };

  async function activate(nextUid) {
    const epoch = ++generation;
    unsub?.();
    unsub = null;
    uid = nextUid;
    remote = null;
    loading = true;
    saving = cloudUnavailable = readFailed = false;
    const old = readStore(uid ? scopedAiKey(uid) : GUEST_AI_KEY);
    localBackup = uid && old?.kind === "enc" && old.enc?.data ? old : null;
    apply(null);
    notify();
    if (uid && fsMod && db) {
      try {
        unsub = fsMod.onSnapshot(fsMod.doc(db, "lifeOsUsers", uid, "private", VAULT_DOC_ID), (snap) => {
          if (epoch !== generation || snap.metadata?.hasPendingWrites) return;
          remote = snap.exists() ? normalizeRemoteVault(snap.data()) : null;
          cloudUnavailable = false;
          notify();
        }, () => {
          if (epoch !== generation) return;
          cloudUnavailable = true;
          notify();
        });
      } catch {
        cloudUnavailable = true;
        notify();
      }
    }
    try {
      const fromDevice = await readDeviceKeys(deviceSlot(uid));
      if (epoch !== generation) return;
      const oldPlain = old?.kind === "plain" ? old : !uid ? readStore(LEGACY_AI_KEY) : null;
      apply(fromDevice ?? oldPlain);
    } catch {
      if (epoch === generation) {
        readFailed = true;
        // The old format remains the only source of keys when the device store is unavailable.
        if (old?.kind === "plain") apply(old);
      }
    } finally {
      if (epoch === generation) { loading = false; notify(); }
    }
  }

  return {
    getActiveKeys: () => ({ ...keys }),
    hasActiveKeys: () => hasKeys(keys),
    hasRecoverySource: () => Boolean(source()),
    isBusy: () => loading || saving,
    initGuest() { return activate(null); },
    attachCloud(mod, firestore) { fsMod = mod; db = firestore; },
    handleSignIn(user) { return activate(user.uid); },
    handleSignOut() { return activate(null); },

    async saveKeys(newKeys) {
      if (loading || saving) return false;
      const epoch = generation;
      const signedUid = uid;
      const next = sanitizeKeys({ ...newKeys, updatedAt: nowIso() });
      saving = true;
      notify();
      try {
        const ok = await writeDeviceKeys(deviceSlot(uid), next, () => epoch === generation);
        if (!ok || epoch !== generation) return false;
        // Never remove an encrypted legacy record. Any old plaintext for this
        // slot is redundant only after the new transaction has committed.
        try {
          const oldKey = signedUid ? scopedAiKey(signedUid) : GUEST_AI_KEY;
          if (readStore(oldKey)?.kind === "plain") storage.removeItem(oldKey);
          if (!signedUid) storage.removeItem(LEGACY_AI_KEY);
        } catch { /* current encrypted record still takes precedence */ }
        readFailed = false;
        apply(next);
        return true;
      } catch {
        return false;
      } finally {
        if (epoch === generation) { saving = false; notify(); }
      }
    },

    async recoverKeys(passphrase) {
      const backup = source();
      const epoch = generation;
      if (!uid || !backup) throw new Error("לא נמצא גיבוי מוצפן לשחזור.");
      const plain = await decryptSecrets(String(passphrase), backup.enc);
      if (epoch !== generation) throw new Error("החשבון השתנה לפני השלמת השחזור.");
      return sanitizeKeys({ ...plain, provider: backup.provider, updatedAt: backup.updatedAt });
    }
  };
}
