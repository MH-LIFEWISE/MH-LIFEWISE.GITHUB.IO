import { DEFAULT_DATA } from "./default-data.js";
import { DEFAULT_FIREBASE_CONFIG, isValidFirebaseConfig } from "./firebase-config.js";

const STORAGE_KEYS = {
  DATA: "mh_life_os_data_v1",
  DAILY: "mh_life_os_daily_v1",
  THEME: "mh_life_os_theme_v1",
  FB_CFG: "mh_life_os_fb_cfg_v1",
  TAB: "mh_life_os_tab_v1"
};

const PHASE_META = [
  { key: "morning", icon: "🌅", title: "התעוררות ובוקר (אנרגיה ורוגע)" },
  { key: "day", icon: "☀️", title: "מהלך היום ועבודה (יציבה, עיניים ומיקוד)" },
  { key: "active", icon: "⚡", title: "תנועה, אימון והתפתחות אישית" },
  { key: "evening", icon: "🌙", title: "ערב, הירגעות והכנה לשינה עמוקה" }
];

const BREATH_MODES = {
  "4-4-6": {
    label: "4-4-6 רוגע",
    steps: [
      { cls: "inhale", text: "שאף עמוק מהאף", sec: 4 },
      { cls: "hold", text: "עצור בנינוחות", sec: 4 },
      { cls: "exhale", text: "נשוף לאט וברוגע", sec: 6 }
    ]
  },
  "sigh": {
    label: "אנחה פיזיולוגית",
    steps: [
      { cls: "inhale", text: "שאיפה עמוקה מהאף", sec: 3 },
      { cls: "hold", text: "שאיפת השלמה קצרה", sec: 1 },
      { cls: "exhale", text: "נשיפה ארוכה ואיטית מהפה", sec: 6 }
    ]
  },
  "4-4-4-4": {
    label: "נשימת קופסה",
    steps: [
      { cls: "inhale", text: "שאף מהאף", sec: 4 },
      { cls: "hold", text: "עצור", sec: 4 },
      { cls: "exhale", text: "נשוף לאט", sec: 4 },
      { cls: "hold", text: "השהה", sec: 4 }
    ]
  },
  "4-7-8": {
    label: "4-7-8 לפני שינה",
    steps: [
      { cls: "inhale", text: "שאף מהאף", sec: 4 },
      { cls: "hold", text: "עצור בעדינות", sec: 7 },
      { cls: "exhale", text: "נשוף לאט מהפה", sec: 8 }
    ]
  }
};

const $ = (id) => document.getElementById(id);
const clone = (x) => JSON.parse(JSON.stringify(x));
const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = (prefix = "id") => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(raw = "") {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return `https://${s}`;
  return "";
}

function daysBetween(isoDateStr) {
  if (!isoDateStr) return null;
  const d = new Date(isoDateStr + "T00:00:00");
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date(todayKey() + "T00:00:00");
  return Math.floor((now - d) / 86400000);
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.48);
    });
  } catch (_) {}
}

// =========================================================================
// State
// =========================================================================
const state = {
  data: loadData(),
  daily: loadDaily(),
  liveEdit: false,
  activeTab: localStorage.getItem(STORAGE_KEYS.TAB) || "today",
  guideCat: "הכל",
  workoutCat: "הכל",
  recipeMeal: "הכל",
  maintArea: "הכל",
  // Breathing widget
  breathKey: "4-4-6",
  breathRunning: false,
  breathTimer: null,
  breathStepIdx: 0,
  breathSecLeft: 0,
  // Focus / Rest Timer
  timerTotalSec: 1500,
  timerLeftSec: 1500,
  timerRunning: false,
  timerInterval: null,
  // Editor Modal callback
  editorSubmitFn: null,
  // PWA
  deferredPrompt: null,
  // Firebase Cloud Sync
  fbMod: null,
  fbAuth: null,
  fbDb: null,
  fbUser: null,
  fbUnsub: null,
  cloudSaveTimer: null
};

function mergeDefaultData(saved) {
  const base = clone(DEFAULT_DATA);
  if (!saved || typeof saved !== "object") return base;
  return {
    ...base,
    ...saved,
    meta: { ...base.meta, ...(saved.meta || {}) },
    dailyHabits: Array.isArray(saved.dailyHabits) ? saved.dailyHabits : base.dailyHabits,
    guides: Array.isArray(saved.guides) ? saved.guides : base.guides,
    workouts: Array.isArray(saved.workouts) ? saved.workouts : base.workouts,
    recipes: Array.isArray(saved.recipes) ? saved.recipes : base.recipes,
    foodMatrix: Array.isArray(saved.foodMatrix) ? saved.foodMatrix : base.foodMatrix,
    supplements: Array.isArray(saved.supplements) ? saved.supplements : base.supplements,
    maintenance: Array.isArray(saved.maintenance) ? saved.maintenance : base.maintenance,
    checklists: Array.isArray(saved.checklists) ? saved.checklists : base.checklists,
    medicalChecks: Array.isArray(saved.medicalChecks) ? saved.medicalChecks : base.medicalChecks,
    journal: Array.isArray(saved.journal) ? saved.journal : [],
    painLog: Array.isArray(saved.painLog) ? saved.painLog : [],
    workoutLogs: Array.isArray(saved.workoutLogs) ? saved.workoutLogs : [],
    trash: Array.isArray(saved.trash) ? saved.trash : [],
    scientificAudit: base.scientificAudit
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DATA);
    return raw ? mergeDefaultData(JSON.parse(raw)) : clone(DEFAULT_DATA);
  } catch {
    return clone(DEFAULT_DATA);
  }
}

function loadDaily() {
  const today = todayKey();
  const empty = { date: today, checked: {}, waterMl: 0, streak: 0, lastStreakDate: "" };
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.DAILY) || "null");
    if (!raw) return empty;
    if (raw.date === today) {
      return { ...empty, ...raw, checked: raw.checked || {} };
    }
    // יום חדש — מאפס סימוני היום ומים אך שומר על הרצף אם אתמול נצבר רצף
    const diff = daysBetween(raw.lastStreakDate);
    const keepStreak = diff !== null && diff <= 1 ? (Number(raw.streak) || 0) : 0;
    return { date: today, checked: {}, waterMl: 0, streak: keepStreak, lastStreakDate: keepStreak ? raw.lastStreakDate : "" };
  } catch {
    return empty;
  }
}

function saveData(scheduleCloud = true) {
  state.data.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(state.data));
  } catch (e) {
    showToast("⚠️ שטח האחסון בדפדפן מלא — מומלץ לייצא גיבוי JSON.", "error");
  }
  updateTrashBadge();
  if (scheduleCloud) scheduleCloudPush();
}

function saveDaily(scheduleCloud = true) {
  // חישוב רצף יומי (>= 50% מההרגלים היום)
  const total = state.data.dailyHabits.length;
  const doneCount = state.data.dailyHabits.filter((h) => state.daily.checked[h.id]).length;
  const today = todayKey();
  if (total > 0 && doneCount / total >= 0.5 && state.daily.lastStreakDate !== today) {
    const diff = daysBetween(state.daily.lastStreakDate);
    state.daily.streak = diff === 1 ? (Number(state.daily.streak) || 0) + 1 : Math.max(1, Number(state.daily.streak) || 0);
    state.daily.lastStreakDate = today;
  }
  try {
    localStorage.setItem(STORAGE_KEYS.DAILY, JSON.stringify(state.daily));
  } catch (_) {}
  if (scheduleCloud) scheduleCloudPush();
}

function setSyncStatus(mode, text) {
  const dot = $("syncDot");
  const lbl = $("syncLabel");
  if (dot) dot.className = `sync-dot ${mode}`;
  if (lbl) lbl.textContent = text;
}

function showToast(msg, type = "", undoFn = null) {
  const host = $("toastContainer");
  if (!host) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (typeof undoFn === "function") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-xs btn-gold";
    b.textContent = "↩️ בטל";
    b.onclick = () => { undoFn(); el.remove(); };
    el.appendChild(b);
  }
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 220); }, undoFn ? 5500 : 3400);
}

// =========================================================================
// Theme, Modals & Navigation
// =========================================================================
function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.THEME);
  const isLight = saved === "light";
  document.body.classList.toggle("light-mode", isLight);
  $("btnToggleTheme").textContent = isLight ? "🌙" : "☀️";
}

function toggleTheme() {
  const nextLight = !document.body.classList.contains("light-mode");
  document.body.classList.toggle("light-mode", nextLight);
  localStorage.setItem(STORAGE_KEYS.THEME, nextLight ? "light" : "dark");
  $("btnToggleTheme").textContent = nextLight ? "🌙" : "☀️";
}

function openModal(id) {
  const m = $(id);
  if (m) m.classList.add("open");
}
function closeModal(id) {
  const m = $(id);
  if (m) m.classList.remove("open");
}

function switchTab(tab) {
  state.activeTab = tab;
  localStorage.setItem(STORAGE_KEYS.TAB, tab);
  $("searchResultsPanel").hidden = true;
  document.querySelectorAll(".view-section").forEach((s) => s.classList.toggle("active", s.id === `view-${tab}`));
  document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: "instant" });
}

function toggleLiveEdit(forceVal = null) {
  state.liveEdit = forceVal !== null ? Boolean(forceVal) : !state.liveEdit;
  document.body.classList.toggle("live-edit-mode", state.liveEdit);
  const btn = $("btnLiveEdit");
  btn.classList.toggle("btn-live-active", state.liveEdit);
  btn.textContent = state.liveEdit ? "✅ סיום עריכה חיה" : "✏️ עריכה חיה";
  $("btnEditSiteMeta").hidden = !state.liveEdit;
  showToast(state.liveEdit ? "✏️ מצב עריכה חיה פעיל — ניתן לערוך, לנעוץ, להזיז או למחוק כל כרטיס" : "מצב עריכה חיה כובה", state.liveEdit ? "success" : "");
}

// =========================================================================
// Soft Delete & Trash
// =========================================================================
function moveItemToTrash(collectionKey, itemId, label) {
  const arr = state.data[collectionKey];
  if (!Array.isArray(arr)) return;
  const idx = arr.findIndex((x) => x.id === itemId);
  if (idx === -1) return;
  const [removed] = arr.splice(idx, 1);
  const trashRecord = {
    trashId: uid("tr"),
    collectionKey,
    label: label || removed.title || removed.name || "פריט",
    deletedAt: new Date().toISOString(),
    item: removed
  };
  state.data.trash.unshift(trashRecord);
  saveData();
  renderAll();
  showToast(`🗑️ "${trashRecord.label}" הועבר לסל המחזור`, "", () => restoreTrashItem(trashRecord.trashId));
}

