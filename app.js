import { DEFAULT_LIFE_DATA } from "./default-data.js";
import { getActiveFirebaseConfig } from "./firebase-config.js";
import { publicTemplate, passiveHtml, safeColor } from "./public-template.js";
import * as PrivateVault from "./private-vault.js";
import { requestNutritionAi, testProvider, providerLabel } from "./nutrition-ai.js";

const STORAGE_GUEST_KEY = "MH-LIFEWISE_guest_v2";
const STORAGE_UI_KEY = "MH-LIFEWISE_ui_v2";
const STORAGE_THEME_KEY = "MH-LIFEWISE_theme_v1";
const STORAGE_LEGAL_ACK_KEY = "MH-LIFEWISE_legal_ack_v1";
const PUBLIC_TEMPLATE_ID = "publicV3";
const ADMIN_ROLES = "lifeOsAdminsV3";
let scopeEpoch = 0;
let publicBase = null;
let changingScope = false;
let confirmedPersonalScope = false;
let authAdminUnsub = null;
let accountAuthEpoch = 0;
const STORAGE_DIRTY_PREFIX = "MH-LIFEWISE_dirty_";

const $ = (id) => document.getElementById(id);

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function uid(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetween(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return null;
  const a = new Date(dateStrA + "T00:00:00");
  const b = new Date(dateStrB + "T00:00:00");
  return Math.round((b - a) / 86400000);
}

function safeUrl(raw = "") {
  const s = String(raw || "").trim();
  if (!s || /[\x00-\x1f\x7f]/.test(s)) return "";
  try {
    const u = new URL(/^(?:\.\/|https?:\/\/)/i.test(s) ? s : `https://${s}`, location.href);
    return /^(https?):$/.test(u.protocol) && !u.username && !u.password ? u.href : "";
  } catch { return ""; }
}

function safeImage(raw, fallback) {
  const str = String(raw || "").trim();
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(str)) return str;
  return safeUrl(str) || fallback;
}

function parsePlayableVideoUrl(rawUrl = "") {
  const clean = safeUrl(rawUrl);
  if (!clean) return null;
  try {
    const u = new URL(clean, location.href);
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    let ytId = "";
    if (host === "youtu.be") {
      ytId = u.pathname.split("/").filter(Boolean)[0] || "";
    } else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") ytId = u.searchParams.get("v") || "";
      else if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/embed/")) {
        ytId = u.pathname.split("/")[2] || "";
      }
    }
    if (ytId && /^[a-zA-Z0-9_-]{6,20}$/.test(ytId)) {
      return { kind: "youtube", ytId, rawUrl: u.toString() };
    }
    if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(u.pathname)) {
      return { kind: "direct", directUrl: u.toString(), rawUrl: u.toString() };
    }
  } catch (_) {}
  return null;
}

const ADFREE_PIPED_APIS = ["https://pipedapi.kavin.rocks", "https://api.piped.private.coffee", "https://pipedapi.adminforge.de"];
const ADFREE_INVIDIOUS_APIS = ["https://inv.nadeko.net", "https://invidious.nerdvpn.de", "https://yewtu.be"];
const adFreeVideoMemCache = new Map();

async function fetchWithShortTimeout(url, ms = 2600) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { signal: ctrl.signal }); }
  finally { clearTimeout(t); }
}

async function fetchAdFreeYoutubeStream(videoId) {
  if (!videoId || !navigator.onLine) return null;
  if (adFreeVideoMemCache.has(videoId)) return adFreeVideoMemCache.get(videoId);

  const pipedTasks = ADFREE_PIPED_APIS.map(async (base) => {
    const res = await fetchWithShortTimeout(`${base}/streams/${encodeURIComponent(videoId)}`, 2600);
    if (!res.ok) throw new Error("piped");
    const data = await res.json();
    const streams = (data?.videoStreams || []).filter((s) => !s.videoOnly && s.url && /mp4|webm/i.test(s.mimeType || ""));
    streams.sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0));
    const best = streams.find((s) => (parseInt(s.quality) || 0) <= 720) || streams[0];
    if (!best?.url) throw new Error("no stream");
    return { streamUrl: best.url, poster: data?.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` };
  });

  const invTasks = ADFREE_INVIDIOUS_APIS.map(async (base) => {
    const res = await fetchWithShortTimeout(`${base}/api/v1/videos/${encodeURIComponent(videoId)}?fields=formatStreams`, 2600);
    if (!res.ok) throw new Error("inv");
    const data = await res.json();
    const streams = (data?.formatStreams || []).filter((s) => s.url && /mp4|webm/i.test(s.type || ""));
    streams.sort((a, b) => (parseInt(b.qualityLabel) || 0) - (parseInt(a.qualityLabel) || 0));
    const best = streams.find((s) => (parseInt(s.qualityLabel) || 0) <= 720) || streams[0];
    if (!best?.url) throw new Error("no stream");
    return { streamUrl: best.url, poster: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` };
  });

  try {
    const winner = await Promise.any([...pipedTasks, ...invTasks]);
    adFreeVideoMemCache.set(videoId, winner);
    return winner;
  } catch {
    return null;
  }
}

function parseRestToSeconds(restStr = "") {
  const s = String(restStr || "");
  const m = s.match(/(\d+)/);
  if (!m) return 60;
  const val = Number(m[1]);
  if (/דק/.test(s)) return Math.min(600, val * 60);
  return Math.max(10, Math.min(300, val));
}

function playSoftChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.5);
    });
  } catch (_) {}
}

// =========================================================================
// State
// =========================================================================
const state = {
  globalTemplate: deepClone(DEFAULT_LIFE_DATA),
  data: loadScopedLocalData(STORAGE_GUEST_KEY),
  ui: loadLocalUi(),
  editMode: false,
  activeTab: "today",
  activeGuideCat: "הכל",
  activeWorkoutId: "w-longevity-express",
  activeRecipeMeal: "הכל",
  calorieDate: todayIso(),
  pendingFoodImgBase64: null,
  deferredPwa: null,
  pendingBannerKey: null,
  // Auth & Multi-User Admin Scope
  editScope: { type: "guest", uid: null, label: "תצוגת אורח" },
  isAdmin: false,
  // Breathing & Timer
  breathRunning: false,
  breathTimerId: null,
  breathCycles: 0,
  timerSeconds: 1500,
  timerInitial: 1500,
  timerRunning: false,
  timerIntervalId: null,
  restLeftSec: 0,
  restIntervalId: null,
  // Firebase Cloud
  fb: { app: null, auth: null, db: null, user: null, unsubGlobal: null, unsubDoc: null, mod: null, readyPromise: null, initError: "" },
  cloudSaveTimer: null,
  cloudSyncStatus: "idle", // idle | dirty | saving | saved | error
  cloudLastError: "",
  activeSavePromise: null,
  pendingPostLoginEdit: false
};

let activeStudioTab = "identity";
let lastJsonRollbackSnapshot = null;
let studioHasUnsaved = false;
let studioEntrySnapshot = null;
let studioTouchedCloud = false;
let editSessionSnapshot = null;
let editSessionDirty = false;
let lastRenderedCustomHtmlTop = null;
let lastRenderedCustomHtmlBottom = null;
const IS_SAFE_MODE = new URLSearchParams(location.search).get("safemode") === "1";

function mergeCmsConfig(parsedCms = {}) {
  const baseCms = deepClone(DEFAULT_LIFE_DATA.cms || {});
  const src = (parsedCms && typeof parsedCms === "object") ? parsedCms : {};
  const mergedTabs = {};
  Object.keys(baseCms.tabs || {}).forEach((k) => {
    mergedTabs[k] = { ...baseCms.tabs[k], ...(src.tabs?.[k] || {}) };
  });
  const mergedBannersText = {};
  Object.keys(baseCms.bannersText || {}).forEach((k) => {
    mergedBannersText[k] = { ...baseCms.bannersText[k], ...(src.bannersText?.[k] || {}) };
  });
  return {
    ...baseCms,
    ...src,
    announcement: { ...baseCms.announcement, ...(src.announcement || {}) },
    tabs: mergedTabs,
    bannersText: mergedBannersText,
    widgets: { ...baseCms.widgets, ...(src.widgets || {}) },
    breathModes: Array.isArray(src.breathModes) && src.breathModes.length ? src.breathModes : baseCms.breathModes,
    timerPresets: Array.isArray(src.timerPresets) && src.timerPresets.length ? src.timerPresets : baseCms.timerPresets,
    sectionTitles: { ...baseCms.sectionTitles, ...(src.sectionTitles || {}) },
    legal: { ...baseCms.legal, ...(src.legal || {}) },
    theme: {
      bgDark: "#0b1316",
      surfaceDark: "#142227",
      textDark: "#edf4f2",
      bgLight: "#f5f8f6",
      surfaceLight: "#ffffff",
      textLight: "#1c2c28",
      ...baseCms.theme,
      ...(src.theme || {})
    },
    textOverrides: { ...(baseCms.textOverrides || {}), ...(src.textOverrides || {}) },
    linkOverrides: { ...(baseCms.linkOverrides || {}), ...(src.linkOverrides || {}) },
    panelStyles: { ...(baseCms.panelStyles || {}), ...(src.panelStyles || {}) },
    hiddenBlocks: Array.isArray(src.hiddenBlocks) ? src.hiddenBlocks : [],
    customCode: {
      enabled: true,
      htmlTop: "",
      htmlBottom: "",
      js: "",
      ...(baseCms.customCode || {}),
      ...(src.customCode || {})
    }
  };
}

function ensureCms() {
  state.data.cms = mergeCmsConfig(state.data.cms);
  return state.data.cms;
}

function mergeWithDefaults(parsed) {
  const base = deepClone(DEFAULT_LIFE_DATA);
  if (!parsed || typeof parsed !== "object") return base;
  const merged = {
    ...base,
    ...parsed,
    meta: {
      ...base.meta,
      ...(parsed.meta || {}),
      banners: { ...base.meta.banners, ...(parsed.meta?.banners || {}) }
    },
    cms: mergeCmsConfig(parsed.cms),
    nutrition: { ...base.nutrition, ...(parsed.nutrition || {}) },
    scientificAudit: Array.isArray(parsed.scientificAudit) ? parsed.scientificAudit : base.scientificAudit
  };
  // שדרוג אוטומטי חכם: מוסיף את תוכנית "אריכות ימים במינימום זמן" אם לא קיימת ולא נמחקה במכוון לסל
  const hasLongevity = (merged.workouts || []).some((w) => w.id === "w-longevity-express");
  const deletedLongevity = (merged.trash || []).some((t) => t.payload?.id === "w-longevity-express");
  if (!hasLongevity && !deletedLongevity) {
    const lonWk = base.workouts.find((w) => w.id === "w-longevity-express");
    if (lonWk) merged.workouts = [deepClone(lonWk), ...(merged.workouts || [])];
  }

  // השלמה אוטומטית של זמני מנוחה וסרטוני YouTube (והחלפת קישורי verywellfit 404) גם בנתונים שכבר שמורים בענן
  const defaultRestById = new Map();
  const defaultVideoById = new Map();
  (base.workouts || []).forEach((bw) => {
    (bw.exercises || []).forEach((be) => {
      if (be.id && be.rest && be.rest !== "-") defaultRestById.set(be.id, be.rest);
      if (be.id && be.video) defaultVideoById.set(be.id, be.video);
    });
  });
  (merged.workouts || []).forEach((w) => {
    (w.exercises || []).forEach((ex) => {
      const r = String(ex.rest || "").trim();
      if (!r || r === "-") ex.rest = defaultRestById.get(ex.id) || "45–60 ש׳";
      const v = String(ex.video || "").trim();
      if (!v || /verywellfit\.com|vuyUwtHl694/i.test(v)) {
        const verifiedVid = defaultVideoById.get(ex.id);
        if (verifiedVid) ex.video = verifiedVid;
      }
    });
  });

  return merged;
}

function loadScopedLocalData(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? mergeWithDefaults(JSON.parse(raw)) : deepClone(DEFAULT_LIFE_DATA);
  } catch {
    return deepClone(DEFAULT_LIFE_DATA);
  }
}

function getCurrentStorageKey() {
  if (state.editScope.type === "global") return `MH-LIFEWISE_public_draft_v3_${state.fb.user?.uid || "none"}`;
  if (state.editScope.uid) return `MH-LIFEWISE_user_${state.editScope.uid}`;
  return STORAGE_GUEST_KEY;
}

let pendingRestoreScrollY = 0;
let restoreGuardUntil = 0;

function uiKey() {
  if (state.editScope.type === "global") return STORAGE_UI_KEY + "_publicDraft";
  return state.editScope.uid ? STORAGE_UI_KEY + "_" + state.editScope.uid : STORAGE_UI_KEY;
}

function loadLocalUi(key = STORAGE_UI_KEY) {
  const today = todayIso();
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "{}");
    const isSameDay = raw.waterDate === today;
    return {
      waterDate: today,
      waterCups: isSameDay ? Number(raw.waterCups || 0) : 0,
      lastDailyResetDate: raw.lastDailyResetDate || "",
      lastTab: raw.lastTab || "today",
      activeGuideCat: raw.activeGuideCat || "הכל",
      activeWorkoutId: raw.activeWorkoutId || "w-longevity-express",
      activeRecipeMeal: raw.activeRecipeMeal || "הכל",
      calorieDate: isSameDay && raw.calorieDate ? raw.calorieDate : today,
      scrollY: Math.max(0, Number(raw.scrollY) || 0)
    };
  } catch {
    return {
      waterDate: today,
      waterCups: 0,
      lastDailyResetDate: "",
      lastTab: "today",
      activeGuideCat: "הכל",
      activeWorkoutId: "w-longevity-express",
      activeRecipeMeal: "הכל",
      calorieDate: today,
      scrollY: 0
    };
  }
}

function saveUi() {
  try { localStorage.setItem(uiKey(), JSON.stringify(state.ui)); } catch (_) {}
}

function scopedTheme() { return document.body.classList.contains("light-mode") ? "light" : "dark"; }
function restoreCloudPrefs(raw) {
  if (["dark", "light"].includes(raw?.theme)) applyTheme(raw.theme === "light");
  if (raw?.tracker && typeof raw.tracker.waterCups === "number") {
    state.ui.waterDate = todayIso();
    state.ui.waterCups = raw.tracker.waterDate === state.ui.waterDate ? Math.min(24, Math.max(0, raw.tracker.waterCups)) : 0;
    saveUi();
  }
}
function saveWaterChange() {
  saveUi();
  if (state.editScope.type === "personal" && confirmedPersonalScope) saveData("", { immediate: false });
}
function loadLocalUiInScope(accountUid, global = false) {
  state.ui = loadLocalUi(uiKey());
  state.ui.lastTab = state.activeTab;
  state.activeGuideCat = state.ui.activeGuideCat;
  state.activeWorkoutId = state.ui.activeWorkoutId;
  state.activeRecipeMeal = state.ui.activeRecipeMeal;
  state.calorieDate = state.ui.calorieDate;
  const chosen = localStorage.getItem(STORAGE_THEME_KEY + (global ? "_publicDraft" : accountUid ? "_" + accountUid : "_guest"));
  applyTheme(chosen === "light");
}

function tryRestoreSavedScroll() {
  if (pendingRestoreScrollY <= 0) return;
  if (Date.now() > restoreGuardUntil) {
    pendingRestoreScrollY = 0;
    return;
  }
  const targetY = pendingRestoreScrollY;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (pendingRestoreScrollY <= 0) return;
      window.scrollTo({ top: targetY, behavior: "instant" });
      updateScrollDockFn();
    });
  });
}

function centerActivePillHorizontally(track) {
  if (!track) return;
  const active = track.querySelector(".active");
  if (!active) return;
  const trackRect = track.getBoundingClientRect();
  const pillRect = active.getBoundingClientRect();
  const offset = (pillRect.left + pillRect.width / 2) - (trackRect.left + trackRect.width / 2);
  if (Math.abs(offset) > 8) {
    track.scrollBy({ left: offset, behavior: "instant" });
  }
}

function canEditNow() {
  const hasFb = Boolean(getActiveFirebaseConfig());
  if (!hasFb) return true;
  return Boolean(state.fb.user && !changingScope && (state.editScope.type === "global" ? state.isAdmin : (state.editScope.type === "personal" && confirmedPersonalScope)));
}

function requireAuthForEdit(onAllowed) {
  if (canEditNow()) {
    onAllowed();
    return true;
  }
  if (state.fb.user) { showToast("⏳ מרחב הענן עדיין נטען. אם הטעינה נכשלה, נסה לסנכרן מחדש.", true); return false; }
  state.pendingPostLoginEdit = true;
  openModal("authRequiredModal");
  return false;
}

function getDirtyFlagKey(storageKey = getCurrentStorageKey()) {
  return STORAGE_DIRTY_PREFIX + storageKey;
}

function setLocalDirtyFlag(isDirty, storageKey = getCurrentStorageKey()) {
  try {
    if (isDirty) localStorage.setItem(getDirtyFlagKey(storageKey), state.data.updatedAt || new Date().toISOString());
    else localStorage.removeItem(getDirtyFlagKey(storageKey));
  } catch (_) {}
}

function isLocalDirty(storageKey = getCurrentStorageKey()) {
  try { return Boolean(localStorage.getItem(getDirtyFlagKey(storageKey))); } catch { return false; }
}

function updateCloudSyncUi(status, errMsg = "") {
  state.cloudSyncStatus = status;
  if (errMsg) state.cloudLastError = errMsg;
  else if (status === "saved") state.cloudLastError = "";

  const dot = $("syncDot");
  const lbl = $("syncLabel");
  const qDot = $("cmsQuickDot");
  const qLbl = $("cmsQuickStatusLabel");
  const liveBadge = $("liveEditSyncBadge");
  const dockSync = $("editDockSyncStatus");
  const studioStatus = $("studioSaveStatus");

  const isPublic = state.editScope.type === "global";
  const scopeShort = isPublic ? "טיוטה ציבורית" : "מסונכרן לענן ✓";
  if (isPublic && status === "draft") {
    if (dot) dot.className = "sync-dot saving";
    if (lbl) lbl.textContent = "טיוטה לא פורסמה";
    if (qLbl) qLbl.textContent = lbl?.textContent;
    if (dockSync) dockSync.textContent = "טיוטה מקומית";
    if (liveBadge) liveBadge.textContent = "טיוטה מקומית";
    if (studioStatus) studioStatus.textContent = "טיוטה מקומית בלבד — עדיין לא פורסמה";
    return;
  }
  if (status === "published") {
    if (dot) dot.className = "sync-dot cloud";
    for (const el of [lbl, qLbl, dockSync, liveBadge, studioStatus]) if (el) el.textContent = "פורסם לכולם ✓";
    return;
  }
  if (status === "ready") {
    if (lbl) lbl.textContent = "מוכן לגיבוי";
    if (qLbl) qLbl.textContent = lbl?.textContent;
    if (liveBadge) liveBadge.textContent = "עדיין אין גיבוי";
    if (dockSync) dockSync.textContent = "עדיין אין גיבוי";
    return;
  }
  if (status === "idle") {
    if (lbl) lbl.textContent = "טוען מהענן...";
    if (qLbl) qLbl.textContent = lbl?.textContent;
    return;
  }

  if (!state.fb.user) {
    if (dot) dot.className = "sync-dot";
    if (lbl) lbl.textContent = "תצוגת אורח";
    if (qDot) qDot.className = "sync-dot";
    if (qLbl) qLbl.textContent = "שמירה מקומית ✓";
    return;
  }

  if (status === "saving" || status === "dirty") {
    if (dot) dot.className = "sync-dot saving";
    if (lbl) lbl.textContent = "שומר בענן...";
    if (qDot) qDot.className = "sync-dot saving";
    if (qLbl) qLbl.textContent = "שומר בענן...";
    if (liveBadge) { liveBadge.textContent = "⏳ שומר בענן..."; liveBadge.className = "tag-pill warm"; }
    if (dockSync) { dockSync.textContent = "⏳ שומר בענן..."; dockSync.className = "edit-dock-sync is-saving"; }
    if (studioStatus) { studioStatus.textContent = "⏳ שומר בענן..."; studioStatus.style.color = "var(--warm)"; }
  } else if (status === "error") {
    if (dot) dot.className = "sync-dot error";
    if (lbl) lbl.textContent = "שגיאת שמירה!";
    if (qDot) qDot.className = "sync-dot error";
    if (qLbl) qLbl.textContent = "שגיאת שמירה!";
    if (liveBadge) { liveBadge.textContent = "❌ שגיאת שמירה בענן"; liveBadge.className = "tag-pill danger"; }
    if (dockSync) { dockSync.textContent = "❌ לא נשמר בענן!"; dockSync.className = "edit-dock-sync is-error"; }
    if (studioStatus) { studioStatus.textContent = `❌ שגיאת שמירה: ${state.cloudLastError || "בדוק הרשאות/חיבור"}`; studioStatus.style.color = "var(--danger)"; }
  } else {
    if (dot) dot.className = "sync-dot cloud";
    if (lbl) lbl.textContent = scopeShort;
    if (qDot) qDot.className = "sync-dot cloud";
    if (qLbl) qLbl.textContent = scopeShort;
    if (liveBadge) { liveBadge.textContent = "☁️ נשמר בענן ✓"; liveBadge.className = "tag-pill"; }
    if (dockSync) { dockSync.textContent = "☁️ נשמר בענן ✓"; dockSync.className = "edit-dock-sync"; }
    if (studioStatus && !studioHasUnsaved) { studioStatus.textContent = "☁️ כל השינויים נשמרו בענן ✓"; studioStatus.style.color = "var(--accent)"; }
  }
}

function saveData(toastMsg = "", { allowGuestLocal = false, immediate = true } = {}) {
  if (!allowGuestLocal && !canEditNow()) {
    openModal("authRequiredModal");
    return false;
  }
  state.data.updatedAt = new Date().toISOString();
  if (state.editMode) editSessionDirty = true;
  if ($("siteStudioModal")?.classList.contains("open")) studioTouchedCloud = true;
  const storageKey = getCurrentStorageKey();
  let stored = true;
  try {
    const local = state.editScope.type === "global"
      ? { base: publicBase, data: { ...publicTemplate(state.data), trash: state.data.trash || [] } }
      : state.data;
    localStorage.setItem(storageKey, JSON.stringify(local));
  } catch {
    stored = false;
    showToast("⚠️ אחסון הדפדפן מלא — מומלץ לייצא גיבוי JSON", true);
  }
  updateTrashBadge();

  if (state.editScope.type === "global") {
    updateCloudSyncUi(stored ? "draft" : "error", stored ? "" : "לא ניתן לשמור טיוטה במכשיר");
  } else if (state.fb.user && state.editScope.type === "personal" && confirmedPersonalScope) {
    setLocalDirtyFlag(true, storageKey);
    updateCloudSyncUi("dirty");
    if (immediate) pushToCloudNow(false);
    else scheduleCloudSave();
  }
  if (toastMsg && (stored || state.editScope.type !== "global")) showToast(toastMsg);
  return stored || state.editScope.type !== "global";
}

// =========================================================================
// Toasts & Modals
// =========================================================================
function showToast(msg, isError = false, undoFn = null) {
  const host = $("toastContainer");
  if (!host) return;
  const el = document.createElement("div");
  el.className = "toast";
  if (isError) el.style.borderColor = "var(--danger)";
  el.innerHTML = `<span>${escapeHtml(msg)}</span>`;
  if (undoFn) {
    const btn = document.createElement("button");
    btn.className = "btn btn-xs btn-primary";
    btn.textContent = "↩️ בטל";
    btn.onclick = () => { undoFn(); el.remove(); };
    el.appendChild(btn);
  }
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, undoFn ? 5500 : 3400);
}

function openModal(id, opts = {}) {
  const el = $(id);
  if (!el) return;
  const wasOpen = el.classList.contains("open");
  if (!wasOpen && id === "cloudModal") populateAiCfgUi();
  el.classList.add("open");
  if (!wasOpen && !opts.skipHistory) pushNavHistoryEntry("modal", id);
}

function closeModal(id, opts = {}) {
  const el = $(id);
  if (!el) return;
  const wasOpen = el.classList.contains("open");
  el.classList.remove("open");
  if (wasOpen && id === "cloudModal") resetAiForm();
  if (wasOpen && id === "vaultUnlockModal") resetVaultUnlock();
  if (wasOpen && !opts.fromBack && !opts.skipHistoryBack) popModalHistoryIfTop(id);
}

function closeVideoModal(opts) {
  const safeOpts = (opts && typeof opts === "object" && !(opts instanceof Event)) ? opts : {};
  closeModal("videoPlayerModal", safeOpts);
  if ($("videoFrameWrap")) $("videoFrameWrap").innerHTML = "";
}

function closeAllModals(opts = {}) {
  closeVideoModal({ skipHistoryBack: true, ...opts });
  document.querySelectorAll(".modal-backdrop.open").forEach((m) => closeModal(m.id, { skipHistoryBack: true }));
}

// =========================================================================
// Universal Horizontal Scrollers (Auto RTL Arrows + Mouse Wheel + Touch)
// =========================================================================
const hScrollUpdaters = [];

function initHorizontalScrollers() {
  document.querySelectorAll("[data-hscroll]").forEach((wrap) => {
    const track = wrap.querySelector(".hscroll-track");
    const rightBtn = wrap.querySelector('[data-hscroll-dir="right"]');
    const leftBtn = wrap.querySelector('[data-hscroll-dir="left"]');
    if (!track) return;

    const updateArrows = () => {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (maxScroll <= 6) {
        if (rightBtn) rightBtn.hidden = true;
        if (leftBtn) leftBtn.hidden = true;
        return;
      }
      const absLeft = Math.abs(track.scrollLeft);
      if (rightBtn) rightBtn.hidden = absLeft <= 6;
      if (leftBtn) leftBtn.hidden = absLeft >= maxScroll - 6;
    };

    if (rightBtn) rightBtn.onclick = () => track.scrollBy({ left: 220, behavior: "smooth" });
    if (leftBtn) leftBtn.onclick = () => track.scrollBy({ left: -220, behavior: "smooth" });

    track.addEventListener("scroll", updateArrows, { passive: true });
    track.addEventListener("wheel", (e) => {
      if (track.scrollWidth <= track.clientWidth + 6) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        track.scrollBy({ left: -e.deltaY, behavior: "auto" });
      }
    }, { passive: false });

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(updateArrows).observe(track);
    }
    window.addEventListener("resize", updateArrows, { passive: true });
    hScrollUpdaters.push(updateArrows);
    setTimeout(updateArrows, 60);
  });
}

function refreshAllHorizontalScrollers() {
  requestAnimationFrame(() => hScrollUpdaters.forEach((fn) => fn()));
}

// =========================================================================
// Smart Scroll Up / Down Dock (MH-PAGE Style)
// =========================================================================
let updateScrollDockFn = () => {};

function initSmartScrollDock() {
  const dock = $("scroll-dock");
  const upBtn = $("scroll-top-btn");
  const downBtn = $("scroll-bottom-btn");
  const divider = $("scroll-dock-divider");
  if (!dock || !upBtn || !downBtn) return;

  const updateDock = () => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll < 240) { dock.classList.add("is-hidden"); return; }
    const y = window.scrollY;
    const showUp = y > 150;
    const showDown = y < maxScroll - 150;
    if (!showUp && !showDown) { dock.classList.add("is-hidden"); return; }
    dock.classList.remove("is-hidden");
    upBtn.hidden = !showUp;
    downBtn.hidden = !showDown;
    if (divider) divider.hidden = !(showUp && showDown);
  };

  updateScrollDockFn = updateDock;
  upBtn.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  downBtn.onclick = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  window.addEventListener("scroll", updateDock, { passive: true });
  window.addEventListener("resize", updateDock, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(updateDock).observe(document.body);
  }
  setTimeout(updateDock, 200);
}

// =========================================================================
// Smart Auto-Hide Top Header (Hide on Scroll Down, Reveal on Scroll Up)
// =========================================================================
let resetHeaderVisibilityFn = () => {};

function initAutoHideHeader() {
  const header = document.querySelector(".top-header");
  if (!header) return;

  let lastY = Math.max(0, window.scrollY || 0);
  let anchorY = lastY;
  let lastDir = 0; // 1 = למטה, -1 = למעלה
  let ticking = false;
  let hidden = false;

  const setHidden = (nextHidden) => {
    if (hidden === nextHidden) return;
    hidden = nextHidden;
    header.classList.toggle("is-hidden", hidden);
  };

  const resetHeader = () => {
    const y = Math.max(0, window.scrollY || 0);
    lastY = y;
    anchorY = y;
    lastDir = 0;
    header.classList.toggle("is-scrolled", y > 10);
    setHidden(false);
  };

  resetHeaderVisibilityFn = resetHeader;

  const onScrollFrame = () => {
    ticking = false;
    if (document.querySelector(".modal-backdrop.open") || ($("cmsQuickMenu") && !$("cmsQuickMenu").hidden)) return;
    const y = Math.max(0, window.scrollY || 0);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const headerHeight = header.offsetHeight || 76;
    const hideThreshold = Math.max(72, headerHeight);

    header.classList.toggle("is-scrolled", y > 10);

    if (maxScroll < 140 || y <= 16) {
      setHidden(false);
      lastY = y;
      anchorY = y;
      lastDir = 0;
      return;
    }

    const delta = y - lastY;
    if (Math.abs(delta) < 1) return;

    // מונע חשיפה מקרית מקפיצת קצה (overscroll bounce) בתחתית הדף במובייל
    if (y >= maxScroll - 6 && delta < 0) {
      lastY = y;
      return;
    }

    const dir = delta > 0 ? 1 : -1;
    if (dir !== lastDir) {
      lastDir = dir;
      anchorY = lastY;
    }

    const travel = Math.abs(y - anchorY);

    if (dir === 1 && y > hideThreshold && travel >= 14) {
      setHidden(true);
    } else if (dir === -1 && travel >= 18) {
      setHidden(false);
    }

    lastY = y;
  };

  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });

  window.addEventListener("resize", () => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll < 140 || (window.scrollY || 0) <= 16) resetHeader();
  }, { passive: true });

  resetHeader();
}

// =========================================================================
// Dynamic Editor Modal Builder
// =========================================================================
let currentEditorOnSubmit = null;

function openEditorModal({ title, fields, onSave }) {
  if (!requireAuthForEdit(() => {})) return;
  $("editorModalTitle").textContent = title;
  const body = $("editorModalFields");
  body.innerHTML = "";
  currentEditorOnSubmit = onSave;

  fields.forEach((f) => {
    const wrap = document.createElement("div");
    wrap.className = "form-group";
    const label = document.createElement("label");
    label.textContent = f.label;
    label.setAttribute("for", `ed_${f.name}`);
    wrap.appendChild(label);

    let input;
    if (f.type === "textarea") {
      input = document.createElement("textarea");
      input.rows = f.rows || 4;
    } else if (f.type === "select") {
      input = document.createElement("select");
      (f.options || []).forEach((opt) => {
        const o = document.createElement("option");
        o.value = typeof opt === "object" ? opt.value : opt;
        o.textContent = typeof opt === "object" ? opt.label : opt;
        input.appendChild(o);
      });
    } else {
      input = document.createElement("input");
      input.type = f.type || "text";
    }
    input.id = `ed_${f.name}`;
    input.name = f.name;
    input.className = "input-field";
    if (f.dir) input.dir = f.dir;
    if (f.placeholder) input.placeholder = f.placeholder;
    if (f.required) input.required = true;
    input.value = f.value ?? "";
    wrap.appendChild(input);
    body.appendChild(wrap);
  });

  openModal("editorModal");
}

function readEditorValues() {
  const out = {};
  $("editorModalFields").querySelectorAll("input, textarea, select").forEach((el) => {
    out[el.name] = el.value;
  });
  return out;
}

// =========================================================================
// Trash System
// =========================================================================
function moveToTrash(kind, label, payload, parentId = null) {
  state.data.trash = state.data.trash || [];
  state.data.trash.unshift({
    id: uid("tr"),
    kind,
    label,
    parentId,
    payload: deepClone(payload),
    deletedAt: new Date().toLocaleString("he-IL")
  });
  if (state.data.trash.length > 60) state.data.trash.length = 60;
}

function restoreTrashItem(trashId) {
  if (!requireAuthForEdit(() => {})) return;
  const idx = (state.data.trash || []).findIndex((t) => t.id === trashId);
  if (idx === -1) return;
  const entry = state.data.trash.splice(idx, 1)[0];
  const p = entry.payload;

  if (entry.kind === "dailyPhase") state.data.dailyPhases.push(p);
  else if (entry.kind === "dailyItem") {
    const ph = state.data.dailyPhases.find((x) => x.id === entry.parentId) || state.data.dailyPhases[0];
    if (ph) ph.items.push(p);
  } else if (entry.kind === "guide") state.data.guides.unshift(p);
  else if (entry.kind === "workout") state.data.workouts.push(p);
  else if (entry.kind === "exercise") {
    const wk = state.data.workouts.find((x) => x.id === entry.parentId) || state.data.workouts[0];
    if (wk) wk.exercises.push(p);
  } else if (entry.kind === "recipe") state.data.nutrition.recipes.unshift(p);
  else if (entry.kind === "supplement") state.data.nutrition.supplements.push(p);
  else if (entry.kind === "maintenance") state.data.maintenance.push(p);
  else if (entry.kind === "checklistGroup") state.data.checklists.push(p);
  else if (entry.kind === "checklistItem") {
    const cl = state.data.checklists.find((x) => x.id === entry.parentId) || state.data.checklists[0];
    if (cl) cl.items.push(p);
  } else if (entry.kind === "checkup") state.data.checkups.push(p);
  else if (entry.kind === "journal") state.data.journalEntries.unshift(p);
  else if (entry.kind === "pain") state.data.painLogs.unshift(p);
  else if (entry.kind === "calorieLog") { state.data.calorieLogs = state.data.calorieLogs || []; state.data.calorieLogs.unshift(p); }
  else if (entry.kind === "mealPlan") { state.data.aiMealPlans = state.data.aiMealPlans || []; state.data.aiMealPlans.unshift(p); }
  else if (entry.kind === "foodGroup") { state.data.nutrition.foodGroups = state.data.nutrition.foodGroups || []; state.data.nutrition.foodGroups.push(p); }
  else if (entry.kind === "auditItem") { state.data.scientificAudit = state.data.scientificAudit || []; state.data.scientificAudit.push(p); }

  saveData(`♻️ שוחזר: ${entry.label}`);
  renderAll();
  renderTrashModal();
}

function updateTrashBadge() {
  const cnt = String((state.data.trash || []).length);
  if ($("trashCountBadge")) $("trashCountBadge").textContent = cnt;
  if ($("mTrashCountBadge")) $("mTrashCountBadge").textContent = cnt;
}

function renderTrashModal() {
  const body = $("trashModalBody");
  const list = state.data.trash || [];
  if (!list.length) {
    body.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:20px 0;">סל המחזור ריק 🌿</p>`;
    return;
  }
  body.innerHTML = list.map((t) => `
    <div class="check-row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">
      <div>
        <div style="font-weight:700;font-size:0.9rem;">${escapeHtml(t.label)}</div>
        <div style="font-size:0.76rem;color:var(--text-muted);">נמחק: ${escapeHtml(t.deletedAt)}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-xs btn-primary" data-restore-tr="${escapeHtml(t.id)}">♻️ שחזר</button>
        <button type="button" class="btn btn-xs btn-danger" data-purge-tr="${escapeHtml(t.id)}">✕</button>
      </div>
    </div>
  `).join("");

  body.querySelectorAll("[data-restore-tr]").forEach((b) => {
    b.onclick = () => restoreTrashItem(b.dataset.restoreTr);
  });
  body.querySelectorAll("[data-purge-tr]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      state.data.trash = state.data.trash.filter((x) => x.id !== b.dataset.purgeTr);
      saveData("נמחק לצמיתות");
      renderTrashModal();
    });
  });
}

// =========================================================================
// Render Site Identity & Banners
// =========================================================================
function renderMetaAndBanners() {
  const m = state.data.meta;
  document.title = `${m.brandName} | ${m.subtitle}`;
  $("headerBrandName").textContent = m.brandName;
  $("headerBrandSub").textContent = m.subtitle;
  $("heroMottoText").textContent = m.motto;

  const hour = new Date().getHours();
  const greet = hour < 12 ? "בוקר רגוע ונעים" : hour < 17 ? "המשך יום מאוזן ושקט" : hour < 21 ? "ערב של האטה ונשימה" : "לילה שקט ומחדש";
  $("heroGreetingTitle").textContent = greet;
  $("todayDateLabel").textContent = new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + " • קצב אישי גמיש";

  const banners = m.banners || {};
  Object.entries(banners).forEach(([key, src]) => {
    const img = $(`bannerImg-${key}`);
    if (img && src) img.src = safeImage(src, "./calm-hero.svg");
  });

  if ($("driveExercisesLink")) $("driveExercisesLink").href = safeUrl(m.driveExercisesUrl) || "#";
  if ($("driveMotivationLink")) $("driveMotivationLink").href = safeUrl(m.driveMotivationUrl) || "#";
  if ($("footerCopyrightYear")) $("footerCopyrightYear").textContent = String(new Date().getFullYear());
  applyCmsToDom();
}

function applyCmsTheme(theme) {
  let styleEl = $("cmsDynamicThemeStyle");
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "cmsDynamicThemeStyle";
    document.head.appendChild(styleEl);
  }
  const rad = Math.max(8, Math.min(28, Number(theme.radius) || 18));
  const scale = Math.max(85, Math.min(120, Number(theme.fontScale) || 100));
  const c = (k, fallback) => safeColor(theme[k], fallback);
  const surfDark = c("surfaceDark", "#142227"), surfLight = c("surfaceLight", "#ffffff");
  styleEl.textContent = `
    html { font-size: ${scale}%; }
    :root {
      --bg: ${c("bgDark", "#0b1316")}; --surface-solid: ${surfDark};
      --surface: color-mix(in srgb, ${surfDark} 92%, transparent);
      --text: ${c("textDark", "#edf4f2")}; --accent: ${c("accentDark", "#6ec4a8")};
      --warm: ${c("warmDark", "#dfbe8f")}; --radius: ${rad}px;
    }
    body.light-mode {
      --bg: ${c("bgLight", "#f5f8f6")}; --surface-solid: ${surfLight};
      --surface: color-mix(in srgb, ${surfLight} 95%, transparent);
      --text: ${c("textLight", "#1c2c28")}; --accent: ${c("accentLight", "#2f7d66")};
      --warm: ${c("warmLight", "#b58443")};
    }`;
}

function applyCmsCustomCode() {
  const cc = ensureCms().customCode || {};
  const enabled = cc.enabled !== false && !IS_SAFE_MODE;
  const top = enabled ? String(cc.htmlTop || "").trim() : "";
  const bottom = enabled ? String(cc.htmlBottom || "").trim() : "";
  const topHost = $("cmsCustomHtmlTop"), bottomHost = $("cmsCustomHtmlBottom");
  if (topHost && top !== lastRenderedCustomHtmlTop) {
    topHost.replaceChildren(passiveHtml(top));
    topHost.hidden = !topHost.hasChildNodes();
    lastRenderedCustomHtmlTop = top;
  }
  if (bottomHost && bottom !== lastRenderedCustomHtmlBottom) {
    bottomHost.replaceChildren(passiveHtml(bottom));
    bottomHost.hidden = !bottomHost.hasChildNodes();
    lastRenderedCustomHtmlBottom = bottom;
  }
}

function getCmsTextValue(key, fallback) {
  const val = ensureCms().textOverrides?.[key];
  return (val !== undefined && val !== "") ? val : fallback;
}

function registerInlineCmsTextTargets() {
  const map = [
    ["toolWaterTitle", "#view-today .tools-grid > .tool-card:nth-child(1) .tool-title > span:first-child"],
    ["toolBreathTitle", "#view-today .tools-grid > .tool-card:nth-child(2) .tool-title > span:first-child"],
    ["toolTimerTitle", "#view-today .tools-grid > .tool-card:nth-child(3) .tool-title > span:first-child"],
    ["resetTodayBtn", "#resetTodayBtn"],
    ["addWaterCupBtn", "#addWaterCupBtn"],
    ["resetWaterBtn", "#resetWaterBtn"],
    ["addDailyPhaseBtn", "#addDailyPhaseBtn"],
    ["addGuideBtn", "#addGuideBtn"],
    ["driveExercisesLink", "#driveExercisesLink"],
    ["addWorkoutBtn", "#addWorkoutBtn"],
    ["addRecipeBtn", "#addRecipeBtn"],
    ["addPrincipleBtn", "#addPrincipleBtn"],
    ["addSupplementBtn", "#addSupplementBtn"],
    ["addMaintBtn", "#addMaintBtn"],
    ["addChecklistGroupBtn", "#addChecklistGroupBtn"],
    ["driveMotivationLink", "#driveMotivationLink"],
    ["addCheckupBtn", "#addCheckupBtn"],
    ["calcCardTitle", "#view-nutrition > .grid-2 > .card:nth-child(1) .card-title"],
    ["principlesCardTitle", "#view-nutrition > .grid-2 > .card:nth-child(2) .card-title"],
    ["calTrackerTitle", "#view-nutrition .featured-workout .card-title"],
    ["calTrackerSub", "#view-nutrition .featured-workout .card-subtitle"],
    ["calLogHeading", "#view-nutrition .featured-workout .section-bar h4"],
    ["aiFoodAnalyzeBtn", "#aiFoodAnalyzeBtn"],
    ["aiAnalyzeDayBtn", "#aiAnalyzeDayBtn"],
    ["aiPlanGenerateBtn", "#aiPlanGenerateBtn"],
    ["journalSubmitBtn", '#journalForm button[type="submit"]'],
    ["painSubmitBtn", '#painForm button[type="submit"]'],
    ["aiPlanTitle", "#aiPlanGenerateBtn"],
    ["journalCardTitle", "#journalForm"],
    ["painCardTitle", "#painForm"]
  ];

  const assignTarget = (el, key) => {
    if (!el) return;
    if (!el.dataset.cmsText) {
      el.dataset.cmsText = key;
      el.dataset.cmsDefaultText = el.textContent.trim();
    }
  };

  map.forEach(([key, sel]) => {
    if (key === "aiPlanTitle") {
      const card = $(sel.slice(1))?.closest(".card");
      assignTarget(card?.querySelector(".card-title"), "aiPlanCardTitle");
      assignTarget(card?.querySelector(".card-subtitle"), "aiPlanCardSub");
    } else if (key === "journalCardTitle" || key === "painCardTitle") {
      const card = $(sel.slice(1))?.closest(".card");
      assignTarget(card?.querySelector(".card-title"), key);
    } else {
      assignTarget(document.querySelector(sel), key);
    }
  });

  // סריקה אוטומטית מלאה של כל טקסט סטטי, תווית, כפתור והסבר בכל הלשוניות
  const skipContainers = [
    ".calm-banner", ".section-bar", ".edit-controls", ".hscroll-btn",
    "#dailyPhasesGrid", "#guidesGrid", "#guideFilterPills", "#workoutSelectorPills",
    "#activeWorkoutContainer", "#nutritionPrinciplesList", "#recipeFilterPills",
    "#recipesGrid", "#foodGroupsGrid", "#supplementsGrid", "#maintenanceGrid",
    "#checklistsGrid", "#checkupsGrid", "#journalHistoryList", "#painHistoryList",
    "#calorieLogList", "#aiMealPlansList", "#waterCupsWrap", "#macroBarsWrap",
    "#calcOutputBox", "#aiDayAdviceBox", "#globalSearchResults", "#aiFoodImgPreviewWrap",
    ".preset-row", ".cal-date-nav"
  ].join(",");

  const skipIds = new Set([
    "todayProgressPct", "todayProgressSub", "waterSummaryText", "focusTimerDisplay",
    "calSummaryBadge", "calProgressMainLabel", "calRemainingLabel",
    "aiFoodStatus", "aiPlanStatus", "timerStartBtn", "timerResetBtn", "clearGlobalSearchBtn"
  ]);

  document.querySelectorAll("main section.view").forEach((viewEl) => {
    const viewId = viewEl.id || "view";
    let autoIdx = 0;

    viewEl.querySelectorAll("h1, h2, h3, h4, p, label, span, div, button, a").forEach((el) => {
      if (el.dataset.cmsText) return;
      if (el.id && skipIds.has(el.id)) return;
      if (el.closest(skipContainers)) return;
      if (el.matches(".cms-inline-edit-btn, .banner-edit-btn")) return;
      if (el.children.length > 0) return;
      const txt = el.textContent.trim();
      if (txt.length < 2) return;

      let key;
      if (el.id) key = `id:${el.id}`;
      else if (el.tagName === "LABEL" && el.getAttribute("for")) key = `label:${el.getAttribute("for")}`;
      else key = `auto:${viewId}:${el.tagName.toLowerCase()}:${autoIdx++}`;

      assignTarget(el, key);
    });

    // תמיכה גם בעריכת טקסט רמז (Placeholder) של כל שדות הקלט
    viewEl.querySelectorAll("input[placeholder], textarea[placeholder]").forEach((inp) => {
      if (!inp.id || inp.dataset.cmsPlaceholderKey) return;
      inp.dataset.cmsPlaceholderKey = `ph:${inp.id}`;
      inp.dataset.cmsDefaultPlaceholder = inp.placeholder || "";
    });

    // תמיכה בעריכת אפשרויות של כל הרשימות הנפתחות (<select>)
    viewEl.querySelectorAll("select[id]").forEach((sel) => {
      if (sel.id === "breathModeSelect" || sel.dataset.cmsSelectKey) return;
      sel.dataset.cmsSelectKey = `sel:${sel.id}`;
      Array.from(sel.options).forEach((o) => {
        if (!o.dataset.cmsDefaultText) o.dataset.cmsDefaultText = o.textContent.trim();
      });
    });

    // סימון כל כרטיס/פאנל קבוע לעריכת צבע רקע, מסגרת והסתרה
    viewEl.querySelectorAll(":scope > .card, :scope > .grid-2 > .card, :scope .tools-grid > .tool-card").forEach((panel, pIdx) => {
      if (panel.dataset.cmsPanelKey) return;
      panel.dataset.cmsPanelKey = panel.id ? `id:${panel.id}` : `panel:${viewId}:${pIdx}`;
    });
  });

  // כפתורי סרגל עליון, חיפוש ופוטר
  ["#openAuditBtn", "#openCloudModalBtn", "#mOpenAuditBtn", "#mOpenCloudBtn", "#openLegalModalBtn", "#aiFoodImgBtn", "#manualFoodAddBtn", "#openAiSettingsQuickBtn"].forEach((sel) => {
    const el = document.querySelector(sel);
    if (el && !el.dataset.cmsText) assignTarget(el, `id:${el.id}`);
  });
  ["#openTrashBtn", "#mOpenTrashBtn"].forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el || el.dataset.cmsText) return;
    let slot = el.querySelector(":scope > .cms-text-slot");
    if (!slot) {
      const movable = Array.from(el.childNodes).filter((n) => !(n.nodeType === 1 && n.id?.includes("TrashCountBadge")));
      slot = document.createElement("span");
      slot.className = "cms-text-slot";
      if (movable[0]) el.insertBefore(slot, movable[0]);
      else el.prepend(slot);
      movable.forEach((n) => slot.appendChild(n));
    }
    el.dataset.cmsPreserveChildren = "1";
    el.dataset.cmsText = `id:${el.id}`;
    el.dataset.cmsDefaultText = slot.textContent.trim();
  });
  document.querySelectorAll("main a[data-cms-text]").forEach((a) => {
    if (!a.dataset.cmsDefaultHref) a.dataset.cmsDefaultHref = a.getAttribute("href") || "";
  });
  const gsInp = $("globalSearchInput");
  if (gsInp && !gsInp.dataset.cmsPlaceholderKey) {
    gsInp.dataset.cmsPlaceholderKey = "ph:globalSearchInput";
    gsInp.dataset.cmsDefaultPlaceholder = gsInp.placeholder || "";
  }
}

function applyCmsToDom() {
  const cms = ensureCms();
  registerInlineCmsTextTargets();

  // 1. לוגו ו-Favicon
  const iconSrc = cms.brandIcon || "./icon.svg";
  const brandImg = document.querySelector(".brand-icon");
  if (brandImg) brandImg.src = safeImage(iconSrc, "./icon.svg");
  document.querySelector('link[rel="icon"]')?.setAttribute("href", safeImage(iconSrc, "./icon.svg"));
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute("href", safeImage(iconSrc, "./icon.svg"));

  // 2. עיצוב ו-CSS חי
  applyCmsTheme(cms.theme || {});

  // 3. פס הודעה עליון
  const annBar = $("siteAnnouncementBar");
  if (annBar) {
    const showAnn = Boolean(cms.announcement?.enabled && String(cms.announcement?.text || "").trim());
    annBar.hidden = !showAnn;
    annBar.className = `site-announcement-bar tone-${cms.announcement?.tone || "info"}`;
    if ($("siteAnnouncementText")) $("siteAnnouncementText").textContent = cms.announcement?.text || "";
  }

  // 4. לשוניות ניווט (שמות, אייקונים והצגה/הסתרה)
  const tabKeys = ["today", "guides", "fitness", "nutrition", "home", "lab3d", "journal"];
  let visibleTabCount = 0;
  tabKeys.forEach((k) => { if (cms.tabs?.[k]?.visible !== false) visibleTabCount++; });

  const DEFAULT_TAB_META = {
    today: { icon: "🌿", label: "היום שלי", mobileLabel: "היום" },
    guides: { icon: "📚", label: "מדריך והרגלים", mobileLabel: "מדריך" },
    fitness: { icon: "🏋️", label: "כושר ותנועה", mobileLabel: "כושר" },
    nutrition: { icon: "🥗", label: "תזונה ומתכונים", mobileLabel: "תזונה" },
    home: { icon: "🏡", label: "בית, רכב וטכנולוגיה", mobileLabel: "בית/רכב" },
    lab3d: { icon: "🧊", label: "הדמיות 3D", mobileLabel: "3D" },
    journal: { icon: "📓", label: "יומן ובריאות", mobileLabel: "יומן" }
  };
  tabKeys.forEach((k) => {
    const fb = DEFAULT_TAB_META[k] || {};
    const cfg = cms.tabs?.[k] || {};
    const isVisible = visibleTabCount === 0 ? k === "today" : cfg.visible !== false;
    const icon = cfg.icon || fb.icon || "";
    const label = cfg.label || fb.label || k;
    const mLabel = cfg.mobileLabel || fb.mobileLabel || label;
    const dBtn = document.querySelector(`.desktop-tabs [data-tab="${k}"]`);
    if (dBtn) {
      dBtn.hidden = !isVisible;
      dBtn.textContent = `${icon} ${label}`.trim();
    }
    const mBtn = document.querySelector(`.mobile-nav [data-tab="${k}"]`);
    if (mBtn) {
      mBtn.hidden = !isVisible;
      const spans = mBtn.querySelectorAll("span");
      if (spans[0]) spans[0].textContent = icon;
      if (spans[1]) spans[1].textContent = mLabel;
    }
  });
  if (cms.tabs?.[state.activeTab]?.visible === false) {
    const firstVis = tabKeys.find((k) => cms.tabs?.[k]?.visible !== false) || "today";
    if (firstVis !== state.activeTab) switchTab(firstVis, { skipHistory: true });
  }

  // 5. ווידג׳טים וחיפוש (במצב עריכה מוצגים בעמעום כדי שאפשר יהיה להחזירם בלחיצה)
  const w = cms.widgets || {};
  const searchWrap = document.querySelector(".search-bar-wrap");
  if (searchWrap) searchWrap.classList.toggle("cms-panel-hidden", w.showSearch === false);
  if ($("globalSearchInput") && cms.searchPlaceholder) {
    $("globalSearchInput").placeholder = cms.searchPlaceholder;
  }
  const toolCards = document.querySelectorAll("#view-today .tools-grid > .tool-card");
  if (toolCards[0]) toolCards[0].classList.toggle("cms-panel-hidden", w.showWater === false);
  if (toolCards[1]) toolCards[1].classList.toggle("cms-panel-hidden", w.showBreath === false);
  if (toolCards[2]) toolCards[2].classList.toggle("cms-panel-hidden", w.showTimer === false);
  const calCard = $("calSummaryBadge")?.closest(".card");
  if (calCard) calCard.classList.toggle("cms-panel-hidden", w.showAiCalories === false);
  const planCard = $("aiPlanGenerateBtn")?.closest(".card");
  if (planCard) planCard.classList.toggle("cms-panel-hidden", w.showAiMealPlans === false);
  if ($("openAuditBtn")) $("openAuditBtn").hidden = w.showAuditBtn === false;
  if ($("mOpenAuditBtn")) $("mOpenAuditBtn").hidden = w.showAuditBtn === false;

  // 6. מצבי נשימה וטיימר דינמיים + כפתורי עריכה מהירים עליהם
  const bSel = $("breathModeSelect");
  if (bSel && Array.isArray(cms.breathModes)) {
    const prevVal = bSel.value;
    bSel.innerHTML = cms.breathModes.map((bm) =>
      `<option value="${escapeHtml(bm.pattern)}">${escapeHtml(bm.label)}</option>`
    ).join("");
    if (cms.breathModes.some((bm) => bm.pattern === prevVal)) bSel.value = prevVal;
    const bHead = bSel.closest(".tool-title");
    if (bHead && !bHead.querySelector("[data-cms-edit-breath]")) {
      const eb = document.createElement("button");
      eb.type = "button";
      eb.className = "cms-inline-edit-btn";
      eb.dataset.cmsEditBreath = "1";
      eb.textContent = "⚙️ מצבים";
      eb.onclick = () => openSiteStudio("nav");
      bHead.appendChild(eb);
    }
  }

  const presetRow = document.querySelector("#view-today .preset-row");
  if (presetRow && Array.isArray(cms.timerPresets)) {
    presetRow.innerHTML = cms.timerPresets.map((tp) =>
      `<button type="button" class="btn btn-xs" data-timer-sec="${Number(tp.sec) || 60}" data-timer-name="${escapeHtml(tp.name || tp.label)}">${escapeHtml(tp.label)}</button>`
    ).join("");
    presetRow.querySelectorAll("[data-timer-sec]").forEach((btn) => {
      btn.onclick = () => {
        state.timerRunning = false;
        clearInterval(state.timerIntervalId);
        state.timerInitial = Math.max(5, Number(btn.dataset.timerSec) || 60);
        state.timerSeconds = state.timerInitial;
        $("timerLabelTag").textContent = btn.dataset.timerName;
        updateTimerDisplay();
      };
    });
    const tHead = $("timerLabelTag")?.closest(".tool-title");
    if (tHead && !tHead.querySelector("[data-cms-edit-timer]")) {
      const et = document.createElement("button");
      et.type = "button";
      et.className = "cms-inline-edit-btn";
      et.dataset.cmsEditTimer = "1";
      et.textContent = "⚙️ קיצורים";
      et.onclick = () => openSiteStudio("nav");
      tHead.appendChild(et);
    }
  }

  // 7. טקסט וכפתורי עריכה לכל 6 הבאנרים
  tabKeys.forEach((key) => {
    const bannerEl = document.querySelector(`#view-${key} .calm-banner`);
    if (!bannerEl) return;
    const bt = cms.bannersText?.[key] || {};
    const eyeEl = bannerEl.querySelector(".calm-banner-eyebrow");
    const h2El = bannerEl.querySelector("h2");
    const pEl = bannerEl.querySelector("p");
    if (key === "today") {
      if (bt.eyebrow && eyeEl) eyeEl.textContent = bt.eyebrow;
      if (bt.title && h2El) h2El.textContent = bt.title;
      if (bt.desc && pEl) pEl.textContent = bt.desc;
    } else {
      if (eyeEl && bt.eyebrow !== undefined) eyeEl.textContent = bt.eyebrow;
      if (h2El && bt.title !== undefined) h2El.textContent = bt.title;
      if (pEl && bt.desc !== undefined) pEl.textContent = bt.desc;
    }
    if (!bannerEl.querySelector("[data-edit-banner-text]")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "banner-edit-btn is-text-btn";
      btn.dataset.editBannerText = key;
      btn.textContent = "✏️ ערוך טקסט";
      btn.onclick = () => openBannerTextEditor(key);
      bannerEl.appendChild(btn);
    }
  });

  // 8. כותרות מדורים + כפתורי עריכה ישירה + הוספת קבוצת מזון
  const secTargets = [
    ["todayPhases", document.querySelector("#view-today .section-bar h3")],
    ["nutritionRecipes", document.querySelectorAll("#view-nutrition .section-bar h3")[0]],
    ["nutritionFoods", document.querySelectorAll("#view-nutrition .section-bar h3")[1]],
    ["nutritionSupps", document.querySelectorAll("#view-nutrition .section-bar h3")[2]],
    ["homeMaint", document.querySelectorAll("#view-home .section-bar h3")[0]],
    ["homeChecklists", document.querySelectorAll("#view-home .section-bar h3")[1]],
    ["journalCheckups", document.querySelector("#view-journal .section-bar h3")]
  ];
  secTargets.forEach(([key, h3]) => {
    if (!h3) return;
    const txt = cms.sectionTitles?.[key];
    if (txt) {
      let span = h3.querySelector(".cms-sec-text");
      if (!span) {
        h3.textContent = "";
        span = document.createElement("span");
        span.className = "cms-sec-text";
        h3.appendChild(span);
      }
      span.textContent = txt;
    }
    if (!h3.querySelector(".cms-inline-edit-btn")) {
      const eb = document.createElement("button");
      eb.type = "button";
      eb.className = "cms-inline-edit-btn";
      eb.textContent = "✏️";
      eb.title = "ערוך כותרת מדור";
      eb.onclick = () => openEditorModal({
        title: "✏️ עריכת כותרת מדור",
        fields: [{ name: "title", label: "כותרת", value: cms.sectionTitles?.[key] || h3.textContent.trim(), required: true }],
        onSave: (v) => {
          ensureCms().sectionTitles[key] = v.title.trim();
          saveData("✅ כותרת המדור עודכנה");
          applyCmsToDom();
        }
      });
      h3.appendChild(eb);
    }
  });

  const foodBar = $("foodGroupsGrid")?.previousElementSibling;
  if (foodBar && !$("addFoodGroupBtn")) {
    const addFgBtn = document.createElement("button");
    addFgBtn.type = "button";
    addFgBtn.id = "addFoodGroupBtn";
    addFgBtn.className = "btn btn-sm btn-soft";
    addFgBtn.textContent = "+ קבוצת מזון";
    addFgBtn.onclick = () => openEditorModal({
      title: "➕ הוספת קבוצת מזון מומלצת",
      fields: [
        { name: "name", label: "שם הקבוצה", required: true },
        { name: "items", label: "מזונות מומלצים", type: "textarea", rows: 3, required: true }
      ],
      onSave: (v) => {
        state.data.nutrition.foodGroups = state.data.nutrition.foodGroups || [];
        state.data.nutrition.foodGroups.push({ name: v.name.trim(), items: v.items.trim() });
        saveData("✅ קבוצת מזון נוספה");
        renderNutrition();
      }
    });
    foodBar.appendChild(addFgBtn);
  }

  // 9. פוטר וחלון זכויות יוצרים
  const legal = cms.legal || {};
  const yearStr = String(new Date().getFullYear());
  const footerSpan = document.querySelector("#siteFooter .site-footer-inner > span");
  if (footerSpan && legal.footerText) {
    footerSpan.textContent = legal.footerText.replace(/\{year\}/g, yearStr);
  }
  if ($("openLegalModalBtn") && legal.footerLinkLabel) {
    $("openLegalModalBtn").textContent = legal.footerLinkLabel;
  }
  const legalTitleEl = document.querySelector("#legalNoticeModal .modal-header h3");
  if (legalTitleEl && legal.modalTitle) legalTitleEl.textContent = legal.modalTitle;
  const legalCard = document.querySelector("#legalNoticeModal .legal-notice-card");
  if (legalCard && legal.copyrightBody) {
    legalCard.innerHTML = `
      <p style="margin-top:0;"><strong>${escapeHtml(legal.copyrightTitle || "")}</strong></p>
      <p style="white-space:pre-line;">${escapeHtml(legal.copyrightBody || "")}</p>
      <hr class="legal-divider">
      <p style="margin-bottom:0;white-space:pre-line;"><strong>⚠️ הבהרת אחריות:</strong> ${escapeHtml(legal.disclaimerBody || "")}</p>
    `;
  }

 // 10. עקיפות טקסט, קישורים, רשימות נפתחות, Placeholders ועיצוב פאנלים
  const overrides = cms.textOverrides || {};
  const linkOv = cms.linkOverrides || {};
  const pStyles = cms.panelStyles || {};

  document.querySelectorAll("[data-cms-text]").forEach((el) => {
    if (state.breathRunning && (el.id === "breathOrb" || el.id === "breathInstruction" || el.id === "breathToggleBtn")) return;
    if (state.timerRunning && el.id === "timerLabelTag") return;
    const key = el.dataset.cmsText;
    const custom = overrides[key];
    if (el.dataset.cmsPreserveChildren === "1") {
      const slot = el.querySelector(":scope > .cms-text-slot");
      if (slot) slot.textContent = (custom !== undefined && custom !== "") ? custom : (el.dataset.cmsDefaultText || slot.textContent);
    } else {
      el.textContent = (custom !== undefined && custom !== "") ? custom : (el.dataset.cmsDefaultText || el.textContent);
    }
    if (el.tagName === "A") {
      const customHref = linkOv[key];
      if (customHref) el.setAttribute("href", safeUrl(customHref));
      else if (el.dataset.cmsDefaultHref !== undefined && el.id !== "driveExercisesLink" && el.id !== "driveMotivationLink") {
        el.setAttribute("href", el.dataset.cmsDefaultHref);
      }
    }
  });

  document.querySelectorAll("[data-cms-placeholder-key]").forEach((inp) => {
    const phKey = inp.dataset.cmsPlaceholderKey;
    const customPh = overrides[phKey];
    if (phKey === "ph:globalSearchInput" && cms.searchPlaceholder && !customPh) {
      inp.placeholder = cms.searchPlaceholder;
    } else {
      inp.placeholder = (customPh !== undefined && customPh !== "") ? customPh : (inp.dataset.cmsDefaultPlaceholder || "");
    }
  });

  document.querySelectorAll("[data-cms-select-key]").forEach((sel) => {
    Array.from(sel.options).forEach((opt) => {
      const optKey = `opt:${sel.id}:${opt.value}`;
      const custom = overrides[optKey];
      opt.textContent = (custom !== undefined && custom !== "") ? custom : (opt.dataset.cmsDefaultText || opt.textContent);
    });
  });

  document.querySelectorAll("[data-cms-panel-key]").forEach((panel) => {
    const st = pStyles[panel.dataset.cmsPanelKey] || {};
    if (st.hidden === true) panel.classList.add("cms-panel-hidden");
    panel.style.background = safeColor(st.bg);
    panel.style.borderColor = safeColor(st.border);
  });

  // 11. הסתרה/הצגה של פאנלים מותאמים (באנרים וכרטיסים קבועים)
  const blockMap = [
    ["banner-today", document.querySelector("#view-today .calm-banner")],
    ["banner-guides", document.querySelector("#view-guides .calm-banner")],
    ["banner-fitness", document.querySelector("#view-fitness .calm-banner")],
    ["banner-nutrition", document.querySelector("#view-nutrition .calm-banner")],
    ["banner-home", document.querySelector("#view-home .calm-banner")],
    ["banner-journal", document.querySelector("#view-journal .calm-banner")],
    ["card-calc", document.querySelector("#view-nutrition > .grid-2 > .card:nth-child(1)")],
    ["card-principles", document.querySelector("#view-nutrition > .grid-2 > .card:nth-child(2)")],
    ["card-journal-form", $("journalForm")?.closest(".card")],
    ["card-pain-form", $("painForm")?.closest(".card")]
  ];
  const hiddenSet = new Set(cms.hiddenBlocks || []);
  blockMap.forEach(([key, el]) => {
    if (!el) return;
    el.dataset.cmsBlock = key;
    if (hiddenSet.has(key)) el.classList.add("cms-panel-hidden");
    else if (!pStyles[el.dataset.cmsPanelKey]?.hidden) el.classList.remove("cms-panel-hidden");
  });

  // 12. קוד HTML ו-JS חי שנשמר ב-Firebase + עפרונות עריכה
  applyCmsCustomCode(false);
  if (state.editMode) { mountLiveEditPencils(); mountDirectTargets(); }
}

function openBannerTextEditor(key) {
  const cms = ensureCms();
  const cur = cms.bannersText?.[key] || {};
  const banner = $(`view-${key}`)?.querySelector(".calm-banner");
  const sample = (selector) => banner?.querySelector(selector)?.textContent?.trim() || "";
  openEditorModal({
    title: `✏️ עריכת טקסט באנר (${cms.tabs?.[key]?.label || key})`,
    fields: [
      { name: "eyebrow", label: "שורת על קטנה (בהיום שלי: ריק = תאריך אוטומטי)", value: cur.eyebrow || "", placeholder: sample(".calm-banner-eyebrow") },
      { name: "title", label: "כותרת ראשית (בהיום שלי: ריק = ברכה אוטומטית)", value: cur.title || "", placeholder: sample("h2") },
      { name: "desc", label: "תיאור / מוטו (בהיום שלי: ריק = מוטו האתר)", type: "textarea", rows: 3, value: cur.desc || "", placeholder: sample("p") }
    ],
    onSave: (v) => {
      ensureCms().bannersText[key] = {
        eyebrow: v.eyebrow.trim(),
        title: v.title.trim(),
        desc: v.desc.trim()
      };
      saveData("✅ טקסט הבאנר עודכן");
      renderMetaAndBanners();
    }
  });
}

// =========================================================================
// TAB 1: TODAY
// =========================================================================
function renderToday() {
  const phases = state.data.dailyPhases || [];
  let total = 0, done = 0;
  phases.forEach((p) => (p.items || []).forEach((it) => { total++; if (it.done) done++; }));
  const pct = total ? Math.round((done / total) * 100) : 0;

  $("todayProgressPct").textContent = `${pct}%`;
  $("todayProgressSub").textContent = `${done} מתוך ${total} הושלמו היום`;
  $("todayProgressFill").style.width = `${pct}%`;

  renderWaterWidget();

  const grid = $("dailyPhasesGrid");
  grid.innerHTML = phases.map((phase, pIdx) => `
    <article class="card editable-card" data-phase-id="${escapeHtml(phase.id)}">
      <div class="card-head">
        <div>
          <div class="card-title-row">
            <span style="font-size:1.25rem;">${escapeHtml(phase.icon || "🌿")}</span>
            <h3 class="card-title">${escapeHtml(phase.title)}</h3>
          </div>
          ${phase.subtitle ? `<p class="card-subtitle">${escapeHtml(phase.subtitle)}</p>` : ""}
        </div>
        <div class="edit-controls">
          <button type="button" class="btn btn-xs" data-add-daily-item="${escapeHtml(phase.id)}" title="הוסף הרגל">➕</button>
          <button type="button" class="btn btn-xs" data-edit-phase="${escapeHtml(phase.id)}" title="ערוך שלב">✏️</button>
          <button type="button" class="btn btn-xs" data-move-phase="${pIdx}:-1" title="הזז למעלה">↑</button>
          <button type="button" class="btn btn-xs" data-move-phase="${pIdx}:1" title="הזז למטה">↓</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-phase="${escapeHtml(phase.id)}" title="מחק שלב">🗑️</button>
        </div>
      </div>

      <div class="check-list">
        ${(phase.items || []).map((it, iIdx) => `
          <div class="check-row ${it.done ? "is-done" : ""}">
            <input type="checkbox" data-toggle-daily="${escapeHtml(phase.id)}::${escapeHtml(it.id)}" ${it.done ? "checked" : ""}>
            <div class="check-text">
              ${escapeHtml(it.text)}
              ${it.tag ? `<span class="tag-pill" style="margin-right:6px;">${escapeHtml(it.tag)}</span>` : ""}
            </div>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-move-daily="${escapeHtml(phase.id)}::${iIdx}:-1" title="הזז למעלה">↑</button>
              <button type="button" class="btn btn-xs" data-move-daily="${escapeHtml(phase.id)}::${iIdx}:1" title="הזז למטה">↓</button>
              <button type="button" class="btn btn-xs" data-edit-daily="${escapeHtml(phase.id)}::${escapeHtml(it.id)}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-del-daily="${escapeHtml(phase.id)}::${escapeHtml(it.id)}">✕</button>
            </div>
          </div>
        `).join("")}
      </div>
    </article>
  `).join("");

  grid.querySelectorAll("[data-toggle-daily]").forEach((cb) => {
    cb.onchange = () => {
      const [pid, iid] = cb.dataset.toggleDaily.split("::");
      const ph = state.data.dailyPhases.find((p) => p.id === pid);
      const it = ph?.items.find((x) => x.id === iid);
      if (it) { it.done = cb.checked; saveData("", { allowGuestLocal: true }); renderToday(); }
    };
  });

  grid.querySelectorAll("[data-add-daily-item]").forEach((btn) => {
    btn.onclick = () => {
      const ph = state.data.dailyPhases.find((p) => p.id === btn.dataset.addDailyItem);
      if (!ph) return;
      openEditorModal({
        title: `➕ הוספת הרגל ל-${ph.title}`,
        fields: [
          { name: "text", label: "תיאור ההרגל / הפעולה", type: "textarea", rows: 2, required: true },
          { name: "tag", label: "תגית קצרה", placeholder: "אופציונלי" }
        ],
        onSave: (vals) => {
          ph.items.push({ id: uid("d"), text: vals.text.trim(), tag: vals.tag.trim(), done: false });
          saveData("✅ הרגל נוסף");
          renderToday();
        }
      });
    };
  });

  grid.querySelectorAll("[data-edit-daily]").forEach((btn) => {
    btn.onclick = () => {
      const [pid, iid] = btn.dataset.editDaily.split("::");
      const ph = state.data.dailyPhases.find((p) => p.id === pid);
      const it = ph?.items.find((x) => x.id === iid);
      if (!it) return;
      openEditorModal({
        title: "✏️ עריכת הרגל יומי",
        fields: [
          { name: "text", label: "תיאור ההרגל", type: "textarea", rows: 2, value: it.text, required: true },
          { name: "tag", label: "תגית", value: it.tag || "" }
        ],
        onSave: (vals) => { it.text = vals.text.trim(); it.tag = vals.tag.trim(); saveData("✅ ההרגל עודכן"); renderToday(); }
      });
    };
  });

  grid.querySelectorAll("[data-move-daily]").forEach((btn) => {
    btn.onclick = () => requireAuthForEdit(() => {
      const [pid, rest] = btn.dataset.moveDaily.split("::");
      const [idxStr, dirStr] = rest.split(":");
      const ph = state.data.dailyPhases.find((p) => p.id === pid);
      const i = Number(idxStr), t = i + Number(dirStr);
      if (!ph || t < 0 || t >= ph.items.length) return;
      [ph.items[i], ph.items[t]] = [ph.items[t], ph.items[i]];
      saveData();
      renderToday();
    });
  });

  grid.querySelectorAll("[data-del-daily]").forEach((btn) => {
    btn.onclick = () => requireAuthForEdit(() => {
      const [pid, iid] = btn.dataset.delDaily.split("::");
      const ph = state.data.dailyPhases.find((p) => p.id === pid);
      const idx = ph ? ph.items.findIndex((x) => x.id === iid) : -1;
      if (idx === -1) return;
      const [removed] = ph.items.splice(idx, 1);
      moveToTrash("dailyItem", removed.text, removed, pid);
      saveData("🗑️ הועבר לסל המחזור");
      renderToday();
    });
  });

  grid.querySelectorAll("[data-edit-phase]").forEach((btn) => {
    btn.onclick = () => {
      const ph = state.data.dailyPhases.find((p) => p.id === btn.dataset.editPhase);
      if (!ph) return;
      openEditorModal({
        title: "✏️ עריכת שלב יומי",
        fields: [
          { name: "icon", label: "אייקון", value: ph.icon || "🌿" },
          { name: "title", label: "כותרת השלב", value: ph.title, required: true },
          { name: "subtitle", label: "תיאור קצר", value: ph.subtitle || "" }
        ],
        onSave: (vals) => {
          ph.icon = vals.icon.trim() || "🌿";
          ph.title = vals.title.trim();
          ph.subtitle = vals.subtitle.trim();
          saveData("✅ השלב עודכן");
          renderToday();
        }
      });
    };
  });

  grid.querySelectorAll("[data-move-phase]").forEach((btn) => {
    btn.onclick = () => requireAuthForEdit(() => {
      const [idxStr, dirStr] = btn.dataset.movePhase.split(":");
      const i = Number(idxStr), t = i + Number(dirStr);
      if (t < 0 || t >= state.data.dailyPhases.length) return;
      [state.data.dailyPhases[i], state.data.dailyPhases[t]] = [state.data.dailyPhases[t], state.data.dailyPhases[i]];
      saveData();
      renderToday();
    });
  });

  grid.querySelectorAll("[data-del-phase]").forEach((btn) => {
    btn.onclick = () => requireAuthForEdit(() => {
      const idx = state.data.dailyPhases.findIndex((p) => p.id === btn.dataset.delPhase);
      if (idx === -1) return;
      const [removed] = state.data.dailyPhases.splice(idx, 1);
      moveToTrash("dailyPhase", `שלב יומי: ${removed.title}`, removed);
      saveData("🗑️ השלב הועבר לסל המחזור");
      renderToday();
    });
  });
}

function renderWaterWidget() {
  const goal = Number(state.data.meta.waterGoalCups || 10);
  const ml = Number(state.data.meta.cupMl || 250);
  const cups = state.ui.waterCups || 0;
  const liters = ((cups * ml) / 1000).toFixed(2).replace(/\.00$/, "");
  const goalLiters = ((goal * ml) / 1000).toFixed(1).replace(/\.0$/, "");
  $("waterSummaryText").textContent = `${liters} / ${goalLiters} ליטר (${cups} כוסות)`;

  const wrap = $("waterCupsWrap");
  wrap.innerHTML = Array.from({ length: goal }, (_, i) => `
    <button type="button" class="cup-btn ${i < cups ? "filled" : ""}" data-cup-idx="${i + 1}" title="סמן ${i + 1} כוסות">💧</button>
  `).join("");
  wrap.querySelectorAll("[data-cup-idx]").forEach((btn) => {
    btn.onclick = () => {
      const n = Number(btn.dataset.cupIdx);
      state.ui.waterCups = state.ui.waterCups === n ? n - 1 : n;
      state.ui.waterDate = todayIso();
      saveWaterChange();
      renderWaterWidget();
    };
  });
}

function stopBreathing() {
  state.breathRunning = false;
  clearTimeout(state.breathTimerId);
  const orb = $("breathOrb");
  if (orb) {
    orb.style.transition = "transform 0.35s ease, box-shadow 0.35s ease";
    orb.className = "breath-orb";
    orb.textContent = getCmsTextValue("id:breathOrb", orb.dataset.cmsDefaultText || "רוגע");
  }
  if ($("breathToggleBtn")) $("breathToggleBtn").textContent = getCmsTextValue("id:breathToggleBtn", $("breathToggleBtn").dataset.cmsDefaultText || "▶️ התחל נשימה");
  if ($("breathInstruction")) $("breathInstruction").textContent = getCmsTextValue("id:breathInstruction", $("breathInstruction").dataset.cmsDefaultText || "לחץ להתחלת נשימה מודעת");
}

function startBreathing() {
  state.breathRunning = true;
  state.breathCycles = 0;
  $("breathToggleBtn").textContent = "⏹️ עצור נשימה";
  const parts = ($("breathModeSelect").value || "4-4-6").split("-").map(Number);
  const phases = [
    { name: "שאיפה איטית מהאף", cls: "inhale", sec: parts[0] },
    ...(parts[1] > 0 ? [{ name: "עצירה רגועה", cls: "hold", sec: parts[1] }] : []),
    { name: "נשיפה רכה וארוכה", cls: "exhale", sec: parts[2] }
  ];

  // איפוס לנקודת פתיחה מכווצת לפני תחילת השאיפה הראשונה
  const initOrb = $("breathOrb");
  if (initOrb) {
    initOrb.style.transition = "none";
    initOrb.className = "breath-orb exhale";
  }

  let pIdx = 0;
  const runStep = () => {
    if (!state.breathRunning) return;
    const step = phases[pIdx];
    const orb = $("breathOrb");
    $("breathInstruction").textContent = step.name;
    let rem = step.sec;
    orb.textContent = String(rem);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!state.breathRunning) return;
        if (step.cls === "hold") {
          orb.style.transition = "box-shadow 0.4s ease";
        } else {
          orb.style.transition = `transform ${step.sec}s cubic-bezier(0.37, 0, 0.63, 1), box-shadow ${step.sec}s ease-in-out`;
        }
        orb.className = `breath-orb ${step.cls}`;
      });
    });

    const tick = () => {
      if (!state.breathRunning) return;
      rem--;
      if (rem > 0) {
        orb.textContent = String(rem);
        state.breathTimerId = setTimeout(tick, 1000);
      } else {
        pIdx = (pIdx + 1) % phases.length;
        if (pIdx === 0) {
          state.breathCycles++;
          $("breathCyclesText").textContent = `הושלמו ${state.breathCycles} מחזורי נשימה רגועים`;
        }
        runStep();
      }
    };
    state.breathTimerId = setTimeout(tick, 1000);
  };
  runStep();
}

function updateTimerDisplay() {
  const m = String(Math.floor(state.timerSeconds / 60)).padStart(2, "0");
  const s = String(state.timerSeconds % 60).padStart(2, "0");
  $("focusTimerDisplay").textContent = `${m}:${s}`;
  $("timerStartBtn").textContent = state.timerRunning ? "⏸️" : "▶️";
}

function toggleFocusTimer() {
  if (state.timerRunning) {
    state.timerRunning = false;
    clearInterval(state.timerIntervalId);
    updateTimerDisplay();
    return;
  }
  if (state.timerSeconds <= 0) state.timerSeconds = state.timerInitial;
  state.timerRunning = true;
  updateTimerDisplay();
  state.timerIntervalId = setInterval(() => {
    state.timerSeconds--;
    if (state.timerSeconds <= 0) {
      state.timerSeconds = 0;
      state.timerRunning = false;
      clearInterval(state.timerIntervalId);
      playSoftChime();
      navigator.vibrate?.([120, 60, 120]);
      showToast(`🔔 הטיימר הסתיים: ${$("timerLabelTag").textContent}`);
    }
    updateTimerDisplay();
  }, 1000);
}

function stopRestTimer() {
  clearInterval(state.restIntervalId);
  state.restIntervalId = null;
  state.restLeftSec = 0;
  if ($("restTimerDock")) $("restTimerDock").hidden = true;
}

function startRestTimer(seconds, exName = "") {
  clearInterval(state.restIntervalId);
  state.restLeftSec = Math.max(5, Number(seconds) || 60);
  const dock = $("restTimerDock");
  if (!dock) return;
  dock.hidden = false;
  $("restTimerExName").textContent = exName || "מנוחה בין סטים";

  const paint = () => {
    const m = String(Math.floor(state.restLeftSec / 60)).padStart(2, "0");
    const s = String(state.restLeftSec % 60).padStart(2, "0");
    $("restTimerVal").textContent = `${m}:${s}`;
  };
  paint();

  state.restIntervalId = setInterval(() => {
    state.restLeftSec--;
    if (state.restLeftSec <= 0) {
      stopRestTimer();
      playSoftChime();
      navigator.vibrate?.([120, 60, 120]);
      showToast(`⏱️ המנוחה הסתיימה — אפשר לצאת לסט הבא!`);
    } else {
      paint();
    }
  }, 1000);
}

function stopAllInlineVideos() {
  document.querySelectorAll(".inline-video-box.is-playing").forEach((box) => {
    if (typeof box._resetInline === "function") box._resetInline();
    else box.querySelectorAll("video").forEach((v) => v.pause());
  });
}

// =========================================================================
// TAB 2: GUIDES
// =========================================================================

// ---- Shared Inline Video Player Helpers (Fitness, Guides, 3D Lab & more) ----
function buildInlineVideoCardHtml(rawUrl, title = "סרטון הדרכה") {
  const parsed = parsePlayableVideoUrl(rawUrl);
  if (!parsed) return "";
  const safeTitle = escapeHtml(title || "סרטון הדרכה");
  if (parsed.kind === "youtube") {
    return `<div class="inline-video-box" data-inline-yt="${escapeHtml(parsed.ytId)}" data-inline-title="${safeTitle}" data-inline-url="${escapeHtml(safeUrl(parsed.rawUrl || rawUrl))}">
              <img class="inline-video-thumb" src="https://i.ytimg.com/vi/${escapeHtml(parsed.ytId)}/hqdefault.jpg" alt="${safeTitle}" loading="lazy">
              <button type="button" class="inline-video-play-btn" data-inline-play aria-label="הפעל סרטון ${safeTitle}">
                <span class="inline-play-circle">▶</span>
                <span class="inline-play-label">לחץ להפעלת הסרטון כאן</span>
              </button>
            </div>`;
  }
  return `<div class="inline-video-box is-playing">
            <video src="${escapeHtml(parsed.directUrl)}" controls playsinline preload="metadata"></video>
          </div>`;
}

function bindInlineVideoBoxes(root = document) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll(".inline-video-box[data-inline-yt]").forEach((box) => {
    if (box._boundInlineVideo) return;
    box._boundInlineVideo = true;
    const ytId = box.dataset.inlineYt;
    const title = box.dataset.inlineTitle || "סרטון הדרכה";
    const rawUrl = box.dataset.inlineUrl || `https://youtu.be/${ytId}`;
    const resetBox = () => {
      box.classList.remove("is-playing");
      box.innerHTML = `
        <img class="inline-video-thumb" src="https://i.ytimg.com/vi/${escapeHtml(ytId)}/hqdefault.jpg" alt="${escapeHtml(title)}" loading="lazy">
        <button type="button" class="inline-video-play-btn" data-inline-play aria-label="הפעל סרטון ${escapeHtml(title)}">
          <span class="inline-play-circle">▶</span>
          <span class="inline-play-label">לחץ להפעלת הסרטון כאן</span>
        </button>
      `;
      attachPlay();
    };
    box._resetInline = resetBox;

    const attachPlay = () => {
      const btn = box.querySelector("[data-inline-play]");
      if (!btn) return;
      btn.onclick = () => {
        stopAllInlineVideos();
        let mode = "adfree";
        const renderPlaying = () => {
          const domain = mode === "standard" ? "https://www.youtube.com" : "https://www.youtube-nocookie.com";
          const embedHtml = `<iframe src="${domain}/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0&iv_load_policy=3&cc_load_policy=0&fs=1&playsinline=1" title="${escapeHtml(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
          box.classList.add("is-playing");
          box.innerHTML = `
            <div class="inline-video-stage" data-vid-stage>
              ${mode === "adfree" ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9be5cd;font-size:0.84rem;font-weight:700;">🛡️ טוען זרם וידאו נקי ללא פרסומות...</div>` : embedHtml}
            </div>
            <div class="inline-video-toolbar">
              <button type="button" class="btn btn-xs btn-danger" data-inline-stop>✕ סגור נגן</button>
              <div style="display:flex;gap:6px;align-items:center;">
                <span style="font-size:0.72rem;color:var(--text-muted);" data-inline-status>${mode === "adfree" ? "🛡️ נקי" : "🎬 No-Cookie"}</span>
                <button type="button" class="btn btn-xs btn-soft" data-inline-mirror>🔄 החלף שרת</button>
                <button type="button" class="btn btn-xs" data-inline-expand>⛶ פתח מוגדל</button>
              </div>
            </div>
          `;
          box.querySelector("[data-inline-stop]").onclick = resetBox;
          box.querySelector("[data-inline-mirror]").onclick = () => {
            mode = mode === "adfree" ? "nocookie" : (mode === "nocookie" ? "standard" : "adfree");
            renderPlaying();
          };
          box.querySelector("[data-inline-expand]").onclick = () => {
            const cardLink = box.closest(".exercise-row, .guide-video-item")?.querySelector("a.link-chip");
            if (cardLink) { cardLink.click(); return; }
            const tmp = document.createElement("a");
            tmp.href = rawUrl;
            tmp.textContent = title;
            document.body.appendChild(tmp);
            tmp.click();
            tmp.remove();
          };
          if (mode === "adfree") {
            const stage = box.querySelector("[data-vid-stage]");
            const stLbl = box.querySelector("[data-inline-status]");
            fetchAdFreeYoutubeStream(ytId).then((stream) => {
              if (!document.body.contains(stage) || mode !== "adfree") return;
              if (stream?.streamUrl) {
                stage.innerHTML = `<video src="${escapeHtml(stream.streamUrl)}" poster="${escapeHtml(stream.poster)}" controls autoplay playsinline></video>`;
                const vEl = stage.querySelector("video");
                if (vEl) vEl.onerror = () => { stage.innerHTML = embedHtml; if (stLbl) stLbl.textContent = "🛡️ No-Cookie"; };
                if (stLbl) stLbl.textContent = "🛡️ ללא פרסומות ✓";
              } else {
                stage.innerHTML = embedHtml;
                if (stLbl) stLbl.textContent = "🛡️ No-Cookie";
              }
            });
          }
        };
        renderPlaying();
      };
    };
    attachPlay();
  });
}
window.buildInlineVideoCardHtml = buildInlineVideoCardHtml;
window.bindInlineVideoBoxes = bindInlineVideoBoxes;

const GUIDE_TO_LAB3D = {
  "g-dental": { id: "dental-bass", label: "🧊 הדמיית 3D: צחצוח ב-45° וטיימר" },
  "g-posture": { id: "ergo-posture", label: "🧊 הדמיית 3D: יציבה וארגונומיה" },
  "g-eyes": { id: "eye-relax", label: "🧊 הדמיית 3D: עיניים ו-20-20-20" },
  "g-breath-voice": { id: "breath-sleep", label: "🧊 הדמיית 3D: נשימה סרעפתית" },
  "g-sleep": { id: "breath-sleep", label: "🧊 הדמיית 3D: מחזורי שינה" }
};

function renderGuides() {
  const all = state.data.guides || [];
  const cats = ["הכל", ...new Set(all.map((g) => g.category).filter(Boolean))];
  if (!cats.includes(state.activeGuideCat)) state.activeGuideCat = "הכל";

  const pills = $("guideFilterPills");
  pills.innerHTML = cats.map((c) => `
    <button type="button" class="filter-pill ${c === state.activeGuideCat ? "active" : ""}" data-gcat="${escapeHtml(c)}">${escapeHtml(getCmsTextValue(`filter:guide:${c}`, c))}</button>
  `).join("");
  pills.querySelectorAll("[data-gcat]").forEach((b) => {
    b.onclick = () => {
      state.activeGuideCat = b.dataset.gcat;
      state.ui.activeGuideCat = state.activeGuideCat;
      saveUi();
      renderGuides();
    };
  });
  centerActivePillHorizontally(pills);

  const filtered = all
    .filter((g) => state.activeGuideCat === "הכל" || g.category === state.activeGuideCat)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const grid = $("guidesGrid");
  grid.innerHTML = filtered.map((g) => `
    <article class="card editable-card ${g.pinned ? "pinned" : ""}">
      <div class="card-head">
        <div>
          <div class="card-title-row">
            <span style="font-size:1.25rem;">${escapeHtml(g.icon || "🌿")}</span>
            <h3 class="card-title">${escapeHtml(g.title)}</h3>
            ${g.pinned ? `<span class="tag-pill warm">📌 מוצמד</span>` : ""}
            <span class="tag-pill">${escapeHtml(g.category || "כללי")}</span>
          </div>
          ${g.summary ? `<p class="card-subtitle">${escapeHtml(g.summary)}</p>` : ""}
        </div>
        <div class="edit-controls">
          <button type="button" class="btn btn-xs" data-move-guide="${escapeHtml(g.id)}:-1" title="הזז למעלה">↑</button>
          <button type="button" class="btn btn-xs" data-move-guide="${escapeHtml(g.id)}:1" title="הזז למטה">↓</button>
          <button type="button" class="btn btn-xs" data-pin-guide="${escapeHtml(g.id)}" title="נעץ">📌</button>
          <button type="button" class="btn btn-xs" data-edit-guide="${escapeHtml(g.id)}" title="ערוך">✏️</button>
          <button type="button" class="btn btn-xs" data-dup-guide="${escapeHtml(g.id)}" title="שכפל">📑</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-guide="${escapeHtml(g.id)}" title="מחק">🗑️</button>
        </div>
      </div>

      <ul class="guide-points">
        ${(g.points || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
      </ul>

      ${(() => {
        const allLinks = g.links || [];
        const videoLinks = allLinks.filter((l) => Boolean(parsePlayableVideoUrl(l.url)));
        const otherLinks = allLinks.filter((l) => !parsePlayableVideoUrl(l.url));
        const labEntry = GUIDE_TO_LAB3D[g.id];
        const vidHtml = videoLinks.length ? `
          <div class="guide-inline-videos">
            ${videoLinks.map((l) => `
              <div class="guide-video-item">
                <div class="guide-video-label">
                  <span>🎬 ${escapeHtml(l.label || "סרטון הדרכה")}</span>
                  <a class="link-chip" href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer" style="padding:2px 8px;font-size:0.72rem;">⛶ מוגדל</a>
                </div>
                ${buildInlineVideoCardHtml(l.url, l.label || g.title)}
              </div>
            `).join("")}
          </div>` : "";
        const chipHtml = (otherLinks.length || labEntry) ? `
          <div class="links-row">
            ${labEntry ? `<button type="button" class="lab3d-launch-chip" data-open-lab3d="${escapeHtml(labEntry.id)}">${escapeHtml(labEntry.label)}</button>` : ""}
            ${otherLinks.map((l) => `<a class="link-chip" href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">🔗 ${escapeHtml(l.label || l.url)}</a>`).join("")}
          </div>` : "";
        return vidHtml + chipHtml;
      })()}

      ${g.note ? `<div class="guide-note">💡 ${escapeHtml(g.note)}</div>` : ""}
    </article>
  `).join("");

  bindInlineVideoBoxes(grid);
  grid.querySelectorAll("[data-open-lab3d]").forEach((b) => { b.onclick = () => window.openLab3DModel?.(b.dataset.openLab3d, b); });

  grid.querySelectorAll("[data-move-guide]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [gid, dirStr] = b.dataset.moveGuide.split(":");
      const i = state.data.guides.findIndex((x) => x.id === gid);
      const t = i + Number(dirStr);
      if (i === -1 || t < 0 || t >= state.data.guides.length) return;
      [state.data.guides[i], state.data.guides[t]] = [state.data.guides[t], state.data.guides[i]];
      saveData(); renderGuides();
    });
  });
  grid.querySelectorAll("[data-pin-guide]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const g = state.data.guides.find((x) => x.id === b.dataset.pinGuide);
      if (g) { g.pinned = !g.pinned; saveData(g.pinned ? "📌 הוצמד לראש" : "הוסרה נעיצה"); renderGuides(); }
    });
  });
  grid.querySelectorAll("[data-dup-guide]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const g = state.data.guides.find((x) => x.id === b.dataset.dupGuide);
      if (g) {
        const copy = deepClone(g); copy.id = uid("g"); copy.title += " (עותק)"; copy.pinned = false;
        state.data.guides.unshift(copy);
        saveData("📑 הכרטיס שוכפל"); renderGuides();
      }
    });
  });
  grid.querySelectorAll("[data-del-guide]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = state.data.guides.findIndex((x) => x.id === b.dataset.delGuide);
      if (idx === -1) return;
      const [rem] = state.data.guides.splice(idx, 1);
      moveToTrash("guide", `מדריך: ${rem.title}`, rem);
      saveData("🗑️ הועבר לסל המחזור"); renderGuides();
    });
  });
  grid.querySelectorAll("[data-edit-guide]").forEach((b) => {
    b.onclick = () => {
      const g = state.data.guides.find((x) => x.id === b.dataset.editGuide);
      if (g) openGuideEditor(g);
    };
  });
  refreshAllHorizontalScrollers();
}

function openGuideEditor(existing = null) {
  const linksStr = (existing?.links || []).map((l) => `${l.label} | ${l.url}`).join("\n");
  openEditorModal({
    title: existing ? "✏️ עריכת כרטיס מדריך" : "➕ כרטיס מדריך חדש",
    fields: [
      { name: "icon", label: "אייקון", value: existing?.icon || "🌿" },
      { name: "title", label: "כותרת", value: existing?.title || "", required: true },
      { name: "category", label: "קטגוריה", value: existing?.category || "הרגלים כלליים", required: true },
      { name: "summary", label: "תקציר קצר", value: existing?.summary || "" },
      { name: "points", label: "נקודות וצעדים (כל סעיף בשורה נפרדת)", type: "textarea", rows: 6, value: (existing?.points || []).join("\n"), required: true },
      { name: "links", label: "קישורים (שורה לכל קישור: כותרת | https://...)", type: "textarea", rows: 2, dir: "ltr", value: linksStr },
      { name: "note", label: "הערה אישית / טיפ", value: existing?.note || "" }
    ],
    onSave: (v) => {
      const pts = v.points.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const lnks = v.links.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((line) => {
        const parts = line.split("|");
        return parts.length >= 2 ? { label: parts[0].trim(), url: parts.slice(1).join("|").trim() } : { label: "קישור", url: line };
      });
      if (existing) {
        Object.assign(existing, { icon: v.icon.trim() || "🌿", title: v.title.trim(), category: v.category.trim(), summary: v.summary.trim(), points: pts, links: lnks, note: v.note.trim() });
      } else {
        state.data.guides.unshift({ id: uid("g"), icon: v.icon.trim() || "🌿", title: v.title.trim(), category: v.category.trim(), summary: v.summary.trim(), points: pts, links: lnks, note: v.note.trim(), pinned: false });
      }
      saveData("✅ המדריך נשמר");
      renderGuides();
    }
  });
}

// =========================================================================
// TAB 3: FITNESS & LONGEVITY WORKOUTS
// =========================================================================
function renderFitness() {
  const workouts = state.data.workouts || [];
  if (!workouts.length) {
    $("workoutSelectorPills").innerHTML = "";
    $("activeWorkoutContainer").innerHTML = `<div class="card"><p>אין עדיין תוכניות אימון. לחץ על "+ תוכנית אימון חדשה".</p></div>`;
    return;
  }
  if (!state.activeWorkoutId || !workouts.some((w) => w.id === state.activeWorkoutId)) {
    state.activeWorkoutId = workouts[0].id;
  }

  const pills = $("workoutSelectorPills");
  pills.innerHTML = workouts.map((w) => `
    <button type="button" class="filter-pill ${w.featured ? "featured-pill" : ""} ${w.id === state.activeWorkoutId ? "active" : ""}" data-wk-id="${escapeHtml(w.id)}">${escapeHtml(w.name)}</button>
  `).join("");
  pills.querySelectorAll("[data-wk-id]").forEach((b) => {
    b.onclick = () => {
      state.activeWorkoutId = b.dataset.wkId;
      state.ui.activeWorkoutId = state.activeWorkoutId;
      saveUi();
      renderFitness();
    };
  });
  centerActivePillHorizontally(pills);

  const wk = workouts.find((w) => w.id === state.activeWorkoutId);
  const doneCount = (wk.exercises || []).filter((e) => e.done).length;
  const host = $("activeWorkoutContainer");

  host.innerHTML = `
    <article class="card editable-card ${wk.featured ? "featured-workout" : ""}">
      <div class="card-head">
        <div>
          <div class="card-title-row">
            <h3 class="card-title">${escapeHtml(wk.name)}</h3>
            ${wk.featured ? `<span class="tag-pill warm">⭐ המומלץ ביותר לעסוקים</span>` : ""}
            <span class="tag-pill">${escapeHtml(wk.tag || "אימון")}</span>
            <span class="tag-pill blue">${doneCount} / ${(wk.exercises || []).length} הושלמו</span>
          </div>
          ${wk.goal ? `<p class="card-subtitle">${escapeHtml(wk.goal)}</p>` : ""}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-soft" id="wkAddExBtn">+ תרגיל</button>
          <button type="button" class="btn btn-xs" id="wkResetChecksBtn">🔄 אפס סימונים</button>
          <div class="edit-controls">
            <button type="button" class="btn btn-xs" id="wkMovePrevBtn" title="הזז ימינה ברשימה">→</button>
            <button type="button" class="btn btn-xs" id="wkMoveNextBtn" title="הזז שמאלה ברשימה">←</button>
            <button type="button" class="btn btn-xs" id="wkDupBtn" title="שכפל תוכנית">📑</button>
            <button type="button" class="btn btn-xs" id="wkEditMetaBtn">✏️ תוכנית</button>
            <button type="button" class="btn btn-xs btn-danger" id="wkDeleteBtn">🗑️</button>
          </div>
        </div>
      </div>

      ${wk.notes ? `<div class="guide-note" style="margin-bottom:14px;">🛡️ ${escapeHtml(wk.notes)}</div>` : ""}

      <div>
        ${(wk.exercises || []).map((ex, exIdx) => {
          const parsedVid = parsePlayableVideoUrl(ex.video);
          const restLabel = ex.rest && ex.rest.trim() !== "-" ? ex.rest : "45–60 ש׳";
          const restSec = parseRestToSeconds(restLabel);
          const openBtnText = parsedVid ? "▶️ פתח סרטון" : "📖 מדריך הדרכה";
          const inlineVideoHtml = parsedVid ? (
            parsedVid.kind === "youtube"
              ? `<div class="inline-video-box" data-inline-yt="${escapeHtml(parsedVid.ytId)}" data-inline-title="${escapeHtml(ex.name)}">
                   <img class="inline-video-thumb" src="https://i.ytimg.com/vi/${escapeHtml(parsedVid.ytId)}/hqdefault.jpg" alt="${escapeHtml(ex.name)}" loading="lazy">
                   <button type="button" class="inline-video-play-btn" data-inline-play aria-label="הפעל סרטון ${escapeHtml(ex.name)}">
                     <span class="inline-play-circle">▶</span>
                     <span class="inline-play-label">לחץ להפעלת הסרטון כאן</span>
                   </button>
                 </div>`
              : `<div class="inline-video-box is-playing">
                   <video src="${escapeHtml(parsedVid.directUrl)}" controls playsinline preload="metadata"></video>
                 </div>`
          ) : "";

          return `
          <div class="exercise-row ${ex.done ? "is-done" : ""}">
            <div class="exercise-main">
              <input type="checkbox" data-ex-done="${escapeHtml(ex.id)}" ${ex.done ? "checked" : ""}>
              <div style="flex:1;min-width:0;">
                <div class="exercise-name">${escapeHtml(ex.name)}</div>
                <div class="exercise-meta">
                  <span class="tag-pill">סטים: ${escapeHtml(ex.sets || "-")}</span>
                  <span class="tag-pill blue">חזרות/זמן: ${escapeHtml(ex.reps || "-")}</span>
                  <button type="button" class="tag-pill warm rest-pill-btn" data-start-rest="${restSec}" data-rest-name="${escapeHtml(ex.name)}" title="לחץ להפעלת טיימר מנוחה (${restSec} שניות)">⏱️ מנוחה: ${escapeHtml(restLabel)}</button>
                  ${ex.video ? `<a class="link-chip" href="${escapeHtml(safeUrl(ex.video))}" target="_blank" rel="noopener noreferrer" style="padding:2px 9px;font-size:0.74rem;">${openBtnText}</a>` : ""}
                </div>
                ${ex.tip ? `<div class="exercise-tip">${escapeHtml(ex.tip)}</div>` : ""}
                ${inlineVideoHtml}
              </div>
            </div>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-ex-move="${exIdx}:-1" title="הזז למעלה">↑</button>
              <button type="button" class="btn btn-xs" data-ex-move="${exIdx}:1" title="הזז למטה">↓</button>
              <button type="button" class="btn btn-xs" data-ex-edit="${escapeHtml(ex.id)}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-ex-del="${escapeHtml(ex.id)}">✕</button>
            </div>
          </div>`;
        }).join("")}
      </div>
    </article>
  `;

  // חיבור תגיות המנוחה להפעלת טיימר המנוחה הצף
  host.querySelectorAll("[data-start-rest]").forEach((btn) => {
    btn.onclick = () => startRestTimer(Number(btn.dataset.startRest), btn.dataset.restName);
  });

  // הפעלת סרטון ישירות בתוך הכרטיס בלחיצה אחת (ועצירת סרטונים אחרים)
  const bindInlineBox = (box) => {
    const ytId = box.dataset.inlineYt;
    const title = box.dataset.inlineTitle || "סרטון הדרכה";
    const resetBox = () => {
      box.classList.remove("is-playing");
      box.innerHTML = `
        <img class="inline-video-thumb" src="https://i.ytimg.com/vi/${escapeHtml(ytId)}/hqdefault.jpg" alt="${escapeHtml(title)}" loading="lazy">
        <button type="button" class="inline-video-play-btn" data-inline-play aria-label="הפעל סרטון ${escapeHtml(title)}">
          <span class="inline-play-circle">▶</span>
          <span class="inline-play-label">לחץ להפעלת הסרטון כאן</span>
        </button>
      `;
      attachPlay();
    };
    box._resetInline = resetBox;

    const attachPlay = () => {
      const btn = box.querySelector("[data-inline-play]");
      if (!btn) return;
      btn.onclick = () => {
        stopAllInlineVideos();
        let mode = "adfree"; // adfree | nocookie | standard
        const renderPlaying = () => {
          const domain = mode === "standard" ? "https://www.youtube.com" : "https://www.youtube-nocookie.com";
          const embedHtml = `<iframe src="${domain}/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0&iv_load_policy=3&cc_load_policy=0&fs=1&playsinline=1" title="${escapeHtml(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
          box.classList.add("is-playing");
          box.innerHTML = `
            <div class="inline-video-stage" data-vid-stage>
              ${mode === "adfree" ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9be5cd;font-size:0.84rem;font-weight:700;">🛡️ טוען זרם וידאו נקי ללא פרסומות...</div>` : embedHtml}
            </div>
            <div class="inline-video-toolbar">
              <button type="button" class="btn btn-xs btn-danger" data-inline-stop>✕ סגור נגן</button>
              <div style="display:flex;gap:6px;align-items:center;">
                <span style="font-size:0.72rem;color:var(--text-muted);" data-inline-status>${mode === "adfree" ? "🛡️ נקי" : "🎬 No-Cookie"}</span>
                <button type="button" class="btn btn-xs btn-soft" data-inline-mirror>🔄 החלף שרת</button>
                <button type="button" class="btn btn-xs" data-inline-expand>⛶ פתח מוגדל</button>
              </div>
            </div>
          `;
          box.querySelector("[data-inline-stop]").onclick = resetBox;
          box.querySelector("[data-inline-mirror]").onclick = () => {
            mode = mode === "adfree" ? "nocookie" : (mode === "nocookie" ? "standard" : "adfree");
            renderPlaying();
          };
          box.querySelector("[data-inline-expand]").onclick = () => {
            const cardLink = box.closest(".exercise-row")?.querySelector("a.link-chip");
            if (cardLink) cardLink.click();
          };
          if (mode === "adfree") {
            const stage = box.querySelector("[data-vid-stage]");
            const stLbl = box.querySelector("[data-inline-status]");
            fetchAdFreeYoutubeStream(ytId).then((stream) => {
              if (!document.body.contains(stage) || mode !== "adfree") return;
              if (stream?.streamUrl) {
                stage.innerHTML = `<video src="${escapeHtml(stream.streamUrl)}" poster="${escapeHtml(stream.poster)}" controls autoplay playsinline></video>`;
                const vEl = stage.querySelector("video");
                if (vEl) vEl.onerror = () => { stage.innerHTML = embedHtml; if (stLbl) stLbl.textContent = "🎬 No-Cookie"; };
                if (stLbl) stLbl.textContent = "🛡️ ללא פרסומות ✓";
              } else {
                stage.innerHTML = embedHtml;
                if (stLbl) stLbl.textContent = "🛡️ No-Cookie";
              }
            });
          }
        };
        renderPlaying();
      };
    };
    attachPlay();
  };
  host.querySelectorAll(".inline-video-box[data-inline-yt]").forEach(bindInlineBox);

  host.querySelectorAll("[data-ex-done]").forEach((cb) => {
    cb.onchange = () => {
      const ex = wk.exercises.find((e) => e.id === cb.dataset.exDone);
      if (ex) { ex.done = cb.checked; saveData("", { allowGuestLocal: true }); renderFitness(); }
    };
  });
  $("wkResetChecksBtn").onclick = () => {
    wk.exercises.forEach((e) => { e.done = false; });
    saveData("🔄 סימוני האימון אופסו", { allowGuestLocal: true });
    renderFitness();
  };
  $("wkAddExBtn").onclick = () => openExerciseEditor(wk, null);
  host.querySelectorAll("[data-ex-move]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [iStr, dStr] = b.dataset.exMove.split(":");
      const i = Number(iStr), t = i + Number(dStr);
      if (t < 0 || t >= wk.exercises.length) return;
      [wk.exercises[i], wk.exercises[t]] = [wk.exercises[t], wk.exercises[i]];
      saveData();
      renderFitness();
    });
  });
  host.querySelectorAll("[data-ex-edit]").forEach((b) => {
    b.onclick = () => {
      const ex = wk.exercises.find((e) => e.id === b.dataset.exEdit);
      if (ex) openExerciseEditor(wk, ex);
    };
  });
  host.querySelectorAll("[data-ex-del]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = wk.exercises.findIndex((e) => e.id === b.dataset.exDel);
      if (idx === -1) return;
      const [rem] = wk.exercises.splice(idx, 1);
      moveToTrash("exercise", `תרגיל: ${rem.name}`, rem, wk.id);
      saveData("🗑️ התרגיל הועבר לסל"); renderFitness();
    });
  });
  const moveWorkout = (dir) => requireAuthForEdit(() => {
    const i = state.data.workouts.findIndex((w) => w.id === wk.id);
    const t = i + dir;
    if (i === -1 || t < 0 || t >= state.data.workouts.length) return;
    [state.data.workouts[i], state.data.workouts[t]] = [state.data.workouts[t], state.data.workouts[i]];
    saveData(); renderFitness();
  });
  $("wkMovePrevBtn").onclick = () => moveWorkout(-1);
  $("wkMoveNextBtn").onclick = () => moveWorkout(1);
  $("wkDupBtn").onclick = () => requireAuthForEdit(() => {
    const copy = deepClone(wk);
    copy.id = uid("w");
    copy.name += " (עותק)";
    copy.featured = false;
    (copy.exercises || []).forEach((e) => { e.id = uid("e"); e.done = false; });
    state.data.workouts.push(copy);
    state.activeWorkoutId = copy.id;
    saveData("📑 תוכנית האימון שוכפלה"); renderFitness();
  });
  $("wkEditMetaBtn").onclick = () => openWorkoutEditor(wk);
  $("wkDeleteBtn").onclick = () => requireAuthForEdit(() => {
    const idx = state.data.workouts.findIndex((w) => w.id === wk.id);
    if (idx === -1) return;
    const [rem] = state.data.workouts.splice(idx, 1);
    moveToTrash("workout", `תוכנית אימון: ${rem.name}`, rem);
    state.activeWorkoutId = state.data.workouts[0]?.id || null;
    saveData("🗑️ התוכנית הועברה לסל"); renderFitness();
  });
  refreshAllHorizontalScrollers();
}

function openWorkoutEditor(existing = null) {
  openEditorModal({
    title: existing ? "✏️ עריכת תוכנית אימון" : "➕ תוכנית אימון חדשה",
    fields: [
      { name: "name", label: "שם התוכנית", value: existing?.name || "", required: true },
      { name: "tag", label: "תגית / תדירות", value: existing?.tag || "" },
      { name: "featured", label: "הדגשה כמומלץ ⭐", type: "select", options: [{ value: "no", label: "רגיל" }, { value: "yes", label: "⭐ מומלץ ומודגש" }], value: existing?.featured ? "yes" : "no" },
      { name: "goal", label: "מטרת התוכנית", value: existing?.goal || "" },
      { name: "notes", label: "דגשי חימום ובטיחות", type: "textarea", rows: 3, value: existing?.notes || "" }
    ],
    onSave: (v) => {
      const featured = v.featured === "yes";
      if (existing) {
        Object.assign(existing, { name: v.name.trim(), tag: v.tag.trim(), featured, goal: v.goal.trim(), notes: v.notes.trim() });
      } else {
        const nw = { id: uid("w"), name: v.name.trim(), tag: v.tag.trim(), featured, goal: v.goal.trim(), notes: v.notes.trim(), exercises: [] };
        state.data.workouts.push(nw);
        state.activeWorkoutId = nw.id;
      }
      saveData("✅ התוכנית נשמרה"); renderFitness();
    }
  });
}

function openExerciseEditor(wk, existing = null) {
  openEditorModal({
    title: existing ? "✏️ עריכת תרגיל" : `➕ תרגיל חדש ל-${wk.name}`,
    fields: [
      { name: "name", label: "שם התרגיל", value: existing?.name || "", required: true },
      { name: "sets", label: "מספר סטים", value: existing?.sets || "3" },
      { name: "reps", label: "חזרות / זמן / משקל", value: existing?.reps || "8–12" },
      { name: "rest", label: "זמן מנוחה", value: existing?.rest || "60 ש׳" },
      { name: "tip", label: "דגשי ביצוע ומשקל אישי", type: "textarea", rows: 2, value: existing?.tip || "" },
      { name: "video", label: "קישור לסרטון הדרכה (אופציונלי)", dir: "ltr", value: existing?.video || "" }
    ],
    onSave: (v) => {
      if (existing) {
        Object.assign(existing, { name: v.name.trim(), sets: v.sets.trim(), reps: v.reps.trim(), rest: v.rest.trim(), tip: v.tip.trim(), video: v.video.trim() });
      } else {
        wk.exercises.push({ id: uid("e"), name: v.name.trim(), sets: v.sets.trim(), reps: v.reps.trim(), rest: v.rest.trim(), tip: v.tip.trim(), video: v.video.trim(), done: false });
      }
      saveData("✅ התרגיל נשמר"); renderFitness();
    }
  });
}

// =========================================================================
// TAB 4: NUTRITION, CALORIE TRACKER & MULTI-PROVIDER AI ENGINE
// =========================================================================
const aiFields = { provider: "aiProviderSelect", gemini: "aiKeyGemini", groq: "aiKeyGroq", openrouter: "aiKeyOpenRouter" };
let aiTestRevision = 0;
let aiFormDirty = false;
let aiFormVersion;
let vaultUnlockRevision = 0;
let aiVaultStatus = {};

function getAiCfg() {
  const c = vaultCtl.getActiveKeys();
  return { ...c, provider: c.provider === "free" ? "auto" : c.provider };
}

function readAiForm() {
  return Object.fromEntries(Object.entries(aiFields).map(([key, id]) => [key, ($(id)?.value || "").trim()]));
}

function setAiTest(text = "", kind = "neutral") {
  const el = $("aiTestResult");
  if (!el) return;
  el.textContent = text;
  el.dataset.state = kind;
  el.hidden = !text;
}

function clearAiTest() {
  ++aiTestRevision;
  if ($("aiTestCfgBtn")) {
    delete $("aiTestCfgBtn").dataset.testing;
    $("aiTestCfgBtn").disabled = vaultCtl.isBusy();
  }
  setAiTest();
}

function updateAiFormStatus() {
  const el = $("aiFormStatus");
  if (!el) return;
  const c = getAiCfg(), draft = readAiForm();
  aiFormDirty = Object.keys(aiFields).some((name) => draft[name] !== c[name]);
  if (!aiFormDirty) aiFormVersion = vaultCtl.getCloudVersion();
  const conflict = aiFormDirty && aiFormVersion !== vaultCtl.getCloudVersion();
  $("aiReloadKeysBtn").hidden = !conflict;
  for (const name of ["gemini", "groq", "openrouter"]) {
    const badge = $(aiFields[name] + "Status");
    const changed = c[name] !== draft[name];
    badge.textContent = aiVaultStatus.loading ? "טוען…" : changed ? "שינוי לא שמור" : c[name] ? "מפתח שמור" : "אין מפתח";
    badge.dataset.state = changed ? "draft" : c[name] ? "saved" : "empty";
  }
  el.textContent = aiVaultStatus.loading ? "טוען מפתחות…"
    : aiVaultStatus.saving ? "שומר מפתחות…"
    : conflict ? "המפתחות בענן השתנו. טען מחדש את הערכים לפני שמירה."
    : aiFormDirty ? "יש שינויים שלא נשמרו. אפשר לבדוק חיבור לפני השמירה."
    : "";
}

function setAiKeysVisible(visible) {
  for (const name of ["gemini", "groq", "openrouter"]) $(aiFields[name]).type = visible ? "text" : "password";
  const btn = $("aiRevealKeysBtn");
  btn.setAttribute("aria-pressed", String(visible));
  btn.textContent = visible ? "הסתר מפתחות" : "הצג מפתחות";
}

function resetAiForm() {
  setAiKeysVisible(false);
  $("aiLegacyRecovery").open = false;
  for (const [name, id] of Object.entries(aiFields)) $(id).value = name === "provider" ? "auto" : "";
  aiFormDirty = false;
  clearAiTest();
}

function populateAiCfgUi() {
  setAiKeysVisible(false);
  const c = getAiCfg();
  aiFormVersion = vaultCtl.getCloudVersion();
  for (const [name, id] of Object.entries(aiFields)) if ($(id)) $(id).value = c[name];
  clearAiTest();
  updateAiFormStatus();
  updateVaultButtonsVisibility();
}

async function runNutritionAi(systemPrompt, userPrompt, options = {}) {
  const epoch = scopeEpoch;
  if (aiVaultStatus.loading) throw new Error("המפתחות עדיין נטענים. נסה שוב בעוד רגע.");
  const result = await requestNutritionAi(getAiCfg(), systemPrompt, userPrompt, { ...options, stillCurrent: () => epoch === scopeEpoch });
  if (result.notes.length && epoch === scopeEpoch) showToast(`⚠️ נעשה שימוש בספק חלופי: ${result.engine}. ${result.notes.join(" ")}`, true);
  return result;
}

function getNutritionTargets() {
  const m = state.data.meta || {};
  const w = Math.max(35, Math.min(220, Number(m.userWeightKg || 75)));
  const h = Math.max(120, Math.min(230, Number(m.userHeightCm || 175)));
  const age = Math.max(14, Math.min(110, Number(m.userAge || 29)));
  const gender = m.userGender === "female" ? "female" : "male";
  const act = m.activityLevel || "strength";
  const goal = m.userGoal || "maintain";

  // Mifflin-St Jeor BMR
  const bmr = Math.round(10 * w + 6.25 * h - 5 * age + (gender === "male" ? 5 : -161));
  const actMult = { sedentary: 1.2, light: 1.375, strength: 1.55, intense: 1.725 }[act] || 1.55;
  const tdee = Math.round(bmr * actMult);

  const goalMult = { cut: 0.82, recomp: 0.90, maintain: 1.0, bulk: 1.12 }[goal] || 1.0;
  const goalLabels = {
    cut: "חיטוב וירידה מתונה במשקל",
    recomp: "חיטוב עדין ושימור שריר",
    maintain: "שמירה על משקל ובריאות",
    bulk: "עלייה נקייה במסת שריר"
  };
  const calories = Math.max(gender === "male" ? 1500 : 1200, Math.round(tdee * goalMult));

  const proteinPerKg = goal === "cut" || goal === "recomp" ? 1.9 : (act === "sedentary" ? 1.3 : 1.75);
  const protein = Math.round(w * proteinPerKg);
  const fat = Math.round((calories * 0.27) / 9);
  const carbs = Math.max(60, Math.round((calories - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((calories / 1000) * 14);
  const waterMin = (w * 0.033).toFixed(1);
  const waterMax = (w * 0.042).toFixed(1);

  return { bmr, tdee, calories, protein, carbs, fat, fiber, waterMin, waterMax, goal, goalLabel: goalLabels[goal] || goalLabels.maintain, w, h, age, gender, dietPrefs: m.dietPrefs || "" };
}

function updateNutritionCalc() {
  const m = state.data.meta;
  m.userWeightKg = Math.max(35, Math.min(220, Number($("calcWeightInput").value || m.userWeightKg || 75)));
  m.userHeightCm = Math.max(120, Math.min(230, Number($("calcHeightInput").value || m.userHeightCm || 175)));
  m.userAge = Math.max(14, Math.min(110, Number($("calcAgeInput").value || m.userAge || 29)));
  m.userGender = $("calcGenderSelect").value || "male";
  m.activityLevel = $("calcActivitySelect").value || "strength";
  m.userGoal = $("calcGoalSelect").value || "maintain";
  m.dietPrefs = ($("calcDietPrefsInput").value || "").trim();

  const t = getNutritionTargets();
  $("calcOutputBox").innerHTML = `
    <strong>🎯 יעד יומי (${escapeHtml(t.goalLabel)}): ${t.calories.toLocaleString("he-IL")} קק״ל</strong>
    <span style="font-size:0.8rem;color:var(--text-muted);">(BMR: ${t.bmr} • TDEE: ${t.tdee})</span><br>
    🥩 <strong>חלבון:</strong> ${t.protein} ג׳ • 🌾 <strong>פחמימות:</strong> ${t.carbs} ג׳ • 🥑 <strong>שומן:</strong> ${t.fat} ג׳ • 🥦 <strong>סיבים:</strong> ${t.fiber} ג׳<br>
    💧 <strong>יעד מים:</strong> ${t.waterMin}–${t.waterMax} ליטר ביום (מפוזר ב-3–4 ארוחות של כ-${Math.round(t.protein / 3.5)} ג׳ חלבון).
  `;
  renderCalorieTracker();
}

function shiftIsoDate(isoStr, deltaDays) {
  const d = new Date(isoStr + "T12:00:00");
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function renderCalorieTracker() {
  const targets = getNutritionTargets();
  const dateStr = state.calorieDate || todayIso();
  if ($("calorieDateInput")) $("calorieDateInput").value = dateStr;

  const logs = (state.data.calorieLogs || []).filter((x) => x.date === dateStr);
  const totals = logs.reduce((acc, it) => ({
    calories: acc.calories + (Number(it.calories) || 0),
    protein: acc.protein + (Number(it.protein) || 0),
    carbs: acc.carbs + (Number(it.carbs) || 0),
    fat: acc.fat + (Number(it.fat) || 0),
    fiber: acc.fiber + (Number(it.fiber) || 0)
  }), { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

  const pct = targets.calories ? Math.round((totals.calories / targets.calories) * 100) : 0;
  const rem = targets.calories - totals.calories;

  $("calSummaryBadge").textContent = `${Math.round(totals.calories).toLocaleString("he-IL")} / ${targets.calories.toLocaleString("he-IL")} קק״ל (${pct}%)`;
  $("calProgressMainLabel").textContent = `נאכלו ${Math.round(totals.calories).toLocaleString("he-IL")} מתוך ${targets.calories.toLocaleString("he-IL")} קק״ל`;
  $("calRemainingLabel").textContent = rem >= 0
    ? `נותרו ${Math.round(rem).toLocaleString("he-IL")} קק״ל ליעד`
    : `חריגה של ${Math.round(Math.abs(rem)).toLocaleString("he-IL")} קק״ל מהיעד`;
  $("calRemainingLabel").style.color = rem < -120 ? "var(--danger)" : "var(--accent)";

  const bar = $("calProgressBar");
  bar.style.width = `${Math.min(100, pct)}%`;
  bar.classList.toggle("over-limit", rem < -120);

  const macroCards = [
    { label: "🥩 חלבון", val: Math.round(totals.protein), target: targets.protein, cls: "macro-fill-protein" },
    { label: "🌾 פחמימה", val: Math.round(totals.carbs), target: targets.carbs, cls: "macro-fill-carbs" },
    { label: "🥑 שומן", val: Math.round(totals.fat), target: targets.fat, cls: "macro-fill-fat" },
    { label: "🥦 סיבים", val: Math.round(totals.fiber), target: targets.fiber, cls: "macro-fill-fiber" }
  ];
  $("macroBarsWrap").innerHTML = macroCards.map((mc) => {
    const p = mc.target ? Math.min(100, Math.round((mc.val / mc.target) * 100)) : 0;
    return `
      <div class="macro-box">
        <div class="macro-box-top"><span>${mc.label}</span><span>${mc.val}/${mc.target}ג׳</span></div>
        <div class="progress-track" style="height:6px;"><div class="progress-fill ${mc.cls}" style="width:${p}%"></div></div>
      </div>
    `;
  }).join("");

  const listEl = $("calorieLogList");
  if (!logs.length) {
    listEl.innerHTML = `<div style="text-align:center;color:var(--text-muted);font-size:0.88rem;padding:12px 0;">עדיין לא תועדו מאכלים לתאריך ${escapeHtml(dateStr)} — כתוב למעלה מה אכלת ולחץ "✨ נתח אוכל עם AI".</div>`;
    return;
  }

  listEl.innerHTML = logs.map((it) => `
    <div class="food-log-row">
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="tag-pill">${escapeHtml(it.meal || "ארוחה")}</span>
          <strong style="font-size:0.94rem;">${escapeHtml(it.name)}</strong>
          ${it.healthScore ? `<span class="tag-pill blue">איכות ${escapeHtml(it.healthScore)}/10</span>` : ""}
        </div>
        <div class="food-log-macros">
          <span class="tag-pill warm">🔥 ${Math.round(it.calories || 0)} קק״ל</span>
          <span class="tag-pill">חלבון ${Math.round(it.protein || 0)}ג׳</span>
          <span class="tag-pill blue">פחמימה ${Math.round(it.carbs || 0)}ג׳</span>
          <span class="tag-pill">שומן ${Math.round(it.fat || 0)}ג׳</span>
          ${it.fiber ? `<span class="tag-pill">סיבים ${Math.round(it.fiber)}ג׳</span>` : ""}
        </div>
        ${it.breakdown ? `<div class="food-log-tip">📊 ${escapeHtml(it.breakdown)}</div>` : ""}
        ${it.tip ? `<div class="food-log-tip" style="color:var(--accent);">💡 ${escapeHtml(it.tip)}</div>` : ""}
      </div>
      <div style="display:flex;gap:5px;flex-shrink:0;">
        <button type="button" class="btn btn-xs" data-edit-cal="${escapeHtml(it.id)}" title="ערוך">✏️</button>
        <button type="button" class="btn btn-xs btn-danger" data-del-cal="${escapeHtml(it.id)}" title="מחק">✕</button>
      </div>
    </div>
  `).join("");

  listEl.querySelectorAll("[data-edit-cal]").forEach((b) => {
    b.onclick = () => {
      const it = (state.data.calorieLogs || []).find((x) => x.id === b.dataset.editCal);
      if (it) openManualFoodEditor(it);
    };
  });
  listEl.querySelectorAll("[data-del-cal]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = (state.data.calorieLogs || []).findIndex((x) => x.id === b.dataset.delCal);
      if (idx === -1) return;
      const [rem] = state.data.calorieLogs.splice(idx, 1);
      moveToTrash("calorieLog", `אוכל: ${rem.name} (${rem.calories} קק״ל)`, rem);
      saveData("🗑️ הוסר מיומן הקלוריות");
      renderCalorieTracker();
    });
  });
}

function openManualFoodEditor(existing = null) {
  if (state.editScope.type === "global") return showToast("רישום ארוחות זמין במרחב האישי בלבד.", true);
  openEditorModal({
    title: existing ? "✏️ עריכת רשומת אוכל" : "✍️ הוספת מאכל ידנית ליומן",
    fields: [
      { name: "meal", label: "ארוחה", type: "select", options: ["בוקר", "צהריים", "ערב", "ביניים"], value: existing?.meal || $("aiFoodMealSelect")?.value || "צהריים" },
      { name: "name", label: "שם המנה / האוכל", value: existing?.name || "", required: true },
      { name: "calories", label: "קלוריות (קק״ל)", type: "number", value: existing?.calories ?? 350, required: true },
      { name: "protein", label: "חלבון (גרם)", type: "number", value: existing?.protein ?? 25 },
      { name: "carbs", label: "פחמימות (גרם)", type: "number", value: existing?.carbs ?? 35 },
      { name: "fat", label: "שומנים (גרם)", type: "number", value: existing?.fat ?? 10 },
      { name: "fiber", label: "סיבים (גרם)", type: "number", value: existing?.fiber ?? 5 },
      { name: "tip", label: "הערה / פירוט (אופציונלי)", value: existing?.tip || "" }
    ],
    onSave: (v) => {
      const rec = {
        date: existing?.date || state.calorieDate || todayIso(),
        meal: v.meal,
        name: v.name.trim(),
        calories: Math.max(0, Number(v.calories) || 0),
        protein: Math.max(0, Number(v.protein) || 0),
        carbs: Math.max(0, Number(v.carbs) || 0),
        fat: Math.max(0, Number(v.fat) || 0),
        fiber: Math.max(0, Number(v.fiber) || 0),
        tip: v.tip.trim()
      };
      state.data.calorieLogs = state.data.calorieLogs || [];
      if (existing) Object.assign(existing, rec);
      else state.data.calorieLogs.unshift({ id: uid("cal"), ...rec });
      saveData("✅ נוסף למעקב הקלוריות");
      renderCalorieTracker();
    }
  });
}

async function analyzeFoodWithAi(customText = null, customMeal = null) {
  const epoch = scopeEpoch;
  if (state.editScope.type === "global") return showToast("כלי מעקב ותזונה זמינים רק במרחב אישי.", true);
  if (!requireAuthForEdit(() => {})) return;
  const text = (customText !== null ? customText : $("aiFoodInput").value).trim();
  const imgB64 = customText !== null ? null : state.pendingFoodImgBase64;
  if (!text && !imgB64) {
    showToast("כתוב מה אכלת או העלה תמונה של המנה", true);
    return;
  }

  const meal = customMeal || $("aiFoodMealSelect")?.value || "צהריים";
  const targets = getNutritionTargets();
  const btn = $("aiFoodAnalyzeBtn");
  const statusEl = $("aiFoodStatus");
  btn.disabled = true;
  statusEl.textContent = imgB64 ? "📸 מנתח את תמונת האוכל ומחשב קלוריות ומאקרו..." : "✨ מחשב קלוריות, מאקרו ופירוט רכיבים עם AI...";

  const sysPrompt = `אתה תזונאי קליני מומחה לישראל. חשב בצורה מדויקת וריאלית קלוריות, חלבון, פחמימות, שומנים וסיבים לפי נתוני USDA ומוצרים ישראליים נפוצים.
החזר JSON תקין בלבד (ללא markdown וללא טקסט מסביב) במבנה:
{"name":"שם תמציתי של הארוחה","calories":450,"protein":32,"carbs":40,"fat":16,"fiber":7,"healthScore":8,"breakdown":"פירוט קצר של כל רכיב והקלוריות שלו","tip":"המלצה קצרה ומעשית בעברית מותאמת למטרה"}`;

  const userPrompt = `מטרת המשתמש: ${targets.goalLabel} (יעד יומי: ${targets.calories} קק״ל, ${targets.protein} ג׳ חלבון).
ארוחה: ${meal}.
תיאור האוכל: ${text || "זהה את כל המרכיבים והכמויות המשוערות מתוך התמונה המצורפת."}`;

  try {
    const { parsed, engine } = await runNutritionAi(sysPrompt, userPrompt, { imageBase64: imgB64, jsonOutput: true,
      validate: (data) => ["calories", "protein", "carbs", "fat", "fiber"].every((k) => Number.isFinite(data[k]) && data[k] >= 0) });
    if (epoch !== scopeEpoch) return;
    state.data.calorieLogs = state.data.calorieLogs || [];
    state.data.calorieLogs.unshift({
      id: uid("cal"),
      date: state.calorieDate || todayIso(),
      meal,
      name: String(parsed.name || text || "ארוחה מצולמת").trim(),
      calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
      protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
      carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
      fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
      fiber: Math.max(0, Math.round(Number(parsed.fiber) || 0)),
      healthScore: Math.max(1, Math.min(10, Math.round(Number(parsed.healthScore) || 8))),
      breakdown: String(parsed.breakdown || "").trim(),
      tip: String(parsed.tip || "").trim()
    });
    if (customText === null) {
      $("aiFoodInput").value = "";
      clearPendingFoodImage();
    }
    statusEl.textContent = `✅ נותח והוסף למעקב (${engine})`;
    saveData(`🔥 נוסף: ${parsed.name || "מנה"} (${Math.round(Number(parsed.calories) || 0)} קק״ל)`);
    renderCalorieTracker();
  } catch (err) {
    if (epoch !== scopeEpoch) return;
    statusEl.textContent = "";
    showToast(`❌ ${err.message}`, true);
  } finally {
    btn.disabled = false;
  }
}
async function analyzeDayWithAi() {
  const epoch = scopeEpoch;
  if (state.editScope.type === "global") return showToast("כלי מעקב ותזונה זמינים רק במרחב אישי.", true);
  const targets = getNutritionTargets();
  const dateStr = state.calorieDate || todayIso();
  const logs = (state.data.calorieLogs || []).filter((x) => x.date === dateStr);
  const totals = logs.reduce((a, it) => ({
    calories: a.calories + (Number(it.calories) || 0),
    protein: a.protein + (Number(it.protein) || 0),
    carbs: a.carbs + (Number(it.carbs) || 0),
    fat: a.fat + (Number(it.fat) || 0)
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });

  const btn = $("aiAnalyzeDayBtn");
  const box = $("aiDayAdviceBox");
  btn.disabled = true;
  box.hidden = false;
  box.textContent = "🧠 מנתח את מה שאכלת היום מול היעדים שלך...";

  const sysPrompt = `אתה תזונאי קליני רגוע ותומך. כתוב בעברית תמציתית וברורה (עד 6 שורות):
1) סיכום קצר של האיזון עד עכשיו.
2) מה בדיוק חסר להשלמת היעד (קלוריות / חלבון / ירקות).
3) 2 הצעות פשוטות ומדויקות לארוחה הבאה שמתאימות להעדפות המשתמש.`;

  const eatenTxt = logs.length ? logs.map((l) => `${l.meal}: ${l.name} (${l.calories} קק״ל, ${l.protein}ג׳ חלבון)`).join(" | ") : "עדיין לא נאכל כלום היום.";
  const userPrompt = `יעד יומי (${targets.goalLabel}): ${targets.calories} קק״ל, חלבון ${targets.protein}ג׳, פחמימה ${targets.carbs}ג׳, שומן ${targets.fat}ג׳.
העדפות: ${targets.dietPrefs || "ללא הגבלה"}.
נאכל עד כה (${dateStr}): ${totals.calories} קק״ל, חלבון ${totals.protein}ג׳, פחמימה ${totals.carbs}ג׳, שומן ${totals.fat}ג׳.
פירוט: ${eatenTxt}`;

  try {
    const { text, engine } = await runNutritionAi(sysPrompt, userPrompt);
    if (epoch !== scopeEpoch) return;
    box.innerHTML = `<strong>🧠 המלצת תזונאי AI (${escapeHtml(engine)}):</strong><div style="white-space:pre-line;margin-top:5px;">${escapeHtml(text)}</div>`;
  } catch (err) {
    if (epoch !== scopeEpoch) return;
    box.textContent = `❌ ${err.message}`;
  } finally {
    btn.disabled = false;
  }
}
async function generateAiMealPlan() {
  const epoch = scopeEpoch;
  if (state.editScope.type === "global") return showToast("כלי מעקב ותזונה זמינים רק במרחב אישי.", true);
  if (!requireAuthForEdit(() => {})) return;
  const targets = getNutritionTargets();
  const focus = ($("aiPlanFocusInput")?.value || "").trim();
  const btn = $("aiPlanGenerateBtn");
  const statusEl = $("aiPlanStatus");
  btn.disabled = true;
  statusEl.textContent = "✨ בונה עבורך תפריט יומי מפורט ומכויל למטרה...";

  const sysPrompt = `אתה תזונאי קליני ישראלי. בנה תפריט יומי מלא, מגוון, טעים ומדויק שמתאים למוצרים זמינים בישראל ומגיע קרוב מאוד ליעד הקלורי וליעד החלבון.
החזר JSON תקין בלבד (ללא markdown) במבנה:
{"title":"כותרת קצרה לתפריט","summary":"משפט קצר למה התפריט מתאים למטרה","totalCalories":2200,"totalProtein":140,"totalCarbs":220,"totalFat":70,"meals":[{"meal":"בוקר","name":"שם המנה","portions":"כמויות מדויקות בגרמים/כפות","calories":500,"protein":35,"carbs":50,"fat":16,"fiber":8}]}`;

  const userPrompt = `מטרה: ${targets.goalLabel}.
יעד יומי מדויק: ${targets.calories} קק״ל | חלבון: ${targets.protein} ג׳ | פחמימות: ${targets.carbs} ג׳ | שומן: ${targets.fat} ג׳ | סיבים: ${targets.fiber} ג׳.
העדפות כלליות: ${targets.dietPrefs || "אוכל ביתי מאוזן ונגיש"}.
דגש מיוחד לתפריט זה: ${focus || "תפריט יום רגיל מאוזן וקל להכנה (4 ארוחות: בוקר, צהריים, ביניים, ערב)"}.`;

  try {
    const { parsed, engine } = await runNutritionAi(sysPrompt, userPrompt, { jsonOutput: true,
      validate: (data) => Array.isArray(data.meals) && data.meals.length > 0 && data.meals.every((m) => m && typeof m.name === "string" && m.name.trim() && Number.isFinite(m.calories) && m.calories >= 0) });
    if (epoch !== scopeEpoch) return;
    state.data.aiMealPlans = state.data.aiMealPlans || [];
    state.data.aiMealPlans.unshift({
      id: uid("plan"),
      createdAt: todayIso(),
      engine,
      goalLabel: targets.goalLabel,
      title: String(parsed.title || `תפריט ${targets.goalLabel}`).trim(),
      summary: String(parsed.summary || "").trim(),
      totalCalories: Math.round(Number(parsed.totalCalories) || parsed.meals.reduce((s, x) => s + (Number(x.calories) || 0), 0)),
      totalProtein: Math.round(Number(parsed.totalProtein) || parsed.meals.reduce((s, x) => s + (Number(x.protein) || 0), 0)),
      totalCarbs: Math.round(Number(parsed.totalCarbs) || parsed.meals.reduce((s, x) => s + (Number(x.carbs) || 0), 0)),
      totalFat: Math.round(Number(parsed.totalFat) || parsed.meals.reduce((s, x) => s + (Number(x.fat) || 0), 0)),
      meals: parsed.meals.map((m) => ({
        meal: String(m.meal || "ארוחה"),
        name: String(m.name || "מנה"),
        portions: String(m.portions || ""),
        calories: Math.round(Number(m.calories) || 0),
        protein: Math.round(Number(m.protein) || 0),
        carbs: Math.round(Number(m.carbs) || 0),
        fat: Math.round(Number(m.fat) || 0),
        fiber: Math.round(Number(m.fiber) || 0)
      }))
    });
    if ($("aiPlanFocusInput")) $("aiPlanFocusInput").value = "";
    statusEl.textContent = `✅ תפריט חדש נוצר ונשמר (${engine})`;
    saveData("✨ תפריט יומי מותאם נוצר ונשמר!");
    renderSavedMealPlans();
  } catch (err) {
    if (epoch !== scopeEpoch) return;
    statusEl.textContent = "";
    showToast(`❌ ${err.message}`, true);
  } finally {
    btn.disabled = false;
  }
}
function renderSavedMealPlans() {
  const host = $("aiMealPlansList");
  if (!host) return;
  const plans = state.data.aiMealPlans || [];
  if (!plans.length) {
    host.innerHTML = `<div style="font-size:0.86rem;color:var(--text-muted);text-align:center;padding:8px 0;">לחץ "✨ צור לי תפריט מותאם אישית" כדי לקבל תפריט יומי מדויק לפי היעד הקלורי שלך.</div>`;
    return;
  }

  host.innerHTML = plans.map((pl) => `
    <div class="meal-plan-card">
      <div class="card-head" style="margin-bottom:6px;">
        <div>
          <div class="card-title-row">
            <h4 class="card-title">${escapeHtml(pl.title)}</h4>
            <span class="tag-pill warm">🔥 ${pl.totalCalories} קק״ל</span>
            <span class="tag-pill">חלבון ${pl.totalProtein}ג׳</span>
            <span class="tag-pill blue">${escapeHtml(pl.createdAt || "")}</span>
          </div>
          ${pl.summary ? `<p class="card-subtitle">${escapeHtml(pl.summary)}</p>` : ""}
        </div>
        <div style="display:flex;gap:5px;">
          <button type="button" class="btn btn-xs btn-soft" data-add-plan-meal="${escapeHtml(pl.id)}" title="הוסף ארוחה לתפריט">+ ארוחה</button>
          <button type="button" class="btn btn-xs" data-edit-plan="${escapeHtml(pl.id)}" title="ערוך תפריט">✏️</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-plan="${escapeHtml(pl.id)}" title="מחק תפריט">🗑️</button>
        </div>
      </div>
      ${(pl.meals || []).map((m, idx) => `
        <div class="meal-plan-item">
          <div style="flex:1;min-width:200px;">
            <span class="tag-pill" style="margin-left:5px;">${escapeHtml(m.meal)}</span>
            <strong>${escapeHtml(m.name)}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:3px;">${escapeHtml(m.portions)}</div>
            <div class="food-log-macros">
              <span class="tag-pill warm">${m.calories} קק״ל</span>
              <span class="tag-pill">חלבון ${m.protein}ג׳</span>
              <span class="tag-pill blue">פחמימה ${m.carbs}ג׳</span>
              <span class="tag-pill">שומן ${m.fat}ג׳</span>
            </div>
          </div>
          <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-xs btn-soft" data-log-plan-meal="${escapeHtml(pl.id)}::${idx}">➕ אכלתי</button>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-edit-plan-meal="${escapeHtml(pl.id)}::${idx}" title="ערוך ארוחה">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-del-plan-meal="${escapeHtml(pl.id)}::${idx}" title="מחק ארוחה">✕</button>
            </div>
          </div>
        </div>
      `).join("")}
    </div>
  `).join("");

  const recalcPlanTotals = (pl) => {
    pl.totalCalories = (pl.meals || []).reduce((s, x) => s + (Number(x.calories) || 0), 0);
    pl.totalProtein = (pl.meals || []).reduce((s, x) => s + (Number(x.protein) || 0), 0);
    pl.totalCarbs = (pl.meals || []).reduce((s, x) => s + (Number(x.carbs) || 0), 0);
    pl.totalFat = (pl.meals || []).reduce((s, x) => s + (Number(x.fat) || 0), 0);
  };
  const openPlanMealEditor = (pl, mIdx = null) => {
    const ex = mIdx !== null ? pl.meals?.[mIdx] : null;
    openEditorModal({
      title: ex ? "✏️ עריכת ארוחה בתפריט" : "➕ הוספת ארוחה לתפריט",
      fields: [
        { name: "meal", label: "סוג ארוחה", type: "select", options: ["בוקר", "צהריים", "ערב", "ביניים"], value: ex?.meal || "צהריים" },
        { name: "name", label: "שם המנה", value: ex?.name || "", required: true },
        { name: "portions", label: "כמויות ופירוט", type: "textarea", rows: 2, value: ex?.portions || "" },
        { name: "calories", label: "קלוריות", type: "number", value: ex?.calories ?? 400 },
        { name: "protein", label: "חלבון (ג׳)", type: "number", value: ex?.protein ?? 30 },
        { name: "carbs", label: "פחמימות (ג׳)", type: "number", value: ex?.carbs ?? 40 },
        { name: "fat", label: "שומנים (ג׳)", type: "number", value: ex?.fat ?? 12 }
      ],
      onSave: (v) => {
        const rec = {
          meal: v.meal, name: v.name.trim(), portions: v.portions.trim(),
          calories: Math.max(0, Number(v.calories) || 0), protein: Math.max(0, Number(v.protein) || 0),
          carbs: Math.max(0, Number(v.carbs) || 0), fat: Math.max(0, Number(v.fat) || 0), fiber: ex?.fiber || 0
        };
        pl.meals = pl.meals || [];
        if (ex) Object.assign(ex, rec);
        else pl.meals.push(rec);
        recalcPlanTotals(pl);
        saveData("✅ הארוחה בתפריט עודכנה"); renderSavedMealPlans();
      }
    });
  };
  host.querySelectorAll("[data-add-plan-meal]").forEach((b) => {
    b.onclick = () => { const pl = plans.find((p) => p.id === b.dataset.addPlanMeal); if (pl) openPlanMealEditor(pl, null); };
  });
  host.querySelectorAll("[data-edit-plan-meal]").forEach((b) => {
    b.onclick = () => {
      const [pid, idxStr] = b.dataset.editPlanMeal.split("::");
      const pl = plans.find((p) => p.id === pid);
      if (pl) openPlanMealEditor(pl, Number(idxStr));
    };
  });
  host.querySelectorAll("[data-del-plan-meal]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [pid, idxStr] = b.dataset.delPlanMeal.split("::");
      const pl = plans.find((p) => p.id === pid);
      if (!pl || !pl.meals) return;
      pl.meals.splice(Number(idxStr), 1);
      recalcPlanTotals(pl);
      saveData("🗑️ הארוחה הוסרה מהתפריט"); renderSavedMealPlans();
    });
  });

  host.querySelectorAll("[data-edit-plan]").forEach((b) => {
    b.onclick = () => {
      const pl = plans.find((p) => p.id === b.dataset.editPlan);
      if (!pl) return;
      openEditorModal({
        title: "✏️ עריכת תפריט AI",
        fields: [
          { name: "title", label: "כותרת התפריט", value: pl.title || "", required: true },
          { name: "summary", label: "תיאור קצר", type: "textarea", rows: 2, value: pl.summary || "" },
          { name: "totalCalories", label: "סה״כ קלוריות", type: "number", value: pl.totalCalories || 0 },
          { name: "totalProtein", label: "סה״כ חלבון (ג׳)", type: "number", value: pl.totalProtein || 0 }
        ],
        onSave: (v) => {
          pl.title = v.title.trim();
          pl.summary = v.summary.trim();
          pl.totalCalories = Math.max(0, Number(v.totalCalories) || 0);
          pl.totalProtein = Math.max(0, Number(v.totalProtein) || 0);
          saveData("✅ התפריט עודכן");
          renderSavedMealPlans();
        }
      });
    };
  });

  host.querySelectorAll("[data-del-plan]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = plans.findIndex((p) => p.id === b.dataset.delPlan);
      if (idx === -1) return;
      const [rem] = plans.splice(idx, 1);
      moveToTrash("mealPlan", `תפריט: ${rem.title}`, rem);
      saveData("🗑️ התפריט הועבר לסל");
      renderSavedMealPlans();
    });
  });

  host.querySelectorAll("[data-log-plan-meal]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [pid, mIdx] = b.dataset.logPlanMeal.split("::");
      const pl = plans.find((p) => p.id === pid);
      const m = pl?.meals?.[Number(mIdx)];
      if (!m) return;
      state.data.calorieLogs = state.data.calorieLogs || [];
      state.data.calorieLogs.unshift({
        id: uid("cal"),
        date: state.calorieDate || todayIso(),
        meal: m.meal,
        name: m.name,
        calories: m.calories,
        protein: m.protein,
        carbs: m.carbs,
        fat: m.fat,
        fiber: m.fiber || 0,
        breakdown: m.portions,
        tip: "נוסף מתפריט ה-AI האישי"
      });
      saveData(`✅ "${m.name}" נוסף ליומן הקלוריות!`);
      renderCalorieTracker();
    });
  });
}

function clearPendingFoodImage() {
  state.pendingFoodImgBase64 = null;
  if ($("aiFoodImgPreview")) $("aiFoodImgPreview").src = "";
  if ($("aiFoodImgPreviewWrap")) $("aiFoodImgPreviewWrap").hidden = true;
  if ($("aiFoodImgInput")) $("aiFoodImgInput").value = "";
}

function renderNutrition() {
  const m = state.data.meta;
  $("calcWeightInput").value = m.userWeightKg || 75;
  $("calcHeightInput").value = m.userHeightCm || 175;
  $("calcAgeInput").value = m.userAge || 29;
  $("calcGenderSelect").value = m.userGender || "male";
  $("calcActivitySelect").value = m.activityLevel || "strength";
  $("calcGoalSelect").value = m.userGoal || "maintain";
  $("calcDietPrefsInput").value = m.dietPrefs || "";
  updateNutritionCalc();
  renderSavedMealPlans();

  const principles = state.data.nutrition.principles || [];
  const pList = $("nutritionPrinciplesList");
  pList.innerHTML = principles.map((txt, idx) => `
    <li style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
      <span>${escapeHtml(txt)}</span>
      <span class="edit-controls">
        <button type="button" class="btn btn-xs" data-move-princ="${idx}:-1">↑</button>
        <button type="button" class="btn btn-xs" data-move-princ="${idx}:1">↓</button>
        <button type="button" class="btn btn-xs" data-edit-princ="${idx}">✏️</button>
        <button type="button" class="btn btn-xs btn-danger" data-del-princ="${idx}">✕</button>
      </span>
    </li>
  `).join("");

  pList.querySelectorAll("[data-move-princ]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [iStr, dStr] = b.dataset.movePrinc.split(":");
      const i = Number(iStr), t = i + Number(dStr);
      if (t < 0 || t >= principles.length) return;
      [principles[i], principles[t]] = [principles[t], principles[i]];
      saveData(); renderNutrition();
    });
  });
  pList.querySelectorAll("[data-edit-princ]").forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.editPrinc);
      openEditorModal({
        title: "✏️ עריכת עיקרון תזונתי",
        fields: [{ name: "text", label: "טקסט העיקרון", type: "textarea", rows: 3, value: principles[i], required: true }],
        onSave: (v) => { principles[i] = v.text.trim(); saveData("✅ עודכן"); renderNutrition(); }
      });
    };
  });
  pList.querySelectorAll("[data-del-princ]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => { principles.splice(Number(b.dataset.delPrinc), 1); saveData("העיקרון הוסר"); renderNutrition(); });
  });

  const recipes = state.data.nutrition.recipes || [];
  const meals = ["הכל", ...new Set(recipes.map((r) => r.meal).filter(Boolean))];
  if (!meals.includes(state.activeRecipeMeal)) state.activeRecipeMeal = "הכל";
  const rPills = $("recipeFilterPills");
  rPills.innerHTML = meals.map((ml) => `
    <button type="button" class="filter-pill ${ml === state.activeRecipeMeal ? "active" : ""}" data-rmeal="${escapeHtml(ml)}">${escapeHtml(getCmsTextValue(`filter:meal:${ml}`, ml))}</button>
  `).join("");
  rPills.querySelectorAll("[data-rmeal]").forEach((b) => {
    b.onclick = () => {
      state.activeRecipeMeal = b.dataset.rmeal;
      state.ui.activeRecipeMeal = state.activeRecipeMeal;
      saveUi();
      renderNutrition();
    };
  });
  centerActivePillHorizontally(rPills);

  const rGrid = $("recipesGrid");
  rGrid.innerHTML = recipes
    .filter((r) => state.activeRecipeMeal === "הכל" || r.meal === state.activeRecipeMeal)
    .map((r) => `
      <article class="card editable-card">
        <div class="card-head">
          <div class="card-title-row">
            <h4 class="card-title">${escapeHtml(r.title)}</h4>
            <span class="tag-pill">${escapeHtml(r.meal)}</span>
            ${r.protein ? `<span class="tag-pill warm">חלבון: ${escapeHtml(r.protein)}</span>` : ""}
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn btn-xs btn-soft" data-eat-rec="${escapeHtml(r.id)}" title="חשב קלוריות ב-AI והוסף ליומן היום">➕ אכלתי</button>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-move-rec="${escapeHtml(r.id)}:-1">↑</button>
              <button type="button" class="btn btn-xs" data-move-rec="${escapeHtml(r.id)}:1">↓</button>
              <button type="button" class="btn btn-xs" data-dup-rec="${escapeHtml(r.id)}" title="שכפל">📑</button>
              <button type="button" class="btn btn-xs" data-edit-rec="${escapeHtml(r.id)}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-del-rec="${escapeHtml(r.id)}">🗑️</button>
            </div>
          </div>
        </div>
        <p style="margin:0 0 6px;font-size:0.9rem;"><strong>רכיבים:</strong> ${escapeHtml(r.ingredients)}</p>
        <p style="margin:0;font-size:0.88rem;color:var(--text-muted);"><strong>הכנה:</strong> ${escapeHtml(r.steps)}</p>
      </article>
    `).join("");

  rGrid.querySelectorAll("[data-eat-rec]").forEach((b) => {
    b.onclick = () => {
      const r = recipes.find((x) => x.id === b.dataset.eatRec);
      if (r) analyzeFoodWithAi(`${r.title}: ${r.ingredients}`, r.meal);
    };
  });
  rGrid.querySelectorAll("[data-move-rec]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [rid, dStr] = b.dataset.moveRec.split(":");
      const i = recipes.findIndex((x) => x.id === rid), t = i + Number(dStr);
      if (i === -1 || t < 0 || t >= recipes.length) return;
      [recipes[i], recipes[t]] = [recipes[t], recipes[i]];
      saveData(); renderNutrition();
    });
  });
  rGrid.querySelectorAll("[data-dup-rec]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const r = recipes.find((x) => x.id === b.dataset.dupRec);
      if (!r) return;
      const copy = deepClone(r); copy.id = uid("r"); copy.title += " (עותק)";
      recipes.unshift(copy);
      saveData("📑 המתכון שוכפל"); renderNutrition();
    });
  });
  rGrid.querySelectorAll("[data-edit-rec]").forEach((b) => {
    b.onclick = () => { const r = recipes.find((x) => x.id === b.dataset.editRec); if (r) openRecipeEditor(r); };
  });
  rGrid.querySelectorAll("[data-del-rec]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = recipes.findIndex((x) => x.id === b.dataset.delRec);
      if (idx === -1) return;
      const [rem] = recipes.splice(idx, 1);
      moveToTrash("recipe", `מתכון: ${rem.title}`, rem);
      saveData("🗑️ המתכון הועבר לסל"); renderNutrition();
    });
  });

  $("foodGroupsGrid").innerHTML = (state.data.nutrition.foodGroups || []).map((fg, i) => `
    <article class="card editable-card">
      <div class="card-head">
        <h4 class="card-title">${escapeHtml(fg.name)}</h4>
        <div class="edit-controls">
          <button type="button" class="btn btn-xs" data-move-fg="${i}:-1" title="הזז">↑</button>
          <button type="button" class="btn btn-xs" data-move-fg="${i}:1" title="הזז">↓</button>
          <button type="button" class="btn btn-xs" data-edit-fg="${i}">✏️</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-fg="${i}">🗑️</button>
        </div>
      </div>
      <p style="margin:0;font-size:0.89rem;color:var(--text-muted);">${escapeHtml(fg.items)}</p>
    </article>
  `).join("");
  $("foodGroupsGrid").querySelectorAll("[data-move-fg]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [iStr, dStr] = b.dataset.moveFg.split(":");
      const i = Number(iStr), t = i + Number(dStr), arr = state.data.nutrition.foodGroups;
      if (t < 0 || t >= arr.length) return;
      [arr[i], arr[t]] = [arr[t], arr[i]];
      saveData(); renderNutrition();
    });
  });
  $("foodGroupsGrid").querySelectorAll("[data-edit-fg]").forEach((b) => {
    b.onclick = () => {
      const fg = state.data.nutrition.foodGroups[Number(b.dataset.editFg)];
      openEditorModal({
        title: `✏️ עריכת קבוצת מזון: ${fg.name}`,
        fields: [
          { name: "name", label: "שם הקבוצה", value: fg.name, required: true },
          { name: "items", label: "מזונות מומלצים", type: "textarea", rows: 3, value: fg.items, required: true }
        ],
        onSave: (v) => { fg.name = v.name.trim(); fg.items = v.items.trim(); saveData("✅ עודכן"); renderNutrition(); }
      });
    };
  });
  $("foodGroupsGrid").querySelectorAll("[data-del-fg]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const i = Number(b.dataset.delFg);
      const [rem] = state.data.nutrition.foodGroups.splice(i, 1);
      if (rem) moveToTrash("foodGroup", `קבוצת מזון: ${rem.name}`, rem);
      saveData("🗑️ הועבר לסל המחזור"); renderNutrition();
    });
  });

  const sups = state.data.nutrition.supplements || [];
  const sGrid = $("supplementsGrid");
  sGrid.innerHTML = sups.map((s) => `
    <article class="card editable-card">
      <div class="card-head">
        <div>
          <div class="card-title-row">
            <h4 class="card-title">${escapeHtml(s.name)}</h4>
            <span class="tag-pill">${escapeHtml(s.dose)}</span>
          </div>
          <p class="card-subtitle">⏰ תזמון מומלץ: ${escapeHtml(s.timing)}</p>
        </div>
        <div class="edit-controls">
          <button type="button" class="btn btn-xs" data-move-sup="${escapeHtml(s.id)}:-1">↑</button>
          <button type="button" class="btn btn-xs" data-move-sup="${escapeHtml(s.id)}:1">↓</button>
          <button type="button" class="btn btn-xs" data-edit-sup="${escapeHtml(s.id)}">✏️</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-sup="${escapeHtml(s.id)}">🗑️</button>
        </div>
      </div>
      <p style="margin:0;font-size:0.89rem;color:var(--text-muted);">${escapeHtml(s.evidence)}</p>
    </article>
  `).join("");

  sGrid.querySelectorAll("[data-move-sup]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [sid, dStr] = b.dataset.moveSup.split(":");
      const i = sups.findIndex((x) => x.id === sid), t = i + Number(dStr);
      if (i === -1 || t < 0 || t >= sups.length) return;
      [sups[i], sups[t]] = [sups[t], sups[i]];
      saveData(); renderNutrition();
    });
  });
  sGrid.querySelectorAll("[data-edit-sup]").forEach((b) => {
    b.onclick = () => { const s = sups.find((x) => x.id === b.dataset.editSup); if (s) openSupplementEditor(s); };
  });
  sGrid.querySelectorAll("[data-del-sup]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = sups.findIndex((x) => x.id === b.dataset.delSup);
      if (idx === -1) return;
      const [rem] = sups.splice(idx, 1);
      moveToTrash("supplement", `תוסף: ${rem.name}`, rem);
      saveData("🗑️ הועבר לסל"); renderNutrition();
    });
  });
  refreshAllHorizontalScrollers();
}

function openRecipeEditor(existing = null) {
  openEditorModal({
    title: existing ? "✏️ עריכת מתכון" : "➕ מתכון / ארוחה חדשה",
    fields: [
      { name: "meal", label: "סוג ארוחה", type: "select", options: ["בוקר", "צהריים", "ערב", "נשנוש / שייק"], value: existing?.meal || "בוקר" },
      { name: "title", label: "שם המנה", value: existing?.title || "", required: true },
      { name: "protein", label: "כמות חלבון משוערת", value: existing?.protein || "" },
      { name: "ingredients", label: "רכיבים", type: "textarea", rows: 3, value: existing?.ingredients || "", required: true },
      { name: "steps", label: "אופן הכנה", type: "textarea", rows: 3, value: existing?.steps || "" }
    ],
    onSave: (v) => {
      if (existing) Object.assign(existing, v);
      else state.data.nutrition.recipes.unshift({ id: uid("r"), ...v });
      saveData("✅ המתכון נשמר"); renderNutrition();
    }
  });
}

function openSupplementEditor(existing = null) {
  openEditorModal({
    title: existing ? "✏️ עריכת תוסף" : "➕ תוסף תזונה חדש",
    fields: [
      { name: "name", label: "שם התוסף", value: existing?.name || "", required: true },
      { name: "dose", label: "מינון", value: existing?.dose || "" },
      { name: "timing", label: "מתי לקחת", value: existing?.timing || "" },
      { name: "evidence", label: "הסבר וביסוס", type: "textarea", rows: 3, value: existing?.evidence || "" }
    ],
    onSave: (v) => {
      if (existing) Object.assign(existing, v);
      else state.data.nutrition.supplements.push({ id: uid("sup"), ...v });
      saveData("✅ נשמר"); renderNutrition();
    }
  });
}

// =========================================================================
// TAB 5: HOME, CAR & TECH
// =========================================================================
function getMaintenanceStatus(task) {
  if (!task.lastDone) return { cls: "blue", label: "טרם סומן ביצוע" };
  const elapsed = daysBetween(task.lastDone, todayIso());
  const remain = Number(task.intervalDays || 30) - elapsed;
  if (remain < 0) return { cls: "danger", label: `באיחור של ${Math.abs(remain)} ימים` };
  if (remain <= 7) return { cls: "warm", label: `מתקרב (עוד ${remain} ימים)` };
  return { cls: "", label: `תקין (עוד ${remain} ימים)` };
}

function renderHomeCarTech() {
  const mList = state.data.maintenance || [];
  const mGrid = $("maintenanceGrid");
  mGrid.innerHTML = mList.map((m) => {
    const st = getMaintenanceStatus(m);
    return `
      <article class="card editable-card">
        <div class="card-head">
          <div>
            <div class="card-title-row">
              <h4 class="card-title">${escapeHtml(m.title)}</h4>
              <span class="tag-pill">${escapeHtml(m.category)} • כל ${m.intervalDays} יום</span>
              <span class="tag-pill ${st.cls}">${escapeHtml(st.label)}</span>
            </div>
            <p class="card-subtitle">ביצוע אחרון: ${m.lastDone ? escapeHtml(m.lastDone) : "לא תועד עדיין"}</p>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn btn-xs btn-primary" data-maint-done="${escapeHtml(m.id)}">✅ בוצע היום</button>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-maint-move="${escapeHtml(m.id)}:-1">↑</button>
              <button type="button" class="btn btn-xs" data-maint-move="${escapeHtml(m.id)}:1">↓</button>
              <button type="button" class="btn btn-xs" data-maint-edit="${escapeHtml(m.id)}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-maint-del="${escapeHtml(m.id)}">🗑️</button>
            </div>
          </div>
        </div>
        <p style="margin:0;font-size:0.89rem;color:var(--text-muted);">${escapeHtml(m.details)}</p>
      </article>
    `;
  }).join("");

  mGrid.querySelectorAll("[data-maint-done]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const m = mList.find((x) => x.id === b.dataset.maintDone);
      if (m) { m.lastDone = todayIso(); saveData(`✅ תועד ביצוע: ${m.title}`); renderHomeCarTech(); }
    });
  });
  mGrid.querySelectorAll("[data-maint-move]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [mid, dStr] = b.dataset.maintMove.split(":");
      const i = mList.findIndex((x) => x.id === mid), t = i + Number(dStr);
      if (i === -1 || t < 0 || t >= mList.length) return;
      [mList[i], mList[t]] = [mList[t], mList[i]];
      saveData(); renderHomeCarTech();
    });
  });
  mGrid.querySelectorAll("[data-maint-edit]").forEach((b) => {
    b.onclick = () => { const m = mList.find((x) => x.id === b.dataset.maintEdit); if (m) openMaintenanceEditor(m); };
  });
  mGrid.querySelectorAll("[data-maint-del]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = mList.findIndex((x) => x.id === b.dataset.maintDel);
      if (idx === -1) return;
      const [rem] = mList.splice(idx, 1);
      moveToTrash("maintenance", `תחזוקה: ${rem.title}`, rem);
      saveData("🗑️ הועבר לסל"); renderHomeCarTech();
    });
  });

  const cls = state.data.checklists || [];
  const clGrid = $("checklistsGrid");
  clGrid.innerHTML = cls.map((grp) => `
    <article class="card editable-card">
      <div class="card-head">
        <div class="card-title-row">
          <span style="font-size:1.25rem;">${escapeHtml(grp.icon || "✅")}</span>
          <h4 class="card-title">${escapeHtml(grp.title)}</h4>
        </div>
        <div style="display:flex;gap:5px;">
          <button type="button" class="btn btn-xs btn-soft" data-cl-add="${escapeHtml(grp.id)}">+ פריט</button>
          <div class="edit-controls">
            <button type="button" class="btn btn-xs" data-cl-move-grp="${escapeHtml(grp.id)}:-1">↑</button>
            <button type="button" class="btn btn-xs" data-cl-move-grp="${escapeHtml(grp.id)}:1">↓</button>
            <button type="button" class="btn btn-xs" data-cl-edit-grp="${escapeHtml(grp.id)}">✏️</button>
            <button type="button" class="btn btn-xs btn-danger" data-cl-del-grp="${escapeHtml(grp.id)}">🗑️</button>
          </div>
        </div>
      </div>
      <div class="check-list">
        ${(grp.items || []).map((it, itIdx) => `
          <div class="check-row ${it.done ? "is-done" : ""}">
            <input type="checkbox" data-cl-toggle="${escapeHtml(grp.id)}::${escapeHtml(it.id)}" ${it.done ? "checked" : ""}>
            <div class="check-text">${escapeHtml(it.text)}</div>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-cl-move-it="${escapeHtml(grp.id)}::${itIdx}:-1">↑</button>
              <button type="button" class="btn btn-xs" data-cl-move-it="${escapeHtml(grp.id)}::${itIdx}:1">↓</button>
              <button type="button" class="btn btn-xs" data-cl-edit-it="${escapeHtml(grp.id)}::${escapeHtml(it.id)}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-cl-del-it="${escapeHtml(grp.id)}::${escapeHtml(it.id)}">✕</button>
            </div>
          </div>
        `).join("")}
      </div>
    </article>
  `).join("");

  clGrid.querySelectorAll("[data-cl-toggle]").forEach((cb) => {
    cb.onchange = () => {
      const [gid, iid] = cb.dataset.clToggle.split("::");
      const g = cls.find((x) => x.id === gid);
      const it = g?.items.find((x) => x.id === iid);
      if (it) { it.done = cb.checked; saveData("", { allowGuestLocal: true }); renderHomeCarTech(); }
    };
  });
  clGrid.querySelectorAll("[data-cl-add]").forEach((b) => {
    b.onclick = () => {
      const g = cls.find((x) => x.id === b.dataset.clAdd);
      if (!g) return;
      openEditorModal({
        title: `➕ פריט חדש ל-${g.title}`,
        fields: [{ name: "text", label: "תיאור הפריט / הכלל", type: "textarea", rows: 2, required: true }],
        onSave: (v) => { g.items.push({ id: uid("ci"), text: v.text.trim(), done: false }); saveData("✅ נוסף"); renderHomeCarTech(); }
      });
    };
  });
  clGrid.querySelectorAll("[data-cl-move-grp]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [gid, dStr] = b.dataset.clMoveGrp.split(":");
      const i = cls.findIndex((x) => x.id === gid), t = i + Number(dStr);
      if (i === -1 || t < 0 || t >= cls.length) return;
      [cls[i], cls[t]] = [cls[t], cls[i]];
      saveData(); renderHomeCarTech();
    });
  });
  clGrid.querySelectorAll("[data-cl-move-it]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [gid, rest] = b.dataset.clMoveIt.split("::");
      const [iStr, dStr] = rest.split(":");
      const g = cls.find((x) => x.id === gid);
      const i = Number(iStr), t = i + Number(dStr);
      if (!g || t < 0 || t >= g.items.length) return;
      [g.items[i], g.items[t]] = [g.items[t], g.items[i]];
      saveData(); renderHomeCarTech();
    });
  });
  clGrid.querySelectorAll("[data-cl-edit-it]").forEach((b) => {
    b.onclick = () => {
      const [gid, iid] = b.dataset.clEditIt.split("::");
      const g = cls.find((x) => x.id === gid);
      const it = g?.items.find((x) => x.id === iid);
      if (!it) return;
      openEditorModal({
        title: "✏️ עריכת פריט ברשימה",
        fields: [{ name: "text", label: "טקסט", type: "textarea", rows: 2, value: it.text, required: true }],
        onSave: (v) => { it.text = v.text.trim(); saveData("✅ עודכן"); renderHomeCarTech(); }
      });
    };
  });
  clGrid.querySelectorAll("[data-cl-del-it]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [gid, iid] = b.dataset.clDelIt.split("::");
      const g = cls.find((x) => x.id === gid);
      const idx = g ? g.items.findIndex((x) => x.id === iid) : -1;
      if (idx === -1) return;
      const [rem] = g.items.splice(idx, 1);
      moveToTrash("checklistItem", rem.text, rem, gid);
      saveData("🗑️ הועבר לסל"); renderHomeCarTech();
    });
  });
  clGrid.querySelectorAll("[data-cl-edit-grp]").forEach((b) => {
    b.onclick = () => {
      const g = cls.find((x) => x.id === b.dataset.clEditGrp);
      if (!g) return;
      openEditorModal({
        title: "✏️ עריכת כותרת רשימה",
        fields: [
          { name: "icon", label: "אייקון", value: g.icon || "✅" },
          { name: "title", label: "כותרת הרשימה", value: g.title, required: true }
        ],
        onSave: (v) => { g.icon = v.icon.trim() || "✅"; g.title = v.title.trim(); saveData("✅ עודכן"); renderHomeCarTech(); }
      });
    };
  });
  clGrid.querySelectorAll("[data-cl-del-grp]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = cls.findIndex((x) => x.id === b.dataset.clDelGrp);
      if (idx === -1) return;
      const [rem] = cls.splice(idx, 1);
      moveToTrash("checklistGroup", `רשימה: ${rem.title}`, rem);
      saveData("🗑️ הרשימה הועברה לסל"); renderHomeCarTech();
    });
  });
}

function openMaintenanceEditor(existing = null) {
  openEditorModal({
    title: existing ? "✏️ עריכת משימת תחזוקה" : "➕ משימת תחזוקה תקופתית חדשה",
    fields: [
      { name: "title", label: "שם המשימה", value: existing?.title || "", required: true },
      { name: "category", label: "תחום (בית / רכב / טכנולוגיה)", value: existing?.category || "בית" },
      { name: "intervalDays", label: "תדירות בימים", type: "number", value: existing?.intervalDays || 90, required: true },
      { name: "lastDone", label: "תאריך ביצוע אחרון", type: "date", value: existing?.lastDone || "" },
      { name: "details", label: "פירוט ודגשי בטיחות", type: "textarea", rows: 3, value: existing?.details || "" }
    ],
    onSave: (v) => {
      const obj = { title: v.title.trim(), category: v.category.trim(), intervalDays: Math.max(1, Number(v.intervalDays || 30)), lastDone: v.lastDone || "", details: v.details.trim() };
      if (existing) Object.assign(existing, obj);
      else state.data.maintenance.push({ id: uid("m"), ...obj });
      saveData("✅ נשמר"); renderHomeCarTech();
    }
  });
}

// =========================================================================
// TAB 6: JOURNAL, PAIN & CHECKUPS
// =========================================================================
function renderJournalAndHealth() {
  const jList = $("journalHistoryList");
  const entries = state.data.journalEntries || [];
  jList.innerHTML = entries.length ? entries.map((e) => `
    <div class="check-row" style="flex-direction:column;gap:4px;">
      <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
        <span class="tag-pill">${escapeHtml(e.date)}</span>
        <div style="display:flex;gap:5px;">
          <button type="button" class="btn btn-xs" data-edit-journal="${escapeHtml(e.id)}">✏️</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-journal="${escapeHtml(e.id)}">✕</button>
        </div>
      </div>
      ${e.gratitude ? `<div style="font-size:0.89rem;"><strong>🙏 תודה וטוב:</strong> ${escapeHtml(e.gratitude)}</div>` : ""}
      ${e.feelings ? `<div style="font-size:0.86rem;color:var(--text-muted);"><strong>💭 רגשות:</strong> ${escapeHtml(e.feelings)}</div>` : ""}
      ${e.tomorrow ? `<div style="font-size:0.86rem;color:var(--accent);"><strong>🗓️ מחר:</strong> ${escapeHtml(e.tomorrow)}</div>` : ""}
    </div>
  `).join("") : `<p style="font-size:0.86rem;color:var(--text-muted);text-align:center;">עדיין אין רשומות — התחל בקטן עם דבר אחד טוב היום 🌿</p>`;

  jList.querySelectorAll("[data-edit-journal]").forEach((b) => {
    b.onclick = () => {
      const entry = entries.find((x) => x.id === b.dataset.editJournal);
      if (!entry) return;
      openEditorModal({
        title: "✏️ עריכת רשומת יומן",
        fields: [
          { name: "date", label: "תאריך", type: "date", value: entry.date || todayIso() },
          { name: "gratitude", label: "הכרת תודה / דברים טובים", type: "textarea", rows: 2, value: entry.gratitude || "" },
          { name: "feelings", label: "מחשבות ורגשות", type: "textarea", rows: 2, value: entry.feelings || "" },
          { name: "tomorrow", label: "תכנון למחר", value: entry.tomorrow || "" }
        ],
        onSave: (v) => {
          Object.assign(entry, { date: v.date || entry.date, gratitude: v.gratitude.trim(), feelings: v.feelings.trim(), tomorrow: v.tomorrow.trim() });
          saveData("✅ רשומת היומן עודכנה"); renderJournalAndHealth();
        }
      });
    };
  });

  jList.querySelectorAll("[data-del-journal]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = entries.findIndex((x) => x.id === b.dataset.delJournal);
      if (idx === -1) return;
      const [rem] = entries.splice(idx, 1);
      moveToTrash("journal", `רשומת יומן (${rem.date})`, rem);
      saveData("🗑️ הועבר לסל"); renderJournalAndHealth();
    });
  });

  const pList = $("painHistoryList");
  const pains = state.data.painLogs || [];
  pList.innerHTML = pains.length ? pains.map((p) => `
    <div class="check-row" style="justify-content:space-between;align-items:flex-start;">
      <div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
          <span class="tag-pill warm">${escapeHtml(p.area)}</span>
          <span class="tag-pill ${p.level >= 7 ? "danger" : "blue"}">עוצמה ${p.level}/10</span>
          <span style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(p.date)}</span>
        </div>
        ${p.notes ? `<div style="font-size:0.86rem;color:var(--text-muted);">${escapeHtml(p.notes)}</div>` : ""}
      </div>
      <div style="display:flex;gap:5px;flex-shrink:0;">
        <button type="button" class="btn btn-xs" data-edit-pain="${escapeHtml(p.id)}">✏️</button>
        <button type="button" class="btn btn-xs btn-danger" data-del-pain="${escapeHtml(p.id)}">✕</button>
      </div>
    </div>
  `).join("") : `<p style="font-size:0.86rem;color:var(--text-muted);text-align:center;">אין תיעוד כאבים — שימשיך ככה 💪</p>`;

  pList.querySelectorAll("[data-edit-pain]").forEach((b) => {
    b.onclick = () => {
      const p = pains.find((x) => x.id === b.dataset.editPain);
      if (!p) return;
      openEditorModal({
        title: "✏️ עריכת תיעוד כאב",
        fields: [
          { name: "date", label: "תאריך", type: "date", value: p.date || todayIso() },
          { name: "area", label: "אזור בגוף", value: p.area || "", required: true },
          { name: "level", label: "עוצמה (1–10)", type: "number", value: p.level || 4 },
          { name: "notes", label: "הערות לרופא", type: "textarea", rows: 2, value: p.notes || "" }
        ],
        onSave: (v) => {
          Object.assign(p, { date: v.date || p.date, area: v.area.trim(), level: Math.max(1, Math.min(10, Number(v.level) || 4)), notes: v.notes.trim() });
          saveData("✅ תיעוד הכאב עודכן"); renderJournalAndHealth();
        }
      });
    };
  });

  pList.querySelectorAll("[data-del-pain]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = pains.findIndex((x) => x.id === b.dataset.delPain);
      if (idx === -1) return;
      const [rem] = pains.splice(idx, 1);
      moveToTrash("pain", `תיעוד כאב: ${rem.area}`, rem);
      saveData("🗑️ הועבר לסל"); renderJournalAndHealth();
    });
  });

  const cGrid = $("checkupsGrid");
  const chks = state.data.checkups || [];
  cGrid.innerHTML = chks.map((c) => `
    <article class="card editable-card">
      <div class="card-head">
        <div>
          <div class="card-title-row">
            <h4 class="card-title">🩺 ${escapeHtml(c.doctor)}</h4>
            <span class="tag-pill">${escapeHtml(c.frequency)}</span>
          </div>
          <p class="card-subtitle">ביקור אחרון: ${escapeHtml(c.lastDate || "לא תועד")} • תור הבא: ${escapeHtml(c.nextDate || "לא נקבע")}</p>
        </div>
        <div style="display:flex;gap:5px;">
          <button type="button" class="btn btn-xs btn-soft" data-edit-chk="${escapeHtml(c.id)}">✏️ עדכן</button>
          <div class="edit-controls">
            <button type="button" class="btn btn-xs" data-move-chk="${escapeHtml(c.id)}:-1">↑</button>
            <button type="button" class="btn btn-xs" data-move-chk="${escapeHtml(c.id)}:1">↓</button>
            <button type="button" class="btn btn-xs btn-danger" data-del-chk="${escapeHtml(c.id)}">🗑️</button>
          </div>
        </div>
      </div>
      ${c.notes ? `<p style="margin:0;font-size:0.88rem;color:var(--text-muted);">${escapeHtml(c.notes)}</p>` : ""}
    </article>
  `).join("");

  cGrid.querySelectorAll("[data-move-chk]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [cid, dStr] = b.dataset.moveChk.split(":");
      const i = chks.findIndex((x) => x.id === cid), t = i + Number(dStr);
      if (i === -1 || t < 0 || t >= chks.length) return;
      [chks[i], chks[t]] = [chks[t], chks[i]];
      saveData(); renderJournalAndHealth();
    });
  });
  cGrid.querySelectorAll("[data-edit-chk]").forEach((b) => {
    b.onclick = () => { const c = chks.find((x) => x.id === b.dataset.editChk); if (c) openCheckupEditor(c); };
  });
  cGrid.querySelectorAll("[data-del-chk]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const idx = chks.findIndex((x) => x.id === b.dataset.delChk);
      if (idx === -1) return;
      const [rem] = chks.splice(idx, 1);
      moveToTrash("checkup", `ביקורת: ${rem.doctor}`, rem);
      saveData("🗑️ הועבר לסל"); renderJournalAndHealth();
    });
  });
}

function openCheckupEditor(existing = null) {
  const pub = state.editScope.type === "global";
  openEditorModal({
    title: existing ? "✏️ עדכון ביקורת רפואית" : "➕ ביקורת רפואית חדשה",
    fields: [
      { name: "doctor", label: "רופא / בדיקה", value: existing?.doctor || "", required: true },
      { name: "frequency", label: "תדירות מומלצת", value: existing?.frequency || "פעם בשנה" },
      ...(!pub ? [
        { name: "lastDate", label: "תאריך ביקור אחרון", type: "date", value: existing?.lastDate || "" },
        { name: "nextDate", label: "תאריך תור הבא", type: "date", value: existing?.nextDate || "" }
      ] : []),
      { name: "notes", label: pub ? "המלצה כללית (גלויה באתר לאחר פרסום)" : "מדדים / הערות", type: "textarea", rows: 2, value: existing?.notes || "" }
    ],
    onSave: (v) => {
      if (existing) Object.assign(existing, v);
      else state.data.checkups.push({ id: uid("chk"), ...v });
      saveData("✅ נשמר"); renderJournalAndHealth();
    }
  });
}

// =========================================================================
// Global Search
// =========================================================================
function runGlobalSearch(rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  const box = $("globalSearchResults");
  $("clearGlobalSearchBtn").hidden = !q;
  if (!q) { box.hidden = true; box.innerHTML = ""; return; }

  const hits = [];
  (state.data.dailyPhases || []).forEach((ph) => {
    (ph.items || []).forEach((it) => {
      if ((it.text + " " + (it.tag || "")).toLowerCase().includes(q)) hits.push({ tab: "today", tabLabel: "🌿 היום שלי", title: ph.title, text: it.text });
    });
  });
  (state.data.guides || []).forEach((g) => {
    const hay = [g.title, g.category, g.summary, ...(g.points || []), g.note || ""].join(" ").toLowerCase();
    if (hay.includes(q)) hits.push({ tab: "guides", tabLabel: "📚 מדריך", title: g.title, text: g.summary || (g.points || [])[0] || "" });
  });
  (state.data.workouts || []).forEach((w) => {
    if ((w.name + " " + (w.goal || "") + " " + (w.notes || "")).toLowerCase().includes(q)) {
      hits.push({ tab: "fitness", tabLabel: "🏋️ תוכנית אימון", title: w.name, text: w.goal || w.tag || "", workoutId: w.id });
    }
    (w.exercises || []).forEach((ex) => {
      if ((ex.name + " " + (ex.tip || "")).toLowerCase().includes(q)) {
        hits.push({ tab: "fitness", tabLabel: "🏋️ תרגיל", title: `${ex.name} (${w.name})`, text: `${ex.sets}×${ex.reps} — ${ex.tip || ""}`, workoutId: w.id });
      }
    });
  });
  (state.data.nutrition.recipes || []).forEach((r) => {
    if ((r.title + " " + r.ingredients + " " + r.steps).toLowerCase().includes(q)) hits.push({ tab: "nutrition", tabLabel: "🥗 מתכון", title: r.title, text: r.ingredients });
  });
  (state.data.nutrition.supplements || []).forEach((s) => {
    if ((s.name + " " + s.evidence + " " + s.timing).toLowerCase().includes(q)) hits.push({ tab: "nutrition", tabLabel: "💊 תוסף", title: s.name, text: `${s.dose} • ${s.timing}` });
  });
  (state.data.maintenance || []).forEach((m) => {
    if ((m.title + " " + m.details + " " + m.category).toLowerCase().includes(q)) hits.push({ tab: "home", tabLabel: "🗓️ תחזוקה", title: m.title, text: m.details });
  });
  (state.data.checklists || []).forEach((grp) => {
    (grp.items || []).forEach((it) => {
      if ((grp.title + " " + it.text).toLowerCase().includes(q)) hits.push({ tab: "home", tabLabel: "🏡 צ׳ק-ליסט", title: grp.title, text: it.text });
    });
  });
  (state.data.calorieLogs || []).forEach((c) => {
    if ((c.name + " " + (c.breakdown || "") + " " + (c.tip || "")).toLowerCase().includes(q)) {
      hits.push({ tab: "nutrition", tabLabel: `🔥 קלוריות (${c.date})`, title: c.name, text: `${c.calories} קק״ל • חלבון ${c.protein}ג׳` });
    }
  });
  (state.data.aiMealPlans || []).forEach((pl) => {
    const mealsTxt = (pl.meals || []).map((m) => `${m.name} ${m.portions}`).join(" ");
    if ((pl.title + " " + (pl.summary || "") + " " + mealsTxt).toLowerCase().includes(q)) {
      hits.push({ tab: "nutrition", tabLabel: "🤖 תפריט AI", title: pl.title, text: `${pl.totalCalories} קק״ל • חלבון ${pl.totalProtein}ג׳` });
    }
  });
  (state.data.checkups || []).forEach((ch) => {
    if ((ch.doctor + " " + (ch.notes || "")).toLowerCase().includes(q)) {
      hits.push({ tab: "journal", tabLabel: "🩺 ביקורת רפואית", title: ch.doctor, text: ch.notes || ch.frequency });
    }
  });
  (state.data.journalEntries || []).forEach((j) => {
    if (((j.gratitude || "") + " " + (j.feelings || "") + " " + (j.tomorrow || "")).toLowerCase().includes(q)) {
      hits.push({ tab: "journal", tabLabel: `📓 יומן (${j.date})`, title: j.gratitude || j.tomorrow || "רשומת יומן", text: j.feelings || j.tomorrow || "" });
    }
  });

  box.hidden = false;
  if (!hits.length) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-muted);">לא נמצאו תוצאות עבור "${escapeHtml(rawQuery)}" 🔍</div>`;
    return;
  }

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <strong>נמצאו ${hits.length} תוצאות</strong>
      <button type="button" class="btn btn-xs" id="clearSearchBtn">✕ סגור חיפוש</button>
    </div>
    <div class="check-list">
      ${hits.slice(0, 14).map((h, i) => `
        <div class="check-row" style="cursor:pointer;justify-content:space-between;align-items:center;" data-hit-idx="${i}">
          <div>
            <span class="tag-pill" style="margin-left:6px;">${escapeHtml(h.tabLabel)}</span>
            <strong>${escapeHtml(h.title)}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;overflow-wrap:break-word;">${escapeHtml(h.text)}</div>
          </div>
          <span style="color:var(--accent);font-weight:800;">←</span>
        </div>
      `).join("")}
    </div>
  `;

  $("clearSearchBtn").onclick = () => { $("globalSearchInput").value = ""; runGlobalSearch(""); };
  box.querySelectorAll("[data-hit-idx]").forEach((row) => {
    row.onclick = () => {
      const h = hits[Number(row.dataset.hitIdx)];
      if (h.workoutId) state.activeWorkoutId = h.workoutId;
      switchTab(h.tab);
      $("globalSearchInput").value = "";
      runGlobalSearch("");
    };
  });
}

function renderAuditModal() {
  state.data.scientificAudit = state.data.scientificAudit || [];
  const list = state.data.scientificAudit;
  const allowManage = state.isAdmin || state.editMode;

  $("auditModalBody").innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
      <p style="margin:0;font-size:0.9rem;color:var(--text-muted);flex:1;min-width:200px;">
        כל המידע עבר סינון כפילויות, הסרת שעות קשיחות ובדיקה מול הנחיות מדעיות ובטיחותיות עדכניות (ADA, AAO, ACSM, ISSN, McGill ובטיחות חשמל/רכב):
      </p>
      ${allowManage ? `<button type="button" id="auditAddNewBtn" class="btn btn-xs btn-primary">+ הוסף סעיף תיקון</button>` : ""}
    </div>
    ${list.map((a, i) => `
      <div class="audit-item">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <h4 style="margin:0 0 6px;">✓ ${escapeHtml(a.topic)}</h4>
          ${allowManage ? `
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" class="btn btn-xs" data-audit-move="${i}:-1">↑</button>
              <button type="button" class="btn btn-xs" data-audit-move="${i}:1">↓</button>
              <button type="button" class="btn btn-xs" data-audit-edit="${i}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-audit-del="${i}">🗑️</button>
            </div>
          ` : ""}
        </div>
        <div class="audit-before"><strong>במקור:</strong> ${escapeHtml(a.before)}</div>
        <div class="audit-after"><strong>תוקן ושודרג:</strong> ${escapeHtml(a.after)}</div>
      </div>
    `).join("")}
  `;

  if (!allowManage) return;
  $("auditAddNewBtn").onclick = () => openEditorModal({
    title: "➕ הוספת סעיף תיקון ושדרוג",
    fields: [
      { name: "topic", label: "נושא", required: true },
      { name: "before", label: "מה היה במקור", type: "textarea", rows: 2, required: true },
      { name: "after", label: "מה תוקן ושודרג", type: "textarea", rows: 3, required: true }
    ],
    onSave: (v) => {
      state.data.scientificAudit.unshift({ topic: v.topic.trim(), before: v.before.trim(), after: v.after.trim() });
      saveData("✅ סעיף תיקון נוסף");
      renderAuditModal();
    }
  });
  $("auditModalBody").querySelectorAll("[data-audit-move]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [iStr, dStr] = b.dataset.auditMove.split(":");
      const i = Number(iStr), t = i + Number(dStr);
      if (t < 0 || t >= list.length) return;
      [list[i], list[t]] = [list[t], list[i]];
      saveData(); renderAuditModal();
    });
  });
  $("auditModalBody").querySelectorAll("[data-audit-edit]").forEach((b) => {
    b.onclick = () => {
      const item = list[Number(b.dataset.auditEdit)];
      if (!item) return;
      openEditorModal({
        title: "✏️ עריכת סעיף תיקון",
        fields: [
          { name: "topic", label: "נושא", value: item.topic, required: true },
          { name: "before", label: "במקור", type: "textarea", rows: 2, value: item.before, required: true },
          { name: "after", label: "תוקן ושודרג", type: "textarea", rows: 3, value: item.after, required: true }
        ],
        onSave: (v) => {
          Object.assign(item, { topic: v.topic.trim(), before: v.before.trim(), after: v.after.trim() });
          saveData("✅ עודכן"); renderAuditModal();
        }
      });
    };
  });
  $("auditModalBody").querySelectorAll("[data-audit-del]").forEach((b) => {
    b.onclick = () => requireAuthForEdit(() => {
      const [rem] = list.splice(Number(b.dataset.auditDel), 1);
      if (rem) moveToTrash("auditItem", `מה תוקן: ${rem.topic}`, rem);
      saveData("🗑️ הועבר לסל המחזור"); renderAuditModal();
    });
  });
}

// =========================================================================
// Full Site CMS Studio (עריכת ממש הכל באתר מתוך הדפדפן + שמירה אמינה)
// =========================================================================
function markStudioDirty(dirty = true) {
  studioHasUnsaved = dirty;
  const st = $("studioSaveStatus");
  if (!st) return;
  if (dirty) {
    st.textContent = "🟡 יש שינויים שטרם נשמרו — לחץ שמור";
    st.style.color = "var(--warm)";
  } else {
    st.textContent = state.editScope.type === "global" ? "טיוטה מקומית — לא פורסמה" : "☁️ גיבוי אישי";
    st.style.color = "var(--accent)";
  }
}

function openSiteStudio(tabName = activeStudioTab) {
  if (!requireAuthForEdit(() => {})) return;
  activeStudioTab = tabName || "identity";
  studioEntrySnapshot = deepClone(state.data);
  studioTouchedCloud = false;
  studioHasUnsaved = false;
  updateStudioHeaderScope();
  renderSiteStudioTab(activeStudioTab);
  markStudioDirty(false);
  openModal("siteStudioModal");
}

function updateStudioHeaderScope() {
  const hint = $("studioScopeHint");
  const quickGlobal = $("studioQuickGlobalBtn");
  if (!hint) return;
  if (state.editScope.type === "global") {
    hint.textContent = "🌐 עורך כעת: האתר הכללי לכולם (כל מבקר וכל משתמש חדש יראה שינויים אלו)";
    if (quickGlobal) quickGlobal.hidden = true;
  } else {
    hint.textContent = "👤 עורך כעת: המרחב האישי שלך";
    if (quickGlobal) quickGlobal.hidden = !state.isAdmin;
  }
}

function applyCurrentStudioTabToStateOnly() {
  const body = $("siteStudioBody");
  if (!body || !$("siteStudioModal")?.classList.contains("open")) return true;
  const cms = ensureCms();
  const m = state.data.meta;

  if (activeStudioTab === "identity" && $("stBrandName")) {
    m.brandName = $("stBrandName").value.trim() || "MH-LIFEWISE";
    m.subtitle = $("stSubtitle").value.trim();
    m.motto = $("stMotto").value.trim();
    m.waterGoalCups = Math.max(4, Math.min(24, Number($("stWaterCups").value) || 10));
    m.cupMl = Math.max(100, Math.min(600, Number($("stCupMl").value) || 250));
    m.driveExercisesUrl = $("stDriveEx").value.trim();
    m.driveMotivationUrl = $("stDriveMot").value.trim();
    cms.brandIcon = $("stBrandIconUrl").value.trim() || "./icon.svg";
    cms.searchPlaceholder = $("stSearchPh").value.trim();
    cms.announcement = {
      enabled: $("stAnnEnabled").checked,
      tone: $("stAnnTone").value || "info",
      text: $("stAnnText").value.trim()
    };
  } else if (activeStudioTab === "banners" && body.querySelector("[data-st-b-eye]")) {
    ["today", "guides", "fitness", "nutrition", "home", "journal"].forEach((k) => {
      cms.bannersText[k] = {
        eyebrow: (body.querySelector(`[data-st-b-eye="${k}"]`)?.value || "").trim(),
        title: (body.querySelector(`[data-st-b-title="${k}"]`)?.value || "").trim(),
        desc: (body.querySelector(`[data-st-b-desc="${k}"]`)?.value || "").trim()
      };
      const imgU = (body.querySelector(`[data-st-b-img="${k}"]`)?.value || "").trim();
      if (imgU) m.banners[k] = imgU;
    });
    body.querySelectorAll("[data-st-sec]").forEach((inp) => {
      const val = inp.value.trim();
      if (val) cms.sectionTitles[inp.dataset.stSec] = val;
    });
  } else if (activeStudioTab === "nav" && $("stWSearch")) {
    const tabKeys = ["today", "guides", "fitness", "nutrition", "home", "journal"];
    let anyVis = false;
    tabKeys.forEach((k) => {
      const vis = Boolean(body.querySelector(`[data-st-t-vis="${k}"]`)?.checked);
      if (vis) anyVis = true;
      cms.tabs[k] = {
        visible: vis,
        icon: (body.querySelector(`[data-st-t-icon="${k}"]`)?.value || "").trim() || "•",
        label: (body.querySelector(`[data-st-t-lbl="${k}"]`)?.value || "").trim() || k,
        mobileLabel: (body.querySelector(`[data-st-t-mob="${k}"]`)?.value || "").trim() || k
      };
    });
    if (!anyVis) { cms.tabs.today.visible = true; showToast("חייבת להישאר לפחות לשונית אחת גלויה"); }
    cms.widgets = {
      showSearch: $("stWSearch").checked,
      showWater: $("stWWater").checked,
      showBreath: $("stWBreath").checked,
      showTimer: $("stWTimer").checked,
      showAiCalories: $("stWAiCal").checked,
      showAiMealPlans: $("stWAiPlan").checked,
      showAuditBtn: $("stWAudit").checked
    };
  } else if (activeStudioTab === "theme" && $("stAccDark")) {
    cms.theme = {
      bgDark: $("stBgDark")?.value || "#0b1316",
      surfaceDark: $("stSurfDark")?.value || "#142227",
      textDark: $("stTextDark")?.value || "#edf4f2",
      bgLight: $("stBgLight")?.value || "#f5f8f6",
      surfaceLight: $("stSurfLight")?.value || "#ffffff",
      textLight: $("stTextLight")?.value || "#1c2c28",
      accentDark: $("stAccDark").value,
      accentLight: $("stAccLight").value,
      warmDark: $("stWarmDark").value,
      warmLight: $("stWarmLight").value,
      radius: Number($("stRadius").value) || 18,
      fontScale: Number($("stFontScale").value) || 100,
      customCss: cms.theme?.customCss || ""
    };
  } else if (activeStudioTab === "legal" && $("stFooterText")) {
    cms.legal = {
      footerText: $("stFooterText").value.trim(),
      footerLinkLabel: $("stFooterLink").value.trim(),
      modalTitle: $("stLegalTitle").value.trim(),
      copyrightTitle: $("stCopyTitle").value.trim(),
      copyrightBody: $("stCopyBody").value.trim(),
      disclaimerBody: $("stDiscBody").value.trim(),
      showPopupToGuests: $("stShowPopup").checked
    };
  } else if (activeStudioTab === "firebase" && $("stCustomCodeEnabled")) {
    cms.customCode = {
      enabled: $("stCustomCodeEnabled").checked,
      htmlTop: $("stCustomHtmlTop").value,
      htmlBottom: $("stCustomHtmlBottom").value,
      js: cms.customCode?.js || ""
    };
  } else if (activeStudioTab === "json" && $("stRawJsonArea")) {
    if (!studioHasUnsaved) return true;
    try {
      const parsed = JSON.parse($("stRawJsonArea").value);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("המבנה חייב להיות אובייקט JSON תקין");
      }
      lastJsonRollbackSnapshot = deepClone(state.data);
      state.data = mergeWithDefaults(parsed);
    } catch (err) {
      if ($("stJsonStatus")) {
        $("stJsonStatus").textContent = `❌ שגיאת JSON: ${err.message}`;
        $("stJsonStatus").style.color = "var(--danger)";
      }
      showToast(`❌ שגיאת JSON: ${err.message}`, true);
      return false;
    }
  }
  return true;
}

async function saveCurrentStudioTab({ silent = false, rerender = true } = {}) {
  const valid = applyCurrentStudioTabToStateOnly();
  if (!valid) return false;
  if (!saveData("", { immediate: false })) return false;
  if (rerender) renderAll();
  const ok = await flushCloudSaveNow(!silent);
  if (ok) {
    studioEntrySnapshot = deepClone(state.data);
    studioTouchedCloud = false;
    markStudioDirty(false);
  }
  return ok;
}

async function discardSiteStudioAndClose(opts = {}) {
  const hasDataDiff = Boolean(studioEntrySnapshot) && JSON.stringify(state.data) !== JSON.stringify(studioEntrySnapshot);
  if ((studioHasUnsaved || studioTouchedCloud || hasDataDiff) && !opts.skipConfirm) {
    if (!confirm("לצאת מהסטודיו ללא שמירה ולבטל את השינויים שביצעת כאן?")) return;
  }
  if (studioEntrySnapshot) {
    state.data = mergeWithDefaults(deepClone(studioEntrySnapshot));
    if (studioTouchedCloud || hasDataDiff) {
      saveData("", { immediate: false });
      await flushCloudSaveNow(false);
    }
  }
  studioHasUnsaved = false;
  studioTouchedCloud = false;
  renderAll();
  closeModal("siteStudioModal", opts);
  showToast("↩️ הסטודיו נסגר ללא שמירה — השינויים בוטלו");
}

async function closeSiteStudioSafely(opts = {}) {
  const hasDataDiff = Boolean(studioEntrySnapshot) && JSON.stringify(state.data) !== JSON.stringify(studioEntrySnapshot);
  if (studioHasUnsaved || studioTouchedCloud || hasDataDiff) {
    const saveBeforeClose = confirm("יש שינויים שטרם נשמרו בסטודיו.\n\nאישור = שמור וסגור\nביטול = צא ללא שמירה (בטל שינויים)");
    if (saveBeforeClose) {
      const ok = await saveCurrentStudioTab({ silent: false });
      if (ok) closeModal("siteStudioModal", opts);
    } else {
      await discardSiteStudioAndClose({ ...opts, skipConfirm: true });
    }
    return;
  }
  closeModal("siteStudioModal", opts);
}

function renderSiteStudioTab(tab) {
  activeStudioTab = tab;
  studioHasUnsaved = false;
  const cms = ensureCms();
  const m = state.data.meta;
  const body = $("siteStudioBody");
  if (!body) return;

  document.querySelectorAll("#studioTabsBar [data-studio-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.studioTab === tab);
  });

  const bindDirtyTracking = () => {
    body.querySelectorAll("input, textarea, select").forEach((el) => {
      el.addEventListener("input", () => markStudioDirty(true));
      el.addEventListener("change", () => markStudioDirty(true));
    });
  };

  if (tab === "identity") {
    body.innerHTML = `
      ${state.isAdmin ? `
        <div class="studio-card" style="border-color:var(--border-strong);">
          <h4>👑 סנכרון מהיר בין האתר האישי לאתר הכללי</h4>
          <p style="margin:0 0 9px;font-size:0.82rem;color:var(--text-muted);">
            עריכות אישיות נשמרות בחשבון שלך. טיוטה ציבורית נשמרת במכשיר עד לפרסום מפורש; אין העתקה אוטומטית של תוכן אישי לאתר הכללי.
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${state.editScope.type === "global" ? '<button type="button" id="stPublishToGlobalBtn" class="btn btn-xs btn-warm">🌐 פרסם טיוטה לכולם</button>' : '<button type="button" id="stSyncDesignFromGlobalBtn" class="btn btn-xs btn-soft">📥 משוך עיצוב והגדרות מהאתר הכללי לאישי</button>'}
          </div>
        </div>
      ` : ""}

      <div class="studio-card">
        <h4>🏷️ זהות, כותרות וקישורי האתר</h4>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap;">
          <img id="stLogoPreview" src="${escapeHtml(safeImage(cms.brandIcon, "./icon.svg"))}" alt="לוגו" class="studio-logo-preview">
          <div style="flex:1;min-width:200px;">
            <label style="display:block;font-size:0.8rem;font-weight:700;color:var(--text-muted);margin-bottom:4px;">לוגו ואייקון האתר (קובץ או קישור)</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <input type="text" id="stBrandIconUrl" class="input-field" dir="ltr" style="flex:1;min-width:140px;" value="${escapeHtml(safeImage(cms.brandIcon, "./icon.svg"))}">
              <button type="button" id="stUploadLogoBtn" class="btn btn-xs btn-soft">📷 העלה תמונה</button>
              <button type="button" id="stResetLogoBtn" class="btn btn-xs">↩️ ברירת מחדל</button>
            </div>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>שם האתר</label><input id="stBrandName" class="input-field" value="${escapeHtml(m.brandName || "")}"></div>
          <div class="form-group"><label>תת-כותרת</label><input id="stSubtitle" class="input-field" value="${escapeHtml(m.subtitle || "")}"></div>
        </div>
        <div class="form-group"><label>מוטו אישי</label><textarea id="stMotto" rows="2" class="input-field">${escapeHtml(m.motto || "")}</textarea></div>
        <div class="form-group"><label>טקסט רמז בשורת החיפוש</label><input id="stSearchPh" class="input-field" value="${escapeHtml(cms.searchPlaceholder || "")}"></div>
        <div class="form-row">
          <div class="form-group"><label>יעד כוסות מים ביום</label><input id="stWaterCups" type="number" min="4" max="24" class="input-field" value="${Number(m.waterGoalCups || 10)}"></div>
          <div class="form-group"><label>נפח כוס מים (מ״ל)</label><input id="stCupMl" type="number" min="100" max="600" class="input-field" value="${Number(m.cupMl || 250)}"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>קישור תיקיית תרגילים</label><input id="stDriveEx" class="input-field" dir="ltr" value="${escapeHtml(m.driveExercisesUrl || "")}"></div>
          <div class="form-group"><label>קישור תיקיית מוטיבציה</label><input id="stDriveMot" class="input-field" dir="ltr" value="${escapeHtml(m.driveMotivationUrl || "")}"></div>
        </div>
      </div>

      <div class="studio-card">
        <h4>📢 פס הודעה עליון באתר (אופציונלי)</h4>
        <div class="form-row">
          <label class="studio-check-label"><input type="checkbox" id="stAnnEnabled" ${cms.announcement?.enabled ? "checked" : ""}> הצג פס הודעה בראש האתר</label>
          <select id="stAnnTone" class="input-field">
            <option value="info" ${cms.announcement?.tone === "info" ? "selected" : ""}>🌿 רגוע (ירוק/טורקיז)</option>
            <option value="warm" ${cms.announcement?.tone === "warm" ? "selected" : ""}>✨ מודגש (זהב חם)</option>
            <option value="danger" ${cms.announcement?.tone === "danger" ? "selected" : ""}>⚠️ התראה (אדום עדין)</option>
          </select>
        </div>
        <div class="form-group" style="margin-top:8px;margin-bottom:0;">
          <label>תוכן ההודעה</label>
          <input id="stAnnText" class="input-field" placeholder="למשל: גרסה חדשה זמינה באתר! נוספו תרגילים חדשים..." value="${escapeHtml(cms.announcement?.text || "")}">
        </div>
      </div>
    `;

    $("stUploadLogoBtn").onclick = () => $("brandIconUploadInput").click();
    $("stResetLogoBtn").onclick = () => {
      $("stBrandIconUrl").value = "./icon.svg";
      $("stLogoPreview").src = "./icon.svg";
      markStudioDirty(true);
    };
    $("stPublishToGlobalBtn")?.addEventListener("click", publishPublicTemplate);
    $("stSyncDesignFromGlobalBtn")?.addEventListener("click", async () => {
      if (!state.globalTemplate) return;
      state.data.cms = mergeCmsConfig(state.globalTemplate.cms);
      state.data.meta.brandName = state.globalTemplate.meta.brandName;
      state.data.meta.subtitle = state.globalTemplate.meta.subtitle;
      state.data.meta.motto = state.globalTemplate.meta.motto;
      state.data.meta.banners = deepClone(state.globalTemplate.meta.banners);
      saveData("", { immediate: false });
      renderAll();
      await flushCloudSaveNow(true);
      renderSiteStudioTab("identity");
    });
    bindDirtyTracking();
    return;
  }

  if (tab === "banners") {
    const keys = ["today", "guides", "fitness", "nutrition", "home", "journal"];
    const secLabels = {
      todayPhases: "כותרת מדור: זרימת היום (היום שלי)",
      nutritionRecipes: "כותרת מדור: מתכונים (תזונה)",
      nutritionFoods: "כותרת מדור: מאגר מזונות (תזונה)",
      nutritionSupps: "כותרת מדור: תוספי תזונה (תזונה)",
      homeMaint: "כותרת מדור: לוח תחזוקה (בית/רכב)",
      homeChecklists: "כותרת מדור: צ׳ק-ליסטים (בית/רכב)",
      journalCheckups: "כותרת מדור: ביקורות רפואיות (יומן)"
    };
    body.innerHTML = `
      <div class="studio-card">
        <h4>🖼️ באנרים ראשיים (טקסט ותמונה בכל עמוד)</h4>
        ${keys.map((k) => {
          const bt = cms.bannersText?.[k] || {};
          const imgVal = m.banners?.[k] || DEFAULT_LIFE_DATA.meta.banners[k] || "";
          return `
            <div class="studio-item-row" style="flex-direction:column;align-items:stretch;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>${escapeHtml((cms.tabs?.[k]?.icon || "") + " " + (cms.tabs?.[k]?.label || k))}</strong>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-xs btn-soft" data-st-upload-banner="${k}">📷 העלה תמונה</button>
                  <button type="button" class="btn btn-xs" data-st-reset-banner="${k}">↩️ תמונת ברירת מחדל</button>
                </div>
              </div>
              <div class="form-row">
                <input class="input-field" data-st-b-eye="${k}" placeholder="${k === "today" ? "שורת על (ריק = תאריך אוטומטי)" : "שורת על קטנה"}" value="${escapeHtml(bt.eyebrow || "")}">
                <input class="input-field" data-st-b-title="${k}" placeholder="${k === "today" ? "כותרת (ריק = ברכה אוטומטית)" : "כותרת ראשית"}" value="${escapeHtml(bt.title || "")}">
              </div>
              <textarea rows="2" class="input-field" data-st-b-desc="${k}" placeholder="${k === "today" ? "תיאור (ריק = מוטו האתר)" : "תיאור הבאנר"}">${escapeHtml(bt.desc || "")}</textarea>
              <input class="input-field" dir="ltr" data-st-b-img="${k}" placeholder="קישור לתמונה או Base64" value="${escapeHtml(imgVal)}">
            </div>
          `;
        }).join("")}
      </div>

      <div class="studio-card">
        <h4>📝 כותרות מדורים באתר</h4>
        ${Object.entries(secLabels).map(([sk, lbl]) => `
          <div class="form-group">
            <label>${escapeHtml(lbl)}</label>
            <input class="input-field" data-st-sec="${sk}" value="${escapeHtml(cms.sectionTitles?.[sk] || "")}">
          </div>
        `).join("")}
      </div>
    `;

    body.querySelectorAll("[data-st-upload-banner]").forEach((btn) => {
      btn.onclick = () => {
        state.pendingBannerKey = btn.dataset.stUploadBanner;
        $("bannerImageUploadInput").click();
      };
    });
    body.querySelectorAll("[data-st-reset-banner]").forEach((btn) => {
      btn.onclick = () => {
        const k = btn.dataset.stResetBanner;
        const defImg = DEFAULT_LIFE_DATA.meta.banners[k] || "./calm-hero.svg";
        const inp = body.querySelector(`[data-st-b-img="${k}"]`);
        if (inp) inp.value = defImg;
        markStudioDirty(true);
      };
    });
    bindDirtyTracking();
    return;
  }

  if (tab === "nav") {
    const tabKeys = ["today", "guides", "fitness", "nutrition", "home", "journal"];
    const w = cms.widgets || {};
    body.innerHTML = `
      <div class="studio-card">
        <h4>🧭 לשוניות ניווט (אייקון, שם והצגה/הסתרה)</h4>
        ${tabKeys.map((k) => {
          const t = cms.tabs?.[k] || {};
          return `
            <div class="studio-item-row">
              <label style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:0.83rem;">
                <input type="checkbox" data-st-t-vis="${k}" ${t.visible !== false ? "checked" : ""}> הצג
              </label>
              <input class="input-field" style="width:62px;text-align:center;" data-st-t-icon="${k}" value="${escapeHtml(t.icon || "")}" title="אייקון">
              <input class="input-field" style="flex:1;min-width:130px;" data-st-t-lbl="${k}" value="${escapeHtml(t.label || "")}" placeholder="שם במחשב">
              <input class="input-field" style="width:110px;" data-st-t-mob="${k}" value="${escapeHtml(t.mobileLabel || "")}" placeholder="שם בטלפון">
            </div>
          `;
        }).join("")}
      </div>

      <div class="studio-card">
        <h4>👁️ הצגה והסתרה של כלים ורכיבים</h4>
        <div class="studio-check-grid">
          <label class="studio-check-label"><input type="checkbox" id="stWSearch" ${w.showSearch !== false ? "checked" : ""}> 🔍 שורת חיפוש גלובלית</label>
          <label class="studio-check-label"><input type="checkbox" id="stWWater" ${w.showWater !== false ? "checked" : ""}> 💧 ווידג׳ט שתיית מים</label>
          <label class="studio-check-label"><input type="checkbox" id="stWBreath" ${w.showBreath !== false ? "checked" : ""}> 🌬️ מנחה נשימה רגוע</label>
          <label class="studio-check-label"><input type="checkbox" id="stWTimer" ${w.showTimer !== false ? "checked" : ""}> ⏱️ טיימר מיקוד ומנוחה</label>
          <label class="studio-check-label"><input type="checkbox" id="stWAiCal" ${w.showAiCalories !== false ? "checked" : ""}> 🔥 מעקב קלוריות AI</label>
          <label class="studio-check-label"><input type="checkbox" id="stWAiPlan" ${w.showAiMealPlans !== false ? "checked" : ""}> 🤖 מחולל תפריטים AI</label>
          <label class="studio-check-label"><input type="checkbox" id="stWAudit" ${w.showAuditBtn !== false ? "checked" : ""}> 🔬 כפתור "מה תוקן?"</label>
        </div>
      </div>

      <div class="studio-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h4 style="margin:0;">🌬️ מצבי נשימה מובנים</h4>
          <button type="button" id="stAddBreathBtn" class="btn btn-xs btn-soft">+ מצב נשימה</button>
        </div>
        ${(cms.breathModes || []).map((bm, i) => `
          <div class="studio-item-row">
            <span><strong>${escapeHtml(bm.label)}</strong> (${escapeHtml(bm.pattern)})</span>
            <div style="display:flex;gap:5px;">
              <button type="button" class="btn btn-xs" data-st-edit-bm="${i}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-st-del-bm="${i}">✕</button>
            </div>
          </div>
        `).join("")}
      </div>

      <div class="studio-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h4 style="margin:0;">⏱️ כפתורי קיצור לטיימר</h4>
          <button type="button" id="stAddTimerBtn" class="btn btn-xs btn-soft">+ קיצור טיימר</button>
        </div>
        ${(cms.timerPresets || []).map((tp, i) => `
          <div class="studio-item-row">
            <span><strong>${escapeHtml(tp.label)}</strong> — ${escapeHtml(tp.name)} (${Number(tp.sec)} ש׳)</span>
            <div style="display:flex;gap:5px;">
              <button type="button" class="btn btn-xs" data-st-edit-tp="${i}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-st-del-tp="${i}">✕</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    const editBreath = (idx = null) => {
      const ex = idx !== null ? cms.breathModes[idx] : null;
      openEditorModal({
        title: ex ? "✏️ עריכת מצב נשימה" : "➕ מצב נשימה חדש",
        fields: [
          { name: "label", label: "שם המצב", value: ex?.label || "", placeholder: "למשל: רגיעה 4-4-6", required: true },
          { name: "pattern", label: "קצב (שאיפה-עצירה-נשיפה בשניות)", dir: "ltr", value: ex?.pattern || "4-4-6", required: true }
        ],
        onSave: (v) => {
          const pat = /^\d+-\d+-\d+$/.test(v.pattern.trim()) ? v.pattern.trim() : "4-4-6";
          if (ex) Object.assign(ex, { label: v.label.trim(), pattern: pat });
          else cms.breathModes.push({ id: uid("bm"), label: v.label.trim(), pattern: pat });
          saveData("✅ מצבי הנשימה עודכנו");
          applyCmsToDom();
          renderSiteStudioTab("nav");
        }
      });
    };
    $("stAddBreathBtn").onclick = () => editBreath(null);
    body.querySelectorAll("[data-st-edit-bm]").forEach((b) => { b.onclick = () => editBreath(Number(b.dataset.stEditBm)); });
    body.querySelectorAll("[data-st-del-bm]").forEach((b) => {
      b.onclick = () => {
        if (cms.breathModes.length <= 1) return showToast("חייב להישאר לפחות מצב נשימה אחד", true);
        cms.breathModes.splice(Number(b.dataset.stDelBm), 1);
        saveData("הוסר"); applyCmsToDom(); renderSiteStudioTab("nav");
      };
    });

    const editTimer = (idx = null) => {
      const ex = idx !== null ? cms.timerPresets[idx] : null;
      openEditorModal({
        title: ex ? "✏️ עריכת קיצור טיימר" : "➕ קיצור טיימר חדש",
        fields: [
          { name: "label", label: "כיתוב על הכפתור", value: ex?.label || "", placeholder: "למשל: 10 דק׳", required: true },
          { name: "name", label: "תיאור מלא בתגית", value: ex?.name || "", placeholder: "למשל: הפסקה קצרה 10 דק׳", required: true },
          { name: "sec", label: "משך זמן בשניות", type: "number", value: ex?.sec || 300, required: true }
        ],
        onSave: (v) => {
          const item = { id: ex?.id || uid("tp"), label: v.label.trim(), name: v.name.trim(), sec: Math.max(5, Number(v.sec) || 60) };
          if (ex) Object.assign(ex, item);
          else cms.timerPresets.push(item);
          saveData("✅ קיצורי הטיימר עודכנו");
          applyCmsToDom();
          renderSiteStudioTab("nav");
        }
      });
    };
    $("stAddTimerBtn").onclick = () => editTimer(null);
    body.querySelectorAll("[data-st-edit-tp]").forEach((b) => { b.onclick = () => editTimer(Number(b.dataset.stEditTp)); });
    body.querySelectorAll("[data-st-del-tp]").forEach((b) => {
      b.onclick = () => {
        cms.timerPresets.splice(Number(b.dataset.stDelTp), 1);
        saveData("הוסר"); applyCmsToDom(); renderSiteStudioTab("nav");
      };
    });
    bindDirtyTracking();
    return;
  }

  if (tab === "theme") {
    const th = cms.theme || {};
    body.innerHTML = `
      <div class="studio-card">
        <h4>🎨 צבעים, רקעים, עיגול פינות וגודל גופן (תצוגה חיה)</h4>
        <div class="studio-color-grid" style="margin-bottom:12px;">
          <label class="studio-color-box"><span>רקע ראשי (כהה)</span><input type="color" id="stBgDark" value="${escapeHtml(th.bgDark || "#0b1316")}"></label>
          <label class="studio-color-box"><span>רקע כרטיסים (כהה)</span><input type="color" id="stSurfDark" value="${escapeHtml(th.surfaceDark || "#142227")}"></label>
          <label class="studio-color-box"><span>צבע טקסט (כהה)</span><input type="color" id="stTextDark" value="${escapeHtml(th.textDark || "#edf4f2")}"></label>
          <label class="studio-color-box"><span>צבע ראשי (כהה)</span><input type="color" id="stAccDark" value="${escapeHtml(th.accentDark || "#6ec4a8")}"></label>
          <label class="studio-color-box"><span>הדגשה חמה (כהה)</span><input type="color" id="stWarmDark" value="${escapeHtml(th.warmDark || "#dfbe8f")}"></label>
          <label class="studio-color-box"><span>רקע ראשי (בהיר)</span><input type="color" id="stBgLight" value="${escapeHtml(th.bgLight || "#f5f8f6")}"></label>
          <label class="studio-color-box"><span>רקע כרטיסים (בהיר)</span><input type="color" id="stSurfLight" value="${escapeHtml(th.surfaceLight || "#ffffff")}"></label>
          <label class="studio-color-box"><span>צבע טקסט (בהיר)</span><input type="color" id="stTextLight" value="${escapeHtml(th.textLight || "#1c2c28")}"></label>
          <label class="studio-color-box"><span>צבע ראשי (בהיר)</span><input type="color" id="stAccLight" value="${escapeHtml(th.accentLight || "#2f7d66")}"></label>
          <label class="studio-color-box"><span>הדגשה חמה (בהיר)</span><input type="color" id="stWarmLight" value="${escapeHtml(th.warmLight || "#b58443")}"></label>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>עיגול פינות כרטיסים: <strong id="stRadVal">${Number(th.radius || 18)}px</strong></label>
            <input type="range" id="stRadius" min="8" max="28" value="${Number(th.radius || 18)}" style="width:100%;accent-color:var(--accent);">
          </div>
          <div class="form-group">
            <label>גודל טקסט כללי: <strong id="stFontVal">${Number(th.fontScale || 100)}%</strong></label>
            <input type="range" id="stFontScale" min="85" max="120" value="${Number(th.fontScale || 100)}" style="width:100%;accent-color:var(--accent);">
          </div>
        </div>
      </div>

      <div class="studio-card">
        <h4>💻 CSS מותאם אישית</h4>
        <p>ערכי CSS חופשיים אינם מורצים יותר. צבעים, עיגול פינות וגודל כתב נערכים כאן.</p>
      </div>

      <button type="button" id="stResetThemeBtn" class="btn btn-xs btn-danger">↩️ אפס עיצוב לברירת המחדל</button>
    `;

    const previewLive = () => {
      $("stRadVal").textContent = `${$("stRadius").value}px`;
      $("stFontVal").textContent = `${$("stFontScale").value}%`;
      applyCmsTheme({
        bgDark: $("stBgDark").value,
        surfaceDark: $("stSurfDark").value,
        textDark: $("stTextDark").value,
        bgLight: $("stBgLight").value,
        surfaceLight: $("stSurfLight").value,
        textLight: $("stTextLight").value,
        accentDark: $("stAccDark").value,
        accentLight: $("stAccLight").value,
        warmDark: $("stWarmDark").value,
        warmLight: $("stWarmLight").value,
        radius: Number($("stRadius").value),
        fontScale: Number($("stFontScale").value),
        customCss: cms.theme?.customCss || ""
      });
      markStudioDirty(true);
    };
    ["stBgDark", "stSurfDark", "stTextDark", "stBgLight", "stSurfLight", "stTextLight", "stAccDark", "stAccLight", "stWarmDark", "stWarmLight", "stRadius", "stFontScale"].forEach((id) => {
      $(id).addEventListener("input", previewLive);
    });
    $("stResetThemeBtn").onclick = async () => {
      cms.theme = deepClone(DEFAULT_LIFE_DATA.cms.theme);
      saveData("", { immediate: false });
      applyCmsToDom();
      await flushCloudSaveNow(true);
      renderSiteStudioTab("theme");
    };
    return;
  }

  if (tab === "legal") {
    const lg = cms.legal || {};
    body.innerHTML = `
      <div class="studio-card">
        <h4>⚖️ פוטר תחתון וחלון זכויות יוצרים</h4>
        <div class="form-group">
          <label>טקסט פוטר תחתון (השתמש ב-{year} לשנה אוטומטית)</label>
          <input id="stFooterText" class="input-field" value="${escapeHtml(lg.footerText || "")}">
        </div>
        <div class="form-group">
          <label>טקסט כפתור תנאי שימוש בפוטר</label>
          <input id="stFooterLink" class="input-field" value="${escapeHtml(lg.footerLinkLabel || "")}">
        </div>
        <div class="form-group">
          <label>כותרת חלון זכויות היוצרים</label>
          <input id="stLegalTitle" class="input-field" value="${escapeHtml(lg.modalTitle || "")}">
        </div>
        <div class="form-group">
          <label>שורת כותרת זכויות מודגשת</label>
          <input id="stCopyTitle" class="input-field" value="${escapeHtml(lg.copyrightTitle || "")}">
        </div>
        <div class="form-group">
          <label>טקסט זכויות יוצרים</label>
          <textarea id="stCopyBody" rows="3" class="input-field">${escapeHtml(lg.copyrightBody || "")}</textarea>
        </div>
        <div class="form-group">
          <label>הבהרת אחריות</label>
          <textarea id="stDiscBody" rows="3" class="input-field">${escapeHtml(lg.disclaimerBody || "")}</textarea>
        </div>
        <label class="studio-check-label">
          <input type="checkbox" id="stShowPopup" ${lg.showPopupToGuests !== false ? "checked" : ""}>
          הצג חלון אישור זכויות יוצרים בכניסה ראשונה למבקרים חדשים
        </label>
      </div>

      <div class="studio-card">
        <h4>👁️ פאנלים ובאנרים שהוסתרו בלחיצה ארוכה</h4>
        ${(cms.hiddenBlocks || []).length ? `
          ${(cms.hiddenBlocks || []).map((bk) => `
            <div class="studio-item-row">
              <span>${escapeHtml(getCmsBlockLabel(bk))}</span>
              <button type="button" class="btn btn-xs btn-primary" data-st-unhide-block="${escapeHtml(bk)}">👁️ הצג מחדש</button>
            </div>
          `).join("")}
        ` : `<p style="margin:0;font-size:0.82rem;color:var(--text-muted);">כל הבאנרים והפאנלים מוצגים כרגע.</p>`}
      </div>

      <div class="studio-card">
        <h4>🎯 טקסטים חופשיים שנערכו בלחיצה</h4>
        <p style="margin:0 0 8px;font-size:0.82rem;color:var(--text-muted);">
          נשמרו כרגע <strong>${Object.keys(cms.textOverrides || {}).length}</strong> שינויי טקסט מותאמים.
        </p>
        <button type="button" id="stClearTextOverridesBtn" class="btn btn-xs btn-danger">↩️ אפס את כל שינויי הטקסט החופשי</button>
      </div>
    `;

    body.querySelectorAll("[data-st-unhide-block]").forEach((btn) => {
      btn.onclick = async () => {
        const key = btn.dataset.stUnhideBlock;
        cms.hiddenBlocks = (cms.hiddenBlocks || []).filter((x) => x !== key);
        saveData("👁️ הפאנל הוחזר להצגה", { immediate: false });
        applyCmsToDom();
        await flushCloudSaveNow(false);
        renderSiteStudioTab("legal");
      };
    });

    $("stClearTextOverridesBtn").onclick = async () => {
      cms.textOverrides = {};
      cms.linkOverrides = {};
      cms.panelStyles = {};
      saveData("", { immediate: false });
      applyCmsToDom();
      await flushCloudSaveNow(true);
      renderSiteStudioTab("legal");
    };
    bindDirtyTracking();
    return;
  }

  if (tab === "firebase") {
    const cc = cms.customCode || {};
    body.innerHTML = `
      <div class="studio-card">
        <h4>☁️ Google ו-Firebase</h4>
        <p>החשבון שלך מחובר באמצעות Google. רק בעל החשבון יכול לקרוא או לשנות את הגיבוי האישי ואת הכספת שלו. הרשאת מנהל אתר אינה מעניקה גישה לנתוני משתמשים.</p>
        <p>הוראות לבעל האתר נמצאות בקובץ <code>FIREBASE-SETUP-HE.md</code> המצורף לחבילת האתר.</p>
        ${state.editScope.type === "global" ? '<p>פרסום טיוטה משפיע על האתר הציבורי. לפני פרסום יש לבדוק שאין בטיוטה תוכן פרטי.</p><button type="button" class="btn btn-xs" id="legacyGlobalBtn">פתח תבנית ציבורית קודמת כטיוטה לבדיקה</button>' : ''}
      </div>
      <div class="studio-card">
        <h4>✍️ בלוקים של טקסט מעוצב</h4>
        <p>HTML מוגבל לכותרות, פסקאות ורשימות. קוד JavaScript, סגנונות CSS חופשיים, שדות וקישורים מוטמעים אינם מורצים, כדי להגן על הנתונים של המבקרים.</p>
        <label class="studio-check-label"><input type="checkbox" id="stCustomCodeEnabled" ${cc.enabled !== false ? "checked" : ""}>הצג בלוקים מותאמים</label>
        <label for="stCustomHtmlTop">בלוק עליון</label>
        <textarea id="stCustomHtmlTop" class="input-field" dir="ltr" rows="4">${escapeHtml(cc.htmlTop || "")}</textarea>
        <label for="stCustomHtmlBottom">בלוק תחתון</label>
        <textarea id="stCustomHtmlBottom" class="input-field" dir="ltr" rows="4">${escapeHtml(cc.htmlBottom || "")}</textarea>
      </div>`;
    bindDirtyTracking();
    $("legacyGlobalBtn")?.addEventListener("click", importLegacyPublicDraft);
    return;
  }

  if (tab === "json") {
    body.innerHTML = `
      <div class="studio-card">
        <h4>🧬 עורך JSON מלא — שליטה ב-100% בכל נתוני האתר</h4>
        <p style="margin:0 0 8px;font-size:0.83rem;color:var(--text-muted);">
          לפני כל שמירה נשמרת אוטומטית גרסת גיבוי לשחזור מיידי. לחץ למטה על "💾 שמור עכשיו" או "✅ שמור וסגור" להחלה.
        </p>
        <textarea id="stRawJsonArea" class="input-field studio-json-area">${escapeHtml(JSON.stringify(state.data, null, 2))}</textarea>
        <div id="stJsonStatus" style="font-size:0.82rem;margin-top:6px;font-weight:700;"></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="stFormatJsonBtn" class="btn btn-xs btn-soft">✨ בדוק וסדר פורמט</button>
        <button type="button" id="stCopyJsonBtn" class="btn btn-xs">📋 העתק</button>
        <button type="button" id="stRollbackJsonBtn" class="btn btn-xs btn-warm" ${lastJsonRollbackSnapshot ? "" : "hidden"}>↩️ שחזר גרסה קודמת</button>
      </div>
    `;

    $("stFormatJsonBtn").onclick = () => {
      try {
        const parsed = JSON.parse($("stRawJsonArea").value);
        $("stRawJsonArea").value = JSON.stringify(parsed, null, 2);
        $("stJsonStatus").textContent = "✅ JSON תקין ומסודר";
        $("stJsonStatus").style.color = "var(--accent)";
      } catch (err) {
        $("stJsonStatus").textContent = `❌ שגיאת תחביר JSON: ${err.message}`;
        $("stJsonStatus").style.color = "var(--danger)";
      }
    };
    $("stCopyJsonBtn").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("stRawJsonArea").value);
        showToast("📋 הועתק ללוח");
      } catch {
        showToast("לא ניתן להעתיק אוטומטית", true);
      }
    };
    $("stRollbackJsonBtn").onclick = async () => {
      if (!lastJsonRollbackSnapshot) return;
      state.data = deepClone(lastJsonRollbackSnapshot);
      lastJsonRollbackSnapshot = null;
      saveData("", { immediate: false });
      renderAll();
      await flushCloudSaveNow(true);
      renderSiteStudioTab("json");
    };
    bindDirtyTracking();
  }
}

function compressImage(file, maxW = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `MH-LIFEWISE-Backup-${todayIso()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("📤 גיבוי JSON ירד למכשיר");
}

function exportTxt() {
  const lines = [
    `=== ${state.data.meta.brandName} — ${state.data.meta.subtitle} ===`,
    `תאריך ייצוא: ${todayIso()}`,
    `מוטו: ${state.data.meta.motto}`,
    "",
    "--- זרימה יומית ---"
  ];
  (state.data.dailyPhases || []).forEach((ph) => {
    lines.push(`\n[${ph.title}]`);
    (ph.items || []).forEach((it) => lines.push(`  - [${it.done ? "V" : " "}] ${it.text}`));
  });
  lines.push("\n--- מדריכים והרגלים ---");
  (state.data.guides || []).forEach((g) => {
    lines.push(`\n[${g.category}] ${g.title}`);
    (g.points || []).forEach((pt) => lines.push(`  • ${pt}`));
  });
  lines.push("\n--- תוכניות אימון ---");
  (state.data.workouts || []).forEach((w) => {
    lines.push(`\n[${w.name}] (${w.tag})`);
    (w.exercises || []).forEach((ex) => lines.push(`  • ${ex.name}: ${ex.sets} × ${ex.reps} (מנוחה: ${ex.rest})`));
  });
  lines.push("\n--- תחזוקת בית ורכב ---");
  (state.data.maintenance || []).forEach((m) => lines.push(`  • ${m.title} (כל ${m.intervalDays} יום | אחרון: ${m.lastDone || "-"}) — ${m.details}`));

  if ((state.data.calorieLogs || []).length) {
    lines.push("\n--- מעקב קלוריות אחרון ---");
    state.data.calorieLogs.slice(0, 40).forEach((c) =>
      lines.push(`  • [${c.date} | ${c.meal}] ${c.name}: ${c.calories} קק״ל | חלבון ${c.protein}ג׳ | פחמימה ${c.carbs}ג׳ | שומן ${c.fat}ג׳`)
    );
  }
  if ((state.data.aiMealPlans || []).length) {
    lines.push("\n--- תפריטי AI שמורים ---");
    state.data.aiMealPlans.forEach((pl) => {
      lines.push(`\n[${pl.title}] (${pl.totalCalories} קק״ל | חלבון ${pl.totalProtein}ג׳)`);
      (pl.meals || []).forEach((m) => lines.push(`  - ${m.meal}: ${m.name} (${m.portions}) — ${m.calories} קק״ל`));
    });
  }
  if ((state.data.checkups || []).length) {
    lines.push("\n--- ביקורות רפואיות ---");
    state.data.checkups.forEach((c) => lines.push(`  • ${c.doctor} (${c.frequency}) | אחרון: ${c.lastDate || "-"} | הבא: ${c.nextDate || "-"}`));
  }
  if ((state.data.journalEntries || []).length) {
    lines.push("\n--- יומן אישי ---");
    state.data.journalEntries.slice(0, 30).forEach((j) => lines.push(`  • [${j.date}] תודה: ${j.gratitude || "-"} | מחר: ${j.tomorrow || "-"}`));
  }
  if ((state.data.painLogs || []).length) {
    lines.push("\n--- יומן כאבים ---");
    state.data.painLogs.slice(0, 30).forEach((p) => lines.push(`  • [${p.date}] ${p.area} (${p.level}/10): ${p.notes || "-"}`));
  }

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `MH-LIFEWISE-Guide-${todayIso()}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("📄 קובץ טקסט קריא ירד למכשיר");
}

// =========================================================================
// Multi-User Google Auth + Admin Global & User Management (Firebase)
// =========================================================================
async function initFirebaseCloud() {
  const cfg = getActiveFirebaseConfig();
  if (!cfg) { updateAuthAndScopeUi(); return; }

  try {
    const [appMod, authMod, fsMod] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
    ]);
    state.fb.mod = { appMod, authMod, fsMod };
    state.fb.app = appMod.initializeApp(cfg);
    state.fb.auth = authMod.getAuth(state.fb.app);
    state.fb.db = fsMod.getFirestore(state.fb.app);
    // הרצת בדיקות מקומית בלבד: ?fbemulator=1 על localhost מחבר לאמולטורי Firebase
    if ((location.hostname === "127.0.0.1" || location.hostname === "localhost")
        && new URLSearchParams(location.search).get("fbemulator") === "1") {
      authMod.connectAuthEmulator(state.fb.auth, "http://127.0.0.1:9099", { disableWarnings: true });
      fsMod.connectFirestoreEmulator(state.fb.db, "127.0.0.1", 8788);
    }
    state.fb.initError = "";

    authMod.getRedirectResult(state.fb.auth).then((res) => {
      if (res?.user) showToast("✅ התחברת בהצלחה עם Google!");
    }).catch((err) => {
      if (err?.code && err.code !== "auth/popup-closed-by-user") {
        showToast(`❌ שגיאת התחברות: ${err.message}`, true);
      }
    });

    const globalRef = fsMod.doc(state.fb.db, "lifeOsGlobal", PUBLIC_TEMPLATE_ID);
    state.fb.unsubGlobal = fsMod.onSnapshot(globalRef, (snap) => {
      state.globalTemplate = snap.exists()
        ? mergeWithDefaults(publicTemplate(snap.data()))
        : deepClone(DEFAULT_LIFE_DATA);
      if (state.editScope.type === "guest") {
        state.data = getGuestData();
        renderAll();
      } else if (state.editScope.type === "personal" && state.cloudSyncStatus === "ready" && !state.editMode && !studioHasUnsaved) {
        state.data = deepClone(state.globalTemplate);
        renderAll();
      }
    }, () => {});

    authMod.onAuthStateChanged(state.fb.auth, async (user) => {
      const authEpoch = ++accountAuthEpoch;
      changingScope = false;
      parkCurrentScope();
      state.fb.user = null;
      state.isAdmin = false;
      authAdminUnsub?.();
      authAdminUnsub = null;
      vaultCtl.handleSignOut();
      state.editScope = { type: "guest", uid: null, label: "תצוגת אורח" };
      state.data = getGuestData();
      loadLocalUiInScope(null);
      updateCloudSyncUi("idle");
      updateAuthAndScopeUi();
      renderAll();
      if (!user) { state.pendingPostLoginEdit = false; return; }
      // The app only accepts a verified Google provider session. Rules verify the same independently.
      let token;
      try { token = await user.getIdTokenResult(); } catch (_) { return; }
      if (authEpoch !== accountAuthEpoch) return;
      if (token.signInProvider !== "google.com" || !user.emailVerified || token.claims?.firebase?.tenant) {
        showToast("הענן זמין בחשבון Google מאומת בלבד.", true);
        await authMod.signOut(state.fb.auth);
        return;
      }
      state.fb.user = user;
      const roleRef = fsMod.doc(state.fb.db, ADMIN_ROLES, user.uid);
      const setRole = (snap) => {
        if (authEpoch !== accountAuthEpoch || snap.metadata.fromCache) return;
        state.isAdmin = snap.exists() && snap.data().enabled === true;
        if (!state.isAdmin && state.editScope.type === "global") {
          const authEpochAtRevocation = accountAuthEpoch;
          setEditMode(false);
          queueMicrotask(() => { if (authEpochAtRevocation === accountAuthEpoch && !changingScope) switchEditScope({ type: "personal", uid: user.uid }); });
        }
        if (state.isAdmin) closeModal("legalNoticeModal", { skipHistoryBack: true });
        updateAuthAndScopeUi();
      };
      authAdminUnsub = fsMod.onSnapshot(roleRef, setRole, () => {});
      closeModal("authRequiredModal", { skipHistoryBack: true });
      vaultCtl.attachCloud(fsMod, state.fb.db);
      vaultCtl.handleSignIn(user);
      await switchEditScope({ type: "personal", uid: user.uid });
      if (authEpoch !== accountAuthEpoch) return;
      if (authEpoch === accountAuthEpoch && state.pendingPostLoginEdit) {
        state.pendingPostLoginEdit = false;
        if (canEditNow()) setEditMode(true);
      }
    });
  } catch (err) {
    state.fb.initError = err?.message || String(err);
    console.warn("Firebase init skipped:", err);
  }
}

function getGuestData() {
  const fresh = deepClone(state.globalTemplate);
  if (!localStorage.getItem(STORAGE_GUEST_KEY)) return fresh;
  const guest = loadScopedLocalData(STORAGE_GUEST_KEY);
  const copyTick = (rows, old) => {
    const done = new Map((old || []).map((r) => [r.id, r.done]));
    for (const row of rows || []) if (done.has(row.id)) row.done = Boolean(done.get(row.id));
  };
  for (const ph of fresh.dailyPhases) copyTick(ph.items, guest.dailyPhases.find((r) => r.id === ph.id)?.items);
  for (const w of fresh.workouts) copyTick(w.exercises, guest.workouts.find((r) => r.id === w.id)?.exercises);
  for (const cl of fresh.checklists) copyTick(cl.items, guest.checklists.find((r) => r.id === cl.id)?.items);
  for (const k of ["userWeightKg", "userHeightCm", "userAge", "userGender", "activityLevel", "userGoal", "dietPrefs"]) {
    fresh.meta[k] = guest.meta[k];
  }
  return fresh;
}

function parkCurrentScope() {
  ++scopeEpoch;
  clearAiTest();
  aiFormDirty = false;
  confirmedPersonalScope = false;
  state.activeSavePromise = null;
  state.pendingBannerKey = null;
  stopBreathing();
  clearInterval(state.timerIntervalId);
  state.timerRunning = false;
  state.timerSeconds = state.timerInitial = 1500;
  updateTimerDisplay();
  clearInterval(state.restIntervalId);
  if ($("restTimerDock")) $("restTimerDock").hidden = true;
  clearTimeout(state.cloudSaveTimer);
  state.cloudSaveTimer = null;
  state.fb.unsubDoc?.();
  state.fb.unsubDoc = null;
  setEditMode(false);
  closeCmsQuickMenu();
  // Do not let a form or an asynchronous result from one account appear in the next.
  for (const el of document.querySelectorAll(".modal-backdrop.open:not(#legalNoticeModal):not(#authRequiredModal)")) {
    closeModal(el.id, { skipHistoryBack: true });
  }
  studioEntrySnapshot = null;
  lastJsonRollbackSnapshot = null;
  studioHasUnsaved = false;
  studioTouchedCloud = false;
  if ($("siteStudioBody")) $("siteStudioBody").replaceChildren();
  if ($("editorModalFields")) $("editorModalFields").replaceChildren();
  currentEditorOnSubmit = null;
  if ($("cloudUserBox")) $("cloudUserBox").replaceChildren();
  if ($("headerUserAvatar")) $("headerUserAvatar").removeAttribute("src");
  $("globalSearchInput").value = "";
  runGlobalSearch("");
  for (const form of document.querySelectorAll("main form")) form.reset();
  for (const id of ["aiFoodInput", "aiPlanFocusInput", "vaultUnlockPass", "aiKeyGemini", "aiKeyGroq", "aiKeyOpenRouter"]) {
    if ($(id)) $(id).value = "";
  }
  for (const id of ["aiFoodStatus", "aiPlanStatus", "aiDayAdviceBox"]) if ($(id)) $(id).textContent = "";
  if ($("aiDayAdviceBox")) $("aiDayAdviceBox").hidden = true;
  state.pendingFoodImgBase64 = null;
  if ($("aiFoodImgPreview")) $("aiFoodImgPreview").removeAttribute("src");
  if ($("aiFoodImgPreviewWrap")) $("aiFoodImgPreviewWrap").hidden = true;
}

async function switchEditScope(nextScope) {
  const { user, db, mod } = state.fb;
  if (!db || !mod || !user || changingScope) return false;
  if (nextScope.type === "global" ? !state.isAdmin : nextScope.type !== "personal" || nextScope.uid !== user.uid) return false;
  if (studioHasUnsaved && !confirm("יש שינויים שטרם נשמרו בטופס. לעבור ולסגור אותו?")) return false;
  const authEpoch = accountAuthEpoch;
  changingScope = true;
  try {
    if (state.editScope.type === "personal" && isLocalDirty()) await flushCloudSaveNow(false);
    if (authEpoch !== accountAuthEpoch || (nextScope.type === "global" && !state.isAdmin)) return false;
    const wasEditing = state.editMode;
    parkCurrentScope();
    const epoch = scopeEpoch;
    const { doc, onSnapshot, getDocFromServer } = mod.fsMod;
    state.editScope = { ...nextScope, label: nextScope.type === "global" ? "האתר הכללי" : (user.displayName || user.email) };
    const scopeKey = getCurrentStorageKey();
    const isGlobal = nextScope.type === "global";
    loadLocalUiInScope(user.uid, isGlobal);
    const targetRef = isGlobal ? doc(db, "lifeOsGlobal", PUBLIC_TEMPLATE_ID) : doc(db, "lifeOsUsers", user.uid);
    updateCloudSyncUi("idle");
    if (isGlobal) {
      let draft = null;
      try { draft = JSON.parse(localStorage.getItem(scopeKey) || "null"); } catch (_) {}
      state.data = draft?.data ? mergeWithDefaults(draft.data) : deepClone(state.globalTemplate);
      publicBase = typeof draft?.base === "string" ? draft.base : null;
      if (!draft?.data) {
        const snap = await getDocFromServer(targetRef).catch(() => null);
        if (epoch !== scopeEpoch || authEpoch !== accountAuthEpoch || !state.isAdmin) return false;
        if (snap?.exists()) {
          publicBase = snap.data().updatedAt || null;
          state.data = mergeWithDefaults(publicTemplate(snap.data()));
        }
      }
      changingScope = false;
      updateCloudSyncUi("draft");
      updateAuthAndScopeUi();
      renderAll();
      setEditMode(true);
      return true;
    }

    const hasLocal = Boolean(localStorage.getItem(scopeKey));
    state.data = hasLocal ? loadScopedLocalData(scopeKey) : deepClone(state.globalTemplate);
    confirmedPersonalScope = hasLocal;
    renderAll();
    changingScope = false;
    updateAuthAndScopeUi();
    state.fb.unsubDoc = onSnapshot(targetRef, { includeMetadataChanges: true }, (snap) => {
      if (epoch !== scopeEpoch || snap.metadata.hasPendingWrites) return;
      if (snap.metadata.fromCache && !snap.exists()) return;
      const raw = snap.exists() ? snap.data() : null;
      const remote = raw?.data || raw;
      confirmedPersonalScope = true;
      if (isLocalDirty(scopeKey)) {
        if (snap.metadata.fromCache || state.activeSavePromise) return;
        if (state.cloudSyncStatus === "idle") scheduleCloudSave();
      } else if (!studioHasUnsaved && !$("editorModal")?.classList.contains("open")) {
        state.data = remote ? mergeWithDefaults(remote) : deepClone(state.globalTemplate);
        if (state.editMode && !editSessionDirty) editSessionSnapshot = deepClone(state.data);
        if (remote) try { localStorage.setItem(scopeKey, JSON.stringify(state.data)); } catch (_) {}
        restoreCloudPrefs(raw);
        updateCloudSyncUi(snap.metadata.fromCache ? "idle" : (remote ? "saved" : "ready"));
        renderAll();
      }
      updateAuthAndScopeUi();
      if (state.pendingPostLoginEdit || wasEditing) {
        state.pendingPostLoginEdit = false;
        if (!state.editMode && canEditNow()) setEditMode(true);
      }
    }, (err) => {
      if (epoch !== scopeEpoch) return;
      updateCloudSyncUi("error", err?.code || err?.message);
      showToast("⚠️ הגיבוי האישי לא נטען. בדוק חיבור ופרסום של firestore.rules.", true);
    });
    return true;
  } finally { if (authEpoch === accountAuthEpoch) changingScope = false; }
}

async function publishPublicTemplate() {
  if (!state.isAdmin || state.editScope.type !== "global" || state.publicPublishPending) return false;
  if (!confirm("לפרסם את הטיוטה הציבורית לכל מי שנכנס לאתר? ודא שבדקת את התוכן והקישורים ושאין בהם מידע אישי.")) return false;
  if (studioHasUnsaved && !applyCurrentStudioTabToStateOnly()) return false;
  const epoch = scopeEpoch;
  const { doc, runTransaction } = state.fb.mod.fsMod;
  const ref = doc(state.fb.db, "lifeOsGlobal", PUBLIC_TEMPLATE_ID);
  const payload = { ...publicTemplate(state.data), updatedAt: new Date().toISOString() };
  if (!withinCloudLimit(payload)) return false;
  const base = publicBase;
  state.publicPublishPending = true;
  try {
    await runTransaction(state.fb.db, async (tx) => {
      const snap = await tx.get(ref);
      const revision = snap.exists() ? (snap.data().updatedAt || null) : null;
      if (revision !== base) throw new Error("התבנית בענן השתנתה. ייצא את הטיוטה כ-JSON, טען את הגרסה העדכנית ורק לאחר מיזוג פרסם שוב.");
      if (epoch !== scopeEpoch || !state.isAdmin) throw new Error("מרחב העריכה השתנה");
      tx.set(ref, payload);
    });
    if (epoch !== scopeEpoch) return true;
    publicBase = payload.updatedAt;
    state.globalTemplate = mergeWithDefaults(payload);
    // Save the current draft against the new base, even if edits were made while publishing.
    try { localStorage.setItem(getCurrentStorageKey(), JSON.stringify({ base: publicBase, data: publicTemplate(state.data) })); } catch (_) {}
    markStudioDirty(false);
    const { updatedAt, ...sent } = payload;
    updateCloudSyncUi(JSON.stringify(sent) === JSON.stringify(publicTemplate(state.data)) ? "published" : "draft");
    showToast("🌐 הגרסה ששלחת פורסמה לאתר הכללי ✓");
    return true;
  } catch (err) { showToast(`❌ הפרסום לא הושלם: ${err.message}`, true); return false; }
  finally { state.publicPublishPending = false; }
}

async function importLegacyPublicDraft() {
  if (!state.isAdmin || state.editScope.type !== "global") return;
  if (!confirm("להחליף את הטיוטה הנוכחית בעותק מסונן של התבנית הציבורית הישנה? העותק לא יפורסם. בדוק את תוכנו לפני פרסום.")) return;
  const epoch = scopeEpoch;
  try {
    const { doc, getDocFromServer } = state.fb.mod.fsMod;
    const snap = await getDocFromServer(doc(state.fb.db, "lifeOsGlobal", "template"));
    if (epoch !== scopeEpoch || !state.isAdmin) return;
    if (!snap.exists()) { showToast("לא נמצאה תבנית ישנה."); return; }
    const next = publicTemplate(snap.data());
    for (const entry of next.checkups) entry.notes = "";
    state.data = mergeWithDefaults(next);
    studioEntrySnapshot = deepClone(state.data);
    markStudioDirty(false);
    saveData("התבנית הישנה נטענה לטיוטה בלבד. בדוק טקסטים וקישורים לפני פרסום.");
    renderAll();
  } catch (err) { showToast(`טעינת התבנית לא הושלמה: ${err.message}`, true); }
}

// =========================================================================
// Account key sync and optional read-only recovery of old backups.
const vaultCtl = PrivateVault.createVaultController({
  storage: localStorage,
  callbacks: {
    onStatus: (status) => {
      aiVaultStatus = status;
      updateVaultButtonsVisibility();
      if ($("cloudModal")?.classList.contains("open")) updateAiFormStatus();
    },
    onKeysApplied: () => {
      if ($("cloudModal")?.classList.contains("open") && !aiFormDirty) populateAiCfgUi();
    }
  }
});
vaultCtl.initGuest();

function updateVaultButtonsVisibility() {
  if (!$("aiRestoreVaultBtn")) return;
  const { hasBackup, legacyFailed, readFailed, loading, saving, cloud } = aiVaultStatus;
  const busy = Boolean(loading || saving);
  for (const id of Object.values(aiFields)) $(id).disabled = busy;
  $("aiSaveCfgBtn").disabled = busy;
  $("aiSaveCfgBtn").textContent = cloud === "guest" ? "שמור במכשיר זה" : "שמור וסנכרן לענן";
  $("aiRevealKeysBtn").disabled = busy;
  $("aiReloadKeysBtn").disabled = busy;
  $("aiTestCfgBtn").disabled = busy || $("aiTestCfgBtn").dataset.testing === "true";
  $("aiRestoreVaultBtn").hidden = !hasBackup;
  $("aiRestoreVaultBtn").disabled = busy;
  const cloudText = {
    synced: "מסונכרן לענן של חשבון Google שלך.",
    empty: "עדיין לא נשמרו מפתחות בענן. אם מופיעים מפתחות מהמכשיר הזה, אפשר לשמור אותם לחשבון.",
    offline: "אין כרגע חיבור מאומת לענן. שינויים בטופס לא יישמרו עד שתשמור שוב בחיבור תקין.",
    denied: "Firebase לא אישר גישה למפתחות בענן. בדוק את חוקי Firestore ואת חשבון Google המחובר.",
    guest: "מצב אורח: שמירה בדפדפן הזה בלבד, בנפרד מחשבון Google."
  }[cloud] || "";
  $("aiVaultStatus").textContent = cloudText || (readFailed ? "לא ניתן היה לקרוא את המפתחות השמורים במכשיר." : "");
  $("aiVaultStatus").hidden = !$("aiVaultStatus").textContent;
  const legacy = $("aiLegacyRecovery");
  legacy.hidden = !(hasBackup || legacyFailed);
  if (legacy.hidden) legacy.open = false;
  $("aiLegacyRecoveryStatus").textContent = hasBackup
    ? "אפשר לטעון מפתחות מגיבוי ישן עם הסיסמה שנבחרה כשנוצר. הפעולה לא נדרשת לשימוש רגיל ולא משנה את הגיבוי."
    : "לא הצלחנו לבדוק אם קיים גיבוי קודם. בדוק את החיבור ופתח מחדש את האתר כדי לנסות שוב.";
}

function resetVaultUnlock() {
  ++vaultUnlockRevision;
  $("vaultUnlockPass").value = "";
  $("vaultUnlockBtn").disabled = false;
  $("vaultUnlockErr").textContent = "";
}

function openVaultUnlockModal() {
  if (!vaultCtl.hasRecoverySource()) return;
  resetVaultUnlock();
  setAiKeysVisible(false);
  $("vaultUnlockEmail").textContent = state.fb.user?.email || "";
  openModal("vaultUnlockModal");
}

async function submitVaultUnlock() {
  const field = $("vaultUnlockPass");
  const btn = $("vaultUnlockBtn");
  const errEl = $("vaultUnlockErr");
  if (btn.disabled) return;
  const passphrase = field.value;
  if (!passphrase) { errEl.textContent = "יש להזין את סיסמת הגיבוי הקודמת."; return; }
  const revision = ++vaultUnlockRevision;
  const epoch = scopeEpoch;
  field.value = "";
  btn.disabled = true;
  errEl.textContent = "";
  try {
    const recovered = await vaultCtl.recoverKeys(passphrase);
    if (epoch !== scopeEpoch || revision !== vaultUnlockRevision || !$("vaultUnlockModal").classList.contains("open")) return;
    closeModal("vaultUnlockModal");
    for (const [name, id] of Object.entries(aiFields)) $(id).value = name === "provider" && recovered[name] === "free" ? "auto" : recovered[name];
    clearAiTest();
    updateAiFormStatus();
    setAiTest("המפתחות מהגיבוי נטענו לטופס. כדי להשתמש בהם, בחר שמור וסנכרן לענן.", "ok");
    $("aiLegacyRecovery").open = false;
    $("aiSaveCfgBtn").focus();
  } catch (err) {
    if (epoch === scopeEpoch && revision === vaultUnlockRevision) {
      errEl.textContent = err?.code === "wrong-passphrase" ? "לא ניתן לפענח את הגיבוי. בדוק את הסיסמה הקודמת." : "לא ניתן לשחזר את הגיבוי. נסה שוב.";
    }
  } finally {
    if (epoch === scopeEpoch && revision === vaultUnlockRevision) btn.disabled = false;
  }
}

function withinCloudLimit(data) {
  if (new Blob([JSON.stringify(data)]).size <= 930000) return true;
  showToast("⚠️ הנתונים קרובים למגבלת 1MB של Firestore. הקטן תמונות או ייצא גיבוי JSON.", true);
  return false;
}

function scheduleCloudSave() {
  if (!state.fb.user || !state.fb.db || state.editScope.type !== "personal") return;
  clearTimeout(state.cloudSaveTimer);
  state.cloudSaveTimer = setTimeout(() => pushToCloudNow(false), 450);
}

async function flushCloudSaveNow(showMsg = false) {
  clearTimeout(state.cloudSaveTimer);
  state.cloudSaveTimer = null;
  if (state.editScope.type === "global") {
    if (state.cloudSyncStatus === "error") return false;
    if (showMsg) showToast("💾 הטיוטה נשמרה במכשיר בלבד. לפרסום יש ללחוץ על 'פרסם לכולם'.");
    return true;
  }
  if (state.activeSavePromise) await state.activeSavePromise;
  if (state.editScope.type !== "personal" || !state.fb.user) return true;
  if (isLocalDirty() || showMsg) return await pushToCloudNow(showMsg);
  return true;
}

async function pushToCloudNow(showMsg = false) {
  const { user, db, mod } = state.fb;
  if (!user || !db || !mod || state.editScope.type !== "personal" || state.editScope.uid !== user.uid || !confirmedPersonalScope) return false;
  if (state.activeSavePromise) return await state.activeSavePromise;
  clearTimeout(state.cloudSaveTimer);
  state.cloudSaveTimer = null;
  const scopeKey = getCurrentStorageKey(), epoch = scopeEpoch;
  const payloadData = deepClone(state.data);
  if (!payloadData.updatedAt) payloadData.updatedAt = new Date().toISOString();
  const dirtyKey = getDirtyFlagKey(scopeKey);
  const revision = localStorage.getItem(dirtyKey);
  const { doc, runTransaction } = mod.fsMod;
  const ref = doc(db, "lifeOsUsers", user.uid);
  const docPayload = { ownerUid: user.uid, updatedAt: new Date().toISOString(), data: payloadData, theme: scopedTheme(),
    tracker: { waterDate: state.ui.waterDate || todayIso(), waterCups: Math.max(0, Math.min(24, Number(state.ui.waterCups) || 0)) } };
  if (!withinCloudLimit(docPayload)) { updateCloudSyncUi("error", "מגבלת נפח הגיבוי"); return false; }
  updateCloudSyncUi("saving");
  const save = async () => {
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (epoch !== scopeEpoch || state.fb.user?.uid !== user.uid) throw new Error("מרחב הענן השתנה");
        const remoteTs = Date.parse(snap.data()?.data?.updatedAt || snap.data()?.updatedAt || "") || 0;
        const localTs = Date.parse(payloadData.updatedAt || "") || 0;
        if (remoteTs > localTs) throw new Error("קיימת גרסה חדשה יותר בענן. ייצא את השינויים המקומיים כ-JSON לפני טעינת גיבוי הענן.");
        tx.set(ref, docPayload);
      });
      if (epoch !== scopeEpoch) return true;
      if (revision === localStorage.getItem(dirtyKey)) { setLocalDirtyFlag(false, scopeKey); updateCloudSyncUi("saved"); }
      else { updateCloudSyncUi("dirty"); scheduleCloudSave(); }
      if (showMsg) showToast("☁️ הגיבוי האישי נשמר בענן ✓");
      return true;
    } catch (err) {
      if (epoch === scopeEpoch) {
        updateCloudSyncUi("error", err?.code === "permission-denied" ? "בדוק שהוגדרו חוקי Firestore המעודכנים" : err.message);
        showToast(`⚠️ לא נשמר בענן; העותק המקומי נשאר. ${err?.message || err}`, true);
      }
      return false;
    }
  };
  const promise = save();
  state.activeSavePromise = promise;
  try { return await promise; }
  finally { if (state.activeSavePromise === promise) state.activeSavePromise = null; }
}

async function reloadFromCloud() {
  const global = state.editScope.type === "global";
  const user = state.fb.user;
  if (!user || (global && !state.isAdmin)) return;
  if (!confirm(global ? "להחליף את הטיוטה המקומית בתבנית שפורסמה?" : "למשוך גיבוי מהענן? שינויים מקומיים שלא גובו יוחלפו. מומלץ לייצא JSON קודם.")) return;
  const epoch = scopeEpoch;
  try {
    const { doc, getDocFromServer } = state.fb.mod.fsMod;
    const ref = global ? doc(state.fb.db, "lifeOsGlobal", PUBLIC_TEMPLATE_ID) : doc(state.fb.db, "lifeOsUsers", user.uid);
    const snap = await getDocFromServer(ref);
    if (epoch !== scopeEpoch) return;
    if (!global && !snap.exists()) return showToast("לא קיים גיבוי בענן. לא הוחלף שום תוכן.", true);
    const key = getCurrentStorageKey(), raw = snap.data();
    const next = snap.exists() ? (global ? publicTemplate(raw) : raw.data || raw) : state.globalTemplate;
    state.data = mergeWithDefaults(next);
    if (global) publicBase = raw?.updatedAt || null;
    else restoreCloudPrefs(raw);
    setLocalDirtyFlag(false, key);
    localStorage.setItem(key, JSON.stringify(global ? { base: publicBase, data: publicTemplate(state.data) } : state.data));
    confirmedPersonalScope = !global;
    if (state.editMode) { editSessionSnapshot = deepClone(state.data); editSessionDirty = false; }
    updateCloudSyncUi(global ? "draft" : "saved");
    updateAuthAndScopeUi();
    renderAll();
    showToast(global ? "נטענה הגרסה הציבורית שפורסמה" : "הגיבוי האישי שוחזר ✓");
  } catch (err) { showToast(`לא ניתן לטעון את הענן: ${err.message}`, true); }
}

function closeCmsQuickMenu() {
  if ($("cmsQuickMenu")) $("cmsQuickMenu").hidden = true;
}

function updateAuthAndScopeUi() {
  const user = state.fb.user;
  const dot = $("syncDot");
  const lbl = $("syncLabel");
  const avatar = $("headerUserAvatar");
  const accLbl = $("headerAccountLabel");

  // Compact Header CMS Button & Popover Menu
  const canUseCms = canEditNow();
  if ($("btnHeaderCmsMenu")) $("btnHeaderCmsMenu").hidden = !canUseCms;
  if (!canUseCms) closeCmsQuickMenu();
  if ($("cmsQuickTitle")) {
    $("cmsQuickTitle").textContent = state.isAdmin
      ? "👑 ניהול האתר (ענן)"
      : user ? "🛠️ עריכת האתר (ענן)" : "🛠️ עריכת האתר (מקומי)";
  }
  if ($("cmsQuickAdminSection")) $("cmsQuickAdminSection").hidden = !state.isAdmin;
  if (state.isAdmin) {
    $("scopePersonalBtn")?.classList.toggle("is-primary", state.editScope.type === "personal");
    $("scopeGlobalBtn")?.classList.toggle("is-warn-active", state.editScope.type === "global");
    if ($("adminActiveScopeHint")) {
      $("adminActiveScopeHint").textContent =
        state.editScope.type === "global" ? "🌐 טיוטת האתר הציבורי — נדרש פרסום"
        : "👤 עורך כעת: המרחב האישי שלך";
    }
  }

  // Live Edit Banner Text
  if (state.editScope.type === "global") {
    $("liveEditBannerText").innerHTML = `<strong>🌐 טיוטת אתר ציבורי</strong> — לחץ על מסגרת כתומה כדי לערוך. המבקרים יראו רק שינויים שפורסמו במפורש.`;
  } else {
    $("liveEditBannerText").innerHTML = `<strong>✏️ מצב עריכה חי פעיל</strong> — כל שינוי נשמר אוטומטית בחשבון ה-Google האישי שלך בענן.`;
  }

  if ($("editDockScope")) {
    $("editDockScope").textContent = state.editScope.type === "global"
      ? "🌐 אתר כללי לכולם"
      : "👤 האתר האישי שלי";
    $("editDockScope").className = state.editScope.type === "global" ? "tag-pill warm" : "tag-pill";
  }
  updateStudioHeaderScope();

  if (user) {
    updateCloudSyncUi(state.cloudSyncStatus);
    if (user.photoURL) { avatar.src = user.photoURL; avatar.hidden = false; } else { avatar.hidden = true; }
    accLbl.textContent = state.isAdmin ? "👑 אדמין" : (user.displayName?.split(" ")[0] || "מחובר");

    $("cloudUserBox").innerHTML = `🟢 מחובר כ-<strong>${escapeHtml(user.displayName || user.email)}</strong> (${escapeHtml(user.email)})${state.isAdmin ? " • <strong>👑 מנהל אתר</strong>" : ""}`;
    $("cloudLoginBtn").hidden = true;
    $("cloudSyncNowBtn").hidden = false;
    $("cloudPullGlobalUpdatesBtn").hidden = state.editScope.type === "global";
    $("cloudLogoutBtn").hidden = false;
  } else {
    dot.className = "sync-dot";
    lbl.textContent = "תצוגת אורח";
    avatar.hidden = true;
    accLbl.textContent = "🔐 התחבר";
    $("cloudUserBox").innerHTML = `🔓 <strong>אינך מחובר כרגע</strong> — התחבר עם Google כדי לפתוח עריכה מלאה ושמירה אישית בענן.`;
    $("cloudLoginBtn").hidden = false;
    $("cloudSyncNowBtn").hidden = true;
    $("cloudPullGlobalUpdatesBtn").hidden = true;
    $("cloudLogoutBtn").hidden = true;
  }
  const publicScope = state.editScope.type === "global";
  document.body.classList.toggle("public-draft", publicScope);
  for (const id of ["cloudReloadBtn", "cloudSyncNowBtn", "cloudPullGlobalUpdatesBtn", "editDockPublishBtn", "reloadPublishedBtn"]) {
    if (!$(id)) continue;
    $(id).hidden = ["editDockPublishBtn", "reloadPublishedBtn"].includes(id) ? !publicScope : (publicScope || !user);
  }
  updateVaultButtonsVisibility();
}

async function triggerGoogleLogin() {
  if (!state.fb.auth && state.fb.readyPromise) {
    try { await state.fb.readyPromise; } catch (_) {}
  }
  if (!state.fb.auth || !state.fb.mod) {
    const reason = state.fb.initError ? ` (${state.fb.initError})` : "";
    showToast(`⚠️ שירות ההתחברות אינו זמין כרגע${reason} — בדוק חיבור לאינטרנט ורענן.`, true);
    return;
  }
  const provider = new state.fb.mod.authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await state.fb.mod.authMod.signInWithPopup(state.fb.auth, provider);
  } catch (err) {
    if (err.code === "auth/popup-closed-by-user") return;
    if (
      err.code === "auth/popup-blocked" ||
      err.code === "auth/cancelled-popup-request" ||
      err.code === "auth/operation-not-supported-in-this-environment"
    ) {
      showToast("🔄 מעביר למסך התחברות Google...");
      try {
        await state.fb.mod.authMod.signInWithRedirect(state.fb.auth, provider);
      } catch (reErr) {
        showToast("❌ שגיאת התחברות: " + (reErr?.message || err.message), true);
      }
      return;
    }
    if (err.code === "auth/unauthorized-domain") {
      showToast(`⚠️ הדומיין ${location.hostname} אינו מורשה ב-Firebase Console (Authentication ← Settings ← Authorized domains).`, true);
      return;
    }
    showToast("❌ שגיאת התחברות: " + err.message, true);
  }
}

// =========================================================================
// Smart Back Navigation (Mobile & Desktop — Back to "today" + Double-Back Exit)
// =========================================================================
let navTabStack = ["today"];
let backExitArmedUntil = 0;
let backRearmTimer = null;
let backNavSeq = 1;
let hasUserActivatedGuard = false;
let suppressNextPopstate = 0;

function ensureBackGuardOnUserGesture() {
  if (Date.now() < backExitArmedUntil) {
    backExitArmedUntil = 0;
    clearTimeout(backRearmTimer);
  }
  if (hasUserActivatedGuard) return;
  hasUserActivatedGuard = true;
  try {
    history.pushState({ mhGuard: true, seq: ++backNavSeq }, "", location.href);
    if (state.activeTab !== "today") {
      history.pushState({ mhTab: state.activeTab, seq: ++backNavSeq }, "", location.href);
    }
    document.querySelectorAll(".modal-backdrop.open").forEach((m) => {
      if (m.id) history.pushState({ mhModal: m.id, seq: ++backNavSeq }, "", location.href);
    });
  } catch (_) {}
}

function pushNavHistoryEntry(kind, value) {
  if (!hasUserActivatedGuard) ensureBackGuardOnUserGesture();
  try {
    if (kind === "tab" && history.state?.mhModal) {
      history.replaceState({ mhTab: value, seq: ++backNavSeq }, "", location.href);
      return;
    }
    const payload = kind === "modal"
      ? { mhModal: value, seq: ++backNavSeq }
      : { mhTab: value, seq: ++backNavSeq };
    history.pushState(payload, "", location.href);
  } catch (_) {}
}

function popModalHistoryIfTop(modalId) {
  if (history.state?.mhModal === modalId) {
    suppressNextPopstate++;
    try { history.back(); } catch (_) { suppressNextPopstate = Math.max(0, suppressNextPopstate - 1); }
  }
}

function keepBackGuardAliveIfRoot() {
  if (history.state?.mhRoot) {
    hasUserActivatedGuard = false;
    try {
      history.pushState({ mhGuard: true, seq: ++backNavSeq }, "", location.href);
      hasUserActivatedGuard = true;
    } catch (_) {}
  }
}

function initAppBackNavigation() {
  try { history.replaceState({ mhRoot: true }, "", location.href); } catch (_) {}

  window.addEventListener("pointerdown", ensureBackGuardOnUserGesture, { passive: true });
  window.addEventListener("touchend", ensureBackGuardOnUserGesture, { passive: true });
  window.addEventListener("click", ensureBackGuardOnUserGesture, { passive: true });
  window.addEventListener("keydown", ensureBackGuardOnUserGesture, { passive: true });

  window.addEventListener("popstate", () => {
    if (suppressNextPopstate > 0) {
      suppressNextPopstate--;
      return;
    }

    // לחיצה שנייה צמודה על "חזור" בלשונית הראשית ("היום שלי") ← יציאה מהאתר/אפליקציה
    if (Date.now() < backExitArmedUntil) {
      clearTimeout(backRearmTimer);
      backExitArmedUntil = 0;
      if (history.state && !history.state.mhRoot) {
        try { history.back(); } catch (_) {}
      }
      return;
    }

    clearTimeout(backRearmTimer);
    backExitArmedUntil = 0;

    // 1) סגירת תפריט הניהול וחלוניות פתוחות לפי סדר עדיפות
    if ($("cmsQuickMenu") && !$("cmsQuickMenu").hidden) {
      closeCmsQuickMenu();
      keepBackGuardAliveIfRoot();
      return;
    }
    if ($("cmsContextBackdrop") && !$("cmsContextBackdrop").hidden) {
      closeCmsContextMenu();
      keepBackGuardAliveIfRoot();
      return;
    }
    const legalEl = $("legalNoticeModal");
    if (legalEl?.classList.contains("open")) {
      if (localStorage.getItem(STORAGE_LEGAL_ACK_KEY) === "1") {
        closeModal("legalNoticeModal", { fromBack: true });
      }
      keepBackGuardAliveIfRoot();
      return;
    }

    if ($("videoPlayerModal")?.classList.contains("open")) {
      closeVideoModal({ fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    const openModals = Array.from(document.querySelectorAll(".modal-backdrop.open"));
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      if (topModal.id === "siteStudioModal") closeSiteStudioSafely({ fromBack: true });
      else closeModal(topModal.id, { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    // 2) סגירת תוצאות חיפוש פתוחות אם יש
    if ($("globalSearchResults") && !$("globalSearchResults").hidden) {
      $("globalSearchInput").value = "";
      runGlobalSearch("");
      keepBackGuardAliveIfRoot();
      return;
    }

    // 3) חזרה אחורה בלשוניות שביקרת בהן עד ללשונית הראשית ("היום שלי")
    if (navTabStack.length > 1) {
      navTabStack.pop();
      const prevTab = navTabStack[navTabStack.length - 1] || "today";
      switchTab(prevTab, { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    if (state.activeTab !== "today") {
      navTabStack = ["today"];
      switchTab("today", { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    // 4) כבר בלשונית "היום שלי" ← דורש לחיצה שנייה צמודה ליציאה (2.2 שניות)
    hasUserActivatedGuard = false;
    backExitArmedUntil = Date.now() + 2200;
    showToast("לחץ שוב על 'חזור' כדי לצאת מהאפליקציה");
    backRearmTimer = setTimeout(() => {
      backExitArmedUntil = 0;
      if (history.state?.mhRoot) {
        try {
          history.pushState({ mhGuard: true, seq: ++backNavSeq }, "", location.href);
          hasUserActivatedGuard = true;
        } catch (_) {}
      }
    }, 2300);
  });
}

// =========================================================================
// Navigation, Theme, Edit Mode & Boot
// =========================================================================
function goToHomeMain() {
  closeAllModals({ skipHistoryBack: true });
  if ($("globalSearchInput").value) {
    $("globalSearchInput").value = "";
    runGlobalSearch("");
  }
  switchTab("today");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchTab(tab, { preserveScroll = false, fromBack = false, skipHistory = false } = {}) {
  closeCmsQuickMenu();
  const tabChanged = tab !== state.activeTab;
  if (tabChanged) stopAllInlineVideos();

  if (!fromBack && tabChanged) {
    if (tab === "today") {
      navTabStack = ["today"];
    } else if (navTabStack[navTabStack.length - 1] !== tab) {
      navTabStack.push(tab);
      if (navTabStack.length > 25) navTabStack.shift();
    }
    if (!skipHistory) {
      if (tab === "today") {
        if (!hasUserActivatedGuard) ensureBackGuardOnUserGesture();
      } else {
        pushNavHistoryEntry("tab", tab);
      }
    }
  }

  state.activeTab = tab;
  state.ui.lastTab = tab;
  if (!preserveScroll) {
    pendingRestoreScrollY = 0;
    restoreGuardUntil = 0;
    state.ui.scrollY = 0;
  }
  saveUi();
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  $(`view-${tab}`)?.classList.add("active");
  if (tab === "lab3d" && typeof window.renderLab3D === "function") { window.renderLab3D(); requestAnimationFrame(() => { window.dispatchEvent(new Event("resize")); }); }
  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  centerActivePillHorizontally(document.querySelector(".desktop-tabs"));
  if (preserveScroll) {
    tryRestoreSavedScroll();
  } else {
    resetHeaderVisibilityFn();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  refreshAllHorizontalScrollers();
  setTimeout(updateScrollDockFn, 120);
}

// =========================================================================
// Universal Long-Press & Right-Click Object Inspector (עריכת כל אובייקט באתר)
// =========================================================================
let activeInspectedEl = null;

function getCmsBlockLabel(key = "") {
  const names = {
    "banner-today": "באנר ראשי — היום שלי",
    "banner-guides": "באנר ראשי — מדריך והרגלים",
    "banner-fitness": "באנר ראשי — כושר ותנועה",
    "banner-nutrition": "באנר ראשי — תזונה ומתכונים",
    "banner-home": "באנר ראשי — בית, רכב וטכנולוגיה",
    "banner-journal": "באנר ראשי — יומן ובריאות",
    "card-calc": "כרטיס מחשבון יעדי קלוריות ומאקרו",
    "card-principles": "כרטיס עקרונות אכילה רגועה",
    "card-journal-form": "פאנל רשומה יומית ביומן",
    "card-pain-form": "פאנל יומן הקשבה לגוף וכאבים"
  };
  return names[key] || key;
}

function hideCmsBlock(blockKey) {
  const cms = ensureCms();
  cms.hiddenBlocks = cms.hiddenBlocks || [];
  if (!cms.hiddenBlocks.includes(blockKey)) cms.hiddenBlocks.push(blockKey);
  saveData("👁️ הפאנל הוסתר (ניתן להחזיר בכל עת מסטודיו העריכה ← פוטר וזכויות)");
  applyCmsToDom();
}

function closeCmsContextMenu() {
  if ($("cmsContextBackdrop")) $("cmsContextBackdrop").hidden = true;
  if (activeInspectedEl) {
    activeInspectedEl.classList.remove("cms-inspected-target");
    activeInspectedEl = null;
  }
}

function attachLivePencil(el, label, onClick) {
  if (!el) return;
  el.setAttribute("data-live-editable", "1");
  el.querySelector(":scope > .live-edit-pencil")?.remove();
  const pen = document.createElement("span");
  pen.className = "live-edit-pencil";
  pen.title = `ערוך: ${label}`;
  pen.setAttribute("aria-label", pen.title);
  pen.setAttribute("role", "button");
  pen.tabIndex = 0;
  pen.addEventListener("keydown", (e) => {
    if (["Enter", " "].includes(e.key)) { e.preventDefault(); e.stopPropagation(); onClick(el); }
  });
  pen.textContent = "✏️";
  pen.onclick = (e) => { e.preventDefault(); e.stopPropagation(); onClick(el); };
  el.appendChild(pen);
}

function openPlaceholderEditor(inp) {
  const phKey = inp?.dataset?.cmsPlaceholderKey;
  if (!phKey) return;
  openEditorModal({
    title: "⌨️ עריכת טקסט רמז בשדה (Placeholder)",
    fields: [{
      name: "ph",
      label: "טקסט רמז חדש (השאר ריק לאיפוס)",
      type: "textarea",
      rows: 2,
      value: ensureCms().textOverrides?.[phKey] ?? inp.placeholder ?? ""
    }],
    onSave: (v) => {
      const c = ensureCms();
      const clean = v.ph.trim();
      if (phKey === "ph:globalSearchInput") c.searchPlaceholder = clean;
      if (clean) c.textOverrides[phKey] = clean;
      else delete c.textOverrides[phKey];
      saveData("✅ טקסט הרמז עודכן");
      applyCmsToDom();
    }
  });
}

function openSelectOptionsEditor(sel) {
  if (!sel?.id) return;
  const cms = ensureCms();
  openEditorModal({
    title: "📋 עריכת האפשרויות ברשימה הנפתחת",
    fields: Array.from(sel.options).map((opt, i) => {
      const optKey = `opt:${sel.id}:${opt.value}`;
      return {
        name: `opt_${i}`,
        label: `אפשרות #${i + 1} (ריק = ברירת מחדל)`,
        value: cms.textOverrides?.[optKey] ?? opt.textContent.trim()
      };
    }),
    onSave: (v) => {
      const c = ensureCms();
      Array.from(sel.options).forEach((opt, i) => {
        const optKey = `opt:${sel.id}:${opt.value}`;
        const clean = String(v[`opt_${i}`] || "").trim();
        if (clean) c.textOverrides[optKey] = clean;
        else delete c.textOverrides[optKey];
      });
      saveData("✅ אפשרויות הרשימה עודכנו");
      applyCmsToDom();
    }
  });
}

function openPanelStyleEditor(panel) {
  const key = panel?.dataset?.cmsPanelKey;
  if (!key) return;
  const cms = ensureCms();
  const cur = cms.panelStyles?.[key] || {};
  const isBlockHidden = Boolean(panel.dataset.cmsBlock && (cms.hiddenBlocks || []).includes(panel.dataset.cmsBlock));
  const h = panel.querySelector(".card-title, .tool-title span, h3")?.textContent?.trim() || "פאנל";
  openEditorModal({
    title: `📦 עריכת פאנל: ${h.slice(0, 30)}`,
    fields: [
      {
        name: "hidden",
        label: "מצב הצגה למבקרים",
        type: "select",
        options: [{ value: "no", label: "👁️ מוצג רגיל" }, { value: "yes", label: "🙈 מוסתר ממבקרים" }],
        value: (cur.hidden || isBlockHidden || panel.classList.contains("cms-panel-hidden")) ? "yes" : "no"
      },
      { name: "bg", label: "צבע רקע מותאם לפאנל (#HEX או CSS — ריק לאיפוס)", dir: "ltr", value: cur.bg || "" },
      { name: "border", label: "צבע מסגרת מותאם (#HEX — ריק לאיפוס)", dir: "ltr", value: cur.border || "" }
    ],
    onSave: (v) => {
      const c = ensureCms();
      c.panelStyles = c.panelStyles || {};
      const hide = v.hidden === "yes";
      c.panelStyles[key] = { hidden: hide, bg: v.bg.trim(), border: v.border.trim() };
      if (panel.dataset.cmsBlock) {
        c.hiddenBlocks = (c.hiddenBlocks || []).filter((x) => x !== panel.dataset.cmsBlock);
        if (hide) c.hiddenBlocks.push(panel.dataset.cmsBlock);
      }
      if (!hide) panel.classList.remove("cms-panel-hidden");
      saveData("✅ עיצוב הפאנל עודכן");
      applyCmsToDom();
    }
  });
}

function mountLiveEditPencils() {
  if (!state.editMode) return;
  attachLivePencil($("brandHomeBtn"), "לוגו ושם האתר", () => openSiteStudio("identity"));
  attachLivePencil($("siteAnnouncementBar"), "פס הודעה עליון", () => openSiteStudio("identity"));
  attachLivePencil($("siteFooter"), "פוטר וזכויות יוצרים", () => openSiteStudio("legal"));

  document.querySelectorAll(".desktop-tabs .tab-btn[data-tab], .mobile-nav .mnav-btn[data-tab]").forEach((btn) => {
    const tKey = btn.dataset.tab;
    attachLivePencil(btn, `לשונית ${tKey}`, () => {
      const tCfg = ensureCms().tabs?.[tKey] || { icon: "•", label: tKey, mobileLabel: tKey, visible: true };
      openEditorModal({
        title: `✏️ עריכת לשונית (${tCfg.label || tKey})`,
        fields: [
          { name: "icon", label: "אייקון", value: tCfg.icon || "" },
          { name: "label", label: "שם הלשונית במחשב", value: tCfg.label || "", required: true },
          { name: "mobileLabel", label: "שם קצר בטלפון", value: tCfg.mobileLabel || "", required: true },
          { name: "visible", label: "הצג לשונית", type: "select", options: [{ value: "yes", label: "כן" }, { value: "no", label: "הסתר" }], value: tCfg.visible !== false ? "yes" : "no" }
        ],
        onSave: (v) => {
          ensureCms().tabs[tKey] = {
            ...tCfg,
            icon: v.icon.trim() || "•",
            label: v.label.trim(),
            mobileLabel: v.mobileLabel.trim(),
            visible: v.visible !== "no"
          };
          saveData("✅ הלשונית עודכנה");
          applyCmsToDom();
        }
      });
    });
  });

  document.querySelectorAll("main [data-cms-panel-key]").forEach((panel) => {
    const title = panel.querySelector(".card-title, .tool-title span, h3")?.textContent?.trim() || "פאנל";
    attachLivePencil(panel, `עיצוב/הסתרת פאנל: ${title.slice(0, 24)}`, () => openPanelStyleEditor(panel));
  });
}

function openDirectTextOverrideEditor(el, title = "✏️ עריכת טקסט") {
  const key = el.dataset.cmsText;
  if (!key) return;
  const cms = ensureCms();
  const currentClean = el.dataset.cmsPreserveChildren === "1"
    ? (el.querySelector(":scope > .cms-text-slot")?.textContent || el.dataset.cmsDefaultText || "").trim()
    : el.textContent.trim();
  const curVal = cms.textOverrides?.[key] ?? currentClean;
  const linkedField = (el.tagName === "LABEL" && el.htmlFor) ? $(el.htmlFor) : null;
  const hasPlaceholder = Boolean(linkedField && linkedField.dataset.cmsPlaceholderKey);

  const fields = [
    { name: "text", label: "טקסט חדש (השאר ריק לאיפוס לברירת המחדל)", type: "textarea", rows: 2, value: curVal }
  ];
  if (el.tagName === "A") {
    fields.push({
      name: "href",
      label: "כתובת קישור (URL — ריק לאיפוס)",
      dir: "ltr",
      value: cms.linkOverrides?.[key] ?? el.getAttribute("href") ?? ""
    });
  }
  if (hasPlaceholder) {
    const phKey = linkedField.dataset.cmsPlaceholderKey;
    const curPh = cms.textOverrides?.[phKey] ?? linkedField.placeholder ?? "";
    fields.push({ name: "placeholder", label: "טקסט רמז (Placeholder) בתוך השדה (ריק = ברירת מחדל)", type: "textarea", rows: 2, value: curPh });
  }

  openEditorModal({
    title,
    fields,
    onSave: (v) => {
      const c = ensureCms();
      const clean = v.text.trim();
      if (clean) c.textOverrides[key] = clean;
      else delete c.textOverrides[key];

      if (el.tagName === "A") {
        c.linkOverrides = c.linkOverrides || {};
        const cleanHref = (v.href || "").trim();
        if (el.id === "driveExercisesLink") state.data.meta.driveExercisesUrl = cleanHref;
        else if (el.id === "driveMotivationLink") state.data.meta.driveMotivationUrl = cleanHref;
        if (cleanHref) c.linkOverrides[key] = cleanHref;
        else delete c.linkOverrides[key];
      }

      if (hasPlaceholder) {
        const phKey = linkedField.dataset.cmsPlaceholderKey;
        const cleanPh = (v.placeholder || "").trim();
        if (cleanPh) c.textOverrides[phKey] = cleanPh;
        else delete c.textOverrides[phKey];
      }
      saveData("✅ עודכן ונשמר");
      applyCmsToDom();
    }
  });
}

function resolveEditableTarget(rawEl) {
  if (!rawEl || rawEl.closest(".modal-backdrop, #cmsContextBackdrop, #floatingEditDock, #cmsQuickMenu, #btnHeaderCmsMenu, #toastContainer, #scroll-dock, #restTimerDock")) {
    return null;
  }

  const clickInside = (root, sel) => () => root?.querySelector(sel)?.click();
  const cms = ensureCms();

  // 1. לוגו וכותרת ראשית
  const brand = rawEl.closest(".brand-wrap");
  if (brand) {
    return {
      el: brand,
      title: "🏷️ לוגו ושם האתר",
      sub: state.data.meta.brandName || "MH-LIFEWISE",
      actions: [
        { icon: "📷", label: "החלף תמונת לוגו", primary: true, run: () => $("brandIconUploadInput")?.click() },
        { icon: "✏️", label: "ערוך שם, תת-כותרת ומוטו", run: () => openSiteStudio("identity") },
        { icon: "🎨", label: "ערוך צבעים ועיצוב האתר", run: () => openSiteStudio("theme") }
      ]
    };
  }

  // 1.4 שדה קלט (Placeholder) או רשימה נפתחת (<select>)
  const phDirect = rawEl.closest("[data-cms-placeholder-key]");
  if (phDirect) {
    return {
      el: phDirect,
      title: "⌨️ שדה קלט (Placeholder)",
      sub: phDirect.placeholder || phDirect.id,
      actions: [
        { icon: "✏️", label: "ערוך טקסט רמז בשדה", primary: true, run: () => openPlaceholderEditor(phDirect) },
        { icon: "🎛️", label: "פתח סטודיו עריכת הכל", run: () => openSiteStudio("identity") }
      ]
    };
  }
  const selDirect = rawEl.closest("[data-cms-select-key]");
  if (selDirect) {
    return {
      el: selDirect,
      title: "📋 רשימה נפתחת",
      sub: selDirect.options[selDirect.selectedIndex]?.textContent?.trim() || selDirect.id,
      actions: [
        { icon: "✏️", label: "ערוך את האפשרויות ברשימה", primary: true, run: () => openSelectOptionsEditor(selDirect) },
        { icon: "🎛️", label: "פתח סטודיו עריכת הכל", run: () => openSiteStudio("identity") }
      ]
    };
  }

  // 1.5 כפתור או קישור פעיל עם טקסט ניתן לעריכה
  const btnTextTarget = rawEl.closest("button[data-cms-text], a[data-cms-text]");
  if (btnTextTarget) {
    return {
      el: btnTextTarget,
      title: "🔘 כפתור / קישור",
      sub: btnTextTarget.textContent.trim(),
      actions: [
        { icon: "✏️", label: "שנה את הכיתוב על הכפתור", primary: true, run: () => openDirectTextOverrideEditor(btnTextTarget, "✏️ עריכת כיתוב כפתור") },
        ...(btnTextTarget.id === "driveExercisesLink" || btnTextTarget.id === "driveMotivationLink"
          ? [{ icon: "🔗", label: "ערוך כתובת הקישור בסטודיו", run: () => openSiteStudio("identity") }]
          : [])
      ]
    };
  }

  // 2. לשונית ניווט (דסקטופ או מובייל)
  const tabBtn = rawEl.closest(".tab-btn[data-tab], .mnav-btn[data-tab]");
  if (tabBtn) {
    const tKey = tabBtn.dataset.tab;
    const tCfg = cms.tabs?.[tKey] || { icon: "•", label: tKey, mobileLabel: tKey, visible: true };
    return {
      el: tabBtn,
      title: `🧭 לשונית: ${tCfg.label || tKey}`,
      sub: "עריכת שם, אייקון או הצגה/הסתרה",
      actions: [
        {
          icon: "✏️",
          label: "ערוך שם ואייקון של הלשונית",
          primary: true,
          run: () => openEditorModal({
            title: `✏️ עריכת לשונית (${tCfg.label || tKey})`,
            fields: [
              { name: "icon", label: "אייקון", value: tCfg.icon || "" },
              { name: "label", label: "שם הלשונית במחשב", value: tCfg.label || "", required: true },
              { name: "mobileLabel", label: "שם קצר בטלפון", value: tCfg.mobileLabel || "", required: true }
            ],
            onSave: (v) => {
              ensureCms().tabs[tKey] = {
                ...tCfg,
                icon: v.icon.trim() || "•",
                label: v.label.trim(),
                mobileLabel: v.mobileLabel.trim()
              };
              saveData("✅ הלשונית עודכנה");
              applyCmsToDom();
            }
          })
        },
        {
          icon: "👁️",
          label: "הסתר לשונית זו מהתפריט",
          danger: true,
          run: () => {
            const visibleCount = Object.values(cms.tabs || {}).filter((x) => x.visible !== false).length;
            if (visibleCount <= 1) return showToast("חייבת להישאר לפחות לשונית אחת גלויה", true);
            ensureCms().tabs[tKey].visible = false;
            saveData("👁️ הלשונית הוסתרה (ניתן להחזיר מסטודיו ← לשוניות)");
            applyCmsToDom();
          }
        },
        { sep: true },
        { icon: "🎛️", label: "ניהול כל הלשוניות בסטודיו", run: () => openSiteStudio("nav") }
      ]
    };
  }

  const groupPill = rawEl.closest("[data-gcat], [data-rmeal]");
  if (groupPill) {
    const guide = groupPill.hasAttribute("data-gcat");
    const val = guide ? groupPill.dataset.gcat : groupPill.dataset.rmeal;
    const key = `filter:${guide ? "guide" : "meal"}:${val}`;
    const label = getCmsTextValue(key, val);
    return { el: groupPill, title: `מסנן: ${label}`, sub: "שינוי הכיתוב אינו משנה אילו פריטים שייכים לקבוצה.", actions: [{
      icon: "✏️", label: "ערוך כיתוב מסנן", primary: true, run: () => openEditorModal({
        title: "עריכת כיתוב מסנן", fields: [{name:"label",label:"כיתוב (ריק לאיפוס)",value:label}], onSave: (v) => {
          const texts = ensureCms().textOverrides;
          if (v.label.trim()) texts[key] = v.label.trim(); else delete texts[key];
          saveData("הכיתוב עודכן"); (guide ? renderGuides : renderNutrition)();
        }
      })
    }] };
  }
  const timerPreset = rawEl.closest(".preset-row [data-timer-sec], #breathModeSelect");
  if (timerPreset) return {el:timerPreset,title:"הגדרות כלי",sub:timerPreset.textContent.trim(),actions:[{icon:"✏️",label:"ערוך מצבים וקיצורי זמן",primary:true,run:()=>openSiteStudio("nav")}]};
  const workoutPill = rawEl.closest("#workoutSelectorPills [data-wk-id]");
  if (workoutPill) {
    const workout = state.data.workouts.find((w) => w.id === workoutPill.dataset.wkId);
    if (workout) return { el: workoutPill, title: workout.name, sub: "תוכנית אימון", actions: [{icon:"✏️", label:"ערוך תוכנית אימון", primary:true, run:() => openWorkoutEditor(workout)}] };
  }
  // 2.5 בלוק HTML חי מ-Firebase
  const customHtmlBlock = rawEl.closest("#cmsCustomHtmlTop, #cmsCustomHtmlBottom");
  if (customHtmlBlock) {
    return {
      el: customHtmlBlock,
      title: "⚡ קוד HTML מותאם (Firebase)",
      sub: customHtmlBlock.id === "cmsCustomHtmlTop" ? "אזור HTML עליון" : "אזור HTML תחתון",
      actions: [
        { icon: "🔥", label: "ערוך קוד HTML / JS בסטודיו Firebase", primary: true, run: () => openSiteStudio("firebase") }
      ]
    };
  }

  // 3. פס הודעה עליון
  const annBar = rawEl.closest("#siteAnnouncementBar");
  if (annBar) {
    return {
      el: annBar,
      title: "📢 פס הודעה עליון",
      sub: "הודעה לכל מבקרי האתר",
      actions: [
        { icon: "✏️", label: "ערוך נוסח וצבע הודעה", primary: true, run: () => openSiteStudio("identity") },
        {
          icon: "👁️",
          label: "הסתר פס הודעה",
          danger: true,
          run: () => { ensureCms().announcement.enabled = false; saveData("פס ההודעה הוסתר"); applyCmsToDom(); }
        }
      ]
    };
  }

  // 4. שורת חיפוש
  const searchWrap = rawEl.closest(".search-bar-wrap");
  if (searchWrap) {
    return {
      el: searchWrap,
      title: "🔍 שורת החיפוש",
      sub: "חיפוש גלובלי בכל חלקי האתר",
      actions: [
        {
          icon: "✏️",
          label: "ערוך טקסט רמז (Placeholder)",
          primary: true,
          run: () => openEditorModal({
            title: "✏️ עריכת טקסט שורת החיפוש",
            fields: [{ name: "ph", label: "טקסט רמז", value: cms.searchPlaceholder || "", required: true }],
            onSave: (v) => { ensureCms().searchPlaceholder = v.ph.trim(); saveData("✅ עודכן"); applyCmsToDom(); }
          })
        },
        {
          icon: "👁️",
          label: "הסתר שורת חיפוש",
          danger: true,
          run: () => { ensureCms().widgets.showSearch = false; saveData("שורת החיפוש הוסתרה (ניתן להחזיר בסטודיו)"); applyCmsToDom(); }
        }
      ]
    };
  }

  // 5. פוטר זכויות יוצרים
  const footer = rawEl.closest("#siteFooter");
  if (footer) {
    return {
      el: footer,
      title: "⚖️ פוטר וזכויות יוצרים",
      sub: "טקסט תחתון ותנאי שימוש",
      actions: [
        { icon: "✏️", label: "ערוך טקסט פוטר וזכויות יוצרים", primary: true, run: () => openSiteStudio("legal") }
      ]
    };
  }

  // 6. באנר ותמונת ראש מדור
  const banner = rawEl.closest(".calm-banner");
  if (banner) {
    const viewSec = banner.closest("section.view");
    const bKey = viewSec?.id?.replace("view-", "") || "today";
    return {
      el: banner,
      title: `🖼️ באנר ראשי (${cms.tabs?.[bKey]?.label || bKey})`,
      sub: "תמונה, כותרת ותיאור",
      actions: [
        { icon: "📷", label: "החלף תמונת באנר", primary: true, run: () => { state.pendingBannerKey = bKey; $("bannerImageUploadInput")?.click(); } },
        { icon: "✏️", label: "ערוך כותרת ותיאור הבאנר", run: () => openBannerTextEditor(bKey) },
        {
          icon: "↩️",
          label: "החזר תמונת ברירת מחדל",
          run: () => {
            state.data.meta.banners[bKey] = DEFAULT_LIFE_DATA.meta.banners[bKey] || "./calm-hero.svg";
            saveData("↩️ תמונת הבאנר אופסה לברירת מחדל");
            renderMetaAndBanners();
          }
        },
        { sep: true },
        { icon: "👁️", label: "הסתר באנר זה", danger: true, run: () => hideCmsBlock(`banner-${bKey}`) }
      ]
    };
  }

  // 7. כותרת מדור (.section-bar)
  const secBar = rawEl.closest(".section-bar");
  if (secBar) {
    const inlineEditBtn = secBar.querySelector(".cms-inline-edit-btn");
    const addBtn = secBar.querySelector("button[id^='add']");
    const actions = [];
    if (inlineEditBtn) actions.push({ icon: "✏️", label: "ערוך כותרת מדור", primary: true, run: () => inlineEditBtn.click() });
    if (addBtn) actions.push({ icon: "➕", label: addBtn.textContent.trim(), run: () => addBtn.click() });
    actions.push({ icon: "🎛️", label: "ערוך את כל כותרות המדורים", run: () => openSiteStudio("banners") });
    return {
      el: secBar,
      title: "📝 כותרת מדור",
      sub: secBar.querySelector("h3, h4")?.textContent?.replace("✏️", "").trim() || "",
      actions
    };
  }

  // 8. פריטים ספציפיים בתוך רשימות וכרטיסים
  const dailyRow = rawEl.closest("#dailyPhasesGrid .check-row");
  if (dailyRow) {
    const phaseCard = dailyRow.closest(".card");
    return {
      el: dailyRow,
      title: "✅ הרגל יומי",
      sub: dailyRow.querySelector(".check-text")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך הרגל ותגית", primary: true, run: clickInside(dailyRow, "[data-edit-daily]") },
        { icon: "↑", label: "הזז למעלה", run: clickInside(dailyRow, "[data-move-daily$=':-1']") },
        { icon: "↓", label: "הזז למטה", run: clickInside(dailyRow, "[data-move-daily$=':1']") },
        { sep: true },
        { icon: "➕", label: "הוסף הרגל חדש לשלב זה", run: clickInside(phaseCard, "[data-add-daily-item]") },
        { icon: "🗑️", label: "מחק הרגל לסל המחזור", danger: true, run: clickInside(dailyRow, "[data-del-daily]") }
      ]
    };
  }

  const exRow = rawEl.closest(".exercise-row");
  if (exRow) {
    return {
      el: exRow,
      title: "🏋️ תרגיל באימון",
      sub: exRow.querySelector(".exercise-name")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך תרגיל, סטים וסרטון", primary: true, run: clickInside(exRow, "[data-ex-edit]") },
        { icon: "↑", label: "הזז למעלה", run: clickInside(exRow, "[data-ex-move$=':-1']") },
        { icon: "↓", label: "הזז למטה", run: clickInside(exRow, "[data-ex-move$=':1']") },
        { sep: true },
        { icon: "➕", label: "הוסף תרגיל חדש לתוכנית", run: () => $("wkAddExBtn")?.click() },
        { icon: "🗑️", label: "מחק תרגיל לסל המחזור", danger: true, run: clickInside(exRow, "[data-ex-del]") }
      ]
    };
  }

  const princLi = rawEl.closest("#nutritionPrinciplesList li");
  if (princLi) {
    return {
      el: princLi,
      title: "🌱 עיקרון תזונה",
      sub: princLi.querySelector("span")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך עיקרון", primary: true, run: clickInside(princLi, "[data-edit-princ]") },
        { icon: "↑", label: "הזז למעלה", run: clickInside(princLi, "[data-move-princ$=':-1']") },
        { icon: "↓", label: "הזז למטה", run: clickInside(princLi, "[data-move-princ$=':1']") },
        { icon: "➕", label: "הוסף עיקרון חדש", run: () => $("addPrincipleBtn")?.click() },
        { icon: "🗑️", label: "מחק עיקרון", danger: true, run: clickInside(princLi, "[data-del-princ]") }
      ]
    };
  }

  const foodLogRow = rawEl.closest(".food-log-row");
  if (foodLogRow) {
    return {
      el: foodLogRow,
      title: "🔥 רשומת אוכל וקלוריות",
      sub: foodLogRow.querySelector("strong")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך קלוריות ומאקרו", primary: true, run: clickInside(foodLogRow, "[data-edit-cal]") },
        { icon: "➕", label: "הוסף מאכל ידנית", run: () => $("manualFoodAddBtn")?.click() },
        { icon: "🗑️", label: "מחק רשומה לסל המחזור", danger: true, run: clickInside(foodLogRow, "[data-del-cal]") }
      ]
    };
  }

  const mealPlanItem = rawEl.closest(".meal-plan-item");
  if (mealPlanItem) {
    const parentPlan = mealPlanItem.closest(".meal-plan-card");
    return {
      el: mealPlanItem,
      title: "🍽️ ארוחה בתפריט AI",
      sub: mealPlanItem.querySelector("strong")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך ארוחה וכמויות", primary: true, run: clickInside(mealPlanItem, "[data-edit-plan-meal]") },
        { icon: "➕", label: "הוסף ארוחה חדשה לתפריט", run: clickInside(parentPlan, "[data-add-plan-meal]") },
        { icon: "🗑️", label: "מחק ארוחה מהתפריט", danger: true, run: clickInside(mealPlanItem, "[data-del-plan-meal]") }
      ]
    };
  }

  const mealPlanCard = rawEl.closest(".meal-plan-card");
  if (mealPlanCard) {
    return {
      el: mealPlanCard,
      title: "🤖 תפריט AI שמור",
      sub: mealPlanCard.querySelector(".card-title")?.textContent?.trim() || "",
      actions: [
        { icon: "➕", label: "הוסף ארוחה לתפריט", primary: true, run: clickInside(mealPlanCard, "[data-add-plan-meal]") },
        { icon: "✏️", label: "ערוך כותרת וערכים", run: clickInside(mealPlanCard, "[data-edit-plan]") },
        { icon: "🗑️", label: "מחק תפריט לסל המחזור", danger: true, run: clickInside(mealPlanCard, "[data-del-plan]") }
      ]
    };
  }

  const clRow = rawEl.closest("#checklistsGrid .check-row");
  if (clRow) {
    const grpCard = clRow.closest(".card");
    return {
      el: clRow,
      title: "✅ פריט ברשימה",
      sub: clRow.querySelector(".check-text")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך פריט", primary: true, run: clickInside(clRow, "[data-cl-edit-it]") },
        { icon: "↑", label: "הזז למעלה", run: clickInside(clRow, "[data-cl-move-it$=':-1']") },
        { icon: "↓", label: "הזז למטה", run: clickInside(clRow, "[data-cl-move-it$=':1']") },
        { icon: "➕", label: "הוסף פריט חדש לרשימה זו", run: clickInside(grpCard, "[data-cl-add]") },
        { icon: "🗑️", label: "מחק פריט לסל המחזור", danger: true, run: clickInside(clRow, "[data-cl-del-it]") }
      ]
    };
  }

  const jRow = rawEl.closest("#journalHistoryList .check-row");
  if (jRow) {
    return {
      el: jRow,
      title: "📓 רשומת יומן",
      sub: jRow.querySelector(".tag-pill")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך רשומה", primary: true, run: clickInside(jRow, "[data-edit-journal]") },
        { icon: "🗑️", label: "מחק לסל המחזור", danger: true, run: clickInside(jRow, "[data-del-journal]") }
      ]
    };
  }

  const pRow = rawEl.closest("#painHistoryList .check-row");
  if (pRow) {
    return {
      el: pRow,
      title: "🩹 תיעוד כאב",
      sub: pRow.querySelector(".tag-pill")?.textContent?.trim() || "",
      actions: [
        { icon: "✏️", label: "ערוך תיעוד", primary: true, run: clickInside(pRow, "[data-edit-pain]") },
        { icon: "🗑️", label: "מחק לסל המחזור", danger: true, run: clickInside(pRow, "[data-del-pain]") }
      ]
    };
  }

  // 9. ווידג׳טים של היום שלי (מים / נשימה / טיימר)
  const toolCard = rawEl.closest("#view-today .tool-card");
  if (toolCard) {
    const cards = Array.from(document.querySelectorAll("#view-today .tools-grid > .tool-card"));
    const idx = cards.indexOf(toolCard);
    const titleEl = toolCard.querySelector("[data-cms-text]");
    if (idx === 0) {
      return {
        el: toolCard,
        title: "💧 ווידג׳ט שתיית מים",
        sub: "יעד יומי, נפח כוס וכותרת",
        actions: [
          { icon: "⚙️", label: "שנה יעד כוסות ונפח כוס", primary: true, run: () => openSiteStudio("identity") },
          ...(titleEl ? [{ icon: "✏️", label: "ערוך כותרת הפאנל", run: () => openDirectTextOverrideEditor(titleEl, "✏️ כותרת ווידג׳ט מים") }] : []),
          { icon: "👁️", label: "הסתר פאנל מים", danger: true, run: () => { ensureCms().widgets.showWater = false; saveData("פאנל המים הוסתר (ניתן להחזיר בסטודיו)"); applyCmsToDom(); } }
        ]
      };
    }
    if (idx === 1) {
      return {
        el: toolCard,
        title: "🌬️ מנחה נשימה רגוע",
        sub: "מצבי נשימה וכותרת",
        actions: [
          { icon: "⚙️", label: "ערוך / הוסף מצבי נשימה", primary: true, run: () => openSiteStudio("nav") },
          ...(titleEl ? [{ icon: "✏️", label: "ערוך כותרת הפאנל", run: () => openDirectTextOverrideEditor(titleEl, "✏️ כותרת מנחה נשימה") }] : []),
          { icon: "👁️", label: "הסתר מנחה נשימה", danger: true, run: () => { ensureCms().widgets.showBreath = false; saveData("מנחה הנשימה הוסתר (ניתן להחזיר בסטודיו)"); applyCmsToDom(); } }
        ]
      };
    }
    if (idx === 2) {
      return {
        el: toolCard,
        title: "⏱️ טיימר מיקוד ומנוחה",
        sub: "כפתורי קיצור וכותרת",
        actions: [
          { icon: "⚙️", label: "ערוך / הוסף כפתורי זמן", primary: true, run: () => openSiteStudio("nav") },
          ...(titleEl ? [{ icon: "✏️", label: "ערוך כותרת הפאנל", run: () => openDirectTextOverrideEditor(titleEl, "✏️ כותרת טיימר") }] : []),
          { icon: "👁️", label: "הסתר טיימר", danger: true, run: () => { ensureCms().widgets.showTimer = false; saveData("הטיימר הוסתר (ניתן להחזיר בסטודיו)"); applyCmsToDom(); } }
        ]
      };
    }
  }

  // 10. כרטיסים שלמים לפי אזור
  const card = rawEl.closest(".card");
  if (card) {
    const cardTitle = card.querySelector(".card-title")?.textContent?.trim() || "פאנל";
    if (card.closest("#dailyPhasesGrid")) {
      return {
        el: card,
        title: `🌿 שלב יומי: ${cardTitle}`,
        sub: "עריכה, הוספת הרגל או מחיקה",
        actions: [
          { icon: "➕", label: "הוסף הרגל חדש לשלב זה", run: clickInside(card, "[data-add-daily-item]") },
          { icon: "✏️", label: "ערוך כותרת ותיאור שלב", primary: true, run: clickInside(card, "[data-edit-phase]") },
          { icon: "↑", label: "הזז שלב למעלה", run: clickInside(card, "[data-move-phase$=':-1']") },
          { icon: "↓", label: "הזז שלב למטה", run: clickInside(card, "[data-move-phase$=':1']") },
          { sep: true },
          { icon: "➕", label: "הוסף שלב יומי חדש", run: () => $("addDailyPhaseBtn")?.click() },
          { icon: "🗑️", label: "מחק שלב לסל המחזור", danger: true, run: clickInside(card, "[data-del-phase]") }
        ]
      };
    }
    if (card.closest("#guidesGrid")) {
      return {
        el: card,
        title: `📚 מדריך: ${cardTitle}`,
        sub: "עריכה, סידור, נעיצה, שכפול או מחיקה",
        actions: [
          { icon: "✏️", label: "ערוך מדריך מלא", primary: true, run: clickInside(card, "[data-edit-guide]") },
          { icon: "↑", label: "הזז מדריך למעלה", run: clickInside(card, "[data-move-guide$=':-1']") },
          { icon: "↓", label: "הזז מדריך למטה", run: clickInside(card, "[data-move-guide$=':1']") },
          { icon: "📌", label: "נעץ / בטל נעיצה בראש", run: clickInside(card, "[data-pin-guide]") },
          { icon: "📑", label: "שכפל מדריך", run: clickInside(card, "[data-dup-guide]") },
          { sep: true },
          { icon: "➕", label: "הוסף כרטיס מדריך חדש", run: () => $("addGuideBtn")?.click() },
          { icon: "🗑️", label: "מחק מדריך לסל המחזור", danger: true, run: clickInside(card, "[data-del-guide]") }
        ]
      };
    }
    if (card.closest("#activeWorkoutContainer")) {
      return {
        el: card,
        title: `🏋️ תוכנית אימון`,
        sub: cardTitle,
        actions: [
          { icon: "➕", label: "הוסף תרגיל חדש לתוכנית", run: () => $("wkAddExBtn")?.click() },
          { icon: "✏️", label: "ערוך שם, מטרה ודגשי תוכנית", primary: true, run: () => $("wkEditMetaBtn")?.click() },
          { icon: "→", label: "הזז תוכנית ימינה ברשימה", run: () => $("wkMovePrevBtn")?.click() },
          { icon: "←", label: "הזז תוכנית שמאלה ברשימה", run: () => $("wkMoveNextBtn")?.click() },
          { icon: "📑", label: "שכפל תוכנית אימון", run: () => $("wkDupBtn")?.click() },
          { icon: "➕", label: "צור תוכנית אימון חדשה", run: () => $("addWorkoutBtn")?.click() },
          { sep: true },
          { icon: "🗑️", label: "מחק תוכנית לסל המחזור", danger: true, run: () => $("wkDeleteBtn")?.click() }
        ]
      };
    }
    if (card.closest("#recipesGrid")) {
      return {
        el: card,
        title: `🍽️ מתכון: ${cardTitle}`,
        sub: "עריכה, סידור, שכפול או מחיקה",
        actions: [
          { icon: "✏️", label: "ערוך מתכון", primary: true, run: clickInside(card, "[data-edit-rec]") },
          { icon: "↑", label: "הזז למעלה", run: clickInside(card, "[data-move-rec$=':-1']") },
          { icon: "↓", label: "הזז למטה", run: clickInside(card, "[data-move-rec$=':1']") },
          { icon: "📑", label: "שכפל מתכון", run: clickInside(card, "[data-dup-rec]") },
          { icon: "➕", label: "הוסף מתכון חדש", run: () => $("addRecipeBtn")?.click() },
          { icon: "🗑️", label: "מחק מתכון לסל המחזור", danger: true, run: clickInside(card, "[data-del-rec]") }
        ]
      };
    }
    if (card.closest("#foodGroupsGrid")) {
      return {
        el: card,
        title: `🛒 קבוצת מזון: ${cardTitle}`,
        sub: "עריכה, סידור או מחיקה",
        actions: [
          { icon: "✏️", label: "ערוך קבוצת מזון", primary: true, run: clickInside(card, "[data-edit-fg]") },
          { icon: "↑", label: "הזז למעלה", run: clickInside(card, "[data-move-fg$=':-1']") },
          { icon: "↓", label: "הזז למטה", run: clickInside(card, "[data-move-fg$=':1']") },
          { icon: "➕", label: "הוסף קבוצת מזון חדשה", run: () => $("addFoodGroupBtn")?.click() },
          { icon: "🗑️", label: "מחק קבוצה לסל המחזור", danger: true, run: clickInside(card, "[data-del-fg]") }
        ]
      };
    }
    if (card.closest("#supplementsGrid")) {
      return {
        el: card,
        title: `💊 תוסף: ${cardTitle}`,
        sub: "עריכה, סידור, הוספה או מחיקה",
        actions: [
          { icon: "✏️", label: "ערוך תוסף", primary: true, run: clickInside(card, "[data-edit-sup]") },
          { icon: "↑", label: "הזז למעלה", run: clickInside(card, "[data-move-sup$=':-1']") },
          { icon: "↓", label: "הזז למטה", run: clickInside(card, "[data-move-sup$=':1']") },
          { icon: "➕", label: "הוסף תוסף חדש", run: () => $("addSupplementBtn")?.click() },
          { icon: "🗑️", label: "מחק תוסף לסל המחזור", danger: true, run: clickInside(card, "[data-del-sup]") }
        ]
      };
    }
    if (card.closest("#maintenanceGrid")) {
      return {
        el: card,
        title: `🗓️ תחזוקה: ${cardTitle}`,
        sub: "עריכה, סידור, תדירות או מחיקה",
        actions: [
          { icon: "✏️", label: "ערוך משימת תחזוקה", primary: true, run: clickInside(card, "[data-maint-edit]") },
          { icon: "↑", label: "הזז למעלה", run: clickInside(card, "[data-maint-move$=':-1']") },
          { icon: "↓", label: "הזז למטה", run: clickInside(card, "[data-maint-move$=':1']") },
          { icon: "➕", label: "הוסף משימת תחזוקה חדשה", run: () => $("addMaintBtn")?.click() },
          { icon: "🗑️", label: "מחק משימה לסל המחזור", danger: true, run: clickInside(card, "[data-maint-del]") }
        ]
      };
    }
    if (card.closest("#checklistsGrid")) {
      return {
        el: card,
        title: `✅ רשימה: ${cardTitle}`,
        sub: "עריכה, סידור, הוספת פריט או מחיקה",
        actions: [
          { icon: "➕", label: "הוסף פריט חדש לרשימה", primary: true, run: clickInside(card, "[data-cl-add]") },
          { icon: "✏️", label: "ערוך כותרת ואייקון רשימה", run: clickInside(card, "[data-cl-edit-grp]") },
          { icon: "↑", label: "הזז רשימה למעלה", run: clickInside(card, "[data-cl-move-grp$=':-1']") },
          { icon: "↓", label: "הזז רשימה למטה", run: clickInside(card, "[data-cl-move-grp$=':1']") },
          { icon: "➕", label: "צור רשימה חדשה", run: () => $("addChecklistGroupBtn")?.click() },
          { icon: "🗑️", label: "מחק רשימה לסל המחזור", danger: true, run: clickInside(card, "[data-cl-del-grp]") }
        ]
      };
    }
    if (card.closest("#checkupsGrid")) {
      return {
        el: card,
        title: `🩺 ביקורת: ${cardTitle}`,
        sub: "עדכון תאריכים, סידור או מחיקה",
        actions: [
          { icon: "✏️", label: "ערוך פרטי ביקורת", primary: true, run: clickInside(card, "[data-edit-chk]") },
          { icon: "↑", label: "הזז למעלה", run: clickInside(card, "[data-move-chk$=':-1']") },
          { icon: "↓", label: "הזז למטה", run: clickInside(card, "[data-move-chk$=':1']") },
          { icon: "➕", label: "הוסף רופא / בדיקה חדשה", run: () => $("addCheckupBtn")?.click() },
          { icon: "🗑️", label: "מחק לסל המחזור", danger: true, run: clickInside(card, "[data-del-chk]") }
        ]
      };
    }
    // פאנלים קבועים בתזונה וביומן (קלוריות AI, מחולל תפריטים, מחשבון, טפסים)
    const actions = [];
    const titleTarget = card.querySelector(".card-title[data-cms-text]");
    const subTarget = card.querySelector(".card-subtitle[data-cms-text]");
    if (titleTarget) actions.push({ icon: "✏️", label: "ערוך כותרת הפאנל", primary: true, run: () => openDirectTextOverrideEditor(titleTarget, "✏️ עריכת כותרת פאנל") });
    if (subTarget) actions.push({ icon: "📝", label: "ערוך תיאור הפאנל", run: () => openDirectTextOverrideEditor(subTarget, "📝 עריכת תיאור פאנל") });

    const orphanPh = card.querySelector("#aiPlanFocusInput[data-cms-placeholder-key]");
    if (orphanPh) {
      actions.push({
        icon: "💬",
        label: "ערוך טקסט רמז (Placeholder) בשדה הבקשה",
        run: () => {
          const phKey = orphanPh.dataset.cmsPlaceholderKey;
          openEditorModal({
            title: "💬 עריכת טקסט רמז בשדה",
            fields: [{ name: "ph", label: "טקסט רמז (ריק = ברירת מחדל)", type: "textarea", rows: 2, value: ensureCms().textOverrides?.[phKey] ?? orphanPh.placeholder ?? "" }],
            onSave: (v) => {
              const c = ensureCms();
              if (v.ph.trim()) c.textOverrides[phKey] = v.ph.trim();
              else delete c.textOverrides[phKey];
              saveData("✅ עודכן");
              applyCmsToDom();
            }
          });
        }
      });
    }

    if (card.querySelector("#calSummaryBadge")) {
      actions.push({ icon: "👁️", label: "הסתר פאנל קלוריות AI", danger: true, run: () => { ensureCms().widgets.showAiCalories = false; saveData("פאנל קלוריות AI הוסתר (ניתן להחזיר בסטודיו)"); applyCmsToDom(); } });
    } else if (card.querySelector("#aiPlanGenerateBtn")) {
      actions.push({ icon: "👁️", label: "הסתר מחולל תפריטים AI", danger: true, run: () => { ensureCms().widgets.showAiMealPlans = false; saveData("מחולל התפריטים הוסתר (ניתן להחזיר בסטודיו)"); applyCmsToDom(); } });
    } else if (card.dataset.cmsBlock) {
      actions.push({ icon: "👁️", label: "הסתר פאנל זה", danger: true, run: () => hideCmsBlock(card.dataset.cmsBlock) });
    }
    actions.push({ icon: "🎛️", label: "פתח סטודיו עריכת הכל", run: () => openSiteStudio("identity") });
    return { el: card, title: `📦 ${cardTitle}`, sub: "פאנל באתר", actions };
  }

  // 11. ברירת מחדל לכל טקסט חופשי או אלמנט אחר בדף
  const textTarget = rawEl.closest("[data-cms-text]");
  if (textTarget) {
    return {
      el: textTarget,
      title: "🎯 טקסט ניתן לעריכה",
      sub: textTarget.textContent.trim(),
      actions: [
        { icon: "✏️", label: "ערוך טקסט זה", primary: true, run: () => openDirectTextOverrideEditor(textTarget) },
        { icon: "🎛️", label: "פתח סטודיו עריכת הכל", run: () => openSiteStudio("identity") }
      ]
    };
  }

  return {
    el: null,
    title: "🎛️ עריכת האתר",
    sub: "שליטה מלאה בכל חלקי האתר",
    actions: [
      { icon: "🎛️", label: "פתח סטודיו עריכת הכל", primary: true, run: () => openSiteStudio("identity") },
      { icon: "🎨", label: "ערוך צבעים ועיצוב", run: () => openSiteStudio("theme") },
      { icon: "🧭", label: "ערוך לשוניות וכלים", run: () => openSiteStudio("nav") }
    ]
  };
}

function openCmsContextMenu(targetEl, clientX, clientY) {
  const resolved = resolveEditableTarget(targetEl);
  if (!resolved || !resolved.actions?.length) return;

  // אם המשתמש לחץ ספציפית על טקסט עריך בתוך פאנל — עריכה ישירה שלו מופיעה בראש התפריט
  const exactTextEl = targetEl?.closest?.("[data-cms-text]");
  if (exactTextEl && exactTextEl !== resolved.el) {
    const rawTxt = exactTextEl.textContent.trim();
    const actionsCopy = resolved.actions.map((a) => ({ ...a, primary: false }));
    actionsCopy.unshift(
      {
        icon: "✏️",
        label: `ערוך טקסט זה: "${rawTxt}"`,
        primary: true,
        run: () => openDirectTextOverrideEditor(exactTextEl, "✏️ עריכת טקסט ישירה")
      },
      { sep: true }
    );
    resolved.actions = actionsCopy;
    resolved.el = exactTextEl;
  }

  closeCmsContextMenu();
  const backdrop = $("cmsContextBackdrop");
  const menu = $("cmsContextMenu");
  const list = $("cmsCtxActions");
  if (!backdrop || !menu || !list) return;

  if (resolved.el) {
    activeInspectedEl = resolved.el;
    activeInspectedEl.classList.add("cms-inspected-target");
  }

  $("cmsCtxTitle").textContent = resolved.title;
  $("cmsCtxSub").textContent = resolved.sub || "";
  list.innerHTML = "";

  resolved.actions.forEach((act) => {
    if (act.sep) {
      const sep = document.createElement("div");
      sep.className = "cms-ctx-sep";
      list.appendChild(sep);
      return;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cms-ctx-btn ${act.primary ? "is-primary" : ""} ${act.danger ? "is-danger" : ""}`;
    btn.innerHTML = `<span style="font-size:1.05rem;width:22px;text-align:center;">${escapeHtml(act.icon || "•")}</span><span>${escapeHtml(act.label)}</span>`;
    btn.onclick = () => {
      closeCmsContextMenu();
      act.run?.();
    };
    list.appendChild(btn);
  });

  backdrop.hidden = false;
  list.querySelector("button")?.focus({ preventScroll: true });

  // מיקום חכם בדסקטופ ליד הסמן בלי לגלוש מחוץ למסך (במובייל הופך אוטומטית ל-Bottom Sheet דרך CSS)
  if (window.innerWidth > 720) {
    const mw = menu.offsetWidth || 300;
    const mh = menu.offsetHeight || 260;
    const left = Math.max(12, Math.min(window.innerWidth - mw - 12, clientX));
    const top = Math.max(12, Math.min(window.innerHeight - mh - 12, clientY));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.style.right = "auto";
    menu.style.bottom = "auto";
  }
}

const directObjectSelectors = [
  "#brandHomeBtn", "#siteAnnouncementBar", "#siteFooter", ".tab-btn[data-tab]", ".mnav-btn[data-tab]",
  "main .calm-banner", "main .section-bar", "main [data-cms-panel-key]", "main .tool-card",
  "main [data-cms-placeholder-key]", "main [data-cms-select-key]", "main [data-cms-text]",
  "#guideFilterPills .filter-pill", "#recipeFilterPills .filter-pill", "#workoutSelectorPills .filter-pill",
  "#breathModeSelect", ".preset-row [data-timer-sec]", "#cmsCustomHtmlTop", "#cmsCustomHtmlBottom",
  "#dailyPhasesGrid .card", "#dailyPhasesGrid .check-row", "#guidesGrid .card",
  "#activeWorkoutContainer .card", ".exercise-row", "#nutritionPrinciplesList li",
  ".food-log-row", ".meal-plan-item", ".meal-plan-card", "#checklistsGrid .check-row",
  "#journalHistoryList .check-row", "#painHistoryList .check-row", "#recipesGrid .card",
  "#foodGroupsGrid .card", "#supplementsGrid .card", "#maintenanceGrid .card", "#checklistsGrid .card", "#checkupsGrid .card"
].join(",");

function mountDirectTargets() {
  if (!state.editMode) return;
  for (const el of document.querySelectorAll(directObjectSelectors)) {
    el.setAttribute("data-visual-edit", "1");
    if (el.matches("article, .check-row, .exercise-row, .tool-card, .food-log-row, .meal-plan-item, .meal-plan-card, #nutritionPrinciplesList li")) {
      if (!el.hasAttribute("tabindex")) { el.tabIndex = 0; el.dataset.editorTabindex = "1"; }
    }
  }
}

function openVisualCardMenu(object, x, y) {
  const resolved = resolveEditableTarget(object);
  if (!resolved) return false;
  const box = object.getBoundingClientRect();
  openCmsContextMenu(object, x || box.left + 6, y || box.top + 6);
  return true;
}

function initUniversalObjectEditor() {
  const backdrop = $("cmsContextBackdrop");
  const ring = $("cmsHoldRing");
  if (!backdrop) return;
  let renderPending = false;
  new MutationObserver(() => {
    if (!state.editMode || renderPending) return;
    renderPending = true;
    queueMicrotask(() => { renderPending = false; mountDirectTargets(); });
  }).observe(document.querySelector("main"), { childList: true, subtree: true });
  document.addEventListener("keydown", (e) => {
    if (!state.editMode || $("cmsContextBackdrop").hidden === false) return;
    const el = e.target.closest?.('[data-editor-tabindex="1"]');
    if (el && e.target === el && ["Enter", " ", "ContextMenu"].includes(e.key) && openVisualCardMenu(el)) e.preventDefault();
  });

  $("cmsCtxCloseBtn")?.addEventListener("click", closeCmsContextMenu);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeCmsContextMenu();
  });

  let holdTimer = null;
  let ringTimer = null;
  let startX = 0, startY = 0;
  let swallowNextClickUntil = 0;

  const cancelHold = () => {
    clearTimeout(holdTimer);
    clearTimeout(ringTimer);
    holdTimer = null;
    ringTimer = null;
    if (ring) ring.hidden = true;
  };

  // 1. לחיצה ארוכה (מובייל + מחשב) עם ביטול אוטומטי בגלילה
  document.addEventListener("pointerdown", (e) => {
    if (!state.editMode || !e.target.closest(directObjectSelectors)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest(".modal-backdrop, #cmsContextBackdrop, #floatingEditDock, #cmsQuickMenu, #btnHeaderCmsMenu, #toastContainer")) return;
    if (!document.body.classList.contains("cms-text-edit-mode") && e.target.closest("input, textarea, select")) return;

    cancelHold();
    startX = e.clientX;
    startY = e.clientY;
    const pressedEl = e.target;

    ringTimer = setTimeout(() => {
      if (!ring) return;
      ring.style.left = `${startX}px`;
      ring.style.top = `${startY}px`;
      ring.hidden = false;
    }, 120);

    holdTimer = setTimeout(() => {
      cancelHold();
      swallowNextClickUntil = Date.now() + 450;
      navigator.vibrate?.(22);
      openCmsContextMenu(pressedEl, startX, startY);
    }, 450);
  }, { passive: true });

  document.addEventListener("pointermove", (e) => {
    if (!holdTimer && !ringTimer) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) cancelHold();
  }, { passive: true });
  document.addEventListener("pointerup", cancelHold, { passive: true });
  document.addEventListener("pointercancel", cancelHold, { passive: true });
  window.addEventListener("scroll", cancelHold, { passive: true });

  // מונע לחיצה מקרית מיד לאחר שחרור האצבע מלחיצה ארוכה
  document.addEventListener("click", (e) => {
    if (Date.now() < swallowNextClickUntil && !e.target.closest("#cmsContextBackdrop")) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // 2. קליק ימני במחשב במצב עריכה
  document.addEventListener("contextmenu", (e) => {
    if (!state.editMode) return;
    if (!e.target.closest(directObjectSelectors) || e.target.closest(".modal-backdrop, #cmsContextBackdrop, #floatingEditDock, #cmsQuickMenu, #btnHeaderCmsMenu")) return;
    e.preventDefault();
    cancelHold();
    openCmsContextMenu(e.target, e.clientX, e.clientY);
  });
}

function setEditMode(enabled) {
  if (enabled && !canEditNow()) {
    state.pendingPostLoginEdit = true;
    openModal("authRequiredModal");
    return;
  }
  const wasEdit = state.editMode;
  state.editMode = Boolean(enabled);
  if (state.editMode && !wasEdit) {
    editSessionSnapshot = deepClone(state.data);
    editSessionDirty = false;
  } else if (!state.editMode) {
    editSessionSnapshot = null;
    editSessionDirty = false;
  }
  document.body.classList.toggle("edit-mode", state.editMode);
  // הפעלה אוטומטית של עריכה בלחיצה ישירה על כותרות וטקסטים לנוחות מקסימלית
  document.body.classList.toggle("cms-text-edit-mode", state.editMode);
  $("toggleClickTextEditBtn")?.classList.toggle("btn-edit-active", state.editMode);

  $("liveEditBanner").hidden = !state.editMode;
  if ($("floatingEditDock")) $("floatingEditDock").hidden = !state.editMode;
  [$("toggleEditModeBtn"), $("mToggleEditBtn")].forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle("btn-edit-active", state.editMode);
    btn.textContent = state.editMode ? "✅ שמור וצא" : "✏️ עריכה חיה";
  });
  $("btnHeaderCmsMenu")?.classList.toggle("is-editing", state.editMode);
  if ($("btnQuickToggleLiveEdit")) {
    $("btnQuickToggleLiveEdit").textContent = state.editMode ? "✅ שמור וצא מעריכה" : "🪄 מצב עריכה חי בדף";
  }
  closeCmsQuickMenu();
  $("editDockClickTextBtn")?.classList.toggle("btn-edit-active", state.editMode);
  if (!state.editMode) {
    closeCmsContextMenu();
    document.querySelectorAll(".live-edit-pencil").forEach((p) => p.remove());
    document.querySelectorAll("[data-live-editable], [data-visual-edit]").forEach((e) => {
      e.removeAttribute("data-live-editable"); e.removeAttribute("data-visual-edit");
      if (e.dataset.editorTabindex) { e.removeAttribute("tabindex"); delete e.dataset.editorTabindex; }
    });
  } else {
    mountLiveEditPencils();
    mountDirectTargets();
    updateAuthAndScopeUi();
    // The banner explains editing; avoid a toast over the toolbar and forms.
  }
}

async function finishEditModeAndSave() {
  if ($("siteStudioModal")?.classList.contains("open") && studioHasUnsaved && activeStudioTab !== "json") {
    if (!await saveCurrentStudioTab({ silent: true })) return;
  }
  const ok = await flushCloudSaveNow(false);
  if (ok) {
    setEditMode(false);
    showToast(state.editScope.type === "global" ? "יצאת ממצב עריכה. הטיוטה לא פורסמה." : "✅ יצאת ממצב עריכה; השינויים האישיים נשמרו ✓");
  } else {
    showToast("⚠️ לא יצאנו ממצב עריכה כי השמירה בענן לא הושלמה — בדוק חיבור ולחץ שוב 'שמור'", true);
  }
}

async function discardEditModeAndExit() {
  const hasChanges = Boolean(editSessionSnapshot) && JSON.stringify(state.data) !== JSON.stringify(editSessionSnapshot);
  if (hasChanges || studioHasUnsaved) {
    if (!confirm("לבטל את כל השינויים שעשית מאז הכניסה למצב עריכה ולצאת ללא שמירה?")) return;
  }
  if ($("siteStudioModal")?.classList.contains("open")) {
    studioHasUnsaved = false;
    closeModal("siteStudioModal", { skipHistoryBack: true });
  }
  if (editSessionSnapshot && hasChanges) {
    state.data = mergeWithDefaults(deepClone(editSessionSnapshot));
    saveData("", { allowGuestLocal: true, immediate: false });
    renderAll();
    await flushCloudSaveNow(false);
  } else {
    renderAll();
  }
  setEditMode(false);
  showToast("↩️ יצאת ללא שמירה — האתר חזר בדיוק למצב שלפני העריכה");
}

function applyTheme(isLight) {
  document.body.classList.toggle("light-mode", isLight);
  $("themeToggleBtn").textContent = isLight ? "🌙" : "☀️";
  const value = isLight ? "light" : "dark";
  localStorage.setItem(STORAGE_THEME_KEY, value);
  localStorage.setItem(STORAGE_THEME_KEY + (state.editScope.type === "global" ? "_publicDraft" : state.editScope.uid ? "_" + state.editScope.uid : "_guest"), value);
}

window.switchTab = switchTab;
function renderAll() {
  renderMetaAndBanners();
  renderToday();
  renderGuides();
  renderFitness();
  renderNutrition();
  renderHomeCarTech();
  renderJournalAndHealth();
  updateTrashBadge();
  refreshAllHorizontalScrollers();
  tryRestoreSavedScroll();
  setTimeout(updateScrollDockFn, 120);
}

function bindEvents() {
 // Logo click -> Main Home Page (במצב עריכה פותח עריכת זהות ולוגו)
  const brandBtn = $("brandHomeBtn");
  brandBtn.onclick = () => state.editMode ? openSiteStudio("identity") : goToHomeMain();
  brandBtn.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); state.editMode ? openSiteStudio("identity") : goToHomeMain(); } };

  // Tabs (desktop + mobile bottom nav)
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  // Theme
  const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
  applyTheme(savedTheme === "light");
  $("themeToggleBtn").onclick = () => {
    applyTheme(!document.body.classList.contains("light-mode"));
    if (state.editScope.type === "personal" && confirmedPersonalScope) { saveData("", { immediate: false }); }
  };

  // Account & Admin Scope controls
  $("headerAccountBtn").onclick = () => {
    if (state.fb.user) { updateAuthAndScopeUi(); openModal("cloudModal"); }
    else openModal("authRequiredModal");
  };
  $("modalGoogleLoginBtn").onclick = triggerGoogleLogin;
  $("cloudLoginBtn").onclick = triggerGoogleLogin;

  // Compact Header CMS Popover Menu
  $("btnHeaderCmsMenu")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const menu = $("cmsQuickMenu");
    if (!menu) return;
    menu.hidden = !menu.hidden;
    if (!menu.hidden) resetHeaderVisibilityFn();
  });
  document.addEventListener("click", (e) => {
    const menu = $("cmsQuickMenu");
    if (menu && !menu.hidden && !e.target.closest("#cmsQuickMenu, #btnHeaderCmsMenu")) {
      closeCmsQuickMenu();
    }
  });

  $("scopePersonalBtn").onclick = async () => {
    if (!state.fb.user) return;
    closeCmsQuickMenu();
    await switchEditScope({ type: "personal", uid: state.fb.user.uid, label: state.fb.user.displayName || state.fb.user.email });
  };
  $("scopeGlobalBtn").onclick = async () => {
    if (!state.isAdmin) return;
    closeCmsQuickMenu();
    await switchEditScope({ type: "global", uid: null, label: "האתר הכללי" });
  };

  // Edit mode (desktop + mobile + header popover + floating edit dock)
  const toggleEditSmart = () => { closeCmsQuickMenu(); return state.editMode ? finishEditModeAndSave() : setEditMode(true); };
  $("toggleEditModeBtn").onclick = toggleEditSmart;
  $("mToggleEditBtn").onclick = toggleEditSmart;
  $("btnQuickToggleLiveEdit")?.addEventListener("click", toggleEditSmart);
  $("exitEditModeBtn").onclick = finishEditModeAndSave;
  $("discardEditModeBtn")?.addEventListener("click", discardEditModeAndExit);
  $("editDockSaveExitBtn")?.addEventListener("click", finishEditModeAndSave);
  $("editDockDiscardExitBtn")?.addEventListener("click", discardEditModeAndExit);
  $("editDockSaveNowBtn")?.addEventListener("click", () => flushCloudSaveNow(true));
  $("editDockStudioBtn")?.addEventListener("click", () => openSiteStudio("identity"));

  // Full Site CMS Studio & Quick Shortcuts
  $("openSiteStudioBtn")?.addEventListener("click", () => openSiteStudio("identity"));
  $("openSiteStudioAdminBtn")?.addEventListener("click", () => { closeCmsQuickMenu(); openSiteStudio("identity"); });
  $("btnQuickCmsBanners")?.addEventListener("click", () => { closeCmsQuickMenu(); openSiteStudio("banners"); });
  $("btnQuickCmsNav")?.addEventListener("click", () => { closeCmsQuickMenu(); openSiteStudio("nav"); });
  $("btnQuickCmsTheme")?.addEventListener("click", () => { closeCmsQuickMenu(); openSiteStudio("theme"); });
  $("btnQuickCmsFirebase")?.addEventListener("click", () => { closeCmsQuickMenu(); openSiteStudio("firebase"); });
  $("editSiteMetaBtn")?.addEventListener("click", () => openSiteStudio("identity"));

  $("studioQuickGlobalBtn")?.addEventListener("click", async () => {
    if (!state.isAdmin) return;
    await switchEditScope({ type: "global", uid: null, label: "האתר הכללי" });
  });

  document.querySelectorAll("#studioTabsBar [data-studio-tab]").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.studioTab === activeStudioTab) return;
      if (studioHasUnsaved && activeStudioTab !== "json") {
        applyCurrentStudioTabToStateOnly();
        renderAll();
      }
      const keepDirty = studioHasUnsaved;
      renderSiteStudioTab(b.dataset.studioTab);
      if (keepDirty) markStudioDirty(true);
    };
  });
  $("studioFooterDiscardCloseBtn")?.addEventListener("click", () => discardSiteStudioAndClose());
  $("studioFooterSaveBtn")?.addEventListener("click", () => saveCurrentStudioTab({ silent: false }));
  $("studioFooterSaveCloseBtn")?.addEventListener("click", async () => {
    const ok = await saveCurrentStudioTab({ silent: false });
    if (ok) closeModal("siteStudioModal");
  });

  const toggleClickTextHandler = () => {
    if (!state.editMode) { setEditMode(true); return; }
    const active = document.body.classList.toggle("cms-text-edit-mode");
    $("toggleClickTextEditBtn")?.classList.toggle("btn-edit-active", active);
    $("editDockClickTextBtn")?.classList.toggle("btn-edit-active", active);
    showToast(active ? "🎯 עריכה בלחיצה פעילה — לחץ על כל טקסט, כפתור, שדה או רשימה" : "🎯 עריכה בלחיצה כובתה (אפשר להשתמש בטפסים כרגיל)");
  };
  $("toggleClickTextEditBtn")?.addEventListener("click", toggleClickTextHandler);
  $("editDockClickTextBtn")?.addEventListener("click", toggleClickTextHandler);

  document.addEventListener("click", (e) => {
    if (!state.editMode || !document.body.classList.contains("cms-text-edit-mode")) return;
    if (e.target.closest(".modal-backdrop, #cmsContextBackdrop, #liveEditBanner, #floatingEditDock, #cmsQuickMenu, #btnHeaderCmsMenu, .live-edit-pencil, .edit-controls, .cms-inline-edit-btn, .banner-edit-btn, .tab-btn, .mnav-btn, .hscroll-btn")) return;

    const bannerText = e.target.closest(".calm-banner .calm-banner-eyebrow, .calm-banner h2, .calm-banner p");
    if (bannerText) {
      const bKey = bannerText.closest("section.view")?.id?.replace("view-", "") || "today";
      e.preventDefault();
      e.stopPropagation();
      openBannerTextEditor(bKey);
      return;
    }

    const phTarget = e.target.closest("[data-cms-placeholder-key]");
    if (phTarget) {
      e.preventDefault();
      e.stopPropagation();
      openPlaceholderEditor(phTarget);
      return;
    }

    const selTarget = e.target.closest("[data-cms-select-key]");
    if (selTarget) {
      e.preventDefault();
      e.stopPropagation();
      openSelectOptionsEditor(selTarget);
      return;
    }

    const target = e.target.closest("[data-cms-text]");
    if (target) {
      e.preventDefault(); e.stopPropagation();
      openDirectTextOverrideEditor(target, "🎯 עריכת טקסט ישירה");
      return;
    }
    const hit = e.target.closest("[data-visual-edit]");
    if (!hit || (!hit.matches(".preset-row button, #breathModeSelect, [data-gcat], [data-rmeal], [data-wk-id]") && e.target.closest("button, a, input, textarea, select, [role=button], video, iframe"))) return;
    if (openVisualCardMenu(hit, e.clientX, e.clientY)) {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);

  $("brandIconUploadInput")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const epoch = scopeEpoch;
      const dataUrl = await compressImage(file, 256);
      if (epoch !== scopeEpoch) return;
      ensureCms().brandIcon = dataUrl;
      if ($("stBrandIconUrl")) $("stBrandIconUrl").value = dataUrl;
      if ($("stLogoPreview")) $("stLogoPreview").src = dataUrl;
      saveData("🖼️ לוגו האתר עודכן ונשמר!");
      renderMetaAndBanners();
    } catch { showToast("❌ שגיאה בעיבוד קובץ הלוגו", true); }
    finally { e.target.value = ""; }
  });

  // Banner custom image upload
  document.querySelectorAll("[data-edit-banner]").forEach((btn) => {
    btn.onclick = () => requireAuthForEdit(() => {
      state.pendingBannerKey = btn.dataset.editBanner;
      $("bannerImageUploadInput").click();
    });
  });
  $("bannerImageUploadInput").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !state.pendingBannerKey) return;
    try {
      const key = state.pendingBannerKey;
      const epoch = scopeEpoch;
      const dataUrl = await compressImage(file, 900, 0.72);
      if (epoch !== scopeEpoch) return;
      state.data.meta.banners[key] = dataUrl;
      saveData("🖼️ התמונה עודכנה ונשמרה");
      renderMetaAndBanners();
      const inp = document.querySelector(`#siteStudioBody [data-st-b-img="${key}"]`);
      if (inp) inp.value = dataUrl;
    } catch { showToast("❌ שגיאה בעיבוד התמונה", true); }
    finally { e.target.value = ""; state.pendingBannerKey = null; }
  };

  // Global Search
  $("globalSearchInput").addEventListener("input", (e) => runGlobalSearch(e.target.value));
  $("clearGlobalSearchBtn").onclick = () => { $("globalSearchInput").value = ""; runGlobalSearch(""); };

  // Today controls
  $("resetTodayBtn").onclick = () => {
    state.data.dailyPhases.forEach((p) => p.items.forEach((it) => { it.done = false; }));
    state.ui.waterCups = 0;
    saveUi();
    saveData("🌅 יום חדש ונקי התחיל!", { allowGuestLocal: true });
    renderToday();
  };
  $("addWaterCupBtn").onclick = () => {
    state.ui.waterCups = Math.min(24, (state.ui.waterCups || 0) + 1);
    state.ui.waterDate = todayIso();
    saveWaterChange(); renderWaterWidget();
  };
  $("resetWaterBtn").onclick = () => { state.ui.waterCups = 0; state.ui.waterDate = todayIso(); saveWaterChange(); renderWaterWidget(); };

  // Breathing & Timer
  $("breathToggleBtn").onclick = () => state.breathRunning ? stopBreathing() : startBreathing();
  $("breathModeSelect").onchange = () => { if (state.breathRunning) { stopBreathing(); startBreathing(); } };
  $("timerStartBtn").onclick = toggleFocusTimer;
  $("timerResetBtn").onclick = () => {
    state.timerRunning = false; clearInterval(state.timerIntervalId);
    state.timerSeconds = state.timerInitial; updateTimerDisplay();
  };
  document.querySelectorAll("[data-timer-sec]").forEach((btn) => {
    btn.onclick = () => {
      state.timerRunning = false; clearInterval(state.timerIntervalId);
      state.timerInitial = Number(btn.dataset.timerSec);
      state.timerSeconds = state.timerInitial;
      $("timerLabelTag").textContent = btn.dataset.timerName;
      updateTimerDisplay();
    };
  });

  // Add buttons
  $("addDailyPhaseBtn").onclick = () => openEditorModal({
    title: "➕ הוספת שלב יומי חדש",
    fields: [
      { name: "icon", label: "אייקון", value: "🌿" },
      { name: "title", label: "שם השלב", required: true },
      { name: "subtitle", label: "תיאור קצר" }
    ],
    onSave: (v) => {
      state.data.dailyPhases.push({ id: uid("ph"), icon: v.icon.trim() || "🌿", title: v.title.trim(), subtitle: v.subtitle.trim(), items: [] });
      saveData("✅ שלב חדש נוסף"); renderToday();
    }
  });
  $("addGuideBtn").onclick = () => openGuideEditor(null);
  $("addWorkoutBtn").onclick = () => openWorkoutEditor(null);
  $("addRecipeBtn").onclick = () => openRecipeEditor(null);
  $("addSupplementBtn").onclick = () => openSupplementEditor(null);
  $("addPrincipleBtn").onclick = () => openEditorModal({
    title: "➕ עיקרון תזונתי חדש",
    fields: [{ name: "text", label: "תיאור העיקרון", type: "textarea", rows: 2, required: true }],
    onSave: (v) => { state.data.nutrition.principles.push(v.text.trim()); saveData("✅ נוסף"); renderNutrition(); }
  });
  $("addMaintBtn").onclick = () => openMaintenanceEditor(null);
  $("addChecklistGroupBtn").onclick = () => openEditorModal({
    title: "➕ רשימת צ׳ק-ליסט חדשה",
    fields: [
      { name: "icon", label: "אייקון", value: "✅" },
      { name: "title", label: "כותרת הרשימה", required: true }
    ],
    onSave: (v) => { state.data.checklists.push({ id: uid("cl"), icon: v.icon.trim() || "✅", title: v.title.trim(), items: [] }); saveData("✅ נוספה רשימה"); renderHomeCarTech(); }
  });
  $("addCheckupBtn").onclick = () => openCheckupEditor(null);

  // Nutrition profile, calorie tracker & AI events
  ["calcWeightInput", "calcHeightInput", "calcAgeInput", "calcDietPrefsInput"].forEach((id) => {
    $(id)?.addEventListener("input", () => { updateNutritionCalc(); saveData("", { allowGuestLocal: true, immediate: false }); });
  });
  ["calcGenderSelect", "calcActivitySelect", "calcGoalSelect"].forEach((id) => {
    $(id)?.addEventListener("change", () => { updateNutritionCalc(); saveData("", { allowGuestLocal: true, immediate: false }); });
  });

  const setCalorieDate = (nextDate) => {
    state.calorieDate = nextDate || todayIso();
    state.ui.calorieDate = state.calorieDate;
    saveUi();
    renderCalorieTracker();
  };
  $("calorieDateInput").onchange = (e) => setCalorieDate(e.target.value);
  $("calTodayBtn").onclick = () => setCalorieDate(todayIso());
  $("calPrevDayBtn").onclick = () => setCalorieDate(shiftIsoDate(state.calorieDate || todayIso(), -1));
  $("calNextDayBtn").onclick = () => setCalorieDate(shiftIsoDate(state.calorieDate || todayIso(), 1));

  $("aiFoodAnalyzeBtn").onclick = () => analyzeFoodWithAi();
  $("aiAnalyzeDayBtn").onclick = analyzeDayWithAi;
  $("manualFoodAddBtn").onclick = () => openManualFoodEditor(null);
  $("aiPlanGenerateBtn").onclick = generateAiMealPlan;
  $("openAiSettingsQuickBtn").onclick = () => { updateAuthAndScopeUi(); openModal("cloudModal"); };

  $("aiFoodImgBtn").onclick = () => $("aiFoodImgInput").click();
  $("aiFoodImgClearBtn").onclick = clearPendingFoodImage;
  $("aiFoodImgInput").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const epoch = scopeEpoch;
      const dataUrl = await compressImage(file, 960);
      if (epoch !== scopeEpoch) return;
      state.pendingFoodImgBase64 = dataUrl.split(",")[1] || null;
      $("aiFoodImgPreview").src = dataUrl;
      $("aiFoodImgPreviewWrap").hidden = false;
    } catch {
      showToast("❌ שגיאה בעיבוד תמונת האוכל", true);
    } finally {
      e.target.value = "";
    }
  };

  for (const id of Object.values(aiFields)) {
    $(id).addEventListener("input", () => { clearAiTest(); updateAiFormStatus(); });
    $(id).addEventListener("change", updateAiFormStatus);
  }
  $("aiReloadKeysBtn").onclick = () => {
    if (confirm("לטעון את הערכים העדכניים ולוותר על השינויים שלא נשמרו בטופס?")) populateAiCfgUi();
  };
  $("aiSaveCfgBtn").onclick = async () => {
    if (vaultCtl.isBusy()) return;
    clearAiTest();
    const epoch = scopeEpoch;
    const result = await vaultCtl.saveKeys(readAiForm(), aiFormVersion);
    if (epoch !== scopeEpoch || !$("cloudModal").classList.contains("open")) return;
    if (!result.saved) {
      const problem = {
        conflict: "השמירה לא בוצעה: המפתחות השתנו במכשיר אחר. טען את הערכים העדכניים ובדוק אותם לפני שמירה חוזרת.",
        denied: "השמירה נדחתה. בדוק את חשבון Google ואת חוקי Firestore. הערכים נשארו בטופס.",
        offline: "השמירה לענן לא הושלמה. השאר את הטופס פתוח ונסה שוב לאחר חידוש החיבור.",
        unknown: "לא התקבל אישור מהענן. המתן לחידוש החיבור ובדוק את הערכים לפני ניסיון נוסף."
      }[result.reason] || "המפתחות לא נשמרו. בדוק שאחסון האתר בדפדפן זמין ונסה שוב.";
      return setAiTest(problem, "error");
    }
    setAiKeysVisible(false);
    if (!result.cloud) populateAiCfgUi();
    setAiTest(result.cloud ? "השמירה אושרה בענן. המפתחות זמינים בחשבון הזה במכשירים אחרים." : "המפתחות נשמרו בדפדפן הזה בלבד.", "ok");
  };
  $("aiRevealKeysBtn").onclick = (event) => setAiKeysVisible(event.currentTarget.getAttribute("aria-pressed") !== "true");
  $("aiTestCfgBtn").onclick = async () => {
    if (vaultCtl.isBusy()) return;
    const epoch = scopeEpoch;
    const revision = ++aiTestRevision;
    const btn = $("aiTestCfgBtn");
    const draft = readAiForm();
    const provider = testProvider(draft.provider);
    if (!draft[provider]) return setAiTest(`לא נבדק ${providerLabel(provider)}: אין מפתח בשדה.`, "error");
    const draftKey = draft[provider] !== getAiCfg()[provider];
    btn.dataset.testing = "true";
    btn.disabled = true;
    setAiTest(`בודק את ${providerLabel(provider)} בלבד…`);
    try {
      const { engine } = await requestNutritionAi(draft, "Return a JSON object only.", 'Return exactly {"ok":true}.', {
        only: provider, jsonOutput: true, validate: (data) => data.ok === true
      });
      if (epoch === scopeEpoch && revision === aiTestRevision)
        setAiTest(`✅ ${engine} ענה בהצלחה${draftKey ? ". המפתח עדיין לא נשמר." : "."}`, "ok");
    } catch (err) {
      if (epoch === scopeEpoch && revision === aiTestRevision) setAiTest(`⚠️ ${err.message} לא הופעל ספק חלופי.`, "error");
    } finally {
      if (epoch === scopeEpoch && revision === aiTestRevision) {
        delete btn.dataset.testing;
        updateVaultButtonsVisibility();
      }
    }
  };

  $("aiRestoreVaultBtn").onclick = openVaultUnlockModal;
  $("vaultUnlockBtn").onclick = submitVaultUnlock;
  $("vaultUnlockLaterBtn").onclick = () => closeModal("vaultUnlockModal");
  $("vaultUnlockPass")?.addEventListener("keydown", (e) => { if (e.key === "Enter") submitVaultUnlock(); });
  // Journal & Pain
  $("journalForm").onsubmit = (e) => {
    if (state.editScope.type === "global") { e.preventDefault(); return; }
    e.preventDefault();
    requireAuthForEdit(() => {
      const g = $("jGratitude").value.trim(), f = $("jFeelings").value.trim(), tm = $("jTomorrow").value.trim();
      if (!g && !f && !tm) return showToast("כתוב לפחות שדה אחד לשמירה", true);
      state.data.journalEntries.unshift({ id: uid("j"), date: todayIso(), gratitude: g, feelings: f, tomorrow: tm });
      e.target.reset();
      saveData("📓 נשמר ביומן האישי"); renderJournalAndHealth();
    });
  };
  $("painForm").onsubmit = (e) => {
    if (state.editScope.type === "global") { e.preventDefault(); return; }
    e.preventDefault();
    requireAuthForEdit(() => {
      const area = $("pArea").value.trim();
      const level = Math.max(1, Math.min(10, Number($("pLevel").value || 4)));
      const notes = $("pNotes").value.trim();
      if (!area) return;
      state.data.painLogs.unshift({ id: uid("p"), date: todayIso(), area, level, notes });
      e.target.reset();
      saveData("🩹 תועד ביומן הכאבים"); renderJournalAndHealth();
    });
  };

  // Editor form submit
  $("editorModalForm").onsubmit = (e) => {
    e.preventDefault();
    if (typeof currentEditorOnSubmit === "function") currentEditorOnSubmit(readEditorValues());
    closeModal("editorModal");
  };

  // Modals (desktop + mobile triggers)
  const openAudit = () => { renderAuditModal(); openModal("auditModal"); };
  const openTrash = () => { renderTrashModal(); openModal("trashModal"); };
  const openCloud = () => { updateAuthAndScopeUi(); openModal("cloudModal"); };
  $("openAuditBtn").onclick = openAudit;
  $("mOpenAuditBtn").onclick = openAudit;
  $("openTrashBtn").onclick = openTrash;
  $("mOpenTrashBtn").onclick = openTrash;
  $("openCloudModalBtn").onclick = openCloud;
  $("mOpenCloudBtn").onclick = openCloud;

  $("emptyTrashBtn").onclick = () => requireAuthForEdit(() => {
    if (!state.data.trash.length) return;
    if (confirm("לרוקן את סל המחזור לצמיתות?")) {
      state.data.trash = []; saveData("🧹 סל המחזור רוקן"); renderTrashModal();
    }
  });

  document.querySelectorAll("[data-close-modal]").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.closeModal === "siteStudioModal") closeSiteStudioSafely();
      else closeModal(b.dataset.closeModal);
    };
  });
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    m.onclick = (e) => {
      if (e.target !== m) return;
      if (m.id === "legalNoticeModal" && localStorage.getItem(STORAGE_LEGAL_ACK_KEY) !== "1") return;
      if (m.id === "videoPlayerModal") closeVideoModal();
      else if (m.id === "siteStudioModal") closeSiteStudioSafely();
      else closeModal(m.id);
    };
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if ($("cmsQuickMenu") && !$("cmsQuickMenu").hidden) {
      closeCmsQuickMenu();
      return;
    }
    if ($("cmsContextBackdrop") && !$("cmsContextBackdrop").hidden) {
      closeCmsContextMenu();
      return;
    }
    if ($("legalNoticeModal")?.classList.contains("open") && localStorage.getItem(STORAGE_LEGAL_ACK_KEY) !== "1") return;
    if ($("siteStudioModal")?.classList.contains("open")) {
      closeSiteStudioSafely({ skipHistoryBack: true });
      return;
    }
    closeAllModals();
  });

  // כפתורי זכויות יוצרים ותנאי שימוש
  $("openLegalModalBtn")?.addEventListener("click", () => {
    if ($("legalCloseXBtn")) $("legalCloseXBtn").hidden = false;
    openModal("legalNoticeModal");
  });
  $("legalCloseXBtn")?.addEventListener("click", () => closeModal("legalNoticeModal"));
  $("legalAcceptBtn")?.addEventListener("click", () => {
    try { localStorage.setItem(STORAGE_LEGAL_ACK_KEY, "1"); } catch (_) {}
    closeModal("legalNoticeModal");
  });
  $("legalAdminLoginBtn")?.addEventListener("click", () => {
    closeModal("legalNoticeModal");
    triggerGoogleLogin();
  });

  // מנוע ניגון סרטוני הדרכה מובנה בחלון מוגדל (YouTube / קבצי וידאו)
  let currentVideoState = { ytId: "", directUrl: "", rawUrl: "", title: "", useStandardDomain: false };

  const mountInAppVideo = () => {
    const wrap = $("videoFrameWrap");
    if (!wrap) return;
    if (currentVideoState.kind === "youtube") {
      const ytId = currentVideoState.ytId;
      const domain = currentVideoState.useStandardDomain ? "https://www.youtube.com" : "https://www.youtube-nocookie.com";
      const embedHtml = `<iframe src="${domain}/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0&iv_load_policy=3&cc_load_policy=0&fs=1&playsinline=1" title="${escapeHtml(currentVideoState.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      if (!currentVideoState.useStandardDomain) {
        wrap.innerHTML = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9be5cd;font-weight:700;">🛡️ טוען זרם וידאו נקי ללא פרסומות...</div>`;
        fetchAdFreeYoutubeStream(ytId).then((stream) => {
          if (!document.body.contains(wrap) || currentVideoState.ytId !== ytId || currentVideoState.useStandardDomain) return;
          if (stream?.streamUrl) {
            wrap.innerHTML = `<video src="${escapeHtml(stream.streamUrl)}" poster="${escapeHtml(stream.poster)}" controls autoplay playsinline></video>`;
            const vEl = wrap.querySelector("video");
            if (vEl) vEl.onerror = () => { wrap.innerHTML = embedHtml; };
          } else {
            wrap.innerHTML = embedHtml;
          }
        });
      } else {
        wrap.innerHTML = embedHtml;
      }
    } else if (currentVideoState.kind === "direct") {
      wrap.innerHTML = `<video src="${escapeHtml(currentVideoState.directUrl)}" controls autoplay playsinline></video>`;
    }
  };

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link || link.id === "videoExternalFallbackLink") return;
    const parsed = parsePlayableVideoUrl(link.getAttribute("href") || "");
    if (!parsed) return;

    e.preventDefault();
    stopAllInlineVideos();
    const cardTitle = link.closest(".exercise-row")?.querySelector(".exercise-name")?.textContent
      || link.closest(".card")?.querySelector(".card-title")?.textContent
      || link.textContent.replace(/^▶️\s*/, "").trim();

    currentVideoState = { ...parsed, title: cardTitle || "סרטון הדרכה", useStandardDomain: false };
    $("videoModalTitle").textContent = `▶️ ${currentVideoState.title}`;
    $("videoExternalFallbackLink").href = parsed.rawUrl;
    $("switchVideoMirrorBtn").hidden = parsed.kind !== "youtube";
    mountInAppVideo();
    openModal("videoPlayerModal");
  });

  // כפתורי טיימר המנוחה הצף
  $("restTimerAdd15Btn").onclick = () => {
    state.restLeftSec += 15;
    const m = String(Math.floor(state.restLeftSec / 60)).padStart(2, "0");
    const s = String(state.restLeftSec % 60).padStart(2, "0");
    $("restTimerVal").textContent = `${m}:${s}`;
  };
  $("restTimerStopBtn").onclick = stopRestTimer;

  // קיצורי מקלדת נוחים ל-AI בתזונה
  $("aiFoodInput")?.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); analyzeFoodWithAi(); }
  });
  $("aiPlanFocusInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); generateAiMealPlan(); }
  });

  // מעקב אוטומטי אחר ניתוק וחזרת אינטרנט לסנכרון חלק
  window.addEventListener("offline", () => {
    if ($("syncDot")) $("syncDot").className = "sync-dot";
    if ($("syncLabel")) $("syncLabel").textContent = "אופליין (נשמר במכשיר)";
    showToast("📡 אין כרגע חיבור אינטרנט — הכל נשמר במכשיר ויסונכרן בחזרת הרשת");
  });
  window.addEventListener("online", () => {
    updateAuthAndScopeUi();
    if (state.fb.user) {
      pushToCloudNow(false);
      showToast("🌐 החיבור חזר — מסנכרן לענן ✓");
    }
  });

  $("switchVideoMirrorBtn").onclick = () => {
    currentVideoState.useStandardDomain = !currentVideoState.useStandardDomain;
    mountInAppVideo();
    showToast(currentVideoState.useStandardDomain ? "🔄 עבר לשרת YouTube רגיל" : "🔄 עבר לשרת YouTube ללא עוגיות");
  };
  $("closeVideoModalBtn").onclick = closeVideoModal;
  $("footerCloseVideoBtn").onclick = closeVideoModal;

  // Backup / Import / Sync Global Updates / Reset
  $("exportJsonBtn").onclick = exportJson;
  $("exportTxtBtn").onclick = exportTxt;
  $("importJsonInput").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!canEditNow()) { e.target.value = ""; openModal("authRequiredModal"); return; }
    try {
      const epoch = scopeEpoch;
      const parsed = JSON.parse(await file.text());
      if (epoch !== scopeEpoch) return;
      if (!parsed.dailyPhases || !parsed.guides) throw new Error("קובץ לא תואם ל-MH-LIFEWISE");
      if (state.editScope.type === "global") throw new Error("שחזר גיבוי אישי רק במרחב האישי. תבנית ציבורית ישנה ניתנת לייבוא מהסטודיו.");
      state.data = mergeWithDefaults(parsed);
      saveData("✅ הגיבוי שוחזר בהצלחה!"); renderAll(); closeModal("cloudModal");
    } catch (err) { showToast("❌ שגיאה בייבוא: " + err.message, true); }
    finally { e.target.value = ""; }
  };

  $("cloudPullGlobalUpdatesBtn").onclick = () => requireAuthForEdit(() => {
    const tmpl = state.globalTemplate;
    let added = 0;
    const mergeById = (targetArr, srcArr, unshift = false) => {
      (srcArr || []).forEach((item) => {
        if (item?.id && !targetArr.some((x) => x.id === item.id)) {
          if (unshift) targetArr.unshift(deepClone(item));
          else targetArr.push(deepClone(item));
          added++;
        }
      });
    };
    mergeById(state.data.workouts, tmpl.workouts, true);
    mergeById(state.data.guides, tmpl.guides, false);
    mergeById(state.data.nutrition.recipes, tmpl.nutrition?.recipes, true);
    mergeById(state.data.nutrition.supplements, tmpl.nutrition?.supplements, false);
    mergeById(state.data.maintenance, tmpl.maintenance, false);
    mergeById(state.data.checklists, tmpl.checklists, false);
    (tmpl.scientificAudit || []).forEach((a) => {
      if (a?.topic && !(state.data.scientificAudit || []).some((x) => x.topic === a.topic)) {
        state.data.scientificAudit.push(deepClone(a));
        added++;
      }
    });
    saveData(added ? `✅ נוספו ${added} תכנים חדשים מהאתר הראשי!` : "✓ המרחב שלך כבר מעודכן עם כל התכנים החדשים");
    renderAll();
  });

  $("resetDefaultsBtn").onclick = () => requireAuthForEdit(() => {
    if (state.editScope.type === "global") return reloadFromCloud();
    if (!confirm("לאפס את המרחב הנוכחי לברירת המחדל הנקייה?")) return;
    state.data = deepClone(state.globalTemplate);
    saveData("↩️ אופס לברירת המחדל"); renderAll(); closeModal("cloudModal");
  });

  $("cloudSyncNowBtn").onclick = () => flushCloudSaveNow(true);
  $("cloudReloadBtn").onclick = reloadFromCloud;
  $("reloadPublishedBtn").onclick = reloadFromCloud;
  $("editDockPublishBtn").onclick = publishPublicTemplate;
  $("cloudLogoutBtn").onclick = async () => {
    if (state.fb.auth && state.fb.mod) {
      if (state.editScope.type === "personal" && isLocalDirty() && !await flushCloudSaveNow(false)) {
        if (!confirm("טרם נשמר גיבוי בענן. להתנתק בכל זאת? העותק המקומי נשאר בחשבון זה בדפדפן.")) return;
      }
      await state.fb.mod.authMod.signOut(state.fb.auth);
      showToast("התנתקת מהחשבון");
    }
  };

  // Horizontal Scrollers + Smart Scroll Up/Down Dock + Auto-Hide Header + Universal Object Editor
  initHorizontalScrollers();
  initSmartScrollDock();
  initAutoHideHeader();
  initUniversalObjectEditor();

  // שמירה אוטומטית של מיקום הגלילה המדויק להמשך רציף בחזרה לאתר
  let scrollSaveTimer = null;
  const persistScrollNow = (force = false) => {
    if (!force && pendingRestoreScrollY > 0 && Date.now() < restoreGuardUntil) return;
    state.ui.scrollY = Math.max(0, Math.round(window.scrollY || 0));
    saveUi();
  };
  const cancelPendingRestore = () => {
    if (pendingRestoreScrollY > 0) {
      pendingRestoreScrollY = 0;
      restoreGuardUntil = 0;
    }
  };
  window.addEventListener("wheel", cancelPendingRestore, { passive: true });
  window.addEventListener("touchmove", cancelPendingRestore, { passive: true });
  window.addEventListener("scroll", () => {
    clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(() => persistScrollNow(false), 140);
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      persistScrollNow(true);
      setAiKeysVisible(false);
      if (state.editScope.type === "personal" && isLocalDirty()) pushToCloudNow(false);
    }
  });
  window.addEventListener("pagehide", () => {
    setAiKeysVisible(false);
    persistScrollNow(true);
    if (state.editScope.type === "personal" && isLocalDirty()) pushToCloudNow(false);
  });
  window.addEventListener("beforeunload", (e) => {
    if (state.cloudSyncStatus === "saving" || state.cloudSyncStatus === "dirty" || studioHasUnsaved || state.publicPublishPending) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // PWA Install + Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  const triggerInstall = async () => {
    if (!state.deferredPwa) return;
    state.deferredPwa.prompt();
    await state.deferredPwa.userChoice;
    state.deferredPwa = null;
    $("installPwaBtn").hidden = true;
    $("mInstallPwaBtn").hidden = true;
  };
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredPwa = e;
    $("installPwaBtn").hidden = false;
    $("mInstallPwaBtn").hidden = false;
    refreshAllHorizontalScrollers();
  });
  $("installPwaBtn").onclick = triggerInstall;
  $("mInstallPwaBtn").onclick = triggerInstall;
}

function autoResetDailyChecklistIfNewDay() {
  const today = todayIso();
  if (state.ui.lastDailyResetDate && state.ui.lastDailyResetDate !== today) {
    (state.data.dailyPhases || []).forEach((ph) => (ph.items || []).forEach((it) => { it.done = false; }));
    saveData("", { allowGuestLocal: true });
  }
  state.ui.lastDailyResetDate = today;
  saveUi();
}

function boot() {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  state.activeGuideCat = state.ui.activeGuideCat || "הכל";
  state.activeWorkoutId = state.ui.activeWorkoutId || "w-longevity-express";
  state.activeRecipeMeal = state.ui.activeRecipeMeal || "הכל";
  state.calorieDate = state.ui.calorieDate || todayIso();
  pendingRestoreScrollY = Math.max(0, Number(state.ui.scrollY) || 0);
  restoreGuardUntil = pendingRestoreScrollY > 0 ? Date.now() + 4500 : 0;

  autoResetDailyChecklistIfNewDay();
  try {
    bindEvents();
  } catch (err) {
    console.error("bindEvents error:", err);
  }
  renderAll();
  updateTimerDisplay();

  const startTab = state.ui.lastTab || "today";
  navTabStack = startTab === "today" ? ["today"] : ["today", startTab];
  initAppBackNavigation();
  switchTab(startTab, { preserveScroll: true, skipHistory: true });
  state.fb.readyPromise = initFirebaseCloud();

  // הצגת הודעת זכויות היוצרים בכניסה ראשונה בלבד (לא קופצת לאדמין ונשלטת מה-CMS)
  setTimeout(() => {
    if (state.isAdmin) return;
    if (ensureCms().legal?.showPopupToGuests === false) return;
    if (localStorage.getItem(STORAGE_LEGAL_ACK_KEY) === "1") return;
    if ($("legalCloseXBtn")) $("legalCloseXBtn").hidden = true;
    openModal("legalNoticeModal", { skipHistory: true });
  }, 1500);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
else boot();
