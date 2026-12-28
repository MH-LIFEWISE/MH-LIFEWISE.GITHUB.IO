// MH-LIFEWISE v5.4 — WellDone Digital Sanctuary Hub
// משלב את כל 43 המסכים, 16 המודלים התלת-ממדיים, הטיימרים, משחק המוח, יומן ההוקרה, שינה, מפת כאב וציון יומי

import {
  WELLDONE_CATEGORIES,
  WELLDONE_MODELS,
  PAIN_ZONES,
  ORAL_HYGIENE_CHECKLIST,
  PREVENTIVE_CHECKUPS,
  MEAL_IDEAS,
  READING_RECOMMENDATIONS,
  COGNITIVE_WORDS_HE,
  COGNITIVE_WORDS_EN
} from "./welldone-data.js";
import { LifeWise3DViewer } from "./models-3d.js";

const STORE_KEY = "mh_lifewise_welldone_v1";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function defaultStore() {
  return {
    lang: "he",
    completedModels: {},
    oralChecks: {},
    checkupsDone: {},
    mealOrder: { veg: false, prot: false, carb: false },
    gratitude: { date: todayKey(), items: ["", "", ""], goals: ["", "", ""] },
    sleepHours: { "א׳": 7.2, "ב׳": 6.8, "ג׳": 7.5, "ד׳": 7.4, "ה׳": 7.8, "ו׳": 8.0, "ש׳": 7.6 },
    breathCyclesToday: 0,
    breathDate: todayKey(),
    cognitiveXp: 0,
    cognitiveStreak: 0,
    painHistoryLocal: [],
    lastSelectedModel: "cat_cow",
    aerobicLogs: [],
    breathChime: true
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw);
    const base = defaultStore();
    const merged = { ...base, ...parsed };
    if (merged.breathDate !== todayKey()) {
      merged.breathDate = todayKey();
      merged.breathCyclesToday = 0;
    }
    if (merged.gratitude?.date !== todayKey()) {
      merged.gratitude = { date: todayKey(), items: ["", "", ""], goals: ["", "", ""] };
      merged.mealOrder = { veg: false, prot: false, carb: false };
    }
    return merged;
  } catch {
    return defaultStore();
  }
}

function saveStore(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* ignore quota */ }
}