function restoreTrashItem(trashId) {
  const idx = state.data.trash.findIndex((t) => t.trashId === trashId);
  if (idx === -1) return;
  const [rec] = state.data.trash.splice(idx, 1);
  if (Array.isArray(state.data[rec.collectionKey])) {
    state.data[rec.collectionKey].unshift(rec.item);
  }
  saveData();
  renderAll();
  renderTrashModal();
  showToast(`♻️ "${rec.label}" שוחזר בהצלחה`, "success");
}

function updateTrashBadge() {
  const b = $("trashCountBadge");
  const count = (state.data.trash || []).length;
  if (!b) return;
  b.textContent = String(count);
  b.hidden = count === 0;
}

function renderTrashModal() {
  const host = $("trashList");
  const list = state.data.trash || [];
  if (!list.length) {
    host.innerHTML = `<div style="text-align:center;padding:24px;color:var(--text-muted);">סל המחזור ריק ✨</div>`;
    return;
  }
  host.innerHTML = list.map((t) => `
    <div class="entry-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div>
        <strong>${esc(t.label)}</strong>
        <div style="font-size:0.76rem;color:var(--text-muted);">נמחק: ${new Date(t.deletedAt).toLocaleString("he-IL")}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-xs btn-success" data-restore="${esc(t.trashId)}">♻️ שחזר</button>
        <button type="button" class="btn btn-xs btn-danger" data-purge="${esc(t.trashId)}">✕ מחק לצמיתות</button>
      </div>
    </div>
  `).join("");

  host.querySelectorAll("[data-restore]").forEach((btn) => {
    btn.onclick = () => restoreTrashItem(btn.dataset.restore);
  });
  host.querySelectorAll("[data-purge]").forEach((btn) => {
    btn.onclick = () => {
      state.data.trash = state.data.trash.filter((x) => x.trashId !== btn.dataset.purge);
      saveData();
      renderTrashModal();
    };
  });
}

// =========================================================================
// Render: Site Meta & Today
// =========================================================================
function renderMeta() {
  const m = state.data.meta;
  document.title = `${m.siteTitle || "MH Life OS"} | מדריך החיים החכם`;
  $("siteTitleEl").textContent = m.siteTitle || "MH Life OS";
  $("siteSubtitleEl").textContent = m.subtitle || "";
  $("siteMottoEl").textContent = m.motto || "";
  $("driveExercisesLink").href = safeUrl(m.driveExercisesUrl) || "#";
  $("driveMotivationLink").href = safeUrl(m.driveMotivationUrl) || "#";
}

function renderTodayWidgets() {
  const habits = state.data.dailyHabits || [];
  const doneCount = habits.filter((h) => state.daily.checked[h.id]).length;
  const pct = habits.length ? Math.round((doneCount / habits.length) * 100) : 0;
  $("todayProgressPill").textContent = `${doneCount}/${habits.length} (${pct}%)`;
  $("todayProgressBar").style.width = `${pct}%`;

  const target = Number(state.data.meta.waterTargetMl) || 2500;
  const cur = Number(state.daily.waterMl) || 0;
  const wPct = Math.min(100, Math.round((cur / target) * 100));
  $("waterCountLabel").textContent = `${cur.toLocaleString("he-IL")} / ${target.toLocaleString("he-IL")} מ״ל`;
  $("waterProgressBar").style.width = `${wPct}%`;
  $("streakLabel").textContent = `🔥 רצף: ${state.daily.streak || 0} ימים`;
}

function renderTodayHabits() {
  renderTodayWidgets();
  const host = $("todayPhasesContainer");
  host.innerHTML = "";

  PHASE_META.forEach((ph) => {
    const items = (state.data.dailyHabits || [])
      .filter((h) => h.phase === ph.key)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

    const doneInPhase = items.filter((h) => state.daily.checked[h.id]).length;
    const block = document.createElement("div");
    block.className = "phase-block";
    block.innerHTML = `
      <div class="phase-header">
        <h3>${ph.icon} ${esc(ph.title)}</h3>
        <span class="pill ${doneInPhase === items.length && items.length > 0 ? "green" : ""}">${doneInPhase}/${items.length}</span>
      </div>
      <div class="grid-auto"></div>
    `;
    const grid = block.querySelector(".grid-auto");

    items.forEach((h) => {
      const isDone = Boolean(state.daily.checked[h.id]);
      const card = document.createElement("div");
      card.className = `habit-item editable-card ${isDone ? "done" : ""} ${h.pinned ? "pinned" : ""}`;
      const linksHtml = (h.links || []).map((l) =>
        `<a class="link-chip" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">🔗 ${esc(l.label)}</a>`
      ).join("");
      const tagsHtml = (h.tags || []).map((t) => `<span class="pill">#${esc(t)}</span>`).join("");

      card.innerHTML = `
        <div class="habit-top">
          <button type="button" class="habit-check" data-toggle-habit="${esc(h.id)}" aria-label="סמן כהושלם">${isDone ? "✓" : ""}</button>
          <div class="habit-main">
            <div class="habit-title">${h.pinned ? "📌 " : ""}${esc(h.title)}</div>
            <div class="habit-details">${esc(h.details || "")}</div>
            <div class="meta-row">
              ${h.duration ? `<span class="pill cyan">⏱️ ${esc(h.duration)}</span>` : ""}
              ${tagsHtml}
              ${linksHtml}
            </div>
          </div>
        </div>
        <div class="card-edit-bar">
          <button type="button" class="btn btn-xs" data-pin="${esc(h.id)}">${h.pinned ? "בטל נעיצה" : "📌 נעץ"}</button>
          <button type="button" class="btn btn-xs" data-move-up="${esc(h.id)}">↑</button>
          <button type="button" class="btn btn-xs" data-move-down="${esc(h.id)}">↓</button>
          <button type="button" class="btn btn-xs" data-dup="${esc(h.id)}">📄 שכפל</button>
          <button type="button" class="btn btn-xs btn-primary" data-edit="${esc(h.id)}">✏️ ערוך</button>
          <button type="button" class="btn btn-xs btn-danger" data-del="${esc(h.id)}">🗑️</button>
        </div>
      `;

      card.querySelector("[data-toggle-habit]").onclick = () => {
        if (state.daily.checked[h.id]) delete state.daily.checked[h.id];
        else state.daily.checked[h.id] = true;
        saveDaily();
        renderTodayHabits();
      };
      card.querySelector("[data-pin]").onclick = () => { h.pinned = !h.pinned; saveData(); renderTodayHabits(); };
      card.querySelector("[data-move-up]").onclick = () => moveInArray("dailyHabits", h.id, -1, renderTodayHabits);
      card.querySelector("[data-move-down]").onclick = () => moveInArray("dailyHabits", h.id, 1, renderTodayHabits);
      card.querySelector("[data-dup]").onclick = () => {
        const copy = { ...clone(h), id: uid("hab"), title: `${h.title} (עותק)`, pinned: false };
        state.data.dailyHabits.push(copy);
        saveData(); renderTodayHabits(); showToast("📄 ההרגל שוכפל");
      };
      card.querySelector("[data-edit]").onclick = () => openHabitEditor(h);
      card.querySelector("[data-del]").onclick = () => moveItemToTrash("dailyHabits", h.id, h.title);

      grid.appendChild(card);
    });

    host.appendChild(block);
  });
}

function moveInArray(key, id, dir, rerenderFn) {
  const arr = state.data[key];
  const idx = arr.findIndex((x) => x.id === id);
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= arr.length) return;
  [arr[idx], arr[next]] = [arr[next], arr[idx]];
  saveData();
  rerenderFn();
}

