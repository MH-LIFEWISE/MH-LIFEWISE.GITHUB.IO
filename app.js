import { DEFAULT_LIFE_DATA } from "./default-data.js";
import { getActiveFirebaseConfig, isAdminEmail } from "./firebase-config.js";

const STORAGE_GUEST_KEY = "mh_life_os_guest_v2";
const STORAGE_UI_KEY = "mh_life_os_ui_v2";
const STORAGE_THEME_KEY = "mh_life_os_theme_v1";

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
  if (!s) return "";
  if (/^(https?:\/\/|\.\/)/i.test(s)) return s;
  return `https://${s}`;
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
  // Firebase Cloud
  fb: { app: null, auth: null, db: null, user: null, unsubGlobal: null, unsubDoc: null, mod: null },
  cloudSaveTimer: null,
  pendingPostLoginEdit: false
};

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
    nutrition: { ...base.nutrition, ...(parsed.nutrition || {}) },
    scientificAudit: base.scientificAudit
  };

  // שדרוג אוטומטי חכם: מוסיף את תוכנית "אריכות ימים במינימום זמן" אם לא קיימת ולא נמחקה במכוון לסל
  const hasLongevity = (merged.workouts || []).some((w) => w.id === "w-longevity-express");
  const deletedLongevity = (merged.trash || []).some((t) => t.payload?.id === "w-longevity-express");
  if (!hasLongevity && !deletedLongevity) {
    const lonWk = base.workouts.find((w) => w.id === "w-longevity-express");
    if (lonWk) merged.workouts = [deepClone(lonWk), ...(merged.workouts || [])];
  }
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
  if (state.editScope.type === "global") return "mh_life_os_global_cache_v2";
  if (state.editScope.uid) return `mh_life_os_user_${state.editScope.uid}`;
  return STORAGE_GUEST_KEY;
}

function loadLocalUi() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_UI_KEY) || "{}");
    const today = todayIso();
    const isSameDay = raw.waterDate === today;
    return {
      waterDate: today,
      waterCups: isSameDay ? Number(raw.waterCups || 0) : 0,
      lastTab: raw.lastTab || "today"
    };
  } catch {
    return { waterDate: todayIso(), waterCups: 0, lastTab: "today" };
  }
}

function saveUi() {
  try { localStorage.setItem(STORAGE_UI_KEY, JSON.stringify(state.ui)); } catch (_) {}
}

function canEditNow() {
  const hasFb = Boolean(getActiveFirebaseConfig());
  if (!hasFb) return true;
  return Boolean(state.fb.user);
}

function requireAuthForEdit(onAllowed) {
  if (canEditNow()) {
    onAllowed();
    return true;
  }
  state.pendingPostLoginEdit = true;
  openModal("authRequiredModal");
  return false;
}

function saveData(toastMsg = "", { allowGuestLocal = false } = {}) {
  if (!allowGuestLocal && !canEditNow()) {
    openModal("authRequiredModal");
    return false;
  }
  state.data.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(getCurrentStorageKey(), JSON.stringify(state.data));
  } catch {
    showToast("⚠️ אחסון הדפדפן מלא — מומלץ לייצא גיבוי JSON", true);
  }
  updateTrashBadge();
  if (state.fb.user) scheduleCloudSave();
  if (toastMsg) showToast(toastMsg);
  return true;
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

