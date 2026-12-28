/* =====================================================================
   MH-LIFEWISE — WellDone 3D & Evidence Lab (Studio 3D Edition)
   Photorealistic studio 3D anatomical renders with interactive 3D tilt,
   zoom, clickable anatomical hotspots, collapse-to-button toggle,
   evidence-based timers, breathing sync, inline videos & brain game.
   Zero external dependencies • Dark & Light ready • 100% offline
   ===================================================================== */
(function () {
  "use strict";

  const LAB_STORAGE_KEY = "mh_lifewise_lab3d_state_v2";

  function loadLabState() {
    try {
      const raw = localStorage.getItem(LAB_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveLabState(patch) {
    try {
      localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(Object.assign({}, loadLabState(), patch)));
    } catch {}
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const MODELS = [
    {
      id: "dental-bass",
      img: "./assets/3d/dental-bass.webp",
      category: "שיניים והיגיינה",
      icon: "🦷",
      title: "טכניקת Bass — צחצוח ב-45° והסרת ביופילם",
      subtitle: "הדמיית קשת שיניים תלת-ממדית, זווית סיבים אופטימלית וטיימר 2 דקות (4 רבעים)",
      badge: "מבוסס ADA",
      hotspots: [
        { x: 56, y: 36, title: "זווית 45° לקו החניכיים", desc: "הסיבים פונים בדיוק לחיבור בין השן לחניכיים להסרת רובד חיידקים (Biofilm) תת-חניכי." },
        { x: 75, y: 26, title: "לחץ עדין בלבד", desc: "מברשת רכה או חשמלית עם חיישן לחץ מונעת שחיקת אמייל ונסיגת חניכיים." },
        { x: 42, y: 74, title: "לסת תחתונה (4 רבעים)", desc: "30 שניות לכל רבע = 2 דקות מלאות, בוקר וערב." }
      ],
      steps: [
        "מקמו את סיבי המברשת בזווית 45° בדיוק בקו החיבור בין השן לחניכיים.",
        "בצעו תנועות רטט קצרות ועדינות (2–3 מ״מ) — ללא לחץ חזק ששוחק אמייל.",
        "חלקו את הפה ל-4 רבעים (30 שניות לכל רבע = 2 דקות סה״כ).",
        "השלימו בערב בחוט דנטלי / סילונית ומגרדת לשון להסרת ביופילם."
      ],
      science: "הביופילם הדנטלי הופך לאבנית תוך 24–72 שעות אם אינו מוסר מכנית. שיטת Modified Bass נמצאה במחקרים קליניים כיעילה ביותר להסרת פלאק תת-חניכי ומניעת דלקות חניכיים (Gingivitis). שטיפת מי מלח: ½ כפית בכוס מים פושרים בלבד להרגעה זמנית.",
      videos: [
        { url: "https://youtu.be/XMsBC9-vSDs", title: "הדרכת שגרת בוקר ויציבה" }
      ],
      extraType: "dental-timer"
    },
    {
      id: "cat-cow",
      img: "./assets/3d/cat-cow.webp",
      category: "יציבה וגב",
      icon: "🐈",
      title: "מתיחת חתול-פרה — אנטומיית עמוד השדרה",
      subtitle: "הדמיית חוליות צוואר, חזה ומותן במעבר בין קימור (Cat) לקיעור (Cow)",
      badge: "תנועתיות גב",
      hotspots: [
        { x: 45, y: 42, title: "אזור מותני (Lumbar)", desc: "מקור רוב הנוקשות מישיבה ממושכת — שחרור איטי בקצב הנשימה." },
        { x: 64, y: 29, title: "צוואר וחזה (Thoracic)", desc: "מבט רך מטה בנשיפה (Cat) וקדימה בעדינות בשאיפה (Cow)." },
        { x: 35, y: 74, title: "ברכיים מתחת לאגן", desc: "בסיס יציב של עמידת שש מונע עומס מיותר על הגב התחתון." }
      ],
      steps: [
        "עמידת שש: כפות ידיים בדיוק מתחת לכתפיים וברכיים מתחת למפרקי הירך.",
        "שאיפה (Cow): הורידו בטן ברכות לכיוון המזרן, הרימו חזה ומבט קדימה בעדינות.",
        "נשיפה (Cat): עגלו את הגב כלפי מעלה, אספו טבור פנימה והרפו צוואר.",
        "בצעו 8–12 חזרות איטיות בקצב הנשימה — ללא כאב חד."
      ],
      science: "תנועת כיפוף ופשיטה מבוקרת של עמוד השדרה מעודדת תנועת נוזל סינוביאלי בין החוליות והמפרקים הפצטריים, מפחיתה נוקשות בוקר ומאמץ ישיבתי ומסייעת להרפיית שרירי הגב התחתון והצוואר.",
      videos: [
        { url: "https://youtu.be/XMsBC9-vSDs", title: "מתיחת כתפיים, גב וצוואר" }
      ]
    },
    {
      id: "ergo-posture",
      img: "./assets/3d/ergo-posture.webp",
      category: "יציבה וגב",
      icon: "🪑",
      title: "יציבה וארגונומיה — ישיבה מול מסך",
      subtitle: "הדמיית יישור עמוד שדרה, זוויות 90° וגובה מסך אופטימלי במרחב העבודה",
      badge: "מבוסס ארגונומיה",
      hotspots: [
        { x: 38, y: 20, title: "אוזן בקו הכתף", desc: "כל הטיית ראש קדימה מכפילה את העומס המכני על חוליות הצוואר." },
        { x: 64, y: 28, title: "מסך בגובה העיניים", desc: "מרחק 50–70 ס״מ כשהשליש העליון של המסך בגובה המבט." },
        { x: 51, y: 74, title: "זווית ברכיים 90°", desc: "כפות רגליים שטוחות על הרצפה או הדום לתמיכה יציבה." }
      ],
      steps: [
        "כפות רגליים שטוחות על הרצפה/הדום, ברכיים וירכיים ב-90° בקירוב.",
        "תמיכה לגב התחתון ושחמות משוחררות מטה (לא צמודות לאוזניים).",
        "חלק עליון של המסך בגובה העיניים במרחק 50–70 ס״מ למניעת 'צוואר טקסט'.",
        "הכלל המנצח: היציבה הכי טובה היא היציבה הבאה — קומו והתמתחו כל 30–60 דקות."
      ],
      science: "הטיית הראש קדימה ב-30°–45° בזמן עבודה מול מסך מגבירה משמעותית את המומנט הפועל על חוליות הצוואר והטרפז העליון. הפסקות תנועה קצרות של 2–3 דקות בכל שעה מפחיתות נוקשות ועייפות.",
      videos: [
        { url: "https://youtu.be/XMsBC9-vSDs", title: "סרטון מתיחת כתפיים וצוואר" }
      ]
    },
    {
      id: "eye-relax",
      img: "./assets/3d/eye-relax.webp",
      category: "עיניים ומסכים",
      icon: "👁️",
      title: "גלגל העין ומנוחה דיגיטלית (כלל 20-20-20)",
      subtitle: "אנטומיית קרנית, קשתית ושרירי עין חיצוניים + טיימר 20 שניות",
      badge: "מבוסס AAO",
      hotspots: [
        { x: 37, y: 50, title: "קרנית ועדשה", desc: "השריר הציליארי משנה את קימור העדשה למיקוד קרוב ורחוק." },
        { x: 64, y: 51, title: "שרירי העין החיצוניים", desc: "אחראים לתנועה חלקה לשני הצדדים ולמיקוד מדויק." },
        { x: 82, y: 48, title: "עצב הראייה", desc: "מעביר מידע חזותי רציף מהרשתית אל קליפת המוח הראייתית." }
      ],
      steps: [
        "כל 20 דקות מול מסך, הרימו מבט לחפץ במרחק 6 מטרים לפחות (20 רגל).",
        "הביטו למרחק 20 שניות ומצמצו ברכות כדי לרענן את שכבת הדמעות.",
        "הימנעו ממסך בוהק בחושך מוחלט ושמרו על מסנני UV400 בשמש ישירה.",
        "הבהרה מדעית (AAO): תרגולי הרפיה מפחיתים עייפות דיגיטלית בלבד ואינם משנים מספר משקפיים."
      ],
      science: "בהייה ממושכת במסך מפחיתה את קצב המצמוץ עד בכחצי ושומרת את השריר הציליארי בכיווץ מתמשך. הפסקת 20-20-20 משחררת את מערכת המיקוד ומקטינה תחושת יובש, צריבה וטשטוש חולף.",
      videos: [
        { url: "https://youtu.be/QQ3ki1dCcnw", title: "תרגול הרפיית עיניים 1" },
        { url: "https://youtu.be/LRgmxRKWt3A", title: "תרגול הרפיית עיניים 2" },
        { url: "https://youtu.be/Djl07vKvP-I", title: "תרגול הרפיית עיניים 3" }
      ],
      extraType: "eye-timer"
    },
    {
      id: "squat-biomech",
      img: "./assets/3d/squat-biomech.webp",
      category: "תנועה וכושר",
      icon: "🏋️",
      title: "סקוואט קלאסי וישיבה כנגד קיר — ביומכניקה",
      subtitle: "מנח ירך, ברכיים ועמוד שדרה נייטרלי + טיימר Wall Sit איזומטרי",
      badge: "ביומכניקה",
      hotspots: [
        { x: 56, y: 46, title: "עמוד שדרה נייטרלי", desc: "גב ארוך וחזה פתוח מגנים על הדיסקים המותניים בעומס." },
        { x: 59, y: 65, title: "מפרק הירך (Hip Hinge)", desc: "התנועה מתחילה מדחיפת אגן לאחור ולא מקריסת ברכיים קדימה." },
        { x: 46, y: 64, title: "ברכיים בקו האצבעות", desc: "מניעת קריסה פנימה שומרת על יציבות המפרק והרצועות." }
      ],
      steps: [
        "כפות רגליים מעט רחבות מרוחב אגן, אצבעות מופנות קלות החוצה.",
        "ירידה מבוקרת עם דחיפת אגן לאחור ושמירה על גב נייטרלי וחזה פתוח.",
        "ברכיים עוקבות אחר כיוון כפות הרגליים (ללא קריסה פנימה).",
        "עלייה יציבה דרך מרכז כף הרגל תוך נשיפה ושחרור."
      ],
      science: "מחקרי אימון כוח מראים שסקוואט בעומק המותאם לטווח התנועה האישי מחזק את הארבע-ראשי, הישבן והליבה ומגביר צפיפות עצם. תרגיל Wall Sit איזומטרי הוכח במטא-אנליזות כיעיל במיוחד להורדת לחץ דם במנוחה.",
      videos: [
        { url: "https://youtu.be/oMDrs7dPtxI", title: "הדרכת סקוואט וטכניקה" }
      ],
      extraType: "wall-timer"
    },
    {
      id: "breath-sleep",
      img: "./assets/3d/breath-sleep.webp",
      category: "נשימה ושינה",
      icon: "🌬️",
      title: "נשימה סרעפתית ומחזורי שינה (90 דק׳)",
      subtitle: "הדמיית ריאות וסרעפת עם הנחיית קצב 4-4-6 ומפת מחזורי שינה",
      badge: "הרגעת מערכת העצבים",
      hotspots: [
        { x: 43, y: 42, title: "ריאה וסימפונות", desc: "שאיפה שקטה מהאף ממלאת את בסיס הריאות בחמצן ביעילות." },
        { x: 50, y: 69, title: "כיפת הסרעפת", desc: "יורדת מטה בשאיפה ומאטה את הדופק בנשיפה ארוכה (6 ש׳)." }
      ],
      steps: [
        "שאיפה שקטה מהאף 4 שניות — הבטן מתרחבת החוצה והסרעפת יורדת.",
        "עצירה רכה ללא מאמץ למשך 4 שניות.",
        "נשיפה איטית וממושכת (6 שניות) שמפעילה את המערכת הפאראסימפתטית.",
        "לקראת שינה: כיבוי מסכים בהירים כשעה לפני השינה ושמירה על חדר קריר וחשוך."
      ],
      science: "הארכת הנשיפה ביחס לשאיפה (כמו ב-4-4-6) מאיטה את קצב הלב דרך עצב הוואגוס ומפחיתה תחושת לחץ. שינה סדירה של 4–6 מחזורי 90 דקות (7–9 שעות) קריטית לעיבוד זיכרון ולתיקון רקמות.",
      extraType: "sleep-chart",
      breathSync: true
    },
    {
      id: "neck-mobility",
      img: "./assets/3d/neck-mobility.webp",
      category: "תנועה וכושר",
      icon: "🧘",
      title: "סיבובי צוואר וכתפיים — מוביליות בטוחה",
      subtitle: "הדמיית 7 חוליות הצוואר וטכניקת Chin Tuck להפחתת מתח מצטבר",
      badge: "שחרור מתח",
      hotspots: [
        { x: 53, y: 48, title: "7 חוליות צוואר (C1–C7)", desc: "עמוד עדין וגמיש — תמיד עובדים בתנועה איטית ומבוקרת." },
        { x: 64, y: 74, title: "שרירי הטרפז והשכמות", desc: "שחרור הכתפיים מטה הרחק מהאוזניים מוריד עומס מיידי." }
      ],
      steps: [
        "שבו זקוף ושחררו כתפיים מטה הרחק מהאוזניים.",
        "הטו אוזן לכיוון הכתף בעדינות ל-15 שניות לכל צד (בלי למשוך בכוח).",
        "Chin Tuck: משכו סנטר אופקית אחורה ליישור עמוד השדרה הצווארי (5–8 חזרות).",
        "בטיחות: הימנעו מסיבובי ראש מהירים או הפלת ראש חזקה לאחור."
      ],
      science: "תרגילי Chin Tuck ומתיחות צדיות מבוקרות מסייעים להרפיית שריר ה-Upper Trapezius וה-Levator Scapulae ומתקנים עומס הנובע מישיבה ממושכת מול מסך.",
      videos: [
        { url: "https://youtu.be/XMsBC9-vSDs", title: "מתיחת כתפיים וצוואר מודרכת" }
      ]
    },
    {
      id: "uv-skin",
      img: "./assets/3d/uv-skin.webp",
      category: "מוח ורוגע",
      icon: "☀️",
      title: "הזהב של 15 הדקות — חשיפה חכמה ושכבות הגנה",
      subtitle: "חתך תלת-ממדי של שכבות העור (אפידרמיס, דרמיס ותת-עור) מול קרינת UV",
      badge: "בריאות מונעת",
      hotspots: [
        { x: 52, y: 31, title: "שכבת הגנה SPF 30+", desc: "מחזירה וסופגת קרני UV-A ו-UV-B לפני שפוגעות בתאי העור." },
        { x: 38, y: 49, title: "אפידרמיס", desc: "שכבת המגן החיצונית — בה מיוצר גם ויטמין D מחשיפה קצרה." },
        { x: 66, y: 65, title: "דרמיס וכלי דם", desc: "שכבת הקולגן והאלסטין שרגישה להזדקנות מקרני UV-A." }
      ],
      steps: [
        "חשיפה קצרה ומתונה לאור בוקר טבעי (10–15 דקות) מסייעת לכיול השעון הביולוגי.",
        "בחשיפה ממושכת או בשמש ישראלית חזקה: קרם הגנה SPF 30+ רחב טווח, כובע ומשקפי UV400.",
        "בדיקת רמת ויטמין D בדם מומלצת במסגרת בדיקות שנתיות שגרתיות."
      ],
      science: "קרני UV-B פועלות בעיקר בשכבת האפידרמיס ומייצרות ויטמין D אך גם כוויות; קרני UV-A חודרות עמוק יותר לדרמיס ותורמות להזדקנות מוקדמת של העור. הגנה רחבת טווח חוסמת את רוב הקרינה המזיקה.",
      extraType: "sun-timer"
    }
  ];

  let activeTimers = [];
  let activeIntervals = [];
  function cleanupLoops() {
    activeTimers.forEach((id) => clearInterval(id));
    activeIntervals.forEach((id) => clearInterval(id));
    activeTimers = [];
    activeIntervals = [];
  }

  function mountStudioViewer(container, model) {
    if (!container || !model) return;
    let zoom = 1;
    let showPins = true;
    let activePinIdx = -1;

    container.innerHTML = `
      <div class="lab3d-studio-frame" data-studio-frame>
        <div class="lab3d-studio-tilt" data-studio-tilt>
          <img class="lab3d-studio-img" src="${esc(model.img)}" alt="${esc(model.title)}" draggable="false">
          <div class="lab3d-studio-sheen" data-studio-sheen></div>
          ${model.breathSync ? `<div class="lab3d-breath-overlay" data-breath-overlay><div class="lab3d-breath-ring"></div><span data-breath-lbl>שאיפה (4 ש׳)</span></div>` : ""}
          <div class="lab3d-pins-layer" data-pins-layer>
            ${(model.hotspots || []).map((h, i) => `
              <button type="button" class="lab3d-pin" style="left:${h.x}%;top:${h.y}%;" data-pin="${i}" aria-label="${esc(h.title)}">
                <span class="lab3d-pin-dot"></span>
              </button>
            `).join("")}
          </div>
          <div class="lab3d-pin-tooltip" data-pin-tip hidden></div>
        </div>
        <div class="lab3d-hud-top">
          <span class="lab3d-badge-glass">${esc(model.badge)}</span>
          <span class="lab3d-drag-hint">הזיזו עכבר / אצבע לתנועת 3D</span>
        </div>
        <div class="lab3d-controls-bar">
          <button type="button" class="btn btn-xs btn-soft" data-pins-toggle>📍 הסתר נקודות</button>
          <button type="button" class="btn btn-xs" data-zoom-in>+</button>
          <button type="button" class="btn btn-xs" data-zoom-out>−</button>
          <button type="button" class="btn btn-xs" data-tilt-reset>↺ איפוס</button>
        </div>
      </div>
    `;

    const frame = container.querySelector("[data-studio-frame]");
    const tilt = container.querySelector("[data-studio-tilt]");
    const sheen = container.querySelector("[data-studio-sheen]");
    const img = container.querySelector(".lab3d-studio-img");
    const pinsLayer = container.querySelector("[data-pins-layer]");
    const tip = container.querySelector("[data-pin-tip]");

    const applyTransform = (rx, ry) => {
      tilt.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      img.style.transform = `scale(${zoom.toFixed(2)})`;
    };

    const handleMove = (clientX, clientY) => {
      const r = frame.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = (clientX - r.left) / r.width;
      const ny = (clientY - r.top) / r.height;
      const ry = (nx - 0.5) * 14;
      const rx = (0.5 - ny) * 10;
      applyTransform(rx, ry);
      sheen.style.background = `radial-gradient(circle at ${(nx * 100).toFixed(1)}% ${(ny * 100).toFixed(1)}%, rgba(168,236,214,0.22), transparent 52%)`;
    };

    frame.addEventListener("pointermove", (e) => handleMove(e.clientX, e.clientY));
    frame.addEventListener("pointerleave", () => {
      applyTransform(0, 0);
      sheen.style.background = "transparent";
    });

    container.querySelector("[data-zoom-in]").onclick = () => { zoom = Math.min(1.6, zoom + 0.15); applyTransform(0, 0); };
    container.querySelector("[data-zoom-out]").onclick = () => { zoom = Math.max(1, zoom - 0.15); applyTransform(0, 0); };
    container.querySelector("[data-tilt-reset]").onclick = () => { zoom = 1; applyTransform(0, 0); activePinIdx = -1; tip.hidden = true; };

    const pinToggleBtn = container.querySelector("[data-pins-toggle]");
    pinToggleBtn.onclick = () => {
      showPins = !showPins;
      pinsLayer.hidden = !showPins;
      if (!showPins) tip.hidden = true;
      pinToggleBtn.textContent = showPins ? "📍 הסתר נקודות" : "📍 הצג נקודות";
    };

    container.querySelectorAll("[data-pin]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute("data-pin"));
        if (activePinIdx === idx && !tip.hidden) {
          tip.hidden = true;
          activePinIdx = -1;
          return;
        }
        activePinIdx = idx;
        const h = model.hotspots[idx];
        tip.innerHTML = `<strong>${esc(h.title)}</strong><span>${esc(h.desc)}</span>`;
        tip.hidden = false;
      };
    });

    if (model.breathSync) {
      const lbl = container.querySelector("[data-breath-lbl]");
      const ring = container.querySelector(".lab3d-breath-ring");
      let t = 0;
      const iv = setInterval(() => {
        if (!document.body.contains(frame)) { clearInterval(iv); return; }
        t = (t + 0.2) % 14;
        if (t < 4) {
          const p = t / 4;
          lbl.textContent = `שאיפה (${Math.ceil(4 - t)} ש׳)`;
          ring.style.transform = `scale(${(0.75 + p * 0.45).toFixed(2)})`;
        } else if (t < 8) {
          lbl.textContent = `עצירה רכה (${Math.ceil(8 - t)} ש׳)`;
          ring.style.transform = "scale(1.2)";
        } else {
          const p = (t - 8) / 6;
          lbl.textContent = `נשיפה איטית (${Math.ceil(14 - t)} ש׳)`;
          ring.style.transform = `scale(${(1.2 - p * 0.45).toFixed(2)})`;
        }
      }, 200);
      activeIntervals.push(iv);
    }
  }

  function mountSimpleTimer(host, seconds, label, quadrantMode) {
    let rem = seconds;
    let id = null;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const qText = (s) => {
      const done = seconds - s;
      const q = Math.min(4, Math.floor(done / 30) + 1);
      const names = ["", "רבע 1: עליון ימין", "רבע 2: עליון שמאל", "רבע 3: תחתון שמאל", "רבע 4: תחתון ימין"];
      return names[q];
    };
    const render = () => {
      host.innerHTML = `
        <div class="lab3d-timer-row">
          <div class="lab3d-timer-display">${fmt(rem)}</div>
          <div style="flex:1;min-width:140px;">
            <div style="font-weight:700;font-size:0.88rem;">${esc(label)}</div>
            <div style="font-size:0.78rem;color:var(--text-muted);">${quadrantMode ? qText(rem) : "מוכן להפעלה"}</div>
          </div>
          <button type="button" class="btn btn-xs btn-primary" data-t-toggle>${id ? "⏸ השהה" : "▶ התחל"}</button>
          <button type="button" class="btn btn-xs" data-t-reset>↺ אפס</button>
        </div>
      `;
      host.querySelector("[data-t-toggle]").onclick = () => {
        if (id) { clearInterval(id); id = null; render(); return; }
        if (rem <= 0) rem = seconds;
        id = setInterval(() => {
          if (!document.body.contains(host)) { clearInterval(id); return; }
          rem--;
          if (rem <= 0) { rem = 0; clearInterval(id); id = null; }
          render();
        }, 1000);
        activeTimers.push(id);
        render();
      };
      host.querySelector("[data-t-reset]").onclick = () => {
        if (id) { clearInterval(id); id = null; }
        rem = seconds;
        render();
      };
    };
    render();
  }

  function renderSleepCyclesSvg() {
    return `
      <div class="lab3d-extra-box">
        <div style="font-weight:800;font-size:0.9rem;margin-bottom:6px;">🌙 מפת מחזורי שינה (5 × 90 דקות ≈ 7.5 שעות)</div>
        <svg viewBox="0 0 420 110" style="width:100%;height:auto;border-radius:12px;background:rgba(47,156,136,0.08);">
          <text x="10" y="18" font-size="10" fill="currentColor" opacity="0.75">ערות / קל</text>
          <text x="10" y="54" font-size="10" fill="#5fd6b6" font-weight="700">REM</text>
          <text x="10" y="92" font-size="10" fill="#73b9f5" font-weight="700">עמוקה</text>
          <path d="M55,22 L75,88 L108,88 L122,44 L138,24 L162,84 L188,84 L204,40 L220,24 L245,70 L265,70 L282,36 L300,24 L322,55 L340,34 L365,24 L390,32 L408,20"
                fill="none" stroke="#4ed2b0" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
          <circle cx="122" cy="44" r="4" fill="#f5be41"/>
          <circle cx="204" cy="40" r="4" fill="#f5be41"/>
          <circle cx="282" cy="36" r="4" fill="#f5be41"/>
          <circle cx="340" cy="34" r="4" fill="#f5be41"/>
          <text x="58" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 1</text>
          <text x="142" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 2</text>
          <text x="224" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 3</text>
          <text x="302" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 4</text>
          <text x="368" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 5</text>
        </svg>
        <div style="font-size:0.78rem;color:var(--text-muted);margin-top:6px;">
          שינה עמוקה בולטת במחצית הראשונה של הלילה (שיקום פיזי), ו-REM מתארך לקראת הבוקר (זיכרון וויסות רגשי).
        </div>
      </div>
    `;
  }

  const WORD_PAIRS = [
    ["שינה עמוקה", "הפרשת הורמון גדילה ושיקום"],
    ["כלל 20-20-20", "שחרור שריר המיקוד בעין"],
    ["שיטת Bass (45°)", "הסרת ביופילם בקו החניכיים"],
    ["נשיפה ארוכה (6 ש׳)", "הפעלת עצב הוואגוס והרגעה"],
    ["אפקט זייגרניק", "כתיבת משימות למחר לשקט בלילה"],
    ["סדר אכילה (ירקות→חלבון)", "מיתון קפיצות סוכר לאחר ארוחה"],
    ["אימון Wall Sit", "ירידה מוכחת בלחץ דם במנוחה"],
    ["מסנן UV400", "הגנה על העדשה והרשתית בשמש"]
  ];

  function renderBrainGame(host) {
    let idx = 0, score = 0, streak = 0;
    const draw = () => {
      const pair = WORD_PAIRS[idx % WORD_PAIRS.length];
      const options = [pair[1]];
      while (options.length < 3) {
        const cand = WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)][1];
        if (!options.includes(cand)) options.push(cand);
      }
      options.sort(() => Math.random() - 0.5);

      host.innerHTML = `
        <div class="lab3d-tool-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <h4 style="margin:0;">🧠 אתגר מילים קוגניטיבי (גמישות מוחית)</h4>
            <div style="display:flex;gap:6px;">
              <span class="tag-pill">ניקוד: ${score}</span>
              <span class="tag-pill warm">רצף: ${streak} 🔥</span>
            </div>
          </div>
          <p style="margin:0 0 10px;font-size:0.86rem;color:var(--text-muted);">
            התאימו את ההרגל לתרומה המדעית המוכחת שלו:
          </p>
          <div class="lab3d-game-q">${esc(pair[0])}</div>
          <div class="lab3d-game-opts">
            ${options.map((opt) => `<button type="button" class="btn btn-sm" data-ans="${esc(opt)}">${esc(opt)}</button>`).join("")}
          </div>
          <div id="labGameFeedback" style="font-size:0.82rem;margin-top:8px;min-height:1.2em;"></div>
        </div>
      `;
      host.querySelectorAll("[data-ans]").forEach((btn) => {
        btn.onclick = () => {
          const ok = btn.getAttribute("data-ans") === pair[1];
          const fb = host.querySelector("#labGameFeedback");
          if (ok) {
            score += 10;
            streak++;
            fb.style.color = "#4ed2b0";
            fb.textContent = "✅ מדויק! ממשיכים לאתגר הבא...";
            setTimeout(() => { idx++; draw(); }, 700);
          } else {
            streak = 0;
            fb.style.color = "#f07c74";
            fb.textContent = "לא הפעם — נסו שוב.";
          }
        };
      });
    };
    draw();
  }

  function renderEveningOffload(host) {
    const saved = loadLabState();
    const goals = saved.goals || ["", "", ""];
    const grats = saved.grats || ["", "", ""];
    host.innerHTML = `
      <div class="lab3d-tool-card">
        <h4 style="margin:0 0 6px;">📝 סדר בראש לפני שינה — אפקט זייגרניק והוקרת תודה</h4>
        <p style="margin:0 0 10px;font-size:0.83rem;color:var(--text-muted);">
          כתיבת 3 מטרות מרכזיות למחר משחררת את המוח ממשימות פתוחות ומאיצה הירדמות. נשמר פרטית בדפדפן שלך.
        </p>
        <div class="lab3d-offload-grid">
          <div>
            <div style="font-weight:700;font-size:0.83rem;margin-bottom:6px;">🎯 3 המטרות המרכזיות למחר</div>
            ${[0, 1, 2].map((i) => `<input class="input-field lab3d-input" data-goal="${i}" value="${esc(goals[i] || "")}" placeholder="מטרה ${i + 1}...">`).join("")}
          </div>
          <div>
            <div style="font-weight:700;font-size:0.83rem;margin-bottom:6px;">💛 3 דברים טובים מהיום</div>
            ${[0, 1, 2].map((i) => `<input class="input-field lab3d-input" data-grat="${i}" value="${esc(grats[i] || "")}" placeholder="תודה ${i + 1}...">`).join("")}
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;">
          <button type="button" class="btn btn-sm btn-primary" id="labSaveOffloadBtn">💾 שמור למחר</button>
          <span id="labOffloadStatus" style="font-size:0.78rem;color:var(--text-muted);"></span>
        </div>
      </div>
    `;
    host.querySelector("#labSaveOffloadBtn").onclick = () => {
      const g = Array.from(host.querySelectorAll("[data-goal]")).map((el) => el.value.trim());
      const gr = Array.from(host.querySelectorAll("[data-grat]")).map((el) => el.value.trim());
      saveLabState({ goals: g, grats: gr });
      host.querySelector("#labOffloadStatus").textContent = "נשמר מקומית ✓";
    };
  }

  function renderMealSeqCard() {
    return `
      <div class="lab3d-tool-card">
        <h4 style="margin:0 0 6px;">🥗 פרוטוקול סדר אכילה חכם (מיתון עקומת סוכר)</h4>
        <p style="margin:0 0 10px;font-size:0.83rem;color:var(--text-muted);">
          אכילת סיבים וירקות תחילה, אחר כך חלבון ושומן טוב ורק לבסוף פחמימות, מפחיתה משמעותית את קפיצת הסוכר שלאחר הארוחה:
        </p>
        <div class="lab3d-seq-steps">
          <span class="tag-pill">1️⃣ ירקות וסיבים</span>
          <span>←</span>
          <span class="tag-pill blue">2️⃣ חלבון ושומן איכותי</span>
          <span>←</span>
          <span class="tag-pill warm">3️⃣ פחמימות ומתוק</span>
        </div>
        <svg viewBox="0 0 420 96" style="width:100%;height:auto;margin-top:10px;border-radius:10px;background:rgba(47,156,136,0.07);">
          <path d="M18,76 Q95,12 165,70 T390,74" fill="none" stroke="#eb7a72" stroke-width="2.5" stroke-dasharray="5,4"/>
          <path d="M18,76 Q115,44 210,64 T390,72" fill="none" stroke="#4ed2b0" stroke-width="3.2"/>
          <text x="86" y="24" font-size="10" fill="#f08981" font-weight="700">פחמימות תחילה (קפיצה חדה)</text>
          <text x="200" y="54" font-size="10" fill="#63e0be" font-weight="700">ירקות→חלבון→פחמימות (עקומה מתונה ✓)</text>
        </svg>
      </div>
    `;
  }

  // ---- Main Lab State & Render ----
  let activeCat = "הכל";
  let activeModelId = MODELS[0].id;
  let isViewerCollapsed = false;

  function renderLab3D() {
    const view = document.getElementById("view-lab3d");
    if (!view) return;
    cleanupLoops();

    const cats = ["הכל", ...new Set(MODELS.map((m) => m.category))];
    const filtered = MODELS.filter((m) => activeCat === "הכל" || m.category === activeCat);
    if (!filtered.some((m) => m.id === activeModelId)) {
      activeModelId = filtered[0]?.id || MODELS[0].id;
    }
    const model = MODELS.find((m) => m.id === activeModelId) || MODELS[0];

    const buildInline = window.buildInlineVideoCardHtml;
    const bindInline = window.bindInlineVideoBoxes;

    const videosHtml = (model.videos || []).length && typeof buildInline === "function"
      ? `<div class="lab3d-videos-grid">
          ${model.videos.map((v) => buildInline(v.url, v.title)).join("")}
         </div>`
      : "";

    const extraHtml = model.extraType === "sleep-chart" ? renderSleepCyclesSvg() : "";

    const viewerSectionHtml = isViewerCollapsed
      ? `<div class="lab3d-collapsed-bar">
           <button type="button" class="lab3d-launch-chip lab3d-expand-btn" data-toggle-collapse>
             ${model.icon} פתח הדמיית 3D: ${esc(model.title)} ⤢
           </button>
         </div>`
      : `<article class="card lab3d-main-card">
           <div class="card-head lab3d-main-head">
             <div>
               <div class="card-title-row">
                 <span style="font-size:1.4rem;">${model.icon}</span>
                 <h3 class="card-title">${esc(model.title)}</h3>
                 <span class="tag-pill warm">${esc(model.badge)}</span>
               </div>
               <p class="card-subtitle">${esc(model.subtitle)}</p>
             </div>
             <button type="button" class="btn btn-xs btn-soft lab3d-collapse-btn" data-toggle-collapse title="צמצם לכפתור קומפקטי">
               ⤡ צמצם לכפתור
             </button>
           </div>

           <div id="lab3dViewerMount"></div>
           <div id="lab3dTimerMount"></div>

           <div class="lab3d-info-grid">
             <div class="lab3d-steps-box">
               <h4>✅ שלבי ביצוע ודגשים</h4>
               <ul class="guide-points">
                 ${model.steps.map((s) => `<li>${esc(s)}</li>`).join("")}
               </ul>
             </div>
             <div class="lab3d-science-box">
               <h4>🔬 ביסוס מדעי ועדכני</h4>
               <p>${esc(model.science)}</p>
               ${extraHtml}
             </div>
           </div>

           ${videosHtml ? `<div class="lab3d-video-section"><h4>🎬 סרטוני הדרכה קשורים (נגינה ישירות באתר)</h4>${videosHtml}</div>` : ""}
         </article>`;

    view.innerHTML = `
      <div class="calm-banner">
        <div>
          <div class="eyebrow">WellDone 3D &amp; Evidence Lab</div>
          <h2>🧊 מעבדת הדמיות 3D, סרטונים ומדע מעודכן</h2>
          <p>מודלים אנטומיים תלת-ממדיים באיכות סטודיו עם נקודות הסבר אינטראקטיביות, אפשרות צמצום לכפתור, סרטונים שמופעלים ישירות כאן וטיימרים מבוססי מחקר.</p>
        </div>
      </div>

      <div class="filter-pills" id="lab3dCatPills">
        ${cats.map((c) => `<button type="button" class="filter-pill ${c === activeCat ? "active" : ""}" data-lcat="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>

      <div class="lab3d-selector-grid">
        ${filtered.map((m) => `
          <button type="button" class="lab3d-pick-card ${m.id === model.id ? "is-selected" : ""}" data-pick-model="${esc(m.id)}">
            <img class="lab3d-pick-thumb" src="${esc(m.img)}" alt="" loading="lazy">
            <span class="lab3d-pick-body">
              <strong>${m.icon} ${esc(m.title)}</strong>
              <small>${esc(m.category)} • ${esc(m.badge)}</small>
            </span>
          </button>
        `).join("")}
      </div>

      ${viewerSectionHtml}

      <div class="section-bar" style="margin-top:18px;">
        <h3>✨ כלים אינטראקטיביים משלימים (WellDone)</h3>
      </div>
      <div class="lab3d-tools-grid">
        <div id="labBrainGameHost"></div>
        <div id="labEveningHost"></div>
      </div>
      ${renderMealSeqCard()}

      <div class="section-bar" style="margin-top:18px;">
        <h3>🎬 ספריית וידאו מרכזית — הפעלה ישירות מתוך האתר</h3>
      </div>
      <div class="lab3d-library-grid" id="labVideoLibrary"></div>
    `;

    view.querySelectorAll("[data-lcat]").forEach((b) => {
      b.onclick = () => { activeCat = b.getAttribute("data-lcat"); renderLab3D(); };
    });
    view.querySelectorAll("[data-pick-model]").forEach((b) => {
      b.onclick = () => {
        activeModelId = b.getAttribute("data-pick-model");
        isViewerCollapsed = false;
        renderLab3D();
      };
    });
    const colBtn = view.querySelector("[data-toggle-collapse]");
    if (colBtn) {
      colBtn.onclick = () => {
        isViewerCollapsed = !isViewerCollapsed;
        renderLab3D();
      };
    }

    if (!isViewerCollapsed) {
      mountStudioViewer(view.querySelector("#lab3dViewerMount"), model);
      const timerHost = view.querySelector("#lab3dTimerMount");
      if (model.extraType === "dental-timer") {
        mountSimpleTimer(timerHost, 120, "טיימר צחצוח Bass (2 דקות • 30 ש׳ לכל רבע)", true);
      } else if (model.extraType === "eye-timer") {
        mountSimpleTimer(timerHost, 20, "טיימר מנוחה לעיניים 20-20-20 (20 שניות מבט רחוק)", false);
      } else if (model.extraType === "wall-timer") {
        mountSimpleTimer(timerHost, 45, "טיימר Wall Sit איזומטרי (45 שניות)", false);
      } else if (model.extraType === "sun-timer") {
        mountSimpleTimer(timerHost, 900, "טיימר חשיפה מבוקרת לשמש (15 דקות)", false);
      }
    }

    renderBrainGame(view.querySelector("#labBrainGameHost"));
    renderEveningOffload(view.querySelector("#labEveningHost"));

    const lib = view.querySelector("#labVideoLibrary");
    const libVideos = [
      { url: "https://youtu.be/XMsBC9-vSDs", title: "מתיחת כתפיים וצוואר" },
      { url: "https://youtu.be/QQ3ki1dCcnw", title: "תרגול הרפיית עיניים 1" },
      { url: "https://youtu.be/LRgmxRKWt3A", title: "תרגול הרפיית עיניים 2" },
      { url: "https://youtu.be/Djl07vKvP-I", title: "תרגול הרפיית עיניים 3" },
      { url: "https://youtu.be/oMDrs7dPtxI", title: "סקוואט וחיזוק בסיסי" },
      { url: "https://youtu.be/hinonqqzatk", title: "תנועה ויציבות ליבה" }
    ];
    if (typeof buildInline === "function") {
      lib.innerHTML = libVideos.map((v) => `
        <div class="card lab3d-lib-card">
          <div style="font-weight:700;font-size:0.9rem;margin-bottom:6px;">▶️ ${esc(v.title)}</div>
          ${buildInline(v.url, v.title)}
        </div>
      `).join("");
    }

    if (typeof bindInline === "function") bindInline(view);
  }

  window.renderLab3D = renderLab3D;
  window.openLab3DModel = function (modelId) {
    if (MODELS.some((m) => m.id === modelId)) {
      activeCat = "הכל";
      activeModelId = modelId;
      isViewerCollapsed = false;
    }
    if (typeof window.switchTab === "function") {
      window.switchTab("lab3d");
    } else {
      renderLab3D();
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    const v = document.getElementById("view-lab3d");
    if (v && v.classList.contains("active") && !v.innerHTML.trim()) {
      renderLab3D();
    }
  });
})();