// =========================================================================
// Render: Guides
// =========================================================================
function renderGuides() {
  const all = state.data.guides || [];
  const cats = ["הכל", ...new Set(all.map((g) => g.category).filter(Boolean))];
  if (!cats.includes(state.guideCat)) state.guideCat = "הכל";

  const fBar = $("guideCategoryFilter");
  fBar.innerHTML = cats.map((c) =>
    `<button type="button" class="filter-pill ${c === state.guideCat ? "active" : ""}" data-gcat="${esc(c)}">${esc(c)}</button>`
  ).join("");
  fBar.querySelectorAll("[data-gcat]").forEach((b) => {
    b.onclick = () => { state.guideCat = b.dataset.gcat; renderGuides(); };
  });

  const list = all
    .filter((g) => state.guideCat === "הכל" || g.category === state.guideCat)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const grid = $("guidesGrid");
  grid.innerHTML = "";
  list.forEach((g) => {
    const card = document.createElement("article");
    card.className = `guide-card editable-card ${g.pinned ? "pinned" : ""}`;
    const linksHtml = (g.links || []).map((l) =>
      `<a class="link-chip" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">▶️ ${esc(l.label)}</a>`
    ).join("");
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <h3><span>${esc(g.icon || "📘")}</span><span>${g.pinned ? "📌 " : ""}${esc(g.title)}</span></h3>
        <span class="pill cyan">${esc(g.category || "כללי")}</span>
      </div>
      ${g.summary ? `<p class="guide-summary">${esc(g.summary)}</p>` : ""}
      <ul class="guide-points">${(g.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      <div class="meta-row">
        ${(g.tags || []).map((t) => `<span class="pill">#${esc(t)}</span>`).join("")}
        ${linksHtml}
      </div>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs" data-pin>${g.pinned ? "בטל נעיצה" : "📌 נעץ"}</button>
        <button type="button" class="btn btn-xs" data-up>↑</button>
        <button type="button" class="btn btn-xs" data-down>↓</button>
        <button type="button" class="btn btn-xs btn-primary" data-edit>✏️ ערוך</button>
        <button type="button" class="btn btn-xs btn-danger" data-del>🗑️</button>
      </div>
    `;
    card.querySelector("[data-pin]").onclick = () => { g.pinned = !g.pinned; saveData(); renderGuides(); };
    card.querySelector("[data-up]").onclick = () => moveInArray("guides", g.id, -1, renderGuides);
    card.querySelector("[data-down]").onclick = () => moveInArray("guides", g.id, 1, renderGuides);
    card.querySelector("[data-edit]").onclick = () => openGuideEditor(g);
    card.querySelector("[data-del]").onclick = () => moveItemToTrash("guides", g.id, g.title);
    grid.appendChild(card);
  });
}

// =========================================================================
// Render: Workouts & Workout Log
// =========================================================================
function renderWorkouts() {
  const all = state.data.workouts || [];
  const cats = ["הכל", ...new Set(all.map((w) => w.category).filter(Boolean))];
  if (!cats.includes(state.workoutCat)) state.workoutCat = "הכל";

  const fBar = $("workoutCategoryFilter");
  fBar.innerHTML = cats.map((c) =>
    `<button type="button" class="filter-pill ${c === state.workoutCat ? "active" : ""}" data-wcat="${esc(c)}">${esc(c)}</button>`
  ).join("");
  fBar.querySelectorAll("[data-wcat]").forEach((b) => {
    b.onclick = () => { state.workoutCat = b.dataset.wcat; renderWorkouts(); };
  });

  const list = all
    .filter((w) => state.workoutCat === "הכל" || w.category === state.workoutCat)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  const grid = $("workoutsGrid");
  grid.innerHTML = "";
  list.forEach((w) => {
    const card = document.createElement("article");
    card.className = `workout-card editable-card ${w.pinned ? "pinned" : ""}`;
    const rows = (w.exercises || []).map((ex) => `
      <tr>
        <td>
          <strong>${esc(ex.name)}</strong>
          ${ex.tip ? `<span class="ex-tip">${esc(ex.tip)}</span>` : ""}
          ${ex.url ? `<a class="link-chip" style="margin-top:4px;" href="${esc(safeUrl(ex.url))}" target="_blank" rel="noopener noreferrer">▶️ הדגמה</a>` : ""}
        </td>
        <td>${esc(ex.sets || "-")}</td>
        <td>${esc(ex.reps || "-")}</td>
        <td>${esc(ex.weight || "-")}</td>
      </tr>
    `).join("");

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
        <div>
          <h3 style="margin:0;font-size:1.05rem;">${w.pinned ? "📌 " : ""}${esc(w.title)}</h3>
          <div style="font-size:0.8rem;color:var(--text-muted);">${esc(w.subtitle || "")}</div>
        </div>
        <span class="pill cyan">${esc(w.category || "אימון")}</span>
      </div>
      <div class="meta-row" style="margin-top:0;">
        ${w.rest ? `<span class="pill gold">⏱️ מנוחה: ${esc(w.rest)}</span>` : ""}
        <button type="button" class="btn btn-xs btn-success" data-log-this>✅ סיימתי אימון זה</button>
      </div>
      ${w.notes ? `<div style="font-size:0.82rem;color:var(--text-muted);background:var(--surface-muted);padding:8px 10px;border-radius:9px;border-right:3px solid var(--accent);">${esc(w.notes)}</div>` : ""}
      <div style="overflow-x:auto;">
        <table class="exercise-table">
          <thead><tr><th>תרגיל ודגשים</th><th>סטים</th><th>חזרות</th><th>משקל/ציוד</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs" data-pin>${w.pinned ? "בטל נעיצה" : "📌 נעץ"}</button>
        <button type="button" class="btn btn-xs" data-dup>📄 שכפל</button>
        <button type="button" class="btn btn-xs btn-primary" data-edit>✏️ ערוך תרגילים</button>
        <button type="button" class="btn btn-xs btn-danger" data-del>🗑️</button>
      </div>
    `;

    card.querySelector("[data-log-this]").onclick = () => logWorkoutEntry(w.title);
    card.querySelector("[data-pin]").onclick = () => { w.pinned = !w.pinned; saveData(); renderWorkouts(); };
    card.querySelector("[data-dup]").onclick = () => {
      state.data.workouts.push({ ...clone(w), id: uid("wk"), title: `${w.title} (עותק)`, pinned: false });
      saveData(); renderWorkouts(); showToast("📄 התוכנית שוכפלה");
    };
    card.querySelector("[data-edit]").onclick = () => openWorkoutEditor(w);
    card.querySelector("[data-del]").onclick = () => moveItemToTrash("workouts", w.id, w.title);
    grid.appendChild(card);
  });

  renderWorkoutLogs();
}

function logWorkoutEntry(workoutTitle) {
  const note = prompt(`תעד הערה / משקלים לאימון "${workoutTitle}" (אופציונלי):`, "") ?? null;
  if (note === null) return;
  state.data.workoutLogs.unshift({
    id: uid("wlog"),
    date: todayKey(),
    title: workoutTitle,
    note: note.trim()
  });
  if (state.data.workoutLogs.length > 60) state.data.workoutLogs.length = 60;
  saveData();
  renderWorkoutLogs();
  showToast(`💪 כל הכבוד! האימון "${workoutTitle}" תועד.`, "success");
}

function renderWorkoutLogs() {
  const host = $("workoutLogsList");
  const logs = state.data.workoutLogs || [];
  if (!logs.length) {
    host.innerHTML = `<div style="font-size:0.85rem;color:var(--text-muted);">עדיין לא תועדו אימונים — לחץ "✅ סיימתי אימון זה" על כל תוכנית למעלה כדי לעקוב אחרי ההתמדה והמשקלים שלך.</div>`;
    return;
  }
  host.innerHTML = logs.slice(0, 12).map((l) => `
    <div class="entry-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <div>
        <span class="pill green">📅 ${esc(l.date)}</span>
        <strong style="margin-right:6px;">${esc(l.title)}</strong>
        ${l.note ? `<div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">${esc(l.note)}</div>` : ""}
      </div>
      <button type="button" class="btn btn-xs btn-danger" data-del-wlog="${esc(l.id)}">✕</button>
    </div>
  `).join("");
  host.querySelectorAll("[data-del-wlog]").forEach((b) => {
    b.onclick = () => {
      state.data.workoutLogs = state.data.workoutLogs.filter((x) => x.id !== b.dataset.delWlog);
      saveData(); renderWorkoutLogs();
    };
  });
}

// =========================================================================
// Render: Nutrition, Recipes, Food Matrix & Supplements
// =========================================================================
function updateProteinCalculator() {
  const kg = Math.max(35, Math.min(200, Number($("calcWeightInput").value) || 75));
  const lvl = $("calcActivitySelect").value || "strength";
  state.data.meta.userWeightKg = kg;
  state.data.meta.activityLevel = lvl;

  const ranges = { strength: [1.6, 2.0], active: [1.3, 1.6], general: [1.0, 1.2] };
  const [lo, hi] = ranges[lvl] || ranges.strength;
  const pLo = Math.round(kg * lo);
  const pHi = Math.round(kg * hi);
  const waterL = ((kg * 35) / 1000).toFixed(1);

  $("proteinResultPill").textContent = `${pLo}–${pHi} גר׳ חלבון ליום`;
  $("calcSummaryBox").textContent = `🥩 ${pLo}–${pHi} גר׳ חלבון • 💧 ~${waterL} ליטר מים`;
}

function renderNutrition() {
  $("calcWeightInput").value = state.data.meta.userWeightKg || 75;
  $("calcActivitySelect").value = state.data.meta.activityLevel || "strength";
  updateProteinCalculator();

  // Recipes filter
  const allRec = state.data.recipes || [];
  const meals = ["הכל", ...new Set(allRec.map((r) => r.meal).filter(Boolean))];
  if (!meals.includes(state.recipeMeal)) state.recipeMeal = "הכל";

  const fBar = $("recipeMealFilter");
  fBar.innerHTML = meals.map((m) =>
    `<button type="button" class="filter-pill ${m === state.recipeMeal ? "active" : ""}" data-rmeal="${esc(m)}">${esc(m)}</button>`
  ).join("");
  fBar.querySelectorAll("[data-rmeal]").forEach((b) => {
    b.onclick = () => { state.recipeMeal = b.dataset.rmeal; renderNutrition(); };
  });

  const grid = $("recipesGrid");
  grid.innerHTML = "";
  allRec.filter((r) => state.recipeMeal === "הכל" || r.meal === state.recipeMeal).forEach((r) => {
    const card = document.createElement("article");
    card.className = "guide-card editable-card";
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <h3>🍽️ ${esc(r.title)}</h3>
        <span class="pill cyan">${esc(r.meal || "ארוחה")}</span>
      </div>
      ${r.protein ? `<div><span class="pill green">${esc(r.protein)}</span></div>` : ""}
      <ul class="guide-points">${(r.ingredients || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
      <div style="font-size:0.84rem;color:var(--text);background:var(--surface-muted);padding:8px 10px;border-radius:9px;">
        <strong>הכנה:</strong> ${esc(r.steps || "")}
      </div>
      <div class="meta-row">${(r.tags || []).map((t) => `<span class="pill">#${esc(t)}</span>`).join("")}</div>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs btn-primary" data-edit>✏️ ערוך</button>
        <button type="button" class="btn btn-xs btn-danger" data-del>🗑️</button>
      </div>
    `;
    card.querySelector("[data-edit]").onclick = () => openRecipeEditor(r);
    card.querySelector("[data-del]").onclick = () => moveItemToTrash("recipes", r.id, r.title);
    grid.appendChild(card);
  });

  // Food Matrix Table
  const tbl = $("foodMatrixTable");
  tbl.innerHTML = `
    <thead><tr><th style="width:28%;">קטגוריה</th><th>אפשרויות מומלצות</th><th style="width:90px;">פעולה</th></tr></thead>
    <tbody>
      ${(state.data.foodMatrix || []).map((row, i) => `
        <tr>
          <td><strong>${esc(row.cat)}</strong></td>
          <td>${esc(row.items)}</td>
          <td>
            <button type="button" class="btn btn-xs" data-edit-food="${i}">✏️</button>
            <button type="button" class="btn btn-xs btn-danger" data-del-food="${i}">✕</button>
          </td>
        </tr>
      `).join("")}
    </tbody>
  `;
  tbl.querySelectorAll("[data-edit-food]").forEach((b) => {
    b.onclick = () => openFoodRowEditor(Number(b.dataset.editFood));
  });
  tbl.querySelectorAll("[data-del-food]").forEach((b) => {
    b.onclick = () => {
      state.data.foodMatrix.splice(Number(b.dataset.delFood), 1);
      saveData(); renderNutrition();
    };
  });

  // Supplements
  const sGrid = $("supplementsGrid");
  sGrid.innerHTML = "";
  (state.data.supplements || []).forEach((s) => {
    const card = document.createElement("article");
    card.className = "guide-card editable-card";
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <h3>💊 ${esc(s.name)}</h3>
        <span class="pill gold">${esc(s.dose || "")}</span>
      </div>
      <div style="font-size:0.84rem;"><strong>⏱️ תזמון מומלץ:</strong> ${esc(s.timing || "")}</div>
      <div style="font-size:0.84rem;color:var(--text-muted);">${esc(s.evidence || "")}</div>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs btn-primary" data-edit>✏️ ערוך</button>
        <button type="button" class="btn btn-xs btn-danger" data-del>🗑️</button>
      </div>
    `;
    card.querySelector("[data-edit]").onclick = () => openSupplementEditor(s);
    card.querySelector("[data-del]").onclick = () => moveItemToTrash("supplements", s.id, s.name);
    sGrid.appendChild(card);
  });
}

// =========================================================================
// Render: Home, Car, Tech Maintenance & Checklists
// =========================================================================
function getMaintenanceStatus(m) {
  const days = daysBetween(m.lastDone);
  const iv = Number(m.intervalDays) || 30;
  if (days === null) return { cls: "", pillCls: "", text: "⚪ טרם תועד ביצוע" };
  const left = iv - days;
  if (left < 0) return { cls: "overdue", pillCls: "red", text: `🔴 באיחור של ${Math.abs(left)} ימים` };
  if (left <= Math.max(3, Math.round(iv * 0.15))) return { cls: "soon", pillCls: "gold", text: `🟡 בעוד ${left} ימים` };
  return { cls: "ok", pillCls: "green", text: `🟢 תקין (עוד ${left} ימים)` };
}

function renderHomeCar() {
  const allM = state.data.maintenance || [];
  const areas = ["הכל", ...new Set(allM.map((m) => m.area).filter(Boolean))];
  if (!areas.includes(state.maintArea)) state.maintArea = "הכל";

  const fBar = $("maintAreaFilter");
  fBar.innerHTML = areas.map((a) =>
    `<button type="button" class="filter-pill ${a === state.maintArea ? "active" : ""}" data-marea="${esc(a)}">${esc(a)}</button>`
  ).join("");
  fBar.querySelectorAll("[data-marea]").forEach((b) => {
    b.onclick = () => { state.maintArea = b.dataset.marea; renderHomeCar(); };
  });

  const mGrid = $("maintenanceGrid");
  mGrid.innerHTML = "";
  allM.filter((m) => state.maintArea === "הכל" || m.area === state.maintArea).forEach((m) => {
    const st = getMaintenanceStatus(m);
    const card = document.createElement("div");
    card.className = `maint-card editable-card ${st.cls}`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <strong>${esc(m.title)}</strong>
        <span class="pill cyan">${esc(m.area || "כללי")}</span>
      </div>
      <div style="font-size:0.84rem;color:var(--text-muted);">${esc(m.details || "")}</div>
      <div class="meta-row" style="justify-content:space-between;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="pill ${st.pillCls}">${st.text}</span>
          <span class="pill">🔁 כל ${esc(m.intervalDays)} ימים</span>
          ${m.lastDone ? `<span class="pill">בוצע: ${esc(m.lastDone)}</span>` : ""}
        </div>
        <button type="button" class="btn btn-xs btn-success" data-done-now>✅ בוצע היום</button>
      </div>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs btn-primary" data-edit>✏️ ערוך</button>
        <button type="button" class="btn btn-xs btn-danger" data-del>🗑️</button>
      </div>
    `;
    card.querySelector("[data-done-now]").onclick = () => {
      m.lastDone = todayKey();
      saveData(); renderHomeCar();
      showToast(`✅ "${m.title}" עודכן כבוצע היום!`, "success");
    };
    card.querySelector("[data-edit]").onclick = () => openMaintEditor(m);
    card.querySelector("[data-del]").onclick = () => moveItemToTrash("maintenance", m.id, m.title);
    mGrid.appendChild(card);
  });

  // Checklists
  const cGrid = $("checklistsGrid");
  cGrid.innerHTML = "";
  (state.data.checklists || []).forEach((chk) => {
    const doneCnt = (chk.items || []).filter((i) => i.done).length;
    const totalCnt = (chk.items || []).length;
    const card = document.createElement("div");
    card.className = "panel editable-card";
    card.style.marginBottom = "0";
    card.innerHTML = `
      <div class="panel-head" style="margin-bottom:10px;">
        <h3 style="font-size:0.98rem;">${esc(chk.title)}</h3>
        <span class="pill ${doneCnt === totalCnt && totalCnt > 0 ? "green" : ""}">${doneCnt}/${totalCnt}</span>
      </div>
      <div data-items></div>
      <form data-add-form style="display:flex;gap:6px;margin-top:10px;">
        <input type="text" class="input" style="padding:7px 10px;font-size:0.84rem;" placeholder="הוסף פריט לרשימה..." required>
        <button type="submit" class="btn btn-xs btn-primary">➕</button>
      </form>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs btn-primary" data-rename>✏️ שנה כותרת</button>
        <button type="button" class="btn btn-xs btn-danger" data-del-chk>🗑️ מחק רשימה</button>
      </div>
    `;
    const itemsHost = card.querySelector("[data-items]");
    (chk.items || []).forEach((it) => {
      const row = document.createElement("div");
      row.className = `chk-row ${it.done ? "done" : ""}`;
      row.innerHTML = `
        <input type="checkbox" ${it.done ? "checked" : ""}>
        <span style="flex:1;">${esc(it.text)}</span>
        <button type="button" class="btn btn-xs" style="border:none;background:transparent;color:var(--text-muted);" title="מחק">✕</button>
      `;
      row.querySelector("input").onchange = (e) => { it.done = e.target.checked; saveData(); renderHomeCar(); };
      row.querySelector("button").onclick = () => {
        chk.items = chk.items.filter((x) => x.id !== it.id);
        saveData(); renderHomeCar();
      };
      itemsHost.appendChild(row);
    });

    card.querySelector("[data-add-form]").onsubmit = (e) => {
      e.preventDefault();
      const inp = e.target.querySelector("input");
      const val = inp.value.trim();
      if (!val) return;
      chk.items.push({ id: uid("ci"), text: val, done: false });
      inp.value = "";
      saveData(); renderHomeCar();
    };
    card.querySelector("[data-rename]").onclick = () => {
      const n = prompt("שם חדש לרשימה:", chk.title);
      if (n && n.trim()) { chk.title = n.trim(); saveData(); renderHomeCar(); }
    };
    card.querySelector("[data-del-chk]").onclick = () => moveItemToTrash("checklists", chk.id, chk.title);

    cGrid.appendChild(card);
  });
}

// =========================================================================
// Render: Journal, Pain Log & Annual Medical Checks
// =========================================================================
function renderJournalSection() {
  // Journal
  const jHost = $("journalList");
  const jList = state.data.journal || [];
  jHost.innerHTML = jList.length
    ? jList.slice(0, 20).map((j) => `
      <div class="entry-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="pill cyan">📅 ${esc(j.date)}</span>
          <button type="button" class="btn btn-xs btn-danger" data-del-j="${esc(j.id)}">✕</button>
        </div>
        ${j.gratitude ? `<div style="font-size:0.86rem;"><strong>🙏 הכרת תודה:</strong> ${esc(j.gratitude)}</div>` : ""}
        ${j.goodThree ? `<div style="font-size:0.86rem;white-space:pre-line;margin-top:4px;"><strong>🌟 דברים טובים ורגשות:</strong>\n${esc(j.goodThree)}</div>` : ""}
        ${j.tomorrow ? `<div style="font-size:0.86rem;margin-top:4px;"><strong>🎯 למחר:</strong> ${esc(j.tomorrow)}</div>` : ""}
      </div>
    `).join("")
    : `<div style="font-size:0.84rem;color:var(--text-muted);">עדיין אין רשומות יומן. רשומה של דקה אחת ביום בונה בהירות ורוגע.</div>`;

  jHost.querySelectorAll("[data-del-j]").forEach((b) => {
    b.onclick = () => moveItemToTrash("journal", b.dataset.delJ, "רשומת יומן");
  });

  // Pain Log
  const pHost = $("painList");
  const pList = state.data.painLog || [];
  pHost.innerHTML = pList.length
    ? pList.slice(0, 15).map((p) => {
      const lvl = Number(p.level) || 1;
      const cls = lvl >= 7 ? "red" : (lvl >= 4 ? "gold" : "green");
      return `
        <div class="entry-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div>
              <strong>${esc(p.location)}</strong>
              <span class="pill ${cls}" style="margin-right:6px;">עוצמה ${lvl}/10</span>
              <span class="pill">${esc(p.date)}</span>
            </div>
            <button type="button" class="btn btn-xs btn-danger" data-del-p="${esc(p.id)}">✕</button>
          </div>
          ${p.notes ? `<div style="font-size:0.83rem;color:var(--text-muted);margin-top:5px;">${esc(p.notes)}</div>` : ""}
        </div>
      `;
    }).join("")
    : `<div style="font-size:0.84rem;color:var(--text-muted);">אין תיעוד כאבים — מצוין! אם מופיע כאב חוזר, תעד כאן כדי לעקוב ולשתף רופא במידת הצורך.</div>`;

  pHost.querySelectorAll("[data-del-p]").forEach((b) => {
    b.onclick = () => moveItemToTrash("painLog", b.dataset.delP, "תיעוד כאב");
  });

  // Medical Checks
  const mHost = $("medicalList");
  mHost.innerHTML = "";
  (state.data.medicalChecks || []).forEach((mc) => {
    const ivDays = (Number(mc.intervalMonths) || 12) * 30;
    const st = getMaintenanceStatus({ intervalDays: ivDays, lastDone: mc.lastDate });
    const row = document.createElement("div");
    row.className = "entry-card editable-card";
    row.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
        <div>
          <strong>${esc(mc.title)}</strong>
          <div style="font-size:0.8rem;color:var(--text-muted);">${esc(mc.notes || "")}</div>
        </div>
        <button type="button" class="btn btn-xs btn-success" data-med-done>✅ נבדקתי היום</button>
      </div>
      <div class="meta-row">
        <span class="pill ${st.pillCls}">${st.text}</span>
        <span class="pill">🔁 כל ${esc(mc.intervalMonths)} חודשים</span>
        ${mc.lastDate ? `<span class="pill">בדיקה אחרונה: ${esc(mc.lastDate)}</span>` : ""}
      </div>
      <div class="card-edit-bar">
        <button type="button" class="btn btn-xs btn-primary" data-edit>✏️ ערוך</button>
        <button type="button" class="btn btn-xs btn-danger" data-del>🗑️</button>
      </div>
    `;
    row.querySelector("[data-med-done]").onclick = () => {
      mc.lastDate = todayKey();
      saveData(); renderJournalSection();
      showToast(`🏥 הבדיקה "${mc.title}" תועדה!`, "success");
    };
    row.querySelector("[data-edit]").onclick = () => openMedCheckEditor(mc);
    row.querySelector("[data-del]").onclick = () => moveItemToTrash("medicalChecks", mc.id, mc.title);
    mHost.appendChild(row);
  });
}

// =========================================================================
// Render: Scientific Audit Modal
// =========================================================================
function renderAuditModal() {
  const host = $("auditList");
  host.innerHTML = (state.data.scientificAudit || []).map((a) => `
    <div class="audit-item ${esc(a.severity || "science")}">
      <strong>${esc(a.topic)}</strong>
      <div class="audit-before"><strong>במקור:</strong> ${esc(a.before)}</div>
      <div class="audit-after"><strong>✅ תיקון מבוסס מדע/בטיחות:</strong> ${esc(a.after)}</div>
    </div>
  `).join("");
}

// =========================================================================
// Global Search across ALL sections
// =========================================================================
function runGlobalSearch(rawQ) {
  const q = String(rawQ || "").trim().toLowerCase();
  $("btnClearSearch").hidden = !q;
  const panel = $("searchResultsPanel");
  if (!q) {
    panel.hidden = true;
    document.querySelectorAll(".view-section").forEach((s) => s.classList.toggle("active", s.id === `view-${state.activeTab}`));
    return;
  }

  document.querySelectorAll(".view-section").forEach((s) => s.classList.remove("active"));
  panel.hidden = false;

  const hits = [];
  const match = (...parts) => parts.join(" ").toLowerCase().includes(q);

  (state.data.dailyHabits || []).forEach((h) => {
    if (match(h.title, h.details, (h.tags || []).join(" "))) {
      hits.push({ tab: "today", badge: "🏠 הרגל יומי", title: h.title, desc: h.details });
    }
  });
  (state.data.guides || []).forEach((g) => {
    if (match(g.title, g.summary, g.category, (g.points || []).join(" "), (g.tags || []).join(" "))) {
      hits.push({ tab: "guides", badge: `📚 ${g.category}`, title: g.title, desc: g.summary || g.points?.[0] || "" });
    }
  });
  (state.data.workouts || []).forEach((w) => {
    const exTxt = (w.exercises || []).map((e) => `${e.name} ${e.tip}`).join(" ");
    if (match(w.title, w.category, w.notes, exTxt)) {
      hits.push({ tab: "workouts", badge: `🏋️ ${w.category}`, title: w.title, desc: w.subtitle || w.notes });
    }
  });
  (state.data.recipes || []).forEach((r) => {
    if (match(r.title, r.meal, r.steps, (r.ingredients || []).join(" "), (r.tags || []).join(" "))) {
      hits.push({ tab: "nutrition", badge: `🥗 ${r.meal}`, title: r.title, desc: `${r.protein || ""} — ${(r.ingredients || []).slice(0, 4).join(", ")}` });
    }
  });
  (state.data.supplements || []).forEach((s) => {
    if (match(s.name, s.timing, s.evidence)) {
      hits.push({ tab: "nutrition", badge: "💊 תוסף תזונה", title: s.name, desc: `${s.dose} • ${s.timing}` });
    }
  });
  (state.data.maintenance || []).forEach((m) => {
    if (match(m.title, m.area, m.details)) {
      hits.push({ tab: "homecar", badge: `🔧 תחזוקה (${m.area})`, title: m.title, desc: m.details });
    }
  });
  (state.data.checklists || []).forEach((c) => {
    const found = (c.items || []).filter((i) => match(c.title, i.text));
    if (found.length) {
      hits.push({ tab: "homecar", badge: "📋 רשימת ציוד", title: c.title, desc: found.map((f) => f.text).slice(0, 3).join(" • ") });
    }
  });
  (state.data.medicalChecks || []).forEach((mc) => {
    if (match(mc.title, mc.notes)) {
      hits.push({ tab: "journal", badge: "🏥 בדיקה רפואית", title: mc.title, desc: mc.notes });
    }
  });

  $("searchCount").textContent = String(hits.length);
  const grid = $("searchResultsGrid");
  if (!hits.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--text-muted);">לא נמצאו תוצאות עבור "${esc(rawQ)}" 🔍</div>`;
    return;
  }
  grid.innerHTML = hits.map((h, i) => `
    <div class="guide-card" style="cursor:pointer;" data-jump-idx="${i}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong>${esc(h.title)}</strong>
        <span class="pill cyan">${esc(h.badge)}</span>
      </div>
      <div style="font-size:0.84rem;color:var(--text-muted);">${esc(h.desc || "")}</div>
    </div>
  `).join("");
  grid.querySelectorAll("[data-jump-idx]").forEach((el) => {
    el.onclick = () => {
      const targetTab = hits[Number(el.dataset.jumpIdx)].tab;
      $("globalSearchInput").value = "";
      $("btnClearSearch").hidden = true;
      switchTab(targetTab);
    };
  });
}