function openModal(id) { $(id)?.classList.add("open"); }
function closeModal(id) { $(id)?.classList.remove("open"); }
function closeAllModals() {
  document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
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
    if (img && src) img.src = src;
  });

  if ($("driveExercisesLink")) $("driveExercisesLink").href = safeUrl(m.driveExercisesUrl) || "#";
  if ($("driveMotivationLink")) $("driveMotivationLink").href = safeUrl(m.driveMotivationUrl) || "#";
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
        ${(phase.items || []).map((it) => `
          <div class="check-row ${it.done ? "is-done" : ""}">
            <input type="checkbox" data-toggle-daily="${escapeHtml(phase.id)}::${escapeHtml(it.id)}" ${it.done ? "checked" : ""}>
            <div class="check-text">
              ${escapeHtml(it.text)}
              ${it.tag ? `<span class="tag-pill" style="margin-right:6px;">${escapeHtml(it.tag)}</span>` : ""}
            </div>
            <div class="edit-controls">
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

  grid.querySelectorAll("[data-del-daily]").forEach((btn) => {
    btn.onclick = () => requireAuthForEdit(() => {
      const [pid, iid] = btn.dataset.delDaily.split("::");
      const ph = state.data.dailyPhases.find((p) => p.id === pid);
      const idx = ph ? ph.items.findIndex((x) => x.id === iid) : -1;
      if (idx === -1) return;
      const [removed] = ph.items.splice(idx, 1);
      moveToTrash("dailyItem", removed.text.slice(0, 48), removed, pid);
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
      saveUi();
      renderWaterWidget();
    };
  });
}

function stopBreathing() {
  state.breathRunning = false;
  clearTimeout(state.breathTimerId);
  const orb = $("breathOrb");
  if (orb) { orb.className = "breath-orb"; orb.textContent = "רוגע"; }
  if ($("breathToggleBtn")) $("breathToggleBtn").textContent = "▶️ התחל נשימה";
  if ($("breathInstruction")) $("breathInstruction").textContent = "לחץ להתחלת נשימה מודעת";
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
  let pIdx = 0;
  const runStep = () => {
    if (!state.breathRunning) return;
    const step = phases[pIdx];
    const orb = $("breathOrb");
    orb.className = `breath-orb ${step.cls}`;
    $("breathInstruction").textContent = step.name;
    let rem = step.sec;
    orb.textContent = String(rem);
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
      showToast(`🔔 הטיימר הסתיים: ${$("timerLabelTag").textContent}`);
    }
    updateTimerDisplay();
  }, 1000);
}

// =========================================================================
// TAB 2: GUIDES
// =========================================================================
function renderGuides() {
  const all = state.data.guides || [];
  const cats = ["הכל", ...new Set(all.map((g) => g.category).filter(Boolean))];
  if (!cats.includes(state.activeGuideCat)) state.activeGuideCat = "הכל";

  const pills = $("guideFilterPills");
  pills.innerHTML = cats.map((c) => `
    <button type="button" class="filter-pill ${c === state.activeGuideCat ? "active" : ""}" data-gcat="${escapeHtml(c)}">${escapeHtml(c)}</button>
  `).join("");
  pills.querySelectorAll("[data-gcat]").forEach((b) => {
    b.onclick = () => { state.activeGuideCat = b.dataset.gcat; renderGuides(); };
  });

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
          <button type="button" class="btn btn-xs" data-pin-guide="${escapeHtml(g.id)}" title="נעץ">📌</button>
          <button type="button" class="btn btn-xs" data-edit-guide="${escapeHtml(g.id)}" title="ערוך">✏️</button>
          <button type="button" class="btn btn-xs" data-dup-guide="${escapeHtml(g.id)}" title="שכפל">📑</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-guide="${escapeHtml(g.id)}" title="מחק">🗑️</button>
        </div>
      </div>

      <ul class="guide-points">
        ${(g.points || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
      </ul>

      ${(g.links || []).length ? `
        <div class="links-row">
          ${g.links.map((l) => `<a class="link-chip" href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">🔗 ${escapeHtml(l.label || l.url)}</a>`).join("")}
        </div>
      ` : ""}

      ${g.note ? `<div class="guide-note">💡 ${escapeHtml(g.note)}</div>` : ""}
    </article>
  `).join("");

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
    b.onclick = () => { state.activeWorkoutId = b.dataset.wkId; renderFitness(); };
  });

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
            <button type="button" class="btn btn-xs" id="wkEditMetaBtn">✏️ תוכנית</button>
            <button type="button" class="btn btn-xs btn-danger" id="wkDeleteBtn">🗑️</button>
          </div>
        </div>
      </div>

      ${wk.notes ? `<div class="guide-note" style="margin-bottom:14px;">🛡️ ${escapeHtml(wk.notes)}</div>` : ""}

      <div>
        ${(wk.exercises || []).map((ex) => `
          <div class="exercise-row ${ex.done ? "is-done" : ""}">
            <div class="exercise-main">
              <input type="checkbox" data-ex-done="${escapeHtml(ex.id)}" ${ex.done ? "checked" : ""}>
              <div style="flex:1;min-width:0;">
                <div class="exercise-name">${escapeHtml(ex.name)}</div>
                <div class="exercise-meta">
                  <span class="tag-pill">סטים: ${escapeHtml(ex.sets || "-")}</span>
                  <span class="tag-pill blue">חזרות/זמן: ${escapeHtml(ex.reps || "-")}</span>
                  <span class="tag-pill warm">מנוחה: ${escapeHtml(ex.rest || "-")}</span>
                  ${ex.video ? `<a class="link-chip" href="${escapeHtml(safeUrl(ex.video))}" target="_blank" rel="noopener noreferrer" style="padding:2px 9px;font-size:0.74rem;">▶️ סרטון הדרכה</a>` : ""}
                </div>
                ${ex.tip ? `<div class="exercise-tip">${escapeHtml(ex.tip)}</div>` : ""}
              </div>
            </div>
            <div class="edit-controls">
              <button type="button" class="btn btn-xs" data-ex-edit="${escapeHtml(ex.id)}">✏️</button>
              <button type="button" class="btn btn-xs btn-danger" data-ex-del="${escapeHtml(ex.id)}">✕</button>
            </div>
          </div>
        `).join("")}
      </div>
    </article>
  `;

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
      { name: "goal", label: "מטרת התוכנית", value: existing?.goal || "" },
      { name: "notes", label: "דגשי חימום ובטיחות", type: "textarea", rows: 3, value: existing?.notes || "" }
    ],
    onSave: (v) => {
      if (existing) {
        Object.assign(existing, { name: v.name.trim(), tag: v.tag.trim(), goal: v.goal.trim(), notes: v.notes.trim() });
      } else {
        const nw = { id: uid("w"), name: v.name.trim(), tag: v.tag.trim(), goal: v.goal.trim(), notes: v.notes.trim(), exercises: [] };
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
// TAB 4: NUTRITION
// =========================================================================
function updateNutritionCalc() {
  const w = Math.max(35, Math.min(200, Number($("calcWeightInput").value || 75)));
  const act = $("calcActivitySelect").value || "strength";
  state.data.meta.userWeightKg = w;
  state.data.meta.activityLevel = act;

  const ranges = { light: [1.2, 1.5], strength: [1.6, 2.0], intense: [1.8, 2.2] };
  const [lo, hi] = ranges[act] || [1.6, 2.0];
  const minP = Math.round(w * lo), maxP = Math.round(w * hi);
  const perMeal = Math.round(((minP + maxP) / 2) / 3.5);
  $("calcOutputBox").innerHTML = `
    <strong>יעד חלבון יומי מומלץ:</strong> ${minP}–${maxP} גרם ביום (כ-${perMeal} ג׳ לארוחה, ב-3–4 ארוחות).<br>
    <strong>יעד שתייה מוערך:</strong> ${(w * 0.033).toFixed(1)}–${(w * 0.042).toFixed(1)} ליטר מים ביום.
  `;
}

function renderNutrition() {
  $("calcWeightInput").value = state.data.meta.userWeightKg || 75;
  $("calcActivitySelect").value = state.data.meta.activityLevel || "strength";
  updateNutritionCalc();

  const principles = state.data.nutrition.principles || [];
  const pList = $("nutritionPrinciplesList");
  pList.innerHTML = principles.map((txt, idx) => `
    <li style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
      <span>${escapeHtml(txt)}</span>
      <span class="edit-controls">
        <button type="button" class="btn btn-xs" data-edit-princ="${idx}">✏️</button>
        <button type="button" class="btn btn-xs btn-danger" data-del-princ="${idx}">✕</button>
      </span>
    </li>
  `).join("");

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
  rPills.innerHTML = meals.map((m) => `
    <button type="button" class="filter-pill ${m === state.activeRecipeMeal ? "active" : ""}" data-rmeal="${escapeHtml(m)}">${escapeHtml(m)}</button>
  `).join("");
  rPills.querySelectorAll("[data-rmeal]").forEach((b) => {
    b.onclick = () => { state.activeRecipeMeal = b.dataset.rmeal; renderNutrition(); };
  });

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
          <div class="edit-controls">
            <button type="button" class="btn btn-xs" data-edit-rec="${escapeHtml(r.id)}">✏️</button>
            <button type="button" class="btn btn-xs btn-danger" data-del-rec="${escapeHtml(r.id)}">🗑️</button>
          </div>
        </div>
        <p style="margin:0 0 6px;font-size:0.9rem;"><strong>רכיבים:</strong> ${escapeHtml(r.ingredients)}</p>
        <p style="margin:0;font-size:0.88rem;color:var(--text-muted);"><strong>הכנה:</strong> ${escapeHtml(r.steps)}</p>
      </article>
    `).join("");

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
        <div class="edit-controls"><button type="button" class="btn btn-xs" data-edit-fg="${i}">✏️</button></div>
      </div>
      <p style="margin:0;font-size:0.89rem;color:var(--text-muted);">${escapeHtml(fg.items)}</p>
    </article>
  `).join("");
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
          <button type="button" class="btn btn-xs" data-edit-sup="${escapeHtml(s.id)}">✏️</button>
          <button type="button" class="btn btn-xs btn-danger" data-del-sup="${escapeHtml(s.id)}">🗑️</button>
        </div>
      </div>
      <p style="margin:0;font-size:0.89rem;color:var(--text-muted);">${escapeHtml(s.evidence)}</p>
    </article>
  `).join("");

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
            <button type="button" class="btn btn-xs" data-cl-edit-grp="${escapeHtml(grp.id)}">✏️</button>
            <button type="button" class="btn btn-xs btn-danger" data-cl-del-grp="${escapeHtml(grp.id)}">🗑️</button>
          </div>
        </div>
      </div>
      <div class="check-list">
        ${(grp.items || []).map((it) => `
          <div class="check-row ${it.done ? "is-done" : ""}">
            <input type="checkbox" data-cl-toggle="${escapeHtml(grp.id)}::${escapeHtml(it.id)}" ${it.done ? "checked" : ""}>
            <div class="check-text">${escapeHtml(it.text)}</div>
            <div class="edit-controls">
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
      moveToTrash("checklistItem", rem.text.slice(0, 48), rem, gid);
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
        <button type="button" class="btn btn-xs btn-danger" data-del-journal="${escapeHtml(e.id)}">✕</button>
      </div>
      ${e.gratitude ? `<div style="font-size:0.89rem;"><strong>🙏 תודה וטוב:</strong> ${escapeHtml(e.gratitude)}</div>` : ""}
      ${e.feelings ? `<div style="font-size:0.86rem;color:var(--text-muted);"><strong>💭 רגשות:</strong> ${escapeHtml(e.feelings)}</div>` : ""}
      ${e.tomorrow ? `<div style="font-size:0.86rem;color:var(--accent);"><strong>🗓️ מחר:</strong> ${escapeHtml(e.tomorrow)}</div>` : ""}
    </div>
  `).join("") : `<p style="font-size:0.86rem;color:var(--text-muted);text-align:center;">עדיין אין רשומות — התחל בקטן עם דבר אחד טוב היום 🌿</p>`;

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
      <button type="button" class="btn btn-xs btn-danger" data-del-pain="${escapeHtml(p.id)}">✕</button>
    </div>
  `).join("") : `<p style="font-size:0.86rem;color:var(--text-muted);text-align:center;">אין תיעוד כאבים — שימשיך ככה 💪</p>`;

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
          <p class="card-subtitle">ביקור אחרון: ${c.lastDate || "לא תועד"} • תור הבא: ${c.nextDate || "לא נקבע"}</p>
        </div>
        <div style="display:flex;gap:5px;">
          <button type="button" class="btn btn-xs btn-soft" data-edit-chk="${escapeHtml(c.id)}">✏️ עדכן</button>
          <div class="edit-controls">
            <button type="button" class="btn btn-xs btn-danger" data-del-chk="${escapeHtml(c.id)}">🗑️</button>
          </div>
        </div>
      </div>
      ${c.notes ? `<p style="margin:0;font-size:0.88rem;color:var(--text-muted);">${escapeHtml(c.notes)}</p>` : ""}
    </article>
  `).join("");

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
  openEditorModal({
    title: existing ? "✏️ עדכון ביקורת רפואית" : "➕ ביקורת רפואית חדשה",
    fields: [
      { name: "doctor", label: "רופא / בדיקה", value: existing?.doctor || "", required: true },
      { name: "frequency", label: "תדירות מומלצת", value: existing?.frequency || "פעם בשנה" },
      { name: "lastDate", label: "תאריך ביקור אחרון", type: "date", value: existing?.lastDate || "" },
      { name: "nextDate", label: "תאריך תור הבא", type: "date", value: existing?.nextDate || "" },
      { name: "notes", label: "מדדים / הערות", type: "textarea", rows: 2, value: existing?.notes || "" }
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
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;">${escapeHtml(h.text.slice(0, 140))}</div>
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
  const list = state.data.scientificAudit || [];
  $("auditModalBody").innerHTML = `
    <p style="margin-top:0;font-size:0.9rem;color:var(--text-muted);">
      כל המידע עבר סינון כפילויות, הסרת שעות קשיחות ובדיקה מול הנחיות מדעיות ובטיחותיות עדכניות (ADA, AAO, ACSM, ISSN, McGill ובטיחות חשמל/רכב):
    </p>
    ${list.map((a) => `
      <div class="audit-item">
        <h4>✓ ${escapeHtml(a.topic)}</h4>
        <div class="audit-before"><strong>במקור:</strong> ${escapeHtml(a.before)}</div>
        <div class="audit-after"><strong>תוקן ושודרג:</strong> ${escapeHtml(a.after)}</div>
      </div>
    `).join("")}
  `;
}

function compressImage(file, maxW = 1100) {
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
        resolve(canvas.toDataURL("image/jpeg", 0.78));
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
  a.download = `MH-Life-OS-Backup-${todayIso()}.json`;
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

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `MH-Life-OS-Guide-${todayIso()}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("📄 קובץ טקסט קריא ירד למכשיר");
}

// =========================================================================
// Multi-User Google Auth + Admin Global & User Management (Firebase)
// =========================================================================
async function initFirebaseCloud() {
  const cfg = getActiveFirebaseConfig();
  $("firebaseCfgTextarea").value = cfg ? JSON.stringify(cfg, null, 2) : "";
  if (!cfg) { updateAuthAndScopeUi(); return; }

  try {
    const [appMod, authMod, fsMod] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js")
    ]);
    state.fb.mod = { appMod, authMod, fsMod };
    state.fb.app = appMod.initializeApp(cfg);
    state.fb.auth = authMod.getAuth(state.fb.app);
    state.fb.db = fsMod.getFirestore(state.fb.app);

    // 1. האזנה לתבנית הכללית הציבורית (מה שהאדמין פרסם לכולם)
    const globalRef = fsMod.doc(state.fb.db, "lifeOsGlobal", "template");
    state.fb.unsubGlobal = fsMod.onSnapshot(globalRef, (snap) => {
      if (snap.exists()) {
        state.globalTemplate = mergeWithDefaults(snap.data());
        if (state.editScope.type === "guest" || (state.editScope.type === "global" && !snap.metadata.hasPendingWrites)) {
          state.data = deepClone(state.globalTemplate);
          renderAll();
        }
      }
    }, () => {});

    // 2. מעקב אחרי משתמש Google מחובר
    authMod.onAuthStateChanged(state.fb.auth, async (user) => {
      state.fb.user = user;
      state.isAdmin = Boolean(user && isAdminEmail(user.email));
      if (state.fb.unsubDoc) { state.fb.unsubDoc(); state.fb.unsubDoc = null; }

      if (user) {
        closeModal("authRequiredModal");
        await switchEditScope({ type: "personal", uid: user.uid, label: user.displayName || user.email });
        if (state.pendingPostLoginEdit) {
          state.pendingPostLoginEdit = false;
          setEditMode(true);
        }
      } else {
        setEditMode(false);
        state.editScope = { type: "guest", uid: null, label: "תצוגת אורח" };
        state.data = deepClone(state.globalTemplate);
        renderAll();
      }
      updateAuthAndScopeUi();
    });
  } catch (err) {
    console.warn("Firebase init skipped:", err);
  }
}

async function switchEditScope(nextScope) {
  if (!state.fb.db || !state.fb.mod || !state.fb.user) return;
  const { doc, onSnapshot, setDoc } = state.fb.mod.fsMod;
  if (state.fb.unsubDoc) { state.fb.unsubDoc(); state.fb.unsubDoc = null; }

  state.editScope = nextScope;
  updateAuthAndScopeUi();

  const isGlobal = nextScope.type === "global";
  const targetRef = isGlobal
    ? doc(state.fb.db, "lifeOsGlobal", "template")
    : doc(state.fb.db, "lifeOsUsers", nextScope.uid);

  state.fb.unsubDoc = onSnapshot(targetRef, async (snap) => {
    if (snap.exists()) {
      if (!snap.metadata.hasPendingWrites) {
        const raw = snap.data();
        const remoteData = raw.data ? raw.data : raw;
        state.data = mergeWithDefaults(remoteData);
        try { localStorage.setItem(getCurrentStorageKey(), JSON.stringify(state.data)); } catch (_) {}
        renderAll();
      }
    } else {
      // אתחול אוטומטי למשתמש חדש מתוך התבנית הכללית של האתר
      state.data = deepClone(state.globalTemplate);
      state.data.updatedAt = new Date().toISOString();
      renderAll();
      try {
        if (isGlobal) {
          await setDoc(targetRef, deepClone(state.data));
        } else {
          await setDoc(targetRef, {
            ownerUid: nextScope.uid,
            ownerEmail: state.fb.user.uid === nextScope.uid ? (state.fb.user.email || "") : (nextScope.email || ""),
            ownerName: state.fb.user.uid === nextScope.uid ? (state.fb.user.displayName || "") : (nextScope.label || ""),
            ownerPhoto: state.fb.user.uid === nextScope.uid ? (state.fb.user.photoURL || "") : "",
            updatedAt: state.data.updatedAt,
            data: deepClone(state.data)
          });
        }
      } catch (err) {
        if (err?.code === "permission-denied") {
          showToast("⚠️ נדרש לעדכן את חוקי firestore.rules ב-Firebase Console (הקובץ מצורף בחבילה).", true);
        }
      }
    }
  }, (err) => {
    if (err?.code === "permission-denied") {
      showToast("⚠️ אין הרשאה ב-Firestore — העתק את קובץ firestore.rules החדש ל-Firebase Console.", true);
    }
  });
}

function scheduleCloudSave() {
  if (!state.fb.user || !state.fb.db || !state.fb.mod) return;
  clearTimeout(state.cloudSaveTimer);
  state.cloudSaveTimer = setTimeout(() => pushToCloudNow(false), 700);
}

async function pushToCloudNow(showMsg = false) {
  if (!state.fb.user || !state.fb.db || !state.fb.mod) return;
  if (state.editScope.type === "guest") return;
  const { doc, setDoc } = state.fb.mod.fsMod;
  try {
    if (state.editScope.type === "global") {
      if (!state.isAdmin) return;
      await setDoc(doc(state.fb.db, "lifeOsGlobal", "template"), deepClone(state.data));
      state.globalTemplate = deepClone(state.data);
    } else {
      const targetUid = state.editScope.uid || state.fb.user.uid;
      const payload = {
        ownerUid: targetUid,
        updatedAt: state.data.updatedAt || new Date().toISOString(),
        data: deepClone(state.data)
      };
      if (targetUid === state.fb.user.uid) {
        payload.ownerEmail = state.fb.user.email || "";
        payload.ownerName = state.fb.user.displayName || "";
        payload.ownerPhoto = state.fb.user.photoURL || "";
      }
      await setDoc(doc(state.fb.db, "lifeOsUsers", targetUid), payload, { merge: true });
    }
    if (showMsg) showToast("☁️ כל השינויים נשמרו בענן ✓");
  } catch (err) {
    if (err?.code === "permission-denied") {
      showToast("⚠️ שמירה נחסמה ב-Firestore Rules — העתק את firestore.rules החדש ל-Firebase Console.", true);
    } else if (showMsg) {
      showToast("❌ סנכרון לענן נכשל: " + err.message, true);
    }
  }
}

async function openAdminUsersModal() {
  if (!state.isAdmin || !state.fb.db || !state.fb.mod) return;
  openModal("adminUsersModal");
  const listEl = $("adminUsersList");
  listEl.innerHTML = `<p style="text-align:center;color:var(--text-muted);">טוען משתמשים מהענן...</p>`;
  try {
    const { collection, getDocs } = state.fb.mod.fsMod;
    const snap = await getDocs(collection(state.fb.db, "lifeOsUsers"));
    const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }))
      .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));

    if (!users.length) {
      listEl.innerHTML = `<p style="text-align:center;color:var(--text-muted);">עדיין אין משתמשים נוספים שהתחברו לאתר.</p>`;
      return;
    }

    listEl.innerHTML = users.map((u) => {
      const isMe = u.uid === state.fb.user?.uid;
      const isActive = state.editScope.type === "other" && state.editScope.uid === u.uid;
      return `
        <div class="admin-user-row">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            ${u.ownerPhoto ? `<img src="${escapeHtml(u.ownerPhoto)}" alt="" style="width:34px;height:34px;border-radius:50%;">` : `<span style="font-size:1.3rem;">👤</span>`}
            <div style="min-width:0;">
              <div style="font-weight:800;font-size:0.9rem;">${escapeHtml(u.ownerName || u.ownerEmail || u.uid)} ${isMe ? "(אני)" : ""}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);direction:ltr;text-align:right;">${escapeHtml(u.ownerEmail || u.uid)}</div>
            </div>
          </div>
          <button type="button" class="btn btn-xs ${isActive ? "btn-warm" : "btn-primary"}" data-pick-user="${escapeHtml(u.uid)}" data-pick-name="${escapeHtml(u.ownerName || u.ownerEmail || "משתמש")}" data-pick-email="${escapeHtml(u.ownerEmail || "")}">
            ${isActive ? "עורך כעת" : "✏️ פתח וערוך"}
          </button>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-pick-user]").forEach((btn) => {
      btn.onclick = async () => {
        const targetUid = btn.dataset.pickUser;
        const isSelf = targetUid === state.fb.user?.uid;
        await switchEditScope({
          type: isSelf ? "personal" : "other",
          uid: targetUid,
          email: btn.dataset.pickEmail,
          label: btn.dataset.pickName
        });
        setEditMode(true);
        closeModal("adminUsersModal");
        showToast(isSelf ? "👤 חזרת למרחב האישי שלך" : `👑 עורך כעת עבור: ${btn.dataset.pickName}`);
      };
    });
  } catch (err) {
    listEl.innerHTML = `<p style="color:var(--danger);font-size:0.86rem;">שגיאה בטעינת משתמשים: ${escapeHtml(err.message)}. ודא שפרסמת את קובץ firestore.rules המעודכן.</p>`;
  }
}