function fmtSec(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function shuffleStr(str) {
  const arr = [...str];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const out = arr.join("");
  return out === str && arr.length > 1 ? arr.reverse().join("") : out;
}

export function initWelldoneHub(container, hooks = {}) {
  if (!container) return null;

  const store = loadStore();
  let activeSub = "models"; // models | breath | pain | oral | mind | night
  let activeCategory = "all";
  let activeModelId = store.lastSelectedModel || "cat_cow";
  let activeHotspotIdx = 0;
  let viewer = null;

  // Model timer
  let modelTimerSec = 180;
  let modelTimerId = null;

  // Breathing pacer
  let breathMode = "9-4-6"; // 9-4-6 | 4-4-6 | 4-4-4-4
  let breathRunning = false;
  let breathTickId = null;
  let breathElapsed = 0;
  let screenOffSec = 1800;
  let screenOffTimerId = null;

  function playBreathChime(freq = 396) {
    if (!store.breathChime) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.62);
    } catch { /* audio blocked */ }
  }

  // Pain map form
  let selectedPainZone = "lower_back";
  let selectedPainLevel = 5;

  // Cognitive game
  let wordIndex = 0;
  let wordScrambled = "";
  let wordHintShown = false;
  let wordFeedback = "";

  const isHe = () => store.lang !== "en";
  const t = (he, en) => (isHe() ? he : en);

  function getWaterCount() {
    try { return typeof hooks.getWater === "function" ? Number(hooks.getWater()) || 0 : 0; }
    catch { return 0; }
  }

  function getWaterGoal() {
    try { return typeof hooks.getWaterGoal === "function" ? Math.max(1, Number(hooks.getWaterGoal()) || 10) : 10; }
    catch { return 10; }
  }

  function computeWellnessScore() {
    const today = todayKey();
    const doneModels = Object.keys(store.completedModels).filter((k) => store.completedModels[k] === today).length;
    const modelPct = Math.min(100, Math.round((doneModels / 3) * 100));

    const oralDone = ORAL_HYGIENE_CHECKLIST.filter((o) => store.oralChecks[o.id] === today).length;
    const waterPct = Math.min(100, Math.round((getWaterCount() / getWaterGoal()) * 100));
    const healthPct = Math.round(oralDone / ORAL_HYGIENE_CHECKLIST.length * 60 + waterPct * 0.4);

    const gratFilled = (store.gratitude?.items || []).filter((x) => String(x || "").trim()).length;
    const goalFilled = (store.gratitude?.goals || []).filter((x) => String(x || "").trim()).length;
    const mindPct = Math.min(100, Math.round(
      (store.breathCyclesToday > 0 ? 40 : 0) +
      (gratFilled / 3) * 35 +
      (goalFilled > 0 ? 25 : 0)
    ));

    const mealScore = ["veg", "prot", "carb"].filter((k) => store.mealOrder?.[k]).length;
    const nutriPct = Math.min(100, Math.round((mealScore / 3) * 70 + waterPct * 0.3));

    const total = Math.round(modelPct * 0.28 + healthPct * 0.28 + nutriPct * 0.22 + mindPct * 0.22);
    return { total, modelPct, healthPct, nutriPct, mindPct, doneModels, oralDone, waterPct };
  }

  function getCurrentModel() {
    return WELLDONE_MODELS.find((m) => m.id === activeModelId) || WELLDONE_MODELS[0];
  }

  function stopModelTimer() {
    if (modelTimerId) { clearInterval(modelTimerId); modelTimerId = null; }
  }

  function stopBreath() {
    breathRunning = false;
    if (breathTickId) { clearInterval(breathTickId); breathTickId = null; }
  }

  function getBreathPattern() {
    const he = isHe();
    if (breathMode === "4-4-6") return [{ label: he ? "שאיפה" : "Inhale", sec: 4, scale: 1.24 }, { label: he ? "עצירה" : "Hold", sec: 4, scale: 1.24 }, { label: he ? "נשיפה" : "Exhale", sec: 6, scale: 0.86 }];
    if (breathMode === "4-4-4-4") return [{ label: he ? "שאיפה" : "Inhale", sec: 4, scale: 1.22 }, { label: he ? "עצירה" : "Hold", sec: 4, scale: 1.22 }, { label: he ? "נשיפה" : "Exhale", sec: 4, scale: 0.86 }, { label: he ? "ריק" : "Rest", sec: 4, scale: 0.86 }];
    return [{ label: he ? "שאיפה" : "Inhale", sec: 9, scale: 1.28 }, { label: he ? "עצירה" : "Hold", sec: 4, scale: 1.28 }, { label: he ? "נשיפה" : "Exhale", sec: 6, scale: 0.84 }];
  }

  function pickWord(reset = false) {
    const list = isHe() ? COGNITIVE_WORDS_HE : COGNITIVE_WORDS_EN;
    if (reset) wordIndex = Math.floor(Math.random() * list.length);
    else wordIndex = (wordIndex + 1) % list.length;
    wordScrambled = shuffleStr(list[wordIndex].word);
    wordHintShown = false;
    wordFeedback = "";
  }
  pickWord(true);

  function renderSleepChart() {
    const canvas = container.querySelector("#wdSleepCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width || 320));
    const h = 170;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const days = Object.keys(store.sleepHours);
    const vals = days.map((d) => Number(store.sleepHours[d]) || 0);
    const padX = 22, padY = 26, bw = (w - padX * 2) / days.length;

    // 7.5h target line
    const ty = h - padY - (7.5 / 10) * (h - padY * 2);
    ctx.strokeStyle = "rgba(242,201,128,0.4)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(padX, ty); ctx.lineTo(w - padX, ty); ctx.stroke();
    ctx.setLineDash([]);

    days.forEach((d, i) => {
      const v = vals[i];
      const bh = Math.min(1, v / 10) * (h - padY * 2);
      const x = padX + i * bw + bw * 0.22;
      const y = h - padY - bh;
      const grad = ctx.createLinearGradient(x, y, x, h - padY);
      grad.addColorStop(0, v >= 7 ? "#b0ceb7" : "#dfbe8f");
      grad.addColorStop(1, "rgba(134,163,142,0.28)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, bw * 0.56, Math.max(6, bh), [6, 6, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "#edf4f2";
      ctx.font = "700 10px Heebo, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(v.toFixed(1), x + bw * 0.28, y - 6);
      ctx.fillStyle = "#9eb6b2";
      ctx.fillText(d, x + bw * 0.28, h - 8);
    });
  }

  function renderScoreHtml() {
    const sc = computeWellnessScore();
    return `
      <div class="wd-score-card">
        <div class="wd-score-ring-wrap">
          <div class="wd-score-ring" style="--score:${sc.total}">
            <div class="wd-score-num">${sc.total}<small>/ 100</small></div>
          </div>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:8px;">
            ${sc.total >= 80 ? t("🏆 יום מצוין ומאוזן", "🏆 Great balanced day") : sc.total >= 45 ? t("🌿 התקדמות נהדרת", "🌿 Steady progress") : t("✨ בוא נתחיל בצעד קטן", "✨ Start with one small step")}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong style="font-size:1.05rem;">${t("ציון יומי משוקלל — Digital Sanctuary", "Daily Wellness Score")}</strong>
            <span class="wd-badge-3d">🌙 ${t("יעד שינה: 22:45 • חדר 20–22°C", "Target Bedtime: 22:45")}</span>
          </div>
          <div class="wd-score-bars">
            <div class="wd-metric-box">
              <div class="wd-metric-head"><span>${t("מודלים ותנועה", "3D Movement")}</span><span>${sc.modelPct}%</span></div>
              <div class="wd-bar-track"><div class="wd-bar-fill" style="width:${sc.modelPct}%"></div></div>
            </div>
            <div class="wd-metric-box">
              <div class="wd-metric-head"><span>${t("היגיינה ושתייה", "Oral & Hydration")}</span><span>${sc.healthPct}%</span></div>
              <div class="wd-bar-track"><div class="wd-bar-fill" style="width:${sc.healthPct}%"></div></div>
            </div>
            <div class="wd-metric-box">
              <div class="wd-metric-head"><span>${t("תזונה מאוזנת", "Nutrition")}</span><span>${sc.nutriPct}%</span></div>
              <div class="wd-bar-track"><div class="wd-bar-fill is-amber" style="width:${sc.nutriPct}%"></div></div>
            </div>
            <div class="wd-metric-box">
              <div class="wd-metric-head"><span>${t("נשימה והוקרה", "Mind & Calm")}</span><span>${sc.mindPct}%</span></div>
              <div class="wd-bar-track"><div class="wd-bar-fill is-amber" style="width:${sc.mindPct}%"></div></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderModelsSection() {
    const model = getCurrentModel();
    const loc = isHe() ? model.he : model.en;
    const today = todayKey();
    const isDone = store.completedModels[model.id] === today;
    const filtered = activeCategory === "all"
      ? WELLDONE_MODELS
      : WELLDONE_MODELS.filter((m) => m.category === activeCategory);
    const activeHs = loc.hotspots[activeHotspotIdx] || loc.hotspots[0];

    return `
      <div class="wd-stage-grid">
        <div class="wd-canvas-card">
          <div class="wd-canvas-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="wd-badge-3d">🧊 ${loc.badge}</span>
              <span style="font-size:0.78rem;color:var(--text-muted);">${model.sourceScreens}</span>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="wd-hud-btn" id="wdBtnDoneModel">${isDone ? t("✅ בוצע היום", "✅ Done Today") : t("☐ סמן כבוצע", "☐ Mark Done")}</button>
            </div>
          </div>
          <div class="wd-canvas-viewport">
            <canvas id="wd3dCanvas"></canvas>
            <div class="wd-canvas-hud">
              <div class="wd-hud-controls">
                <button type="button" class="wd-hud-btn is-active" id="wdBtnPlay">${t("⏸ השהה", "⏸ Pause")}</button>
                <button type="button" class="wd-hud-btn is-active" id="wdBtnAuto">${t("🔄 סיבוב", "🔄 Auto")}</button>
                <button type="button" class="wd-hud-btn" id="wdBtnWire">${t("🕸 שכבות", "🕸 Wire")}</button>
                <button type="button" class="wd-hud-btn is-active" id="wdBtnLabels">${t("🏷 תוויות", "🏷 Labels")}</button>
                <button type="button" class="wd-hud-btn" id="wdBtnZoomIn">+</button>
                <button type="button" class="wd-hud-btn" id="wdBtnZoomOut">−</button>
                <button type="button" class="wd-hud-btn" id="wdBtnReset">${t("↺ איפוס", "↺ Reset")}</button>
              </div>
              <span class="wd-hud-hint">${t("גרור לסיבוב • גלגל לזום", "Drag to rotate • Scroll to zoom")}</span>
            </div>
          </div>
          ${loc.hotspots?.length ? `
            <div class="wd-hotspot-row">
              ${loc.hotspots.map((hs, i) => `<button type="button" class="wd-hotspot-chip ${i === activeHotspotIdx ? "active" : ""}" data-hs-idx="${i}">📍 ${hs.label}</button>`).join("")}
            </div>
            <div class="wd-hotspot-tip">💡 <strong>${activeHs.label}:</strong> ${activeHs.tip}</div>
          ` : ""}
        </div>

        <div class="wd-info-panel">
          <div>
            <div style="font-size:0.78rem;color:var(--text-muted);">${model.icon} ${loc.durationLabel}</div>
            <h3>${loc.title}</h3>
            <p style="margin:6px 0 0;font-size:0.88rem;color:var(--text-muted);line-height:1.5;">${loc.subtitle}</p>
          </div>

          ${loc.durationSec > 0 ? `
            <div class="wd-timer-bar">
              <div>
                <div style="font-size:0.72rem;color:var(--text-muted);">${t("טיימר תרגול מובנה", "Built-in Practice Timer")}</div>
                <div class="wd-timer-clock" id="wdModelClock">${fmtSec(modelTimerSec)}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="wd-btn-primary" id="wdModelTimerToggle">${modelTimerId ? t("השהה", "Pause") : t("▶ התחל", "▶ Start")}</button>
                <button type="button" class="wd-btn-ghost" id="wdModelTimerReset">${t("איפוס", "Reset")}</button>
              </div>
            </div>
          ` : ""}

          <div class="wd-step-list">
            ${loc.steps.map((s, i) => `
              <div class="wd-step-item">
                <div class="wd-step-num">${i + 1}</div>
                <div>
                  <strong style="font-size:0.9rem;">${s.title}</strong>
                  <div style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;line-height:1.45;">${s.desc}</div>
                </div>
              </div>
            `).join("")}
          </div>

          <div class="wd-science-box">
            <strong>🔬 ${t("תובנה מדעית", "Scientific Insight")}:</strong> ${loc.science}
          </div>

          ${loc.safety?.length ? `
            <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.5;">
              <strong>🛡️ ${t("דגשי בטיחות", "Safety Notes")}:</strong>
              <ul style="margin:4px 0 0;padding-inline-start:18px;">
                ${loc.safety.map((s) => `<li>${s}</li>`).join("")}
              </ul>
            </div>
          ` : ""}
        </div>
      </div>

      <div class="wd-subnav" style="margin-top:4px;">
        ${WELLDONE_CATEGORIES.map((c) => `
          <button type="button" class="wd-subnav-btn ${activeCategory === c.id ? "active" : ""}" data-wd-cat="${c.id}">
            ${c.icon} ${isHe() ? c.he : c.en}
          </button>
        `).join("")}
      </div>

      <div class="wd-models-grid">
        ${filtered.map((m) => {
          const ml = isHe() ? m.he : m.en;
          const done = store.completedModels[m.id] === today;
          return `
            <button type="button" class="wd-model-card ${m.id === activeModelId ? "active" : ""}" data-wd-model="${m.id}">
              <div class="wd-model-card-top">
                <span>${m.icon}</span>
                ${done ? `<span class="wd-done-tag">✓ ${t("בוצע", "Done")}</span>` : `<span style="font-size:0.72rem;color:var(--text-muted);">${ml.badge}</span>`}
              </div>
              <div class="wd-model-card-title">${ml.title}</div>
              <div class="wd-model-card-sub">${ml.subtitle}</div>
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderBreathSection() {
    return `
      <div class="wd-tools-grid">
        <div class="wd-card">
          <h3>🫁 ${t("פרוטוקול נשימה חי (9-4-6 / 4-4-6 / קופסה)", "Live Breath Pacer")}</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${["9-4-6", "4-4-6", "4-4-4-4"].map((m) => `<button type="button" class="wd-subnav-btn ${breathMode === m ? "active" : ""}" data-breath-mode="${m}">${m}</button>`).join("")}
          </div>
          <div class="wd-breath-orb-wrap">
            <div class="wd-breath-orb" id="wdBreathOrb">
              <div class="wd-orb-sec" id="wdBreathSec">9</div>
              <div class="wd-orb-phase" id="wdBreathPhase">${t("מוכן", "Ready")}</div>
            </div>
            <div style="font-size:0.84rem;color:var(--text-muted);">
              ${t("מחזורים שהושלמו היום:", "Cycles completed today:")} <strong id="wdBreathCycles">${store.breathCyclesToday}</strong> · <label style="cursor:pointer;"><input type="checkbox" id="wdBreathChime" ${store.breathChime ? "checked" : ""}> ${t("צליל עדין", "Soft Chime")}</label>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="wd-btn-primary" id="wdBreathToggle">${breathRunning ? t("⏸ השהה", "⏸ Pause") : t("▶ התחל נשימה", "▶ Start Pacing")}</button>
              <button type="button" class="wd-btn-ghost" id="wdBreathReset">${t("איפוס", "Reset")}</button>
            </div>
          </div>
          <div class="wd-science-box">
            ${t("נשימה סרעפתית איטית עם נשיפה ממושכת מפעילה את המערכת הפארא-סימפתטית ומסייעת בהפחתת עוררות מתח.", "Slow diaphragmatic breathing with extended exhales supports parasympathetic calm.")}
          </div>
        </div>

        <div class="wd-card">
          <h3>🏃 ${t("תיעוד אימון אירובי (ריצה / שחייה / רכיבה)", "Aerobic Workout Log")}</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
            <select id="wdAeroType" class="wd-input">
              <option value="ריצה">${t("ריצה", "Run")}</option>
              <option value="שחייה">${t("שחייה", "Swim")}</option>
              <option value="רכיבה">${t("רכיבה", "Cycle")}</option>
              <option value="הליכה">${t("הליכה", "Walk")}</option>
            </select>
            <input type="number" id="wdAeroKm" class="wd-input" step="0.1" min="0" placeholder="${t("ק״מ", "km")}">
            <input type="number" id="wdAeroMin" class="wd-input" step="1" min="1" placeholder="${t("דק׳", "min")}">
          </div>
          <button type="button" class="wd-btn-primary" id="wdAeroSaveBtn">💾 ${t("שמור אימון", "Log Workout")}</button>
          ${(store.aerobicLogs || []).slice(0, 3).map((l) => `<div class="wd-check-row" style="justify-content:space-between;cursor:default;"><span>${l.type} • ${l.km} ${t("ק״מ", "km")} • ${l.min} ${t("דק׳", "min")}</span><small style="color:var(--text-muted);">${l.date}</small></div>`).join("")}
        </div>

        <div class="wd-card">
          <h3>⏱️ ${t("טיימרים מהירים מ-WellDone", "Quick WellDone Timers")}</h3>
          <p style="margin:0;font-size:0.84rem;color:var(--text-muted);">${t("בחרו תרגול כדי לפתוח ישירות את המודל התלת-ממדי והטיימר שלו:", "Jump directly to any routine's 3D model & timer:")}</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button type="button" class="wd-check-row" data-jump-model="sunlight_vitd"><span>☀️ ${t("אור שמש בוקר — 15:00 דק׳ (ויטמין D)", "Morning Sunlight — 15:00 min")}</span></button>
            <button type="button" class="wd-check-row" data-jump-model="bass_brushing"><span>🪥 ${t("צחצוח Bass ב-45° — 2:00 דק׳", "Bass 45° Brushing — 2:00 min")}</span></button>
            <button type="button" class="wd-check-row" data-jump-model="aerobic_stride"><span>🚶 ${t("הפסקת הליכה נגד יושבנות — 7:00 דק׳", "7-Min Walk Break")}</span></button>
            <button type="button" class="wd-check-row" data-jump-model="wall_sit"><span>🧱 ${t("ישיבה כנגד קיר (Wall Sit) — 1:00 דק׳", "Wall Sit — 1:00 min")}</span></button>
            <button type="button" class="wd-check-row" data-jump-model="eye_relief"><span>👁️ ${t("שחרור עיניים 20-20-20 — 2:00 דק׳", "20-20-20 Eye Reset — 2:00 min")}</span></button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPainSection() {
    const zoneObj = PAIN_ZONES.find((z) => z.id === selectedPainZone) || PAIN_ZONES[5];
    const recent = store.painHistoryLocal.slice(0, 5);
    return `
      <div class="wd-tools-grid">
        <div class="wd-card">
          <h3>🩺 ${t("מיפוי כאב ואי-נוחות 3D", "3D Pain Map Logger")}</h3>
          <div class="wd-canvas-viewport" style="min-height:280px;">
            <canvas id="wdPain3dCanvas"></canvas>
            <div class="wd-canvas-hud">
              <span class="wd-hud-hint">${t("לחץ על נקודה בגוף או בחר למטה • גרור לסיבוב", "Tap a zone on the body • Drag to rotate")}</span>
            </div>
          </div>
          <div class="wd-zone-grid">
            ${PAIN_ZONES.map((z) => `<button type="button" class="wd-zone-btn ${z.id === selectedPainZone ? "active" : ""}" data-pain-zone="${z.id}">${isHe() ? z.he : z.en}</button>`).join("")}
          </div>
        </div>

        <div class="wd-card">
          <h3>📝 ${t("תיעוד תחושה נוכחית:", "Log Sensation:")} <span style="color:#e27878;">${isHe() ? zoneObj.he : zoneObj.en}</span></h3>
          <div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px;">${t("עוצמה (1 = קל • 10 = חזק מאוד)", "Intensity (1–10)")}</div>
            <div class="wd-scale-row">
              ${[1,2,3,4,5,6,7,8,9,10].map((n) => `<button type="button" class="wd-scale-btn ${n === selectedPainLevel ? "active" : ""}" data-pain-lvl="${n}">${n}</button>`).join("")}
            </div>
          </div>
          <textarea id="wdPainNote" class="wd-input" rows="2" placeholder="${t("תיאור קצר (למשל: נוקשות בוקר, אחרי ישיבה)...", "Optional note...")}"></textarea>
          <button type="button" class="wd-btn-primary" id="wdSavePainBtn">💾 ${t("שמור ליומן הכאבים", "Save to Pain Log")}</button>

          <div class="wd-science-box">
            <strong>💡 ${t("המלצה לשיקום עדין:", "Suggested Gentle Reset:")}</strong>
            <div style="margin-top:4px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span>${isHe() ? zoneObj.rehabLabelHe : zoneObj.rehabLabelEn}</span>
              <button type="button" class="wd-btn-ghost" data-jump-model="${zoneObj.rehabModel}">🧊 ${t("פתח מודל 3D", "Open 3D")}</button>
            </div>
          </div>

          ${recent.length ? `
            <div style="display:flex;flex-direction:column;gap:6px;">
              <strong style="font-size:0.85rem;">${t("תיעודים אחרונים:", "Recent Logs:")}</strong>
              ${recent.map((r) => `<div class="wd-check-row" style="justify-content:space-between;cursor:default;"><span>${r.zoneLabel} — <strong>${r.level}/10</strong></span><span style="font-size:0.75rem;color:var(--text-muted);">${r.date}</span></div>`).join("")}
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  function renderOralSection() {
    const today = todayKey();
    const wCount = getWaterCount();
    const wGoal = getWaterGoal();
    return `
      <div class="wd-tools-grid">
        <div class="wd-card">
          <h3>🪥 ${t("צ'ק-ליסט היגיינת פה יומי (Bass + C + סילונית)", "Daily Oral Hygiene")}</h3>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${ORAL_HYGIENE_CHECKLIST.map((item) => {
              const checked = store.oralChecks[item.id] === today;
              return `
                <label class="wd-check-row ${checked ? "is-done" : ""}">
                  <input type="checkbox" data-oral-id="${item.id}" ${checked ? "checked" : ""}>
                  <span>${isHe() ? item.he : item.en}</span>
                </label>
              `;
            }).join("")}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="wd-btn-primary" data-jump-model="bass_brushing">🧊 ${t("מודל Bass 45°", "Bass 45° 3D")}</button>
            <button type="button" class="wd-btn-ghost" data-jump-model="floss_waterpik">🧵 ${t("חוט וסילונית 3D", "Floss & Jet 3D")}</button>
          </div>
        </div>

        <div class="wd-card">
          <h3>💧 ${t("הידרציה יומית", "Daily Hydration")}</h3>
          <div style="font-size:2rem;font-weight:900;color:#89b4d4;">${(wCount * 0.25).toFixed(2)} <small style="font-size:0.9rem;color:var(--text-muted);">/ ${(wGoal * 0.25).toFixed(1)} ${t("ליטר", "L")}</small></div>
          <div class="wd-bar-track"><div class="wd-bar-fill" style="width:${Math.min(100, Math.round(wCount / wGoal * 100))}%"></div></div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="wd-btn-primary" id="wdAddWaterBtn">+ ${t("הוסף כוס מים (250 מ״ל)", "Add Cup (250ml)")}</button>
          </div>
          <h3 style="margin-top:8px;">🥗 ${t("סדר אכילה נכון (פרוטוקול 50/25/25)", "Meal Sequencing Protocol")}</h3>
          ${[
            { k: "veg", he: "01. ירקות וסיבים תחילה (50%)", en: "01. Vegetables & Fiber First (50%)" },
            { k: "prot", he: "02. חלבון ושומן איכותי (25%)", en: "02. Protein & Healthy Fat (25%)" },
            { k: "carb", he: "03. פחמימה מורכבת בסוף (25%)", en: "03. Complex Carbs Last (25%)" }
          ].map((x) => `
            <label class="wd-check-row ${store.mealOrder[x.k] ? "is-done" : ""}">
              <input type="checkbox" data-meal-ord="${x.k}" ${store.mealOrder[x.k] ? "checked" : ""}>
              <span>${isHe() ? x.he : x.en}</span>
            </label>
          `).join("")}
        </div>

        <div class="wd-card">
          <h3>🛡️ ${t("בדיקות מניעה תקופתיות", "Preventive Checkups")}</h3>
          ${PREVENTIVE_CHECKUPS.map((c) => {
            const done = !!store.checkupsDone[c.id];
            return `
              <label class="wd-check-row ${done ? "is-done" : ""}">
                <input type="checkbox" data-checkup-id="${c.id}" ${done ? "checked" : ""}>
                <div>
                  <div><strong>${c.icon} ${isHe() ? c.he : c.en}</strong> <small style="color:var(--text-muted);">• ${c.interval}</small></div>
                  <div style="font-size:0.78rem;color:var(--text-muted);">${isHe() ? c.descHe : c.descEn}</div>
                </div>
              </label>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderMindSection() {
    const list = isHe() ? COGNITIVE_WORDS_HE : COGNITIVE_WORDS_EN;
    const target = list[wordIndex % list.length];
    return `
      <div class="wd-tools-grid">
        <div class="wd-card">
          <h3>🧩 ${t("אתגר המילים — אימון קוגניטיבי", "Word Scramble Challenge")}</h3>
          <div style="display:flex;gap:10px;font-size:0.84rem;color:var(--text-muted);">
            <span>⭐ XP: <strong style="color:#f2c980;">${store.cognitiveXp}</strong></span>
            <span>🔥 ${t("רצף:", "Streak:")} <strong>${store.cognitiveStreak}</strong></span>
          </div>
          <div class="wd-letters-row">
            ${[...wordScrambled].map((ch) => `<div class="wd-letter-tile">${ch}</div>`).join("")}
          </div>
          ${wordHintShown ? `<div class="wd-hotspot-tip">💡 ${target.hint}</div>` : ""}
          <div style="display:flex;gap:8px;">
            <input type="text" id="wdWordGuess" class="wd-input" placeholder="${t("הקלידו את המילה...", "Type your guess...")}">
            <button type="button" class="wd-btn-primary" id="wdWordSubmit">${t("בדוק", "Check")}</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="wd-btn-ghost" id="wdWordHint">💡 ${t("רמז", "Hint")}</button>
            <button type="button" class="wd-btn-ghost" id="wdWordNext">↻ ${t("מילה חדשה", "New Word")}</button>
            <button type="button" class="wd-btn-ghost" data-jump-model="brain_synapses">🧠 ${t("מודל מוח 3D", "3D Brain")}</button>
          </div>
          ${wordFeedback ? `<div style="font-size:0.86rem;font-weight:700;color:#b0ceb7;">${wordFeedback}</div>` : ""}
        </div>

        <div class="wd-card">
          <h3>🍽️ ${t("רעיונות לארוחות מאוזנות", "Balanced Meal Ideas")}</h3>
          ${MEAL_IDEAS.map((m) => `
            <div class="wd-step-item">
              <div class="wd-step-num">${m.icon}</div>
              <div>
                <strong>${isHe() ? m.he : m.en}</strong> <small style="color:#f2c980;">${m.kcal}</small>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">${m.noteHe}</div>
              </div>
            </div>
          `).join("")}
          <button type="button" class="wd-btn-ghost" data-jump-model="balanced_plate">🥗 ${t("פתח צלחת 50/25/25 ב-3D", "Open 3D Plate")}</button>
        </div>
      </div>
    `;
  }

  function renderNightSection() {
    const days = Object.keys(store.sleepHours);
    const avg = (Object.values(store.sleepHours).reduce((a, b) => a + Number(b || 0), 0) / days.length).toFixed(1);
    return `
      <div class="wd-tools-grid">
        <div class="wd-card">
          <h3>🌙 ${t("סיכום שינה שבועי", "Weekly Sleep Summary")} <small style="color:#b0ceb7;">(${t("ממוצע:", "Avg:")} ${avg} ${t("ש׳", "h")})</small></h3>
          <canvas id="wdSleepCanvas" class="wd-sleep-canvas"></canvas>
          <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">
            ${days.map((d) => `
              <div style="text-align:center;">
                <label style="font-size:0.7rem;color:var(--text-muted);display:block;">${d}</label>
                <input type="number" step="0.1" min="0" max="14" class="wd-input" style="padding:4px 2px;text-align:center;font-size:0.75rem;" data-sleep-day="${d}" value="${store.sleepHours[d]}">
              </div>
            `).join("")}
          </div>
          <div class="wd-timer-bar" style="margin-top:4px;">
            <div>
              <div style="font-size:0.72rem;color:var(--text-muted);">📵 ${t("טיימר כיבוי מסכים לשינה (30:00)", "Screen-Off Bedtime Timer")}</div>
              <div class="wd-timer-clock" id="wdScreenOffClock">${fmtSec(screenOffSec)}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="wd-btn-primary" id="wdScreenOffToggle">${screenOffTimerId ? t("השהה", "Pause") : t("▶ התחל", "▶ Start")}</button>
              <button type="button" class="wd-btn-ghost" id="wdScreenOffReset">${t("איפוס", "Reset")}</button>
            </div>
          </div>
          <div class="wd-science-box">
            ${t("מחזורי שינה נמשכים לרוב ~90 דקות. כיבוי מסכים 30–60 דקות לפני השינה וחדר קריר (20–22°C) תומכים באיכות השינה.", "Sleep cycles average ~90 min. Dimming screens 30–60 min pre-bed and a cool room support deeper rest.")}
          </div>
        </div>

        <div class="wd-card">
          <h3>🙏 ${t("יומן הוקרת תודה + 3 מטרות למחר", "Gratitude & Tomorrow's 3 Priorities")}</h3>
          <div style="font-size:0.8rem;color:var(--text-muted);">${t("3 דברים טובים שקרו היום:", "3 good things today:")}</div>
          ${[0, 1, 2].map((i) => `<input type="text" class="wd-input" data-grat-idx="${i}" value="${(store.gratitude.items[i] || "").replace(/"/g, "&quot;")}" placeholder="0${i + 1}...">`).join("")}
          <div style="font-size:0.8rem;color:var(--text-muted);margin-top:6px;">${t("3 המטרות המרכזיות למחר (פריקת עומס מנטלי / אפקט זייגרניק):", "Top 3 priorities for tomorrow:")}</div>
          ${[0, 1, 2].map((i) => `<input type="text" class="wd-input" data-goal-idx="${i}" value="${(store.gratitude.goals[i] || "").replace(/"/g, "&quot;")}" placeholder="0${i + 1}...">`).join("")}
          <button type="button" class="wd-btn-primary" id="wdSaveGratBtn">💾 ${t("שמור יומן ערב", "Save Evening Journal")}</button>

          <div style="margin-top:8px;">
            <strong style="font-size:0.86rem;">📚 ${t("המלצות קריאה לילית:", "Evening Reading:")}</strong>
            <ul style="margin:6px 0 0;padding-inline-start:18px;font-size:0.82rem;color:var(--text-muted);line-height:1.6;">
              ${READING_RECOMMENDATIONS.map((r) => `<li>${isHe() ? r.he : r.en}</li>`).join("")}
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  function destroyViewer() {
    if (viewer) { viewer.destroy(); viewer = null; }
  }

  function render() {
    destroyViewer();

    container.innerHTML = `
      <div class="wd-sanctuary" dir="${isHe() ? "rtl" : "ltr"}">
        <div class="wd-hero-bar">
          <div>
            <h2 class="wd-hero-title">🧘 ${t("מרחב WellDone — 3D & Digital Sanctuary", "WellDone — 3D & Digital Sanctuary")}</h2>
            <p class="wd-hero-sub">${t("כל 16 המודלים התלת-ממדיים, הנשימה, היגיינת הפה, מפת הכאב, אימון המוח והשינה במקום אחד — פועל 100% אופליין.", "All 16 interactive 3D models, breathwork, oral hygiene, pain map, brain games & sleep — 100% offline.")}</p>
          </div>
          <div class="wd-lang-pill" role="group" aria-label="Language">
            <button type="button" class="${isHe() ? "active" : ""}" data-wd-lang="he">עברית</button>
            <button type="button" class="${!isHe() ? "active" : ""}" data-wd-lang="en">EN</button>
          </div>
        </div>

        ${renderScoreHtml()}

        <div class="wd-subnav">
          <button type="button" class="wd-subnav-btn ${activeSub === "models" ? "active" : ""}" data-wd-sub="models">🧊 ${t("סטודיו 3D (16 מודלים)", "3D Studio (16)")}</button>
          <button type="button" class="wd-subnav-btn ${activeSub === "breath" ? "active" : ""}" data-wd-sub="breath">🫁 ${t("נשימה 9-4-6 וטיימרים", "Breath & Timers")}</button>
          <button type="button" class="wd-subnav-btn ${activeSub === "pain" ? "active" : ""}" data-wd-sub="pain">🩺 ${t("מפת כאב 3D", "3D Pain Map")}</button>
          <button type="button" class="wd-subnav-btn ${activeSub === "oral" ? "active" : ""}" data-wd-sub="oral">🪥 ${t("פה, שתייה ומניעה", "Oral, Water & Checks")}</button>
          <button type="button" class="wd-subnav-btn ${activeSub === "mind" ? "active" : ""}" data-wd-sub="mind">🧩 ${t("אתגר המילים ותזונה", "Brain & Plate")}</button>
          <button type="button" class="wd-subnav-btn ${activeSub === "night" ? "active" : ""}" data-wd-sub="night">🌙 ${t("שינה והוקרת תודה", "Sleep & Gratitude")}</button>
        </div>

        <div id="wdSubBody">
          ${activeSub === "models" ? renderModelsSection()
            : activeSub === "breath" ? renderBreathSection()
            : activeSub === "pain" ? renderPainSection()
            : activeSub === "oral" ? renderOralSection()
            : activeSub === "mind" ? renderMindSection()
            : renderNightSection()}
        </div>
      </div>
    `;

    bindEvents();

    if (activeSub === "models") {
      const c = container.querySelector("#wd3dCanvas");
      if (c) {
        viewer = new LifeWise3DViewer(c, { modelId: activeModelId, lang: store.lang });
      }
    } else if (activeSub === "pain") {
      const c = container.querySelector("#wdPain3dCanvas");
      if (c) {
        viewer = new LifeWise3DViewer(c, {
          modelId: "pain_map",
          lang: store.lang,
          activeZone: selectedPainZone,
          onZoneClick: (z) => { selectedPainZone = z; render(); }
        });
      }
    } else if (activeSub === "night") {
      setTimeout(renderSleepChart, 20);
    }
  }

  function bindEvents() {
    container.querySelectorAll("[data-wd-lang]").forEach((btn) => {
      btn.onclick = () => {
        store.lang = btn.dataset.wdLang;
        saveStore(store);
        pickWord(true);
        render();
      };
    });

    container.querySelectorAll("[data-wd-sub]").forEach((btn) => {
      btn.onclick = () => {
        stopModelTimer();
        activeSub = btn.dataset.wdSub;
        render();
      };
    });

    container.querySelectorAll("[data-wd-cat]").forEach((btn) => {
      btn.onclick = () => {
        activeCategory = btn.dataset.wdCat;
        render();
      };
    });

    container.querySelectorAll("[data-wd-model]").forEach((btn) => {
      btn.onclick = () => {
        stopModelTimer();
        activeModelId = btn.dataset.wdModel;
        store.lastSelectedModel = activeModelId;
        saveStore(store);
        activeHotspotIdx = 0;
        const ml = isHe() ? getCurrentModel().he : getCurrentModel().en;
        modelTimerSec = ml.durationSec || 60;
        render();
        container.querySelector(".wd-stage-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    });

    container.querySelectorAll("[data-jump-model]").forEach((btn) => {
      btn.onclick = () => {
        stopModelTimer();
        activeModelId = btn.dataset.jumpModel;
        store.lastSelectedModel = activeModelId;
        saveStore(store);
        activeSub = "models";
        activeCategory = "all";
        activeHotspotIdx = 0;
        const ml = isHe() ? getCurrentModel().he : getCurrentModel().en;
        modelTimerSec = ml.durationSec || 60;
        render();
      };
    });

    container.querySelectorAll("[data-hs-idx]").forEach((btn) => {
      btn.onclick = () => {
        activeHotspotIdx = Number(btn.dataset.hsIdx) || 0;
        render();
      };
    });

    // 3D HUD controls
    const btnPlay = container.querySelector("#wdBtnPlay");
    if (btnPlay) btnPlay.onclick = () => {
      if (!viewer) return;
      const p = viewer.togglePlay();
      btnPlay.textContent = p ? t("⏸ השהה", "⏸ Pause") : t("▶ נגן", "▶ Play");
      btnPlay.classList.toggle("is-active", p);
    };
    const btnAuto = container.querySelector("#wdBtnAuto");
    if (btnAuto) btnAuto.onclick = () => {
      if (!viewer) return;
      btnAuto.classList.toggle("is-active", viewer.toggleAutoRotate());
    };
    const btnWire = container.querySelector("#wdBtnWire");
    if (btnWire) btnWire.onclick = () => {
      if (!viewer) return;
      btnWire.classList.toggle("is-active", viewer.toggleWireframe());
    };
    const btnLabels = container.querySelector("#wdBtnLabels");
    if (btnLabels) btnLabels.onclick = () => {
      if (!viewer) return;
      btnLabels.classList.toggle("is-active", viewer.toggleLabels());
    };
    const btnZI = container.querySelector("#wdBtnZoomIn");
    if (btnZI) btnZI.onclick = () => viewer?.zoomBy(0.14);
    const btnZO = container.querySelector("#wdBtnZoomOut");
    if (btnZO) btnZO.onclick = () => viewer?.zoomBy(-0.14);
    const btnR = container.querySelector("#wdBtnReset");
    if (btnR) btnR.onclick = () => viewer?.resetCamera();

    const btnDoneModel = container.querySelector("#wdBtnDoneModel");
    if (btnDoneModel) btnDoneModel.onclick = () => {
      const today = todayKey();
      if (store.completedModels[activeModelId] === today) delete store.completedModels[activeModelId];
      else store.completedModels[activeModelId] = today;
      saveStore(store);
      hooks.onToast?.(t("התקדמות המודל עודכנה בציון היומי!", "Model progress saved!"));
      render();
    };

    const btnTimerToggle = container.querySelector("#wdModelTimerToggle");
    if (btnTimerToggle) btnTimerToggle.onclick = () => {
      if (modelTimerId) { stopModelTimer(); render(); return; }
      modelTimerId = setInterval(() => {
        modelTimerSec = Math.max(0, modelTimerSec - 1);
        const clk = container.querySelector("#wdModelClock");
        if (clk) clk.textContent = fmtSec(modelTimerSec);
        if (modelTimerSec === 0) {
          stopModelTimer();
          store.completedModels[activeModelId] = todayKey();
          saveStore(store);
          hooks.onToast?.(t("🎉 כל הכבוד! הטיימר הסתיים והתרגול סומן כבוצע.", "🎉 Timer complete!"));
          render();
        }
      }, 1000);
      btnTimerToggle.textContent = t("השהה", "Pause");
    };
    const btnTimerReset = container.querySelector("#wdModelTimerReset");
    if (btnTimerReset) btnTimerReset.onclick = () => {
      stopModelTimer();
      const ml = isHe() ? getCurrentModel().he : getCurrentModel().en;
      modelTimerSec = ml.durationSec || 60;
      const clk = container.querySelector("#wdModelClock");
      if (clk) clk.textContent = fmtSec(modelTimerSec);
      const tgl = container.querySelector("#wdModelTimerToggle");
      if (tgl) tgl.textContent = t("▶ התחל", "▶ Start");
    };

    // Breath pacer
    container.querySelectorAll("[data-breath-mode]").forEach((btn) => {
      btn.onclick = () => {
        stopBreath();
        breathMode = btn.dataset.breathMode;
        breathElapsed = 0;
        render();
      };
    });
    const bToggle = container.querySelector("#wdBreathToggle");
    if (bToggle) bToggle.onclick = () => {
      if (breathRunning) { stopBreath(); bToggle.textContent = t("▶ התחל נשימה", "▶ Start Pacing"); return; }
      breathRunning = true;
      bToggle.textContent = t("⏸ השהה", "⏸ Pause");
      const updateOrb = () => {
        const pat = getBreathPattern();
        const total = pat.reduce((s, p) => s + p.sec, 0);
        const pos = breathElapsed % total;
        let acc = 0, cur = pat[0];
        for (const p of pat) {
          if (pos < acc + p.sec) { cur = p; break; }
          acc += p.sec;
        }
        const rem = Math.ceil(acc + cur.sec - pos);
        const orb = container.querySelector("#wdBreathOrb");
        const secEl = container.querySelector("#wdBreathSec");
        const phEl = container.querySelector("#wdBreathPhase");
        if (orb) orb.style.transform = `scale(${cur.scale})`;
        if (secEl) secEl.textContent = String(rem);
        if (phEl) { if (phEl.textContent !== cur.label) playBreathChime(cur.scale > 1 ? 432 : 324); phEl.textContent = cur.label; }
      };
      updateOrb();
      breathTickId = setInterval(() => {
        breathElapsed += 1;
        const pat = getBreathPattern();
        const total = pat.reduce((s, p) => s + p.sec, 0);
        if (breathElapsed % total === 0) {
          store.breathCyclesToday += 1;
          saveStore(store);
          const cy = container.querySelector("#wdBreathCycles");
          if (cy) cy.textContent = String(store.breathCyclesToday);
        }
        updateOrb();
      }, 1000);
    };
    const bReset = container.querySelector("#wdBreathReset");
    if (bReset) bReset.onclick = () => { stopBreath(); breathElapsed = 0; render(); };

    // Pain map
    container.querySelectorAll("[data-pain-zone]").forEach((btn) => {
      btn.onclick = () => {
        selectedPainZone = btn.dataset.painZone;
        viewer?.setActiveZone(selectedPainZone);
        render();
      };
    });
    container.querySelectorAll("[data-pain-lvl]").forEach((btn) => {
      btn.onclick = () => {
        selectedPainLevel = Number(btn.dataset.painLvl) || 5;
        render();
      };
    });
    const savePainBtn = container.querySelector("#wdSavePainBtn");
    if (savePainBtn) savePainBtn.onclick = () => {
      const zoneObj = PAIN_ZONES.find((z) => z.id === selectedPainZone) || PAIN_ZONES[5];
      const note = (container.querySelector("#wdPainNote")?.value || "").trim();
      const entry = {
        zone: isHe() ? zoneObj.he : zoneObj.en,
        zoneLabel: isHe() ? zoneObj.he : zoneObj.en,
        level: selectedPainLevel,
        note,
        date: todayKey()
      };
      store.painHistoryLocal.unshift(entry);
      if (store.painHistoryLocal.length > 30) store.painHistoryLocal.pop();
      saveStore(store);
      hooks.onLogPain?.(entry);
      hooks.onToast?.(t("🩺 הכאב נשמר ביומן האישי!", "🩺 Saved to pain log!"));
      render();
    };

    // Oral, water, meal order, checkups
    container.querySelectorAll("[data-oral-id]").forEach((el) => {
      el.onchange = () => {
        if (el.checked) store.oralChecks[el.dataset.oralId] = todayKey();
        else delete store.oralChecks[el.dataset.oralId];
        saveStore(store);
        render();
      };
    });
    container.querySelectorAll("[data-meal-ord]").forEach((el) => {
      el.onchange = () => {
        store.mealOrder[el.dataset.mealOrd] = el.checked;
        saveStore(store);
        render();
      };
    });
    container.querySelectorAll("[data-checkup-id]").forEach((el) => {
      el.onchange = () => {
        store.checkupsDone[el.dataset.checkupId] = el.checked;
        saveStore(store);
        render();
      };
    });
    const waterBtn = container.querySelector("#wdAddWaterBtn");
    if (waterBtn) waterBtn.onclick = () => {
      hooks.onAddWater?.();
      setTimeout(render, 60);
    };

    // Cognitive game
    const wSubmit = container.querySelector("#wdWordSubmit");
    const wGuess = container.querySelector("#wdWordGuess");
    const checkWord = () => {
      const list = isHe() ? COGNITIVE_WORDS_HE : COGNITIVE_WORDS_EN;
      const target = list[wordIndex % list.length].word;
      const val = (wGuess?.value || "").trim().toUpperCase();
      if (!val) return;
      if (val === target.toUpperCase()) {
        store.cognitiveXp += wordHintShown ? 35 : 60;
        store.cognitiveStreak += 1;
        saveStore(store);
        wordFeedback = t(`✅ מדויק! המילה היא "${target}" (+${wordHintShown ? 35 : 60} XP)`, `✅ Correct! "${target}" (+${wordHintShown ? 35 : 60} XP)`);
        pickWord(false);
        render();
      } else {
        store.cognitiveStreak = 0;
        saveStore(store);
        wordFeedback = t("כמעט! נסו שוב או לחצו על רמז.", "Almost! Try again or tap Hint.");
        render();
      }
    };
    if (wSubmit) wSubmit.onclick = checkWord;
    if (wGuess) wGuess.onkeydown = (e) => { if (e.key === "Enter") checkWord(); };
    const wHint = container.querySelector("#wdWordHint");
    if (wHint) wHint.onclick = () => { wordHintShown = true; render(); };
    const wNext = container.querySelector("#wdWordNext");
    if (wNext) wNext.onclick = () => { pickWord(false); render(); };

    // Night & sleep
    container.querySelectorAll("[data-sleep-day]").forEach((inp) => {
      inp.onchange = () => {
        store.sleepHours[inp.dataset.sleepDay] = Math.max(0, Math.min(14, Number(inp.value) || 0));
        saveStore(store);
        renderSleepChart();
      };
    });
    const chimeEl = container.querySelector("#wdBreathChime");
    if (chimeEl) chimeEl.onchange = () => { store.breathChime = chimeEl.checked; saveStore(store); };

    const aeroBtn = container.querySelector("#wdAeroSaveBtn");
    if (aeroBtn) aeroBtn.onclick = () => {
      const type = container.querySelector("#wdAeroType")?.value || "ריצה";
      const km = Math.max(0, Number(container.querySelector("#wdAeroKm")?.value) || 0);
      const min = Math.max(1, Number(container.querySelector("#wdAeroMin")?.value) || 20);
      if (!Array.isArray(store.aerobicLogs)) store.aerobicLogs = [];
      store.aerobicLogs.unshift({ type, km: km.toFixed(1), min, date: todayKey() });
      if (store.aerobicLogs.length > 20) store.aerobicLogs.pop();
      saveStore(store);
      hooks.onToast?.(t("🏃 האימון האירובי נשמר!", "🏃 Workout logged!"));
      render();
    };

    const soToggle = container.querySelector("#wdScreenOffToggle");
    if (soToggle) soToggle.onclick = () => {
      if (screenOffTimerId) { clearInterval(screenOffTimerId); screenOffTimerId = null; soToggle.textContent = t("▶ התחל", "▶ Start"); return; }
      screenOffTimerId = setInterval(() => {
        screenOffSec = Math.max(0, screenOffSec - 1);
        const clk = container.querySelector("#wdScreenOffClock");
        if (clk) clk.textContent = fmtSec(screenOffSec);
        if (screenOffSec === 0) {
          clearInterval(screenOffTimerId); screenOffTimerId = null;
          playBreathChime(528);
          hooks.onToast?.(t("🌙 זמן לכיבוי מסכים וכניסה לשינה רגועה!", "🌙 Time for restful sleep!"));
        }
      }, 1000);
      soToggle.textContent = t("השהה", "Pause");
    };
    const soReset = container.querySelector("#wdScreenOffReset");
    if (soReset) soReset.onclick = () => {
      if (screenOffTimerId) { clearInterval(screenOffTimerId); screenOffTimerId = null; }
      screenOffSec = 1800;
      const clk = container.querySelector("#wdScreenOffClock");
      if (clk) clk.textContent = fmtSec(screenOffSec);
      const tgl = container.querySelector("#wdScreenOffToggle");
      if (tgl) tgl.textContent = t("▶ התחל", "▶ Start");
    };

    const saveGrat = container.querySelector("#wdSaveGratBtn");
    if (saveGrat) saveGrat.onclick = () => {
      container.querySelectorAll("[data-grat-idx]").forEach((el) => { store.gratitude.items[Number(el.dataset.gratIdx)] = el.value.trim(); });
      container.querySelectorAll("[data-goal-idx]").forEach((el) => { store.gratitude.goals[Number(el.dataset.goalIdx)] = el.value.trim(); });
      store.gratitude.date = todayKey();
      saveStore(store);
      hooks.onToast?.(t("🙏 יומן הוקרת התודה והמטרות נשמרו!", "🙏 Evening journal saved!"));
      render();
    };
  }

  render();

  return {
    refresh: render,
    jumpToModel(modelId) {
      stopModelTimer();
      activeModelId = modelId;
      store.lastSelectedModel = modelId;
      saveStore(store);
      activeSub = "models";
      render();
    },
    destroy() {
      stopModelTimer();
      stopBreath();
      if (screenOffTimerId) { clearInterval(screenOffTimerId); screenOffTimerId = null; }
      destroyViewer();
    }
  };
}