// =========================================================================
// Universal Editor Modals (Full CRUD for EVERY section!)
// =========================================================================
function openGenericEditor(title, fieldsHtml, onSubmit) {
  $("editorModalTitle").textContent = title;
  $("editorModalBody").innerHTML = fieldsHtml;
  state.editorSubmitFn = onSubmit;
  openModal("editorModal");
}

function parseLinksLines(txt) {
  return String(txt || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split("|");
    if (parts.length >= 2) return { label: parts[0].trim(), url: parts.slice(1).join("|").trim() };
    return { label: "קישור הדרכה", url: line };
  }).filter((l) => safeUrl(l.url));
}

function formatLinksLines(links) {
  return (links || []).map((l) => `${l.label} | ${l.url}`).join("\n");
}

function openHabitEditor(existing = null) {
  const h = existing || { id: uid("hab"), phase: "morning", title: "", duration: "5 דק׳", details: "", tags: [], links: [], pinned: false };
  const phaseOpts = PHASE_META.map((p) => `<option value="${p.key}" ${h.phase === p.key ? "selected" : ""}>${p.icon} ${p.title}</option>`).join("");
  openGenericEditor(existing ? "✏️ עריכת הרגל יומי" : "➕ הוספת הרגל יומי חדש", `
    <div class="form-group"><label>כותרת ההרגל *</label><input name="title" class="input" required value="${esc(h.title)}"></div>
    <div class="form-row">
      <div class="form-group"><label>חלק ביום</label><select name="phase" class="input">${phaseOpts}</select></div>
      <div class="form-group"><label>משך משוער</label><input name="duration" class="input" value="${esc(h.duration || "")}" placeholder="למשל: 5 דק׳"></div>
    </div>
    <div class="form-group"><label>הסבר והנחיות</label><textarea name="details" class="input" rows="3">${esc(h.details || "")}</textarea></div>
    <div class="form-group"><label>תגיות (מופרדות בפסיק)</label><input name="tags" class="input" value="${esc((h.tags || []).join(", "))}"></div>
    <div class="form-group"><label>קישורים (שורה לכל קישור: שם | כתובת URL)</label><textarea name="links" class="input" rows="2" dir="ltr">${esc(formatLinksLines(h.links))}</textarea></div>
  `, (fd) => {
    h.title = String(fd.get("title") || "").trim();
    h.phase = String(fd.get("phase") || "morning");
    h.duration = String(fd.get("duration") || "").trim();
    h.details = String(fd.get("details") || "").trim();
    h.tags = String(fd.get("tags") || "").split(",").map((x) => x.trim()).filter(Boolean);
    h.links = parseLinksLines(fd.get("links"));
    if (!existing) state.data.dailyHabits.push(h);
    saveData(); renderTodayHabits();
    showToast(existing ? "✅ ההרגל עודכן" : "✅ הרגל חדש נוסף", "success");
  });
}

