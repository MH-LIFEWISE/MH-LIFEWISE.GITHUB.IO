// Account-cloud AI keys with device cache, plus read-only recovery of the
// existing password-encrypted backup. While signed in, keys live in the
// account's private Firestore document and sync to every signed-in device.
export const VAULT_DOC_ID = "vault";
export const CLOUD_KEYS_DOC_ID = "aiKeysV1";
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

// Use only server-confirmed state for cloud writes. A device key from 5.2 is
// a preview for explicit first save, never an automatic upload.
export function createVaultController({ storage, nowIso = () => new Date().toISOString(), callbacks = {}, waitMs = 8000 } = {}) {
  let mod, db, uid, unsub, legacyUnsub, loadTimer, remoteBackup, localBackup;
  let keys = emptyKeys(), serverBase, cloud = "guest", generation = 0, deviceDone, loading, saving;
  let readFailed, legacyFailed, observedDocument, cacheQueue = Promise.resolve();
  const readStore = (k) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };
  const source = () => remoteBackup || localBackup;
  const notify = () => callbacks.onStatus?.({ hasBackup: Boolean(source()), legacyFailed, readFailed, loading, saving, cloud });
  const apply = (value) => { keys = sanitizeKeys(value); callbacks.onKeysApplied?.(); };
  const fromDoc = (snap) => snap.exists() ? sanitizeKeys(snap.data()) : null;
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const ref = (id) => mod.doc(db, "lifeOsUsers", uid, "private", id);
  const cloudSlot = (id) => JSON.stringify(["synced-account", id]);
  function settle() { loading = !deviceDone || cloud === "checking"; notify(); }

  async function activate(nextUid) {
    const epoch = ++generation;
    const current = () => epoch === generation;
    clearTimeout(loadTimer);
    unsub?.(); legacyUnsub?.(); unsub = legacyUnsub = null;
    uid = nextUid;
    serverBase = undefined;
    deviceDone = saving = readFailed = legacyFailed = observedDocument = false;
    cacheQueue = Promise.resolve();
    loading = true;
    cloud = uid ? (mod && db ? "checking" : "offline") : "guest";
    remoteBackup = null;
    const old = readStore(uid ? scopedAiKey(uid) : GUEST_AI_KEY);
    localBackup = uid && old?.kind === "enc" && old.enc?.data ? old : null;
    const localSlot = deviceSlot(uid);
    const syncedSlot = uid ? cloudSlot(uid) : null;
    apply(null); notify();
    if (cloud === "checking") {
      loadTimer = setTimeout(() => { if (current() && cloud === "checking") { cloud = "offline"; settle(); } }, waitMs);
      try {
        unsub = mod.onSnapshot(ref(CLOUD_KEYS_DOC_ID), { includeMetadataChanges: true }, (snap) => {
          if (!current() || snap.metadata.hasPendingWrites) return;
          if (snap.metadata.fromCache) {
            if (cloud !== "checking") { cloud = "offline"; settle(); }
            return;
          }
          clearTimeout(loadTimer);
          const previous = serverBase;
          serverBase = fromDoc(snap);
          cloud = serverBase ? "synced" : "empty";
          if (serverBase) observedDocument = true;
          if (serverBase || observedDocument) {
            const value = serverBase || emptyKeys();
            if (!same(value, keys)) apply(value);
            if (!same(previous, serverBase)) {
              cacheQueue = cacheQueue.catch(() => {}).then(() => writeDeviceKeys(syncedSlot, value, current));
              cacheQueue.catch(() => {});
            }
          }
          settle();
        }, (err) => {
          if (!current()) return;
          clearTimeout(loadTimer);
          cloud = err?.code === "permission-denied" ? "denied" : "offline";
          settle();
        });
      } catch { clearTimeout(loadTimer); cloud = "offline"; }
      try {
        legacyUnsub = mod.onSnapshot(ref(VAULT_DOC_ID), (snap) => {
          if (!current() || snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
          remoteBackup = snap.exists() ? normalizeRemoteVault(snap.data()) : null;
          notify();
        }, () => { if (current()) { legacyFailed = true; notify(); } });
      } catch { legacyFailed = true; }
    }
    let timer;
    try {
      const oldPlain = old?.kind === "plain" ? old : !uid ? readStore(LEGACY_AI_KEY) : null;
      const work = (async () => {
        // Preserve 5.2's local record. Prefer a 5.3 synced cache only until the
        // server says the account document is absent.
        const original = await readDeviceKeys(localSlot).catch(() => { if (current()) readFailed = true; return null; });
        const cached = syncedSlot ? await readDeviceKeys(syncedSlot).catch(() => null) : null;
        return { original: original ?? oldPlain, cached };
      })();
      const device = await Promise.race([work, new Promise((_, reject) => { timer = setTimeout(reject, waitMs); })]);
      if (current() && !observedDocument) {
        // A prior cloud cache must not resurrect deleted keys. If the server
        // confirms deletion, leave those cached keys inactive.
        const value = serverBase === null && device.cached ? emptyKeys() : (device.cached ?? device.original);
        apply(value);
        if (serverBase === null && device.cached) {
          cacheQueue = cacheQueue.catch(() => {}).then(() => writeDeviceKeys(syncedSlot, emptyKeys(), current));
          cacheQueue.catch(() => {});
        }
      }
    } catch { if (current()) readFailed = true; }
    finally { clearTimeout(timer); if (current()) { deviceDone = true; settle(); } }
  }

  return {
    getActiveKeys: () => ({ ...keys }),
    getCloudVersion: () => serverBase === undefined ? undefined : (serverBase?.updatedAt ?? null),
    hasActiveKeys: () => hasKeys(keys),
    hasRecoverySource: () => Boolean(source()),
    isBusy: () => loading || saving,
    initGuest() { return activate(null); },
    attachCloud(module, firestore) { mod = module; db = firestore; },
    handleSignIn(user) { return activate(user.uid); },
    handleSignOut() { return activate(null); },

    async saveKeys(newKeys, expectedVersion) {
      if (loading || saving) return { saved: false, reason: "busy" };
      const epoch = generation;
      const current = () => epoch === generation;
      const stamp = `${nowIso()}/${crypto.randomUUID()}`;
      const next = sanitizeKeys({ ...newKeys, updatedAt: stamp });
      saving = true; notify();
      let timer;
      try {
        if (!uid) {
          const ok = await writeDeviceKeys(deviceSlot(null), next, current);
          if (!ok || !current()) return { saved: false };
          try {
            if (readStore(GUEST_AI_KEY)?.kind === "plain") storage.removeItem(GUEST_AI_KEY);
            storage.removeItem(LEGACY_AI_KEY);
          } catch { /* device slot remains authoritative */ }
          readFailed = false; apply(next);
          return { saved: true, cloud: false };
        }
        if (cloud !== "synced" && cloud !== "empty") return { saved: false, reason: cloud };
        const base = serverBase;
        if (expectedVersion !== (base?.updatedAt ?? null)) return { saved: false, reason: "conflict" };
        const target = ref(CLOUD_KEYS_DOC_ID);
        const deadline = Date.now() + waitMs;
        let expired = false;
        const update = mod.runTransaction(db, async (tx) => {
          if (!current() || expired || Date.now() >= deadline) throw new Error("stale");
          const snap = await tx.get(target);
          if (!same(fromDoc(snap), base)) throw new Error("conflict");
          if (!current() || expired || Date.now() >= deadline) throw new Error("stale");
          tx.set(target, next);
        }, { maxAttempts: 3 });
        const result = await Promise.race([update.then(() => "confirmed"), new Promise((resolve) => {
          timer = setTimeout(() => { expired = true; resolve("unknown"); }, waitMs);
        })]);
        if (!current()) return { saved: false };
        if (result === "unknown") return { saved: false, reason: "unknown" };
        // Let the server snapshot update the active keys and encrypted cache.
        return { saved: true, cloud: true };
      } catch (err) {
        const reason = err?.message === "conflict" ? "conflict" : err?.code === "permission-denied" ? "denied" : "offline";
        return { saved: false, reason };
      } finally { clearTimeout(timer); if (current()) { saving = false; notify(); } }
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