function updateAuthAndScopeUi() {
  const user = state.fb.user;
  const dot = $("syncDot");
  const lbl = $("syncLabel");
  const avatar = $("headerUserAvatar");
  const accLbl = $("headerAccountLabel");

  // Admin Bar
  $("adminScopeBar").hidden = !state.isAdmin;
  if (state.isAdmin) {
    $("scopePersonalBtn").classList.toggle("active", state.editScope.type === "personal");
    $("scopeGlobalBtn").classList.toggle("warn-active", state.editScope.type === "global");
    $("scopeOtherUsersBtn").classList.toggle("warn-active", state.editScope.type === "other");
    $("adminActiveScopeHint").textContent =
      state.editScope.type === "global" ? "🌐 עורך כעת: האתר הכללי שרואים כולם!"
      : state.editScope.type === "other" ? `👥 עורך כעת עבור: ${state.editScope.label}`
      : "👤 עורך כעת: המרחב האישי שלך";
  }

  // Live Edit Banner Text
  if (state.editScope.type === "global") {
    $("liveEditBannerText").innerHTML = `<strong>🌐 עריכת האתר הכללי לכולם (אדמין)</strong> — כל שינוי כאן מעדכן את ברירת המחדל הציבורית לכל המבקרים והמשתמשים החדשים.`;
  } else if (state.editScope.type === "other") {
    $("liveEditBannerText").innerHTML = `<strong>👥 עריכת אדמין עבור ${escapeHtml(state.editScope.label)}</strong> — השינויים נשמרים ישירות במרחב של משתמש זה.`;
  } else {
    $("liveEditBannerText").innerHTML = `<strong>✏️ מצב עריכה חי פעיל</strong> — כל שינוי נשמר אוטומטית בחשבון ה-Google האישי שלך בענן.`;
  }

  if (user) {
    dot.className = "sync-dot cloud";
    lbl.textContent = state.editScope.type === "global" ? "🌐 אתר כללי" : state.editScope.type === "other" ? `👥 ${state.editScope.label}` : "מסונכרן ✓";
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
}

async function triggerGoogleLogin() {
  if (!state.fb.auth || !state.fb.mod) {
    showToast("⚠️ שירות ההתחברות אינו זמין כרגע — בדוק חיבור לאינטרנט.", true);
    return;
  }
  try {
    const provider = new state.fb.mod.authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await state.fb.mod.authMod.signInWithPopup(state.fb.auth, provider);
    showToast("✅ התחברת בהצלחה עם Google!");
  } catch (err) {
    if (err.code !== "auth/popup-closed-by-user") {
      showToast("❌ שגיאת התחברות: " + err.message, true);
    }
  }
}

// =========================================================================
// Navigation, Theme, Edit Mode & Boot
// =========================================================================
function goToHomeMain() {
  closeAllModals();
  if ($("globalSearchInput").value) {
    $("globalSearchInput").value = "";
    runGlobalSearch("");
  }
  switchTab("today");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchTab(tab) {
  state.activeTab = tab;
  state.ui.lastTab = tab;
  saveUi();
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  $(`view-${tab}`)?.classList.add("active");
  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
  refreshAllHorizontalScrollers();
  setTimeout(updateScrollDockFn, 120);
}

function setEditMode(enabled) {
  if (enabled && !canEditNow()) {
    state.pendingPostLoginEdit = true;
    openModal("authRequiredModal");
    return;
  }
  state.editMode = Boolean(enabled);
  document.body.classList.toggle("edit-mode", state.editMode);
  $("liveEditBanner").hidden = !state.editMode;
  [$("toggleEditModeBtn"), $("mToggleEditBtn")].forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle("btn-edit-active", state.editMode);
    btn.textContent = state.editMode ? "✅ סיום עריכה" : "✏️ עריכה חיה";
  });
}