function openGuideEditor(existing = null) {
  const g = existing || { id: uid("guide"), category: "בריאות ושיניים", icon: "📘", title: "", summary: "", points: [], tags: [], links: [], pinned: false };
  openGenericEditor(existing ? "✏️ עריכת כרטיס מדריך" : "➕ הוספת מדריך חדש", `
    <div class="form-row">
      <div class="form-group"><label>כותרת *</label><input name="title" class="input" required value="${esc(g.title)}"></div>
      <div class="form-group"><label>קטגוריה</label><input name="category" class="input" value="${esc(g.category || "כללי")}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>אייקון (אמוג׳י)</label><input name="icon" class="input" value="${esc(g.icon || "📘")}"></div>
      <div class="form-group"><label>תגיות (מופרדות בפסיק)</label><input name="tags" class="input" value="${esc((g.tags || []).join(", "))}"></div>
    </div>
    <div class="form-group"><label>משפט פתיחה / תקציר</label><input name="summary" class="input" value="${esc(g.summary || "")}"></div>
    <div class="form-group"><label>נקודות וכללים (שורה לכל סעיף)</label><textarea name="points" class="input" rows="6">${esc((g.points || []).join("\n"))}</textarea></div>
    <div class="form-group"><label>קישורים (שם | כתובת URL בשורה נפרדת)</label><textarea name="links" class="input" rows="2" dir="ltr">${esc(formatLinksLines(g.links))}</textarea></div>
  `, (fd) => {
    g.title = String(fd.get("title") || "").trim();
    g.category = String(fd.get("category") || "כללי").trim();
    g.icon = String(fd.get("icon") || "📘").trim();
    g.summary = String(fd.get("summary") || "").trim();
    g.points = String(fd.get("points") || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    g.tags = String(fd.get("tags") || "").split(",").map((x) => x.trim()).filter(Boolean);
    g.links = parseLinksLines(fd.get("links"));
    if (!existing) state.data.guides.unshift(g);
    saveData(); renderGuides();
    showToast("✅ המדריך נשמר", "success");
  });
}

function openWorkoutEditor(existing = null) {
  const w = existing || { id: uid("wk"), title: "", subtitle: "", category: "חדר כושר", rest: "60–90 שניות", notes: "", exercises: [], pinned: false };
  const exLines = (w.exercises || []).map((e) => [e.name, e.sets, e.reps, e.weight, e.tip, e.url].join(" | ")).join("\n");
  openGenericEditor(existing ? "✏️ עריכת תוכנית אימון" : "➕ תוכנית אימון חדשה", `
    <div class="form-row">
      <div class="form-group"><label>שם התוכנית *</label><input name="title" class="input" required value="${esc(w.title)}"></div>
      <div class="form-group"><label>קטגוריה</label><input name="category" class="input" value="${esc(w.category || "אימון")}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>תת-כותרת / תדירות</label><input name="subtitle" class="input" value="${esc(w.subtitle || "")}"></div>
      <div class="form-group"><label>זמני מנוחה</label><input name="rest" class="input" value="${esc(w.rest || "")}"></div>
    </div>
    <div class="form-group"><label>הערות ודגשי בטיחות</label><textarea name="notes" class="input" rows="2">${esc(w.notes || "")}</textarea></div>
    <div class="form-group">
      <label>תרגילים — שורה לכל תרגיל בפורמט: <code>שם | סטים | חזרות | משקל | דגש | קישור (אופציונלי)</code></label>
      <textarea name="exercises" class="input" rows="8">${esc(exLines)}</textarea>
    </div>
  `, (fd) => {
    w.title = String(fd.get("title") || "").trim();
    w.category = String(fd.get("category") || "אימון").trim();
    w.subtitle = String(fd.get("subtitle") || "").trim();
    w.rest = String(fd.get("rest") || "").trim();
    w.notes = String(fd.get("notes") || "").trim();
    w.exercises = String(fd.get("exercises") || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const p = line.split("|").map((x) => x.trim());
      return { name: p[0] || "תרגיל", sets: p[1] || "3", reps: p[2] || "10–12", weight: p[3] || "-", tip: p[4] || "", url: p[5] || "" };
    });
    if (!existing) state.data.workouts.unshift(w);
    saveData(); renderWorkouts();
    showToast("✅ תוכנית האימון נשמרה", "success");
  });
}

function openRecipeEditor(existing = null) {
  const r = existing || { id: uid("rec"), meal: "בוקר", title: "", protein: "", ingredients: [], steps: "", tags: [] };
  openGenericEditor(existing ? "✏️ עריכת מתכון" : "➕ מתכון חדש", `
    <div class="form-row">
      <div class="form-group"><label>שם המנה *</label><input name="title" class="input" required value="${esc(r.title)}"></div>
      <div class="form-group"><label>ארוחה (בוקר / צהריים / ערב / נשנוש)</label><input name="meal" class="input" value="${esc(r.meal || "בוקר")}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>כמות חלבון משוערת</label><input name="protein" class="input" value="${esc(r.protein || "")}"></div>
      <div class="form-group"><label>תגיות (מופרדות בפסיק)</label><input name="tags" class="input" value="${esc((r.tags || []).join(", "))}"></div>
    </div>
    <div class="form-group"><label>רכיבים (שורה לכל רכיב)</label><textarea name="ingredients" class="input" rows="4">${esc((r.ingredients || []).join("\n"))}</textarea></div>
    <div class="form-group"><label>אופן הכנה</label><textarea name="steps" class="input" rows="3">${esc(r.steps || "")}</textarea></div>
  `, (fd) => {
    r.title = String(fd.get("title") || "").trim();
    r.meal = String(fd.get("meal") || "ארוחה").trim();
    r.protein = String(fd.get("protein") || "").trim();
    r.tags = String(fd.get("tags") || "").split(",").map((x) => x.trim()).filter(Boolean);
    r.ingredients = String(fd.get("ingredients") || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    r.steps = String(fd.get("steps") || "").trim();
    if (!existing) state.data.recipes.unshift(r);
    saveData(); renderNutrition();
    showToast("✅ המתכון נשמר", "success");
  });
}

function openFoodRowEditor(idx = null) {
  const row = idx !== null ? state.data.foodMatrix[idx] : { cat: "", items: "" };
  openGenericEditor(idx !== null ? "✏️ עריכת קטגוריית מזון" : "➕ קטגוריית מזון חדשה", `
    <div class="form-group"><label>שם הקטגוריה *</label><input name="cat" class="input" required value="${esc(row.cat)}"></div>
    <div class="form-group"><label>מאכלים מומלצים *</label><textarea name="items" class="input" rows="3" required>${esc(row.items)}</textarea></div>
  `, (fd) => {
    const next = { cat: String(fd.get("cat") || "").trim(), items: String(fd.get("items") || "").trim() };
    if (idx !== null) state.data.foodMatrix[idx] = next;
    else state.data.foodMatrix.push(next);
    saveData(); renderNutrition();
  });
}

function openSupplementEditor(existing = null) {
  const s = existing || { id: uid("sup"), name: "", dose: "", timing: "", evidence: "" };
  openGenericEditor(existing ? "✏️ עריכת תוסף תזונה" : "➕ תוסף תזונה חדש", `
    <div class="form-row">
      <div class="form-group"><label>שם התוסף *</label><input name="name" class="input" required value="${esc(s.name)}"></div>
      <div class="form-group"><label>מינון</label><input name="dose" class="input" value="${esc(s.dose || "")}"></div>
    </div>
    <div class="form-group"><label>תזמון נכון</label><input name="timing" class="input" value="${esc(s.timing || "")}"></div>
    <div class="form-group"><label>הערות וביסוס מדעי</label><textarea name="evidence" class="input" rows="3">${esc(s.evidence || "")}</textarea></div>
  `, (fd) => {
    s.name = String(fd.get("name") || "").trim();
    s.dose = String(fd.get("dose") || "").trim();
    s.timing = String(fd.get("timing") || "").trim();
    s.evidence = String(fd.get("evidence") || "").trim();
    if (!existing) state.data.supplements.push(s);
    saveData(); renderNutrition();
  });
}

function openMaintEditor(existing = null) {
  const m = existing || { id: uid("mnt"), area: "בית", title: "", intervalDays: 30, lastDone: "", details: "" };
  openGenericEditor(existing ? "✏️ עריכת משימת תחזוקה" : "➕ משימת תחזוקה תקופתית", `
    <div class="form-row">
      <div class="form-group"><label>כותרת *</label><input name="title" class="input" required value="${esc(m.title)}"></div>
      <div class="form-group"><label>תחום (בית / רכב / טכנולוגיה / בטיחות)</label><input name="area" class="input" value="${esc(m.area || "בית")}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>תדירות בימים</label><input name="intervalDays" type="number" min="1" class="input" value="${esc(m.intervalDays || 30)}"></div>
      <div class="form-group"><label>תאריך ביצוע אחרון (אופציונלי)</label><input name="lastDone" type="date" class="input" value="${esc(m.lastDone || "")}"></div>
    </div>
    <div class="form-group"><label>פירוט והנחיות בטיחות</label><textarea name="details" class="input" rows="3">${esc(m.details || "")}</textarea></div>
  `, (fd) => {
    m.title = String(fd.get("title") || "").trim();
    m.area = String(fd.get("area") || "בית").trim();
    m.intervalDays = Math.max(1, Number(fd.get("intervalDays")) || 30);
    m.lastDone = String(fd.get("lastDone") || "").trim();
    m.details = String(fd.get("details") || "").trim();
    if (!existing) state.data.maintenance.unshift(m);
    saveData(); renderHomeCar();
  });
}

function openMedCheckEditor(existing = null) {
  const mc = existing || { id: uid("med"), title: "", intervalMonths: 12, lastDate: "", notes: "" };
  openGenericEditor(existing ? "✏️ עריכת בדיקה רפואית" : "➕ בדיקה רפואית חדשה", `
    <div class="form-group"><label>שם הבדיקה *</label><input name="title" class="input" required value="${esc(mc.title)}"></div>
    <div class="form-row">
      <div class="form-group"><label>תדירות בחודשים</label><input name="intervalMonths" type="number" min="1" class="input" value="${esc(mc.intervalMonths || 12)}"></div>
      <div class="form-group"><label>תאריך בדיקה אחרונה</label><input name="lastDate" type="date" class="input" value="${esc(mc.lastDate || "")}"></div>
    </div>
    <div class="form-group"><label>הערות</label><input name="notes" class="input" value="${esc(mc.notes || "")}"></div>
  `, (fd) => {
    mc.title = String(fd.get("title") || "").trim();
    mc.intervalMonths = Math.max(1, Number(fd.get("intervalMonths")) || 12);
    mc.lastDate = String(fd.get("lastDate") || "").trim();
    mc.notes = String(fd.get("notes") || "").trim();
    if (!existing) state.data.medicalChecks.push(mc);
    saveData(); renderJournalSection();
  });
}

// =========================================================================
// Breathing Widget & Focus/Rest Timer
// =========================================================================
function stopBreathing() {
  state.breathRunning = false;
  clearInterval(state.breathTimer);
  const orb = $("breathOrb");
  orb.className = "breath-orb";
  orb.textContent = BREATH_MODES[state.breathKey].label.split(" ")[0];
  $("btnToggleBreath").textContent = "▶️ התחל";
  $("breathPhaseLabel").textContent = "מוכן לתרגול נשימה";
}

function startBreathing() {
  const mode = BREATH_MODES[state.breathKey];
  state.breathRunning = true;
  state.breathStepIdx = 0;
  state.breathSecLeft = mode.steps[0].sec;
  $("btnToggleBreath").textContent = "⏹️ עצור";

  const applyStep = () => {
    const st = mode.steps[state.breathStepIdx];
    const orb = $("breathOrb");
    orb.className = `breath-orb ${st.cls}`;
    orb.textContent = `${state.breathSecLeft}״`;
    $("breathPhaseLabel").textContent = st.text;
    $("breathSubLabel").textContent = `${mode.label} • המשך בקצב רגוע`;
  };
  applyStep();

  clearInterval(state.breathTimer);
  state.breathTimer = setInterval(() => {
    state.breathSecLeft--;
    if (state.breathSecLeft <= 0) {
      state.breathStepIdx = (state.breathStepIdx + 1) % mode.steps.length;
      state.breathSecLeft = mode.steps[state.breathStepIdx].sec;
    }
    applyStep();
  }, 1000);
}

function updateTimerDisplay() {
  const m = String(Math.floor(state.timerLeftSec / 60)).padStart(2, "0");
  const s = String(state.timerLeftSec % 60).padStart(2, "0");
  $("timerDisplay").textContent = `${m}:${s}`;
}

function setTimerPreset(sec, label) {
  clearInterval(state.timerInterval);
  state.timerRunning = false;
  state.timerTotalSec = sec;
  state.timerLeftSec = sec;
  $("timerModeLabel").textContent = label;
  $("btnStartPauseTimer").textContent = "▶️ הפעל";
  updateTimerDisplay();
}

function toggleTimer() {
  if (state.timerRunning) {
    clearInterval(state.timerInterval);
    state.timerRunning = false;
    $("btnStartPauseTimer").textContent = "▶️ המשך";
    return;
  }
  if (state.timerLeftSec <= 0) state.timerLeftSec = state.timerTotalSec;
  state.timerRunning = true;
  $("btnStartPauseTimer").textContent = "⏸️ השהה";
  state.timerInterval = setInterval(() => {
    state.timerLeftSec--;
    updateTimerDisplay();
    if (state.timerLeftSec <= 0) {
      clearInterval(state.timerInterval);
      state.timerRunning = false;
      $("btnStartPauseTimer").textContent = "▶️ הפעל";
      playSoftChime();
      showToast(`⏱️ הסתיים: ${$("timerModeLabel").textContent}!`, "success");
    }
  }, 1000);
}

// =========================================================================
// Backup Export / Import (JSON + Readable TXT)
// =========================================================================
function exportJson() {
  const payload = {
    app: "MH Life OS",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state.data,
    daily: state.daily
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `MH-Life-OS-Backup-${todayKey()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("📤 גיבוי JSON מלא ירד למכשיר!", "success");
}

async function importJson(file) {
  try {
    const parsed = JSON.parse(await file.text());
    const incoming = parsed.data || parsed;
    if (!incoming.dailyHabits && !incoming.guides) throw new Error("פורמט קובץ לא תקין");
    state.data = mergeDefaultData(incoming);
    if (parsed.daily) state.daily = { ...state.daily, ...parsed.daily };
    saveData();
    saveDaily();
    renderAll();
    showToast("✅ הגיבוי שוחזר בהצלחה!", "success");
  } catch (e) {
    showToast(`❌ הייבוא נכשל: ${e.message}`, "error");
  }
}

function exportTxt() {
  const lines = [
    `=== ${state.data.meta.siteTitle} — גיבוי טקסט מסודר (${todayKey()}) ===`,
    `${state.data.meta.subtitle}`,
    `מוטו: ${state.data.meta.motto}`,
    "",
    "--- הרגלים יומיים ---",
    ...state.data.dailyHabits.map((h) => `• [${h.phase}] ${h.title} (${h.duration || ""}) — ${h.details}`),
    "",
    "--- מדריכים ---",
    ...state.data.guides.flatMap((g) => [`\n[${g.category}] ${g.title}:`, ...(g.points || []).map((p) => `  - ${p}`)]),
    "",
    "--- תוכניות אימון ---",
    ...state.data.workouts.flatMap((w) => [
      `\n[${w.category}] ${w.title} (${w.subtitle}):`,
      ...(w.exercises || []).map((e) => `  • ${e.name} | ${e.sets}×${e.reps} | ${e.weight}`)
    ]),
    "",
    "--- תחזוקה תקופתית ---",
    ...state.data.maintenance.map((m) => `• [${m.area}] ${m.title} (כל ${m.intervalDays} ימים | אחרון: ${m.lastDone || "טרם"}) — ${m.details}`),
    "",
    "--- יומן אחרון ---",
    ...(state.data.journal || []).slice(0, 15).map((j) => `• ${j.date} | תודה: ${j.gratitude} | טובים: ${j.goodThree} | למחר: ${j.tomorrow}`)
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `MH-Life-OS-${todayKey()}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("📄 קובץ הטקסט הורד בהצלחה!", "success");
}

// =========================================================================
// Optional Firebase Cloud Sync (Dynamic Import — Zero Overhead Offline)
// =========================================================================
function getActiveFirebaseConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.FB_CFG) || "null");
    if (isValidFirebaseConfig(saved)) return saved;
  } catch (_) {}
  return isValidFirebaseConfig(DEFAULT_FIREBASE_CONFIG) ? DEFAULT_FIREBASE_CONFIG : null;
}