function applyTheme(isLight) {
  document.body.classList.toggle("light-mode", isLight);
  $("themeToggleBtn").textContent = isLight ? "🌙" : "☀️";
  localStorage.setItem(STORAGE_THEME_KEY, isLight ? "light" : "dark");
}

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
  setTimeout(updateScrollDockFn, 120);
}

function bindEvents() {
  // Logo click -> Main Home Page (click + keyboard)
  const brandBtn = $("brandHomeBtn");
  brandBtn.onclick = goToHomeMain;
  brandBtn.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goToHomeMain(); } };

  // Tabs (desktop + mobile bottom nav)
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  // Theme
  const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
  applyTheme(savedTheme === "light");
  $("themeToggleBtn").onclick = () => applyTheme(!document.body.classList.contains("light-mode"));

  // Account & Admin Scope controls
  $("headerAccountBtn").onclick = () => {
    if (state.fb.user) { updateAuthAndScopeUi(); openModal("cloudModal"); }
    else openModal("authRequiredModal");
  };
  $("modalGoogleLoginBtn").onclick = triggerGoogleLogin;
  $("cloudLoginBtn").onclick = triggerGoogleLogin;

  $("scopePersonalBtn").onclick = () => state.fb.user && switchEditScope({ type: "personal", uid: state.fb.user.uid, label: state.fb.user.displayName || state.fb.user.email });
  $("scopeGlobalBtn").onclick = () => state.isAdmin && switchEditScope({ type: "global", uid: null, label: "האתר הכללי" });
  $("scopeOtherUsersBtn").onclick = openAdminUsersModal;
  $("refreshAdminUsersBtn").onclick = openAdminUsersModal;

  // Edit mode (desktop + mobile)
  $("toggleEditModeBtn").onclick = () => setEditMode(!state.editMode);
  $("mToggleEditBtn").onclick = () => setEditMode(!state.editMode);
  $("exitEditModeBtn").onclick = () => setEditMode(false);

  $("editSiteMetaBtn").onclick = () => {
    const m = state.data.meta;
    openEditorModal({
      title: "⚙️ עריכת פרטי האתר והקישורים",
      fields: [
        { name: "brandName", label: "שם האתר", value: m.brandName, required: true },
        { name: "subtitle", label: "תת-כותרת", value: m.subtitle },
        { name: "motto", label: "מוטו אישי מרגיע", type: "textarea", rows: 2, value: m.motto },
        { name: "waterGoalCups", label: "יעד כוסות מים ביום (250 מ״ל לכוס)", type: "number", value: m.waterGoalCups || 10 },
        { name: "driveExercisesUrl", label: "קישור לתיקיית התרגילים בדרייב", dir: "ltr", value: m.driveExercisesUrl || "" },
        { name: "driveMotivationUrl", label: "קישור לתיקיית המוטיבציה בדרייב", dir: "ltr", value: m.driveMotivationUrl || "" }
      ],
      onSave: (v) => {
        Object.assign(m, {
          brandName: v.brandName.trim(),
          subtitle: v.subtitle.trim(),
          motto: v.motto.trim(),
          waterGoalCups: Math.max(4, Math.min(20, Number(v.waterGoalCups || 10))),
          driveExercisesUrl: v.driveExercisesUrl.trim(),
          driveMotivationUrl: v.driveMotivationUrl.trim()
        });
        saveData("✅ פרטי האתר עודכנו"); renderAll();
      }
    });
  };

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
      const dataUrl = await compressImage(file);
      state.data.meta.banners[state.pendingBannerKey] = dataUrl;
      saveData("🖼️ התמונה עודכנה ונשמרה");
      renderMetaAndBanners();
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
    saveUi(); renderWaterWidget();
  };
  $("resetWaterBtn").onclick = () => { state.ui.waterCups = 0; saveUi(); renderWaterWidget(); };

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

  // Nutrition calc
  $("calcWeightInput").addEventListener("input", () => { updateNutritionCalc(); saveData("", { allowGuestLocal: true }); });
  $("calcActivitySelect").addEventListener("change", () => { updateNutritionCalc(); saveData("", { allowGuestLocal: true }); });

  // Journal & Pain
  $("journalForm").onsubmit = (e) => {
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

  document.querySelectorAll("[data-close-modal]").forEach((b) => { b.onclick = () => closeModal(b.dataset.closeModal); });
  document.querySelectorAll(".modal-backdrop").forEach((m) => { m.onclick = (e) => { if (e.target === m) closeModal(m.id); }; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllModals(); });

  // Backup / Import / Sync Global Updates / Reset
  $("exportJsonBtn").onclick = exportJson;
  $("exportTxtBtn").onclick = exportTxt;
  $("importJsonInput").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!canEditNow()) { e.target.value = ""; openModal("authRequiredModal"); return; }
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed.dailyPhases || !parsed.guides) throw new Error("קובץ לא תואם ל-MH Life OS");
      state.data = mergeWithDefaults(parsed);
      saveData("✅ הגיבוי שוחזר בהצלחה!"); renderAll(); closeModal("cloudModal");
    } catch (err) { showToast("❌ שגיאה בייבוא: " + err.message, true); }
    finally { e.target.value = ""; }
  };

  $("cloudPullGlobalUpdatesBtn").onclick = () => requireAuthForEdit(() => {
    const tmpl = state.globalTemplate;
    let added = 0;
    (tmpl.workouts || []).forEach((w) => {
      if (!state.data.workouts.some((x) => x.id === w.id)) { state.data.workouts.unshift(deepClone(w)); added++; }
    });
    (tmpl.guides || []).forEach((g) => {
      if (!state.data.guides.some((x) => x.id === g.id)) { state.data.guides.push(deepClone(g)); added++; }
    });
    saveData(added ? `✅ נוספו ${added} תכנים חדשים מהאתר הראשי!` : "✓ המרחב שלך כבר מעודכן עם כל התכנים החדשים");
    renderAll();
  });

  $("resetDefaultsBtn").onclick = () => requireAuthForEdit(() => {
    if (!confirm("לאפס את המרחב הנוכחי לברירת המחדל הנקייה?")) return;
    state.data = deepClone(state.globalTemplate);
    saveData("↩️ אופס לברירת המחדל"); renderAll(); closeModal("cloudModal");
  });

  $("saveFirebaseCfgBtn").onclick = () => {
    const raw = $("firebaseCfgTextarea").value.trim();
    if (!raw) { localStorage.removeItem("mh_life_firebase_cfg_v1"); showToast("הגדרות Firebase נוקו — רענן"); return; }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed.apiKey || !parsed.projectId) throw new Error("חסר apiKey או projectId");
      localStorage.setItem("mh_life_firebase_cfg_v1", JSON.stringify(parsed));
      showToast("✅ הגדרות Firebase נשמרו — מתחבר...");
      setTimeout(() => location.reload(), 600);
    } catch (err) { showToast("❌ JSON לא תקין: " + err.message, true); }
  };

  $("cloudSyncNowBtn").onclick = () => pushToCloudNow(true);
  $("cloudLogoutBtn").onclick = async () => {
    if (state.fb.auth && state.fb.mod) {
      await state.fb.mod.authMod.signOut(state.fb.auth);
      showToast("התנתקת מהחשבון");
    }
  };

  // Horizontal Scrollers + Smart Scroll Up/Down Dock
  initHorizontalScrollers();
  initSmartScrollDock();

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

function boot() {
  bindEvents();
  renderAll();
  updateTimerDisplay();
  switchTab(state.ui.lastTab || "today");
  initFirebaseCloud();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
else boot();