async function initFirebaseIfConfigured() {
  const cfg = getActiveFirebaseConfig();
  if (!cfg) {
    renderCloudAuthUi();
    return false;
  }
  try {
    if (!state.fbMod) {
      const [appMod, authMod, fsMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js")
      ]);
      state.fbMod = { appMod, authMod, fsMod };
      const fbApp = appMod.initializeApp(cfg);
      state.fbAuth = authMod.getAuth(fbApp);
      state.fbDb = fsMod.getFirestore(fbApp);

      authMod.onAuthStateChanged(state.fbAuth, (user) => {
        state.fbUser = user;
        renderCloudAuthUi();
        if (user) {
          subscribeCloudDoc(user.uid);
        } else {
          if (state.fbUnsub) { state.fbUnsub(); state.fbUnsub = null; }
          setSyncStatus("", "שמור מקומית");
        }
      });
    }
    return true;
  } catch (err) {
    console.warn("Firebase init skipped:", err);
    setSyncStatus("error", "שגיאת ענן");
    return false;
  }
}

function subscribeCloudDoc(uidVal) {
  if (!state.fbMod || !state.fbDb) return;
  if (state.fbUnsub) state.fbUnsub();
  const { doc, onSnapshot } = state.fbMod.fsMod;
  const ref = doc(state.fbDb, "users", uidVal, "lifeos", "main");
  setSyncStatus("syncing", "מסנכרן...");

  state.fbUnsub = onSnapshot(ref, (snap) => {
    if (snap.exists() && !snap.metadata.hasPendingWrites) {
      const cloud = snap.data();
      const cloudTs = cloud?.data?.updatedAt || "";
      const localTs = state.data.updatedAt || "";
      if (cloud.data && cloudTs > localTs) {
        state.data = mergeDefaultData(cloud.data);
        localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(state.data));
        if (cloud.daily && cloud.daily.date === todayKey()) {
          state.daily = { ...state.daily, ...cloud.daily };
          localStorage.setItem(STORAGE_KEYS.DAILY, JSON.stringify(state.daily));
        }
        renderAll();
      }
    } else if (!snap.exists()) {
      pushToCloudNow();
    }
    setSyncStatus("online", "מסונכרן לענן ✓");
  }, (err) => {
    console.warn("Cloud sync error:", err);
    setSyncStatus("error", "בעיית הרשאות ענן");
  });
}

function scheduleCloudPush() {
  if (!state.fbUser || !state.fbDb) return;
  clearTimeout(state.cloudSaveTimer);
  setSyncStatus("syncing", "שומר לענן...");
  state.cloudSaveTimer = setTimeout(pushToCloudNow, 900);
}

async function pushToCloudNow() {
  if (!state.fbUser || !state.fbDb || !state.fbMod) return;
  try {
    const { doc, setDoc } = state.fbMod.fsMod;
    const ref = doc(state.fbDb, "users", state.fbUser.uid, "lifeos", "main");
    await setDoc(ref, {
      data: clone(state.data),
      daily: clone(state.daily),
      syncedAt: new Date().toISOString()
    }, { merge: true });
    setSyncStatus("online", "מסונכרן לענן ✓");
  } catch (err) {
    setSyncStatus("error", "שגיאת שמירה");
    showToast(`❌ שגיאת סנכרון לענן: ${err.message}`, "error");
  }
}

function renderCloudAuthUi() {
  const box = $("cloudAuthBox");
  const hasCfg = Boolean(getActiveFirebaseConfig());
  $("btnGoogleSignIn").hidden = Boolean(state.fbUser);
  $("btnGoogleSignOut").hidden = !state.fbUser;
  $("btnForceSync").hidden = !state.fbUser;

  if (state.fbUser) {
    box.innerHTML = `<div class="pill green">🟢 מחובר כ-${esc(state.fbUser.displayName || state.fbUser.email)}</div>`;
  } else if (hasCfg) {
    box.innerHTML = `<div class="pill cyan">☁️ Firebase מוגדר — לחץ "התחבר עם Google" לסנכרון חי בין מכשירים</div>`;
  } else {
    box.innerHTML = `<div class="pill">💾 עובד במצב מקומי מהיר (שמור אוטומטית בדפדפן — ללא צורך ב-Firebase)</div>`;
  }
}

// =========================================================================
// Settings Modal Population
// =========================================================================
function populateSettingsModal() {
  const m = state.data.meta;
  $("setSiteTitle").value = m.siteTitle || "";
  $("setSiteSubtitle").value = m.subtitle || "";
  $("setSiteMotto").value = m.motto || "";
  $("setWaterTarget").value = m.waterTargetMl || 2500;
  $("setDriveEx").value = m.driveExercisesUrl || "";
  $("setDriveMot").value = m.driveMotivationUrl || "";
  const cfg = getActiveFirebaseConfig();
  $("setFirebaseJson").value = cfg ? JSON.stringify(cfg, null, 2) : "";
  renderCloudAuthUi();
}

// =========================================================================
// Render All & Event Binding
// =========================================================================
function renderAll() {
  renderMeta();
  renderTodayHabits();
  renderGuides();
  renderWorkouts();
  renderNutrition();
  renderHomeCar();
  renderJournalSection();
  updateTrashBadge();
}

function initSmartScrollDock() {
  const dock = $("scroll-dock");
  const upBtn = $("scroll-top-btn");
  const downBtn = $("scroll-bottom-btn");
  const divider = $("scroll-dock-divider");
  if (!dock || !upBtn || !downBtn) return;

  const updateDock = () => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll < 260) { dock.classList.add("is-hidden"); return; }
    const y = window.scrollY;
    const showUp = y > 160;
    const showDown = y < maxScroll - 160;
    if (!showUp && !showDown) { dock.classList.add("is-hidden"); return; }
    dock.classList.remove("is-hidden");
    upBtn.hidden = !showUp;
    downBtn.hidden = !showDown;
    if (divider) divider.hidden = !(showUp && showDown);
  };

  upBtn.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  downBtn.onclick = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  window.addEventListener("scroll", updateDock, { passive: true });
  window.addEventListener("resize", updateDock, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(updateDock).observe(document.body);
  }
  setTimeout(updateDock, 250);
}

function bindEvents() {
  // Navigation tabs (desktop + mobile)
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  // Header actions
  $("btnToggleTheme").onclick = toggleTheme;
  $("btnLiveEdit").onclick = () => toggleLiveEdit();
  $("btnOpenAudit").onclick = () => { renderAuditModal(); openModal("auditModal"); };
  $("btnOpenTrash").onclick = () => { renderTrashModal(); openModal("trashModal"); };
  $("btnOpenSettings").onclick = () => { populateSettingsModal(); openModal("settingsModal"); };
  $("btnEditSiteMeta").onclick = () => { populateSettingsModal(); openModal("settingsModal"); };

  // Global search
  let searchDebounce = null;
  $("globalSearchInput").oninput = (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => runGlobalSearch(e.target.value), 120);
  };
  $("btnClearSearch").onclick = () => { $("globalSearchInput").value = ""; runGlobalSearch(""); };
  $("btnCloseSearchPanel").onclick = () => { $("globalSearchInput").value = ""; runGlobalSearch(""); };

  // Hydration & Today Reset
  $("btnAddWater250").onclick = () => { state.daily.waterMl += 250; saveDaily(); renderTodayWidgets(); };
  $("btnAddWater500").onclick = () => { state.daily.waterMl += 500; saveDaily(); renderTodayWidgets(); };
  $("btnSubWater250").onclick = () => { state.daily.waterMl = Math.max(0, state.daily.waterMl - 250); saveDaily(); renderTodayWidgets(); };
  $("btnResetToday").onclick = () => {
    if (!confirm("לאפס את סימוני ההרגלים והמים של היום?")) return;
    state.daily.checked = {};
    state.daily.waterMl = 0;
    saveDaily(); renderTodayHabits();
  };

  // Breathing Widget
  $("btnToggleBreath").onclick = () => state.breathRunning ? stopBreathing() : startBreathing();
  $("breathPresets").querySelectorAll("[data-breath]").forEach((b) => {
    b.onclick = () => {
      $("breathPresets").querySelectorAll("[data-breath]").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      state.breathKey = b.dataset.breath;
      if (state.breathRunning) startBreathing();
      else stopBreathing();
    };
  });

  // Focus/Rest Timer
  $("timerPresets").querySelectorAll("[data-sec]").forEach((b) => {
    b.onclick = () => {
      $("timerPresets").querySelectorAll("[data-sec]").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      setTimerPreset(Number(b.dataset.sec), b.dataset.lbl);
    };
  });
  $("btnStartPauseTimer").onclick = toggleTimer;
  $("btnResetTimer").onclick = () => setTimerPreset(state.timerTotalSec, $("timerModeLabel").textContent);

  // Add buttons
  $("btnAddHabit").onclick = () => openHabitEditor(null);
  $("btnAddGuide").onclick = () => openGuideEditor(null);
  $("btnAddWorkout").onclick = () => openWorkoutEditor(null);
  $("btnLogWorkoutQuick").onclick = () => {
    const t = prompt("איזה אימון ביצעת היום?", "אימון כוח / הליכה מהירה");
    if (t && t.trim()) logWorkoutEntry(t.trim());
  };
  $("btnAddRecipe").onclick = () => openRecipeEditor(null);
  $("btnAddFoodCat").onclick = () => openFoodRowEditor(null);
  $("btnAddSupplement").onclick = () => openSupplementEditor(null);
  $("btnAddMaint").onclick = () => openMaintEditor(null);
  $("btnAddChecklist").onclick = () => {
    const title = prompt("כותרת לרשימה החדשה:", "📋 רשימה אישית חדשה");
    if (!title || !title.trim()) return;
    state.data.checklists.push({ id: uid("chk"), title: title.trim(), items: [] });
    saveData(); renderHomeCar();
  };
  $("btnAddMedCheck").onclick = () => openMedCheckEditor(null);

  // Protein calculator
  $("calcWeightInput").oninput = () => { updateProteinCalculator(); saveData(); };
  $("calcActivitySelect").onchange = () => { updateProteinCalculator(); saveData(); };

  // Journal & Pain forms
  $("journalForm").onsubmit = (e) => {
    e.preventDefault();
    const gratitude = $("jGratitude").value.trim();
    const goodThree = $("jGoodThree").value.trim();
    const tomorrow = $("jTomorrow").value.trim();
    if (!gratitude && !goodThree && !tomorrow) return showToast("כתוב לפחות שדה אחד ביומן", "error");
    state.data.journal.unshift({ id: uid("jrn"), date: todayKey(), gratitude, goodThree, tomorrow });
    e.target.reset();
    saveData(); renderJournalSection();
    showToast("📓 רשומת היומן נשמרה!", "success");
  };

  $("painForm").onsubmit = (e) => {
    e.preventDefault();
    const location = $("pLocation").value.trim();
    const level = Math.max(1, Math.min(10, Number($("pLevel").value) || 1));
    const notes = $("pNotes").value.trim();
    if (!location) return;
    state.data.painLog.unshift({ id: uid("pain"), date: todayKey(), location, level, notes });
    e.target.reset();
    $("pLevel").value = "4";
    saveData(); renderJournalSection();
    showToast("🩹 הכאב תועד במעקב. זכור להקשיב לגוף ולהיבדק במידת הצורך.", "success");
  };

  // Universal Editor Modal Submit
  $("editorModalForm").onsubmit = (e) => {
    e.preventDefault();
    if (typeof state.editorSubmitFn === "function") {
      state.editorSubmitFn(new FormData(e.target));
    }
    closeModal("editorModal");
  };

  // Trash actions
  $("btnRestoreAllTrash").onclick = () => {
    const ids = (state.data.trash || []).map((t) => t.trashId);
    ids.forEach((id) => restoreTrashItem(id));
  };
  $("btnEmptyTrash").onclick = () => {
    if (!state.data.trash.length) return;
    if (!confirm("לרוקן את כל סל המחזור לצמיתות?")) return;
    state.data.trash = [];
    saveData(); renderTrashModal();
    showToast("🧹 סל המחזור רוקן");
  };

  // Settings Modal actions
  $("btnSaveSiteSettings").onclick = () => {
    const m = state.data.meta;
    m.siteTitle = $("setSiteTitle").value.trim() || "MH Life OS";
    m.subtitle = $("setSiteSubtitle").value.trim();
    m.motto = $("setSiteMotto").value.trim();
    m.waterTargetMl = Math.max(1000, Number($("setWaterTarget").value) || 2500);
    m.driveExercisesUrl = $("setDriveEx").value.trim();
    m.driveMotivationUrl = $("setDriveMot").value.trim();
    saveData(); renderMeta(); renderTodayWidgets();
    showToast("✅ פרטי האתר נשמרו!", "success");
  };

  $("btnSaveFirebaseCfg").onclick = async () => {
    const raw = $("setFirebaseJson").value.trim();
    if (!raw) {
      localStorage.removeItem(STORAGE_KEYS.FB_CFG);
      showToast("הגדרות Firebase הוסרו — עובד במצב מקומי");
      renderCloudAuthUi();
      return;
    }
    try {
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      const cleaned = raw.slice(start, end + 1)
        .replace(/(['"])?([a-zA-Z0-9_]+)\1\s*:/g, '"$2":')
        .replace(/'([^']*)'/g, '"$1"')
        .replace(/,\s*}/g, "}");
      const parsed = JSON.parse(cleaned);
      if (!isValidFirebaseConfig(parsed)) throw new Error("חסרים apiKey / authDomain / projectId");
      localStorage.setItem(STORAGE_KEYS.FB_CFG, JSON.stringify(parsed));
      await initFirebaseIfConfigured();
      renderCloudAuthUi();
      showToast("☁️ הגדרות Firebase נשמרו! לחץ 'התחבר עם Google'.", "success");
    } catch (e) {
      showToast(`❌ שגיאה ב-JSON של Firebase: ${e.message}`, "error");
    }
  };

  $("btnGoogleSignIn").onclick = async () => {
    const ok = await initFirebaseIfConfigured();
    if (!ok || !state.fbAuth) {
      showToast("⚠️ הדבק קודם את הגדרות ה-Firebase Config שלך למטה ולחץ 'שמור הגדרות Firebase'.", "error");
      return;
    }
    try {
      const { GoogleAuthProvider, signInWithPopup } = state.fbMod.authMod;
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(state.fbAuth, provider);
      showToast("✅ התחברת לענן בהצלחה!", "success");
    } catch (e) {
      if (e.code !== "auth/popup-closed-by-user") showToast(`❌ שגיאת התחברות: ${e.message}`, "error");
    }
  };

  $("btnGoogleSignOut").onclick = async () => {
    if (!state.fbAuth || !state.fbMod) return;
    await state.fbMod.authMod.signOut(state.fbAuth);
    showToast("התנתקת מהענן");
  };

  $("btnForceSync").onclick = () => pushToCloudNow();

  // Backup & Reset
  $("btnExportJson").onclick = exportJson;
  $("inputImportJson").onchange = (e) => {
    if (e.target.files?.[0]) importJson(e.target.files[0]);
    e.target.value = "";
  };
  $("btnExportTxt").onclick = exportTxt;
  $("btnResetDefaults").onclick = () => {
    if (!confirm("לאפס את כל תוכן האתר לברירת המחדל? (מומלץ להוריד גיבוי JSON לפני)")) return;
    state.data = clone(DEFAULT_DATA);
    saveData(); renderAll();
    closeModal("settingsModal");
    showToast("🔄 האתר אופס לברירת המחדל");
  };

  // Close Modals (button, backdrop click, Escape)
  document.querySelectorAll("[data-close]").forEach((b) => {
    b.onclick = () => closeModal(b.dataset.close);
  });
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    m.addEventListener("click", (e) => { if (e.target === m) closeModal(m.id); });
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
    }
  });

  // Smart Scroll Up / Down Dock
  initSmartScrollDock();

  // PWA Install + Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    $("btnInstallPwa").hidden = false;
  });
  $("btnInstallPwa").onclick = async () => {
    if (!state.deferredPrompt) return;
    state.deferredPrompt.prompt();
    await state.deferredPrompt.userChoice;
    state.deferredPrompt = null;
    $("btnInstallPwa").hidden = true;
  };
}

// Boot
function boot() {
  initTheme();
  bindEvents();
  renderAll();
  updateTimerDisplay();
  switchTab(state.activeTab);
  initFirebaseIfConfigured();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
