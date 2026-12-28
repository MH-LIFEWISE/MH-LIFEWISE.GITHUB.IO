/* =====================================================================
   MH-LIFEWISE — WellDone 3D & Motion Lab (Studio 60fps Edition)
   - Ghost-free, ultra-smooth 60fps Retina Canvas2D anatomical motion graphics
     designed in the site's dark-emerald luxury sanctuary palette
   - Clean 1-tap switcher between:
       • 🎬 אנימציה חלקה 60fps (default — exact physiological motion)
       • 🖼️ הדמיית 3D נקייה (single crisp high-res studio WebP + hotspots)
       • ↔ השוואה לפני/אחרי (ergonomics manual drag comparison slider)
   - Zero scroll-jump: targeted DOM updates + inline guide-card drawers
   - Collapse/Expand back to compact button anywhere
   - Dark & Light ready • Zero external deps • 100% offline
   ===================================================================== */
(function () {
  "use strict";

  const LAB_STORAGE_KEY = "mh_lifewise_lab3d_state_v4";

  function loadLabState() {
    try { return JSON.parse(localStorage.getItem(LAB_STORAGE_KEY) || "{}"); } catch { return {}; }
  }
  function saveLabState(patch) {
    try { localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(Object.assign({}, loadLabState(), patch))); } catch {}
  }
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  const MODELS = [
    {
      id: "dental-bass",
      img: "./assets/3d/dental-bass.webp",
      category: "שיניים והיגיינה",
      icon: "🦷",
      title: "טכניקת Bass — צחצוח ב-45° והסרת ביופילם",
      subtitle: "הדמיה רציפה וחלקה (60fps) של זווית 45°, רטט קצר והסרת רובד חיידקים + טיימר 2 דקות",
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
      videos: [{ url: "https://youtu.be/XMsBC9-vSDs", title: "הדרכת שגרת בוקר ויציבה" }],
      extraType: "dental-timer"
    },
    {
      id: "cat-cow",
      img: "./assets/3d/cat-cow.webp",
      category: "יציבה וגב",
      icon: "🐈",
      title: "מתיחת חתול-פרה — תנועת עמוד השדרה",
      subtitle: "גל תנועה חלק (60fps) לאורך 16 חוליות הגב בין קיעור (שאיפה) לקימור (נשיפה)",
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
      videos: [{ url: "https://youtu.be/XMsBC9-vSDs", title: "מתיחת כתפיים, גב וצוואר" }]
    },
    {
      id: "ergo-posture",
      img: "./assets/3d/ergo-posture.webp",
      compare: {
        goodSrc: "./assets/3d/ergo-posture.webp",
        goodLabel: "ישיבה נכונה 90° ✓",
        badSrc: "./assets/3d/ergo-slouch.webp",
        badLabel: "רכינה ועומס צווארי ✗"
      },
      category: "יציבה וגב",
      icon: "🪑",
      title: "יציבה וארגונומיה — מד עומס צווארי והשוואה חיה",
      subtitle: "מעבר חלק בין ישיבה תקנית (90°) לרכינה עם מד עומס חי על הצוואר + השוואת לפני/אחרי",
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
      videos: [{ url: "https://youtu.be/XMsBC9-vSDs", title: "סרטון מתיחת כתפיים וצוואר" }]
    },
    {
      id: "squat-biomech",
      img: "./assets/3d/squat-biomech.webp",
      category: "תנועה וכושר",
      icon: "🏋️",
      title: "סקוואט קלאסי וישיבה כנגד קיר — ביומכניקה",
      subtitle: "הדמיית שלד קינמטית חלקה עם קו מרכז כובד וזווית ברך בזמן אמת + טיימר Wall Sit",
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
      videos: [{ url: "https://youtu.be/oMDrs7dPtxI", title: "הדרכת סקוואט וטכניקה" }],
      extraType: "wall-timer"
    },
    {
      id: "breath-sleep",
      img: "./assets/3d/breath-sleep.webp",
      category: "נשימה ושינה",
      icon: "🌬️",
      title: "נשימה סרעפתית ומחזורי שינה (90 דק׳)",
      subtitle: "אנימציית ריאות וסרעפת מתוזמנת בדיוק לקצב 4-4-6 מרגיע + מפת מחזורי שינה",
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
      extraType: "sleep-chart"
    },
    {
      id: "eye-relax",
      img: "./assets/3d/eye-relax.webp",
      category: "עיניים ומסכים",
      icon: "👁️",
      title: "גלגל העין ומנוחה דיגיטלית (כלל 20-20-20)",
      subtitle: "תנועת מעקב חלקה בצורת שמינייה, מצמוץ עדין ושחרור מיקוד + טיימר 20 שניות",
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
      id: "neck-mobility",
      img: "./assets/3d/neck-mobility.webp",
      category: "תנועה וכושר",
      icon: "🧘",
      title: "סיבובי צוואר וכתפיים — מוביליות בטוחה",
      subtitle: "הדמיה חלקה של תנועת Chin Tuck ליישור 7 חוליות הצוואר (C1–C7) ושחרור כתפיים",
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
      videos: [{ url: "https://youtu.be/XMsBC9-vSDs", title: "מתיחת כתפיים וצוואר מודרכת" }]
    },
    {
      id: "uv-skin",
      img: "./assets/3d/uv-skin.webp",
      category: "מוח ורוגע",
      icon: "☀️",
      title: "הזהב של 15 הדקות — חשיפה חכמה ושכבות הגנה",
      subtitle: "הדמיית שכבות העור מול קרני UV-A / UV-B: עור לא מוגן מול מגן SPF 30+",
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

  // =========================================================================
  //  STUDIO 60FPS CANVAS2D MOTION ENGINE (Zero Ghosting, Retina DPR)
  // =========================================================================
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function drawStudioBackdrop(ctx, W, H, accent = "78,210,176") {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 18, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    bg.addColorStop(0, "#172622");
    bg.addColorStop(0.58, "#0f1916");
    bg.addColorStop(1, "#090f0e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle luxury ambient glow
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.48, 10, W * 0.5, H * 0.48, W * 0.34);
    glow.addColorStop(0, `rgba(${accent},0.10)`);
    glow.addColorStop(1, `rgba(${accent},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Precision architectural micro-grid dots
    ctx.fillStyle = "rgba(176,206,183,0.055)";
    const step = 36;
    for (let x = step * 0.5; x < W; x += step) {
      for (let y = step * 0.5; y < H; y += step) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }

  function drawPill(ctx, x, y, text, opts = {}) {
    ctx.save();
    ctx.font = opts.font || "600 13px 'Assistant', 'Heebo', system-ui, sans-serif";
    const padX = opts.padX || 14;
    const h = opts.h || 28;
    const w = ctx.measureText(text).width + padX * 2;
    const rx = x - (opts.align === "center" ? w / 2 : opts.align === "right" ? w : 0);
    const ry = y - h / 2;

    ctx.fillStyle = opts.bg || "rgba(10, 18, 16, 0.78)";
    ctx.strokeStyle = opts.border || "rgba(176, 206, 183, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rx, ry, w, h, h / 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = opts.color || "#dff2e6";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillText(text, rx + w / 2, ry + h / 2 + 0.5);
    ctx.restore();
  }

  function drawRoundLimb(ctx, x1, y1, x2, y2, width, color, outline) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = width + 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawJoint(ctx, x, y, r, color = "#4ed2b0") {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#eafff7";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1) DENTAL BASS 45° — Smooth Articulated Brushing & Biofilm Clearing
  function renderDentalBass(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "78,210,176");
    const cx = W * 0.5;
    const cy = H * 0.51;
    const scale = Math.min(W / 860, H / 480);

    // Cycle: sweep across upper teeth (0 -> 0.8), pause gently & reset (0.8 -> 1)
    const raw = (t * 0.16) % 1;
    const sweep = raw < 0.85 ? easeInOutSine(Math.sin((raw / 0.85) * Math.PI * 0.5)) : easeInOutSine(1 - (raw - 0.85) / 0.15);
    const vibrate = Math.sin(t * 28) * 3.8 * scale;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Upper Gum base (soft studio coral-rose)
    const gumGrad = ctx.createLinearGradient(0, -135, 0, -45);
    gumGrad.addColorStop(0, "#7f4e52");
    gumGrad.addColorStop(0.55, "#b36f73");
    gumGrad.addColorStop(1, "#c8868a");
    ctx.fillStyle = gumGrad;
    ctx.beginPath();
    ctx.moveTo(-250, -52);
    ctx.quadraticCurveTo(-240, -142, 0, -148);
    ctx.quadraticCurveTo(240, -142, 250, -52);
    ctx.quadraticCurveTo(185, -36, 120, -46);
    ctx.quadraticCurveTo(60, -34, 0, -48);
    ctx.quadraticCurveTo(-60, -34, -120, -46);
    ctx.quadraticCurveTo(-185, -36, -250, -52);
    ctx.closePath();
    ctx.fill();

    // Lower Gum base
    const lgumGrad = ctx.createLinearGradient(0, 62, 0, 148);
    lgumGrad.addColorStop(0, "#c28286");
    lgumGrad.addColorStop(0.5, "#a76569");
    lgumGrad.addColorStop(1, "#724347");
    ctx.fillStyle = lgumGrad;
    ctx.beginPath();
    ctx.moveTo(-235, 76);
    ctx.quadraticCurveTo(0, 62, 235, 76);
    ctx.quadraticCurveTo(222, 152, 0, 158);
    ctx.quadraticCurveTo(-222, 152, -235, 76);
    ctx.closePath();
    ctx.fill();

    // Draw Upper Teeth (10 sculpted crowns)
    const upperSpecs = [
      { x: -206, w: 38, h: 52 }, { x: -165, w: 40, h: 56 }, { x: -122, w: 41, h: 61 },
      { x: -78, w: 36, h: 66 }, { x: -39, w: 37, h: 72 }, { x: 1, w: 37, h: 72 },
      { x: 40, w: 36, h: 66 }, { x: 79, w: 41, h: 61 }, { x: 123, w: 40, h: 56 },
      { x: 166, w: 38, h: 52 }
    ];
    upperSpecs.forEach((sp, i) => {
      const dist = Math.abs(i - 4.5) / 4.5;
      const topY = -58 + dist * 6;
      const tg = ctx.createLinearGradient(sp.x, topY, sp.x + sp.w, topY + sp.h);
      tg.addColorStop(0, "#d7dcd8");
      tg.addColorStop(0.32, "#f4f6f2");
      tg.addColorStop(0.7, "#e6ebe6");
      tg.addColorStop(1, "#c5cec9");
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(sp.x, topY, sp.w, sp.h, [14, 14, 10, 10]);
      ctx.fill();
      ctx.strokeStyle = "rgba(80,96,90,0.32)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Enamel specular highlight
      ctx.fillStyle = "rgba(255,255,255,0.48)";
      ctx.beginPath();
      ctx.roundRect(sp.x + sp.w * 0.22, topY + 12, sp.w * 0.2, sp.h * 0.56, 6);
      ctx.fill();
    });

    // Draw Lower Teeth (9 sculpted crowns)
    const lowerSpecs = [
      { x: -190, w: 38, h: 46 }, { x: -149, w: 39, h: 50 }, { x: -107, w: 38, h: 54 },
      { x: -66, w: 32, h: 56 }, { x: -32, w: 31, h: 58 }, { x: 1, w: 31, h: 58 },
      { x: 34, w: 32, h: 56 }, { x: 69, w: 38, h: 54 }, { x: 110, w: 39, h: 50 },
      { x: 152, w: 38, h: 46 }
    ];
    lowerSpecs.forEach((sp, i) => {
      const dist = Math.abs(i - 4.5) / 4.5;
      const topY = 82 - sp.h * 0.65 - dist * 3;
      const tg = ctx.createLinearGradient(sp.x, topY, sp.x + sp.w, topY + sp.h);
      tg.addColorStop(0, "#eef1ec");
      tg.addColorStop(0.6, "#dce2dc");
      tg.addColorStop(1, "#bdc6c1");
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(sp.x, topY, sp.w, sp.h, [9, 9, 13, 13]);
      ctx.fill();
      ctx.strokeStyle = "rgba(80,96,90,0.3)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    });

    // Gumline brush position
    const brushX = lerp(-155, 145, sweep) + vibrate / scale;
    const brushY = -44 + Math.sin(sweep * Math.PI) * -6;

    // Biofilm plaque micro-particles along upper gum margin (fade away cleanly after brush passes)
    for (let i = 0; i < 22; i++) {
      const px = -190 + i * 18;
      const py = -52 + Math.sin(i * 1.4) * 5;
      const cleared = brushX > px + 6;
      const alpha = cleared ? 0.08 : 0.72;
      ctx.save();
      ctx.fillStyle = cleared ? `rgba(78,210,176,${alpha})` : `rgba(251,188,0,${alpha})`;
      ctx.shadowColor = cleared ? "transparent" : "rgba(251,188,0,0.5)";
      ctx.shadowBlur = cleared ? 0 : 7;
      ctx.beginPath();
      ctx.arc(px, py, cleared ? 2.2 : 3.6 + Math.sin(t * 4 + i) * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Active gingival glow under brush
    const bGlow = ctx.createRadialGradient(brushX, brushY - 6, 4, brushX, brushY - 6, 48);
    bGlow.addColorStop(0, "rgba(78,210,176,0.42)");
    bGlow.addColorStop(1, "rgba(78,210,176,0)");
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(brushX, brushY - 6, 48, 0, Math.PI * 2);
    ctx.fill();

    // Exact 45-degree protractor angle indicator
    ctx.save();
    ctx.translate(brushX - 24, brushY + 8);
    ctx.strokeStyle = "rgba(176,206,183,0.45)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(66, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#4ed2b0";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 38, -Math.PI * 0.25, 0);
    ctx.stroke();
    ctx.fillStyle = "#4ed2b0";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText("45°", 42, -14);
    ctx.restore();

    // Sleek Modern Articulated Toothbrush (ZERO ghosting, single crisp object!)
    ctx.save();
    ctx.translate(brushX, brushY);
    ctx.rotate(-0.22 + Math.sin(t * 28) * 0.015);

    // Bristles fanned toward 45° gumline
    for (let b = -4; b <= 4; b++) {
      const bx = b * 8.5;
      ctx.strokeStyle = b % 2 === 0 ? "rgba(235,255,248,0.92)" : "rgba(78,210,176,0.88)";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx + 12, 22);
      ctx.lineTo(bx - 12, -10);
      ctx.stroke();
    }

    // Brush head
    const headGrad = ctx.createLinearGradient(-46, 18, 48, 36);
    headGrad.addColorStop(0, "#d8efe6");
    headGrad.addColorStop(1, "#79b9a6");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.roundRect(-48, 16, 102, 20, 10);
    ctx.fill();

    // Sleek ergonomic handle extending to the right
    const handleGrad = ctx.createLinearGradient(50, 16, 260, 42);
    handleGrad.addColorStop(0, "#5fa38f");
    handleGrad.addColorStop(0.35, "#d8e9e2");
    handleGrad.addColorStop(1, "#2f6b5d");
    ctx.fillStyle = handleGrad;
    ctx.beginPath();
    ctx.moveTo(46, 19);
    ctx.lineTo(290, 6);
    ctx.lineTo(294, 34);
    ctx.lineTo(46, 33);
    ctx.closePath();
    ctx.fill();

    // Accent grip stripe
    ctx.fillStyle = "#173c33";
    ctx.beginPath();
    ctx.roundRect(128, 16, 98, 10, 5);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Bottom phase pill
    const pct = Math.round(sweep * 100);
    drawPill(ctx, W * 0.5, H - 30, `הסרת ביופילם בזווית 45°  •  רטט עדין (${pct}%)`, {
      align: "center",
      border: "rgba(78,210,176,0.45)",
      color: "#dffbf2"
    });
  }

  // 2) CAT-COW SPINE WAVE — Articulated Fluid Spine & 16 Glowing Vertebrae
  function renderCatCow(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "78,210,176");
    const cx = W * 0.5;
    const baseY = H * 0.78;
    const scale = Math.min(W / 860, H / 480);

    // Phase: -1 (Cow / Inhale / Extension) to +1 (Cat / Exhale / Flexion)
    const phase = Math.sin(t * 0.95);
    const isCat = phase > 0;
    const arch = phase * 58; // positive arches UP, negative dips DOWN

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(scale, scale);

    // Studio floor mat
    ctx.fillStyle = "rgba(78,210,176,0.08)";
    ctx.beginPath();
    ctx.roundRect(-295, -2, 590, 12, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(176,206,183,0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-295, 0);
    ctx.lineTo(295, 0);
    ctx.stroke();

    // Key anatomical landmarks (tabletop grounded hands & knees)
    const hipX = -125, hipY = -142 + phase * 8;
    const shX = 115, shY = -146 - phase * 6;
    const kneeX = -130, kneeY = -12;
    const footX = -225, footY = -12;
    const handX = 122, handY = -10;

    // Back spine spline control points
    const cp1x = -45, cp1y = hipY - arch * 1.15;
    const cp2x = 40, cp2y = shY - arch * 1.15;

    // Head moves gently with extension/flexion
    const headX = shX + 66 - (isCat ? phase * 10 : 0);
    const headY = shY - 22 + phase * 38;

    // Soft back body silhouette
    ctx.save();
    // Legs
    drawRoundLimb(ctx, hipX, hipY, kneeX, kneeY, 34, "rgba(165,190,180,0.22)", "rgba(176,206,183,0.34)");
    drawRoundLimb(ctx, kneeX, kneeY, footX, footY, 22, "rgba(165,190,180,0.20)", "rgba(176,206,183,0.3)");
    // Arms
    drawRoundLimb(ctx, shX, shY + 8, handX, handY, 26, "rgba(165,190,180,0.24)", "rgba(176,206,183,0.36)");
    // Hands
    ctx.fillStyle = "rgba(190,218,206,0.35)";
    ctx.beginPath();
    ctx.ellipse(handX + 10, handY + 2, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso volume (smooth enclosed shape following spine & belly)
    const torsoGrad = ctx.createLinearGradient(0, -240, 0, -70);
    torsoGrad.addColorStop(0, "rgba(182,216,204,0.26)");
    torsoGrad.addColorStop(1, "rgba(78,210,176,0.10)");
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = "rgba(195,228,214,0.48)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hipX - 18, hipY + 12);
    ctx.bezierCurveTo(cp1x, cp1y - 26, cp2x, cp2y - 24, shX + 18, shY - 10);
    ctx.quadraticCurveTo(shX + 34, shY + 24, shX + 6, shY + 46);
    ctx.bezierCurveTo(cp2x + 8, cp2y + 62, cp1x + 10, cp1y + 68, hipX - 6, hipY + 48);
    ctx.quadraticCurveTo(hipX - 32, hipY + 34, hipX - 18, hipY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck & Head
    drawRoundLimb(ctx, shX + 12, shY, headX - 10, headY, 24, "rgba(175,205,194,0.24)", "rgba(195,228,214,0.38)");
    ctx.fillStyle = "rgba(182,214,202,0.28)";
    ctx.strokeStyle = "rgba(195,228,214,0.52)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 28, 22, phase * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spine curve + 16 glowing individual vertebrae
    const waveU = (t * 0.55) % 1;
    const bezierPt = (u) => {
      const m = 1 - u;
      return {
        x: m*m*m*hipX + 3*m*m*u*cp1x + 3*m*u*u*cp2x + u*u*u*shX,
        y: m*m*m*hipY + 3*m*m*u*cp1y + 3*m*u*u*cp2y + u*u*u*shY
      };
    };

    // Spine luminous cord
    ctx.strokeStyle = isCat ? "rgba(78,210,176,0.62)" : "rgba(251,188,0,0.58)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const p = bezierPt(i / 32);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    // Vertebrae segments + traveling synovial pulse
    for (let i = 0; i < 15; i++) {
      const u = i / 14;
      const p = bezierPt(u);
      const pulseDist = Math.abs(u - waveU);
      const glowAmt = Math.max(0, 1 - pulseDist * 5.2);
      ctx.save();
      const baseCol = isCat ? "#4ed2b0" : "#fbbc00";
      ctx.fillStyle = glowAmt > 0.2 ? "#effffa" : baseCol;
      ctx.shadowColor = baseCol;
      ctx.shadowBlur = 8 + glowAmt * 16;
      ctx.beginPath();
      ctx.roundRect(p.x - 6, p.y - 6, 12, 12, 3.5);
      ctx.fill();
      ctx.restore();
    }

    drawJoint(ctx, kneeX, kneeY, 6, "#4ed2b0");
    drawJoint(ctx, handX, handY, 5, "#4ed2b0");
    ctx.restore();

    const label = isCat
      ? "נשיפה • קימור חתול (Cat) — שחרור חוליות"
      : "שאיפה • קיעור פרה (Cow) — פתיחת חזה";
    drawPill(ctx, W * 0.5, H - 30, label, {
      align: "center",
      border: isCat ? "rgba(78,210,176,0.48)" : "rgba(251,188,0,0.48)",
      color: isCat ? "#dffbf2" : "#fff4cf"
    });
  }

  // 3) SQUAT BIOMECHANICS — True Inverse Kinematics Side Profile
  function renderSquat(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "110,198,255");
    const cx = W * 0.5;
    const floorY = H * 0.81;
    const scale = Math.min(W / 860, H / 480);

    // 0 = standing tall, 1 = deep parallel squat
    const depth = easeInOutSine((Math.sin(t * 1.45 - Math.PI / 2) + 1) / 2);

    ctx.save();
    ctx.translate(cx, floorY);
    ctx.scale(scale, scale);

    // Floor platform
    ctx.strokeStyle = "rgba(176,206,183,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-240, 0);
    ctx.lineTo(240, 0);
    ctx.stroke();

    // Fixed mid-foot / ankle
    const ankleX = 6, ankleY = -14;
    const kneeX = lerp(12, 74, depth);
    const kneeY = lerp(-128, -104, depth);
    const hipX = lerp(0, -68, depth);
    const hipY = lerp(-242, -124, depth);
    const shX = lerp(4, 34, depth);
    const shY = lerp(-352, -238, depth);
    const headX = shX + lerp(2, 16, depth);
    const headY = shY - 38;
    const handX = shX + lerp(16, 128, depth);
    const handY = lerp(-252, shY + 4, depth);

    // Vertical Center-of-Mass plumb line over mid-foot
    ctx.save();
    ctx.strokeStyle = "rgba(78,210,176,0.42)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -370);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.restore();

    // Foot
    ctx.fillStyle = "rgba(190,224,212,0.5)";
    ctx.beginPath();
    ctx.roundRect(-14, -12, 56, 12, 6);
    ctx.fill();

    // Body segments
    drawRoundLimb(ctx, ankleX, ankleY, kneeX, kneeY, 24, "rgba(148,186,174,0.34)", "rgba(182,222,208,0.48)");
    drawRoundLimb(ctx, kneeX, kneeY, hipX, hipY, 32, "rgba(155,194,182,0.38)", "rgba(188,228,214,0.52)");
    drawRoundLimb(ctx, hipX, hipY, shX, shY, 36, "rgba(165,204,192,0.42)", "rgba(202,238,226,0.58)");
    drawRoundLimb(ctx, shX, shY + 10, handX, handY, 18, "rgba(150,192,180,0.34)", "rgba(185,224,210,0.45)");

    // Neutral spine highlight line
    ctx.save();
    ctx.strokeStyle = "#4ed2b0";
    ctx.shadowColor = "#4ed2b0";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shX, shY);
    ctx.stroke();
    ctx.restore();

    // Head
    ctx.fillStyle = "rgba(188,226,214,0.42)";
    ctx.strokeStyle = "rgba(210,242,230,0.68)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(headX, headY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Knee angle arc readout
    const kneeDeg = Math.round(lerp(178, 88, depth));
    ctx.save();
    ctx.strokeStyle = kneeDeg < 105 ? "#4ed2b0" : "#6ec6ff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, 34, Math.PI * 0.65, Math.PI * 1.25);
    ctx.stroke();
    ctx.fillStyle = "#e8fff8";
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.fillText(`${kneeDeg}°`, kneeX + 26, kneeY - 10);
    ctx.restore();

    drawJoint(ctx, hipX, hipY, 7, "#fbbc00");
    drawJoint(ctx, kneeX, kneeY, 7, "#4ed2b0");
    drawJoint(ctx, ankleX, ankleY, 6, "#6ec6ff");
    drawJoint(ctx, shX, shY, 6, "#4ed2b0");
    ctx.restore();

    drawPill(ctx, W * 0.5, H - 30, `זווית ברך: ${kneeDeg}°  •  גב נייטרלי מעל מרכז כף הרגל`, {
      align: "center",
      border: "rgba(110,198,255,0.45)"
    });
  }

  // 4) ERGONOMICS POSTURE — Live Transition + Cervical Load Bar (kg)
  function renderErgonomics(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "78,210,176");
    const cx = W * 0.48;
    const floorY = H * 0.81;
    const scale = Math.min(W / 860, H / 480);

    // 0 = neutral 90° ergonomic, 1 = forward-head slouch
    const slouch = easeInOutSine((Math.sin(t * 0.85 - Math.PI / 2) + 1) / 2);
    const bad = slouch > 0.52;
    const statusCol = slouch < 0.35 ? "#4ed2b0" : slouch < 0.68 ? "#fbbc00" : "#f07c74";
    const loadKg = Math.round(lerp(5, 22, slouch));

    ctx.save();
    ctx.translate(cx, floorY);
    ctx.scale(scale, scale);

    // Floor line
    ctx.strokeStyle = "rgba(176,206,183,0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-260, 0);
    ctx.lineTo(310, 0);
    ctx.stroke();

    // Minimalist Office Desk & Monitor (right side)
    ctx.fillStyle = "rgba(120,152,144,0.22)";
    ctx.fillRect(104, -144, 152, 10);
    ctx.fillRect(236, -134, 8, 134);
    // Monitor stand + screen
    ctx.fillStyle = "rgba(155,190,178,0.42)";
    ctx.fillRect(202, -190, 8, 46);
    ctx.fillRect(184, -148, 44, 4);
    ctx.fillStyle = "rgba(110,198,255,0.22)";
    ctx.strokeStyle = "rgba(110,198,255,0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(190, -286, 12, 102, 4);
    ctx.fill();
    ctx.stroke();

    // Ergonomic Chair
    ctx.strokeStyle = "rgba(150,180,172,0.45)";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-120, -108);
    ctx.lineTo(-42, -108);
    ctx.moveTo(-118, -110);
    ctx.lineTo(-126, -242);
    ctx.moveTo(-82, -104);
    ctx.lineTo(-82, 0);
    ctx.stroke();

    // Seated person geometry
    const footX = 52, footY = -8;
    const kneeX = 48, kneeY = -104;
    const hipX = -76, hipY = -118;
    const shX = lerp(-80, -34, slouch);
    const shY = lerp(-242, -220, slouch);
    const headX = shX + lerp(2, 54, slouch);
    const headY = shY - lerp(44, 24, slouch);

    // Ideal vertical plumb line from hip
    ctx.save();
    ctx.strokeStyle = "rgba(78,210,176,0.34)";
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hipX, -320);
    ctx.lineTo(hipX, -118);
    ctx.stroke();
    ctx.restore();

    // Limbs
    drawRoundLimb(ctx, kneeX, kneeY, footX, footY, 22, "rgba(150,184,174,0.35)", "rgba(190,224,212,0.42)");
    drawRoundLimb(ctx, hipX, hipY, kneeX, kneeY, 28, "rgba(155,192,182,0.38)", "rgba(196,230,218,0.45)");
    // Arm typing toward desk
    drawRoundLimb(ctx, shX + 6, shY + 14, shX + 18, -148, 17, "rgba(150,184,174,0.34)");
    drawRoundLimb(ctx, shX + 18, -148, 138, -148, 15, "rgba(150,184,174,0.34)");

    // Curved spine
    ctx.save();
    ctx.strokeStyle = statusCol;
    ctx.shadowColor = statusCol;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.quadraticCurveTo(lerp(-84, -92, slouch), lerp(-180, -172, slouch), shX, shY);
    ctx.quadraticCurveTo(lerp(-78, 12, slouch), lerp(-264, -228, slouch), headX - 8, headY + 14);
    ctx.stroke();
    ctx.restore();

    // Neck stress aura when slouching
    if (slouch > 0.25) {
      const stressR = 24 + slouch * 22;
      const sg = ctx.createRadialGradient(shX + 16, shY - 8, 4, shX + 16, shY - 8, stressR);
      sg.addColorStop(0, `rgba(240,124,116,${slouch * 0.52})`);
      sg.addColorStop(1, "rgba(240,124,116,0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(shX + 16, shY - 8, stressR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = "rgba(188,224,212,0.38)";
    ctx.strokeStyle = statusCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 24, 27, slouch * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawJoint(ctx, hipX, hipY, 6, "#4ed2b0");
    drawJoint(ctx, shX, shY, 6, statusCol);
    drawJoint(ctx, kneeX, kneeY, 6, "#4ed2b0");

    // Live Cervical Load Meter card (left side)
    const mx = -280, my = -310, mw = 112, mh = 152;
    ctx.fillStyle = "rgba(10,18,16,0.72)";
    ctx.strokeStyle = "rgba(176,206,183,0.22)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#b9d4c7";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("עומס צווארי", mx + mw / 2, my + 24);
    ctx.fillStyle = statusCol;
    ctx.font = "800 26px system-ui, sans-serif";
    ctx.fillText(`${loadKg} kg`, mx + mw / 2, my + 58);

    // Vertical gauge bar
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.roundRect(mx + 42, my + 74, 28, 62, 8);
    ctx.fill();
    const fillH = Math.max(12, slouch * 56 + 6);
    ctx.fillStyle = statusCol;
    ctx.beginPath();
    ctx.roundRect(mx + 42, my + 74 + (62 - fillH), 28, fillH, 8);
    ctx.fill();

    ctx.restore();

    drawPill(
      ctx, W * 0.5, H - 30,
      bad ? `רכינה למסך — עומס מוגבר על הצוואר (~${loadKg} ק״ג)` : `ישיבה תקנית 90° — אוזן בקו הכתף (~${loadKg} ק״ג)`,
      { align: "center", border: bad ? "rgba(240,124,116,0.52)" : "rgba(78,210,176,0.52)", color: bad ? "#ffd8d5" : "#dffbf2" }
    );
  }

  // 5) DIAPHRAGMATIC BREATHING (4-4-6 Exact Pacing)
  function renderBreathing(ctx, W, H, t) {
    const cycle = t % 14;
    let expand = 0;
    let phaseLabel = "שאיפה עמוקה מהאף";
    let remain = 4;
    let accent = "78,210,176";
    if (cycle < 4) {
      expand = easeInOutSine(cycle / 4);
      phaseLabel = "שאיפה מהאף — הבטן מתרחבת";
      remain = Math.ceil(4 - cycle);
      accent = "78,210,176";
    } else if (cycle < 8) {
      expand = 1;
      phaseLabel = "עצירה רכה ללא מאמץ";
      remain = Math.ceil(8 - cycle);
      accent = "110,198,255";
    } else {
      expand = 1 - easeInOutSine((cycle - 8) / 6);
      phaseLabel = "נשיפה איטית וממושכת";
      remain = Math.ceil(14 - cycle);
      accent = "176,206,183";
    }

    drawStudioBackdrop(ctx, W, H, accent);
    const cx = W * 0.5;
    const cy = H * 0.48;
    const scale = Math.min(W / 860, H / 480);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Outer ambient concentric aura rings
    for (let i = 3; i >= 1; i--) {
      const r = 112 + i * 28 + expand * (20 + i * 8);
      ctx.fillStyle = `rgba(${accent},${0.045 + expand * 0.03})`;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Trachea
    ctx.strokeStyle = "rgba(195,235,222,0.55)";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(0, -48);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${accent},0.75)`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(0, -48);
    ctx.stroke();

    // Left & Right Glowing Anatomical Lung Lobes
    const lxScale = 0.88 + expand * 0.24;
    const lyScale = 0.90 + expand * 0.20;
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.scale(side * lxScale, lyScale);
      const lg = ctx.createRadialGradient(48, 0, 12, 48, 8, 96);
      lg.addColorStop(0, `rgba(${accent},0.62)`);
      lg.addColorStop(0.65, `rgba(${accent},0.28)`);
      lg.addColorStop(1, `rgba(${accent},0.10)`);
      ctx.fillStyle = lg;
      ctx.strokeStyle = `rgba(${accent},0.85)`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(12, -62);
      ctx.bezierCurveTo(64, -96, 118, -32, 108, 42);
      ctx.bezierCurveTo(100, 96, 36, 98, 12, 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Delicate inner bronchiole branches
      ctx.strokeStyle = "rgba(235,255,248,0.42)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, -44); ctx.quadraticCurveTo(44, -22, 66, -34);
      ctx.moveTo(28, -28); ctx.quadraticCurveTo(56, 8, 76, 18);
      ctx.moveTo(22, 6); ctx.quadraticCurveTo(44, 34, 62, 54);
      ctx.stroke();
      ctx.restore();
    });

    // Diaphragm Dome (descends on inhale!)
    const diaY = lerp(84, 118, expand);
    const diaArch = lerp(24, 6, expand);
    ctx.save();
    ctx.strokeStyle = "#fbbc00";
    ctx.shadowColor = "#fbbc00";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-124, diaY + 12);
    ctx.quadraticCurveTo(0, diaY - diaArch * 2, 124, diaY + 12);
    ctx.stroke();
    ctx.restore();

    // Oxygen micro-particles flowing smoothly in/out
    const dir = cycle < 4 ? 1 : cycle < 8 ? 0 : -1;
    for (let i = 0; i < 8; i++) {
      const pT = ((t * 0.7 + i * 0.125) % 1);
      const yPos = dir === -1 ? lerp(40, -140, pT) : lerp(-140, 40, pT);
      const spread = yPos > -48 ? (i % 2 === 0 ? -1 : 1) * (yPos + 48) * 0.52 : 0;
      const alpha = dir === 0 ? 0.35 : Math.sin(pT * Math.PI) * 0.85;
      ctx.fillStyle = `rgba(235,255,248,${alpha})`;
      ctx.beginPath();
      ctx.arc(spread, yPos, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center pacing countdown
    ctx.fillStyle = "#eafff7";
    ctx.font = "800 32px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(remain), 0, 12);

    ctx.restore();

    drawPill(ctx, W * 0.5, H - 30, `${phaseLabel} (${remain} ש׳)  •  קצב 4-4-6`, {
      align: "center",
      border: `rgba(${accent},0.55)`
    });
  }

  // 6) EYE 20-20-20 — Smooth Figure-8 Tracking & Gentle Blink
  function renderEyeRelax(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "110,198,255");
    const cx = W * 0.5;
    const cy = H * 0.48;
    const scale = Math.min(W / 860, H / 480);

    // Figure-8 infinity path target
    const u = t * 1.1;
    const tx = Math.sin(u) * 140;
    const ty = Math.sin(u * 2) * 34;

    // Periodic gentle blink
    const blinkCycle = t % 5.2;
    const blinkAmt = blinkCycle > 4.8 ? Math.sin(((blinkCycle - 4.8) / 0.4) * Math.PI) : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Faint infinity pursuit guide path
    ctx.strokeStyle = "rgba(110,198,255,0.22)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      const px = Math.sin(a) * 140;
      const py = Math.sin(a * 2) * 34;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Eye outer almond aperture
    const openH = 74 * (1 - blinkAmt * 0.94);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-162, 0);
    ctx.quadraticCurveTo(0, -openH * 1.7, 162, 0);
    ctx.quadraticCurveTo(0, openH * 1.7, -162, 0);
    ctx.closePath();
    ctx.fillStyle = "rgba(220,234,230,0.92)";
    ctx.fill();
    ctx.clip();

    // Iris follows target smoothly
    const ix = tx * 0.36;
    const iy = ty * 0.36;
    const irisGrad = ctx.createRadialGradient(ix, iy, 8, ix, iy, 54);
    irisGrad.addColorStop(0, "#102826");
    irisGrad.addColorStop(0.35, "#3a9a8c");
    irisGrad.addColorStop(0.75, "#235f5b");
    irisGrad.addColorStop(1, "#122f2d");
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ix, iy, 52, 0, Math.PI * 2);
    ctx.fill();

    // Delicate radial iris fibers
    ctx.strokeStyle = "rgba(130,224,205,0.28)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(ang) * 21, iy + Math.sin(ang) * 21);
      ctx.lineTo(ix + Math.cos(ang) * 48, iy + Math.sin(ang) * 48);
      ctx.stroke();
    }

    // Pupil + specular highlight
    ctx.fillStyle = "#081211";
    ctx.beginPath();
    ctx.arc(ix, iy, 19 + Math.sin(t * 1.2) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(ix - 12, iy - 13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Eye rim contour
    ctx.strokeStyle = "rgba(176,206,183,0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-162, 0);
    ctx.quadraticCurveTo(0, -openH * 1.7, 162, 0);
    ctx.quadraticCurveTo(0, openH * 1.7, -162, 0);
    ctx.stroke();

    // Moving gaze focus target dot
    ctx.save();
    ctx.fillStyle = "#4ed2b0";
    ctx.shadowColor = "#4ed2b0";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    drawPill(
      ctx, W * 0.5, H - 30,
      blinkAmt > 0.35 ? "מצמוץ עדין לרענון שכבת הדמעות" : "עקבו בעדינות אחר הנקודה • מנוחה כל 20 דק׳ ל-20 ש׳",
      { align: "center", border: "rgba(110,198,255,0.48)" }
    );
  }

  // 7) NECK MOBILITY — Smooth Axial Chin Tuck (C1–C7)
  function renderNeckMobility(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "78,210,176");
    const cx = W * 0.5;
    const baseY = H * 0.80;
    const scale = Math.min(W / 860, H / 480);
    const tuck = easeInOutSine((Math.sin(t * 1.15 - Math.PI / 2) + 1) / 2);

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(scale, scale);

    // Ideal alignment plumb line
    ctx.strokeStyle = "rgba(78,210,176,0.36)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -340);
    ctx.lineTo(0, -10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Torso / Shoulders base
    drawRoundLimb(ctx, 0, -20, 0, -120, 86, "rgba(155,192,182,0.22)", "rgba(186,222,210,0.36)");

    // Head glides horizontally backward into axial alignment
    const hx = lerp(52, 0, tuck);
    const hy = -246;
    drawRoundLimb(ctx, 0, -120, hx, hy + 26, 36, "rgba(158,198,186,0.28)", "rgba(195,230,218,0.42)");

    // Glowing 7 Cervical Vertebrae (C1–C7)
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      const vx = lerp(0, hx - 8, f);
      const vy = lerp(-124, hy + 22, f);
      const col = tuck > 0.6 ? "#4ed2b0" : "#fbbc00";
      ctx.save();
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(vx - 7, vy - 5, 14, 10, 3);
      ctx.fill();
      ctx.restore();
    }

    // Head profile
    ctx.fillStyle = "rgba(182,218,206,0.34)";
    ctx.strokeStyle = tuck > 0.6 ? "#4ed2b0" : "rgba(210,238,226,0.55)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(hx + 8, hy, 44, 52, lerp(0.14, 0, tuck), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Horizontal retraction arrow cue
    ctx.strokeStyle = "#4ed2b0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx + 74, hy + 18);
    ctx.lineTo(hx + 34, hy + 18);
    ctx.lineTo(hx + 44, hy + 10);
    ctx.moveTo(hx + 34, hy + 18);
    ctx.lineTo(hx + 44, hy + 26);
    ctx.stroke();

    ctx.restore();

    drawPill(
      ctx, W * 0.5, H - 30,
      tuck > 0.6 ? "Chin Tuck פעיל — 7 חוליות הצוואר מיושרות" : "משכו סנטר בעדינות אופקית אחורה",
      { align: "center", border: "rgba(78,210,176,0.48)" }
    );
  }

  // 8) UV SKIN PROTECTION — Layered Cross-Section & SPF 30+ Deflection
  function renderUvSkin(ctx, W, H, t) {
    drawStudioBackdrop(ctx, W, H, "251,188,0");
    const cx = W * 0.5;
    const scale = Math.min(W / 860, H / 480);
    const shieldOn = (Math.floor(t / 4.5) % 2) === 0;

    ctx.save();
    ctx.translate(cx, H * 0.56);
    ctx.scale(scale, scale);

    const w = 520, x0 = -w / 2;

    // Skin Layers
    // Epidermis
    ctx.fillStyle = "#b5856c";
    ctx.beginPath();
    ctx.roundRect(x0, -28, w, 46, [12, 12, 0, 0]);
    ctx.fill();
    // Dermis
    ctx.fillStyle = "#8a4e4c";
    ctx.fillRect(x0, 18, w, 72);
    // Hypodermis
    ctx.fillStyle = "#5a3231";
    ctx.beginPath();
    ctx.roundRect(x0, 90, w, 42, [0, 0, 12, 12]);
    ctx.fill();

    // Subtle layer labels (right side)
    ctx.fillStyle = "rgba(255,244,230,0.85)";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("אפידרמיס", x0 + w - 14, -2);
    ctx.fillText("דרמיס (קולגן)", x0 + w - 14, 58);
    ctx.fillText("תת-עור", x0 + w - 14, 114);

    // SPF 30+ Protective Barrier Film
    if (shieldOn) {
      const sg = ctx.createLinearGradient(0, -48, 0, -28);
      sg.addColorStop(0, "rgba(78,210,176,0.18)");
      sg.addColorStop(1, "rgba(78,210,176,0.72)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(x0 - 8, -44, w + 16, 16, 8);
      ctx.fill();
      ctx.strokeStyle = "#4ed2b0";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Animated UV-A (deep) & UV-B (short) rays
    for (let i = 0; i < 6; i++) {
      const rx = -190 + i * 74;
      const isUva = i % 2 === 0;
      const phase = ((t * 0.9 + i * 0.17) % 1);
      const col = isUva ? "#fbbc00" : "#6ec6ff";

      ctx.save();
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";

      if (shieldOn) {
        // Incoming & reflected off SPF shield
        const yEnd = -44;
        ctx.beginPath();
        ctx.moveTo(rx - 36, -158);
        ctx.lineTo(rx, yEnd);
        ctx.lineTo(rx + 36, -158);
        ctx.globalAlpha = 0.35 + Math.sin(phase * Math.PI) * 0.6;
        ctx.stroke();
      } else {
        // Penetrating into skin layers
        const maxDepth = isUva ? 74 : 2;
        const py = lerp(-158, maxDepth, phase);
        ctx.beginPath();
        ctx.moveTo(rx - 22, py - 42);
        ctx.lineTo(rx, py);
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    drawPill(
      ctx, W * 0.5, H - 30,
      shieldOn ? "🛡️ שכבת SPF 30+ פעילה — קרני UV מוחזרות" : "⚠️ ללא הגנה — UV-A חודר לעומק הדרמיס",
      { align: "center", border: shieldOn ? "rgba(78,210,176,0.52)" : "rgba(251,188,0,0.55)" }
    );
  }

  const RENDERERS = {
    "dental-bass": renderDentalBass,
    "cat-cow": renderCatCow,
    "squat-biomech": renderSquat,
    "ergo-posture": renderErgonomics,
    "breath-sleep": renderBreathing,
    "eye-relax": renderEyeRelax,
    "neck-mobility": renderNeckMobility,
    "uv-skin": renderUvSkin
  };

  // Track active loops cleanly per mount container
  const activeCleanups = new WeakMap();
  function stopContainer(el) {
    const fn = activeCleanups.get(el);
    if (typeof fn === "function") { fn(); activeCleanups.delete(el); }
  }

  function mountStudioViewer(container, model) {
    if (!container || !model) return;
    stopContainer(container);

    let mode = "motion"; // "motion" | "studio3d" | "compare"
    let playing = true;
    let speed = 1.0;
    let showPins = true;
    let activePinIdx = -1;
    let zoom = 1;
    let rafId = null;

    const cleanup = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    };
    activeCleanups.set(container, cleanup);

    const buildModeTabs = () => `
      <div class="lab3d-mode-tabs" role="tablist">
        <button type="button" class="btn btn-xs ${mode === "motion" ? "btn-primary" : ""}" data-set-mode="motion">🎬 אנימציה חלקה 60fps</button>
        <button type="button" class="btn btn-xs ${mode === "studio3d" ? "btn-primary" : ""}" data-set-mode="studio3d">🖼️ הדמיית 3D נקייה</button>
        ${model.compare ? `<button type="button" class="btn btn-xs ${mode === "compare" ? "btn-primary" : ""}" data-set-mode="compare">↔ לפני / אחרי</button>` : ""}
      </div>`;

    const bindModeTabs = () => {
      container.querySelectorAll("[data-set-mode]").forEach((b) => {
        b.onclick = () => {
          const next = b.getAttribute("data-set-mode");
          if (next === mode) return;
          cleanup();
          mode = next;
          renderMode();
        };
      });
    };

    const renderMotion = () => {
      container.innerHTML = `
        <div class="lab3d-studio-frame" data-motion-frame>
          <canvas class="lab3d-motion-canvas" aria-label="${esc(model.title)}"></canvas>
          <div class="lab3d-hud-top">
            <span class="lab3d-badge-glass">● 60fps • נקי וללא קפיצות</span>
            <span class="lab3d-drag-hint">${esc(model.badge)}</span>
          </div>
          <div class="lab3d-controls-bar">
            ${buildModeTabs()}
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-xs btn-soft" data-m-toggle>${playing ? "⏸ השהה" : "▶ הפעל"}</button>
              <button type="button" class="btn btn-xs ${speed === 0.5 ? "btn-soft" : ""}" data-m-speed="0.5">0.5×</button>
              <button type="button" class="btn btn-xs ${speed === 1 ? "btn-soft" : ""}" data-m-speed="1">1×</button>
              <button type="button" class="btn btn-xs ${speed === 1.5 ? "btn-soft" : ""}" data-m-speed="1.5">1.5×</button>
            </div>
          </div>
        </div>`;

      bindModeTabs();
      const canvas = container.querySelector("canvas");
      const ctx = canvas.getContext("2d");
      const drawFn = RENDERERS[model.id] || renderDentalBass;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(320, Math.round(rect.width));
        const h = Math.max(200, Math.round(rect.height));
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        return { w, h, dpr };
      };

      let simT = 0;
      let lastTs = performance.now();
      const loop = (now) => {
        if (!document.body.contains(canvas)) { cleanup(); return; }
        const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;
        if (playing) simT += dt * speed;
        const { w, h, dpr } = resize();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawFn(ctx, w, h, simT);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);

      const tBtn = container.querySelector("[data-m-toggle]");
      tBtn.onclick = () => {
        playing = !playing;
        tBtn.textContent = playing ? "⏸ השהה" : "▶ הפעל";
      };
      container.querySelectorAll("[data-m-speed]").forEach((b) => {
        b.onclick = () => {
          speed = Number(b.getAttribute("data-m-speed")) || 1;
          container.querySelectorAll("[data-m-speed]").forEach((x) => x.classList.toggle("btn-soft", x === b));
        };
      });
    };

    const renderStudio3D = () => {
      container.innerHTML = `
        <div class="lab3d-studio-frame">
          <div class="lab3d-studio-tilt">
            <img class="lab3d-studio-img" src="${esc(model.img)}" alt="${esc(model.title)}" draggable="false" style="transform:scale(${zoom.toFixed(2)});">
            <div class="lab3d-pins-layer" data-pins-layer ${showPins ? "" : "hidden"}>
              ${(model.hotspots || []).map((h, i) => `
                <button type="button" class="lab3d-pin" style="left:${h.x}%;top:${h.y}%;" data-pin="${i}" aria-label="${esc(h.title)}">
                  <span class="lab3d-pin-dot"></span>
                </button>`).join("")}
            </div>
            <div class="lab3d-pin-tooltip" data-pin-tip hidden></div>
          </div>
          <div class="lab3d-hud-top">
            <span class="lab3d-badge-glass">🖼️ תמונת סטודיו 3D נקייה</span>
            <span class="lab3d-drag-hint">לחצו על הנקודות להסבר אנטומי</span>
          </div>
          <div class="lab3d-controls-bar">
            ${buildModeTabs()}
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-xs btn-soft" data-pins-toggle>${showPins ? "📍 הסתר נקודות" : "📍 הצג נקודות"}</button>
              <button type="button" class="btn btn-xs" data-zoom-in>+</button>
              <button type="button" class="btn btn-xs" data-zoom-out>−</button>
            </div>
          </div>
        </div>`;

      bindModeTabs();
      const img = container.querySelector(".lab3d-studio-img");
      const pinsLayer = container.querySelector("[data-pins-layer]");
      const tip = container.querySelector("[data-pin-tip]");
      container.querySelector("[data-zoom-in]").onclick = () => { zoom = Math.min(1.6, zoom + 0.15); img.style.transform = `scale(${zoom.toFixed(2)})`; };
      container.querySelector("[data-zoom-out]").onclick = () => { zoom = Math.max(1, zoom - 0.15); img.style.transform = `scale(${zoom.toFixed(2)})`; };
      const pBtn = container.querySelector("[data-pins-toggle]");
      pBtn.onclick = () => {
        showPins = !showPins;
        pinsLayer.hidden = !showPins;
        if (!showPins) tip.hidden = true;
        pBtn.textContent = showPins ? "📍 הסתר נקודות" : "📍 הצג נקודות";
      };
      container.querySelectorAll("[data-pin]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const idx = Number(btn.getAttribute("data-pin"));
          if (activePinIdx === idx && !tip.hidden) { tip.hidden = true; activePinIdx = -1; return; }
          activePinIdx = idx;
          const h = model.hotspots[idx];
          tip.innerHTML = `<strong>${esc(h.title)}</strong><span>${esc(h.desc)}</span>`;
          tip.hidden = false;
        };
      });
    };

    const renderCompare = () => {
      let splitPct = 50;
      container.innerHTML = `
        <div class="lab3d-studio-frame lab3d-compare-frame">
          <div class="lab3d-compare-stage" data-compare-stage>
            <img class="lab3d-studio-img" src="${esc(model.compare.goodSrc)}" alt="${esc(model.compare.goodLabel)}" draggable="false">
            <div class="lab3d-compare-overlay" data-compare-overlay style="clip-path:inset(0 ${100 - splitPct}% 0 0);">
              <img class="lab3d-studio-img" src="${esc(model.compare.badSrc)}" alt="${esc(model.compare.badLabel)}" draggable="false">
            </div>
            <div class="lab3d-compare-handle" data-compare-handle style="left:${splitPct}%;"><span class="lab3d-compare-knob">↔</span></div>
            <span class="lab3d-compare-tag bad">${esc(model.compare.badLabel)}</span>
            <span class="lab3d-compare-tag good">${esc(model.compare.goodLabel)}</span>
          </div>
          <div class="lab3d-controls-bar">
            ${buildModeTabs()}
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-xs btn-soft" data-cmp-set="0">✅ תקינה</button>
              <button type="button" class="btn btn-xs" data-cmp-set="50">↔ 50/50</button>
              <button type="button" class="btn btn-xs btn-danger" data-cmp-set="100">⚠️ רכינה</button>
            </div>
          </div>
        </div>`;

      bindModeTabs();
      const stage = container.querySelector("[data-compare-stage]");
      const overlay = container.querySelector("[data-compare-overlay]");
      const handle = container.querySelector("[data-compare-handle]");
      const setSplit = (pct) => {
        splitPct = clamp(pct, 0, 100);
        overlay.style.clipPath = `inset(0 ${100 - splitPct}% 0 0)`;
        handle.style.left = `${splitPct}%`;
      };
      let dragging = false;
      const moveAt = (cx) => {
        const r = stage.getBoundingClientRect();
        if (r.width) setSplit(((cx - r.left) / r.width) * 100);
      };
      stage.addEventListener("pointerdown", (e) => { dragging = true; moveAt(e.clientX); });
      const onMove = (e) => { if (dragging) moveAt(e.clientX); };
      const onUp = () => { dragging = false; };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      container.querySelectorAll("[data-cmp-set]").forEach((b) => {
        b.onclick = () => setSplit(Number(b.getAttribute("data-cmp-set")));
      });
      activeCleanups.set(container, () => {
        cleanup();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      });
    };

    const renderMode = () => {
      if (mode === "studio3d") renderStudio3D();
      else if (mode === "compare" && model.compare) renderCompare();
      else renderMotion();
    };
    renderMode();
  }

  function mountSimpleTimer(host, seconds, label, quadrantMode) {
    if (!host) return;
    let rem = seconds, id = null;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const qText = (s) => {
      const q = Math.min(4, Math.floor((seconds - s) / 30) + 1);
      return ["", "רבע 1: עליון ימין", "רבע 2: עליון שמאל", "רבע 3: תחתון שמאל", "רבע 4: תחתון ימין"][q];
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
        </div>`;
      host.querySelector("[data-t-toggle]").onclick = () => {
        if (id) { clearInterval(id); id = null; render(); return; }
        if (rem <= 0) rem = seconds;
        id = setInterval(() => {
          if (!document.body.contains(host)) { clearInterval(id); return; }
          rem--;
          if (rem <= 0) { rem = 0; clearInterval(id); id = null; }
          render();
        }, 1000);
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
          <circle cx="122" cy="44" r="4" fill="#f5be41"/><circle cx="204" cy="40" r="4" fill="#f5be41"/>
          <circle cx="282" cy="36" r="4" fill="#f5be41"/><circle cx="340" cy="34" r="4" fill="#f5be41"/>
          <text x="58" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 1</text>
          <text x="142" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 2</text>
          <text x="224" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 3</text>
          <text x="302" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 4</text>
          <text x="368" y="105" font-size="9" fill="currentColor" opacity="0.65">מחזור 5</text>
        </svg>
        <div style="font-size:0.78rem;color:var(--text-muted);margin-top:6px;">
          שינה עמוקה בולטת במחצית הראשונה של הלילה (שיקום פיזי), ו-REM מתארך לקראת הבוקר (זיכרון וויסות רגשי).
        </div>
      </div>`;
  }

  function renderModelCardInto(slot, model, opts = {}) {
    if (!slot || !model) return;
    const isCollapsed = Boolean(opts.collapsed);
    const onCollapse = opts.onCollapse;
    if (isCollapsed) {
      stopContainer(slot);
      slot.innerHTML = `
        <div class="lab3d-collapsed-bar">
          <button type="button" class="lab3d-launch-chip lab3d-expand-btn" data-toggle-collapse>
            ${model.icon} פתח הדמיה: ${esc(model.title)} ⤢
          </button>
        </div>`;
      slot.querySelector("[data-toggle-collapse]").onclick = () => onCollapse?.(false);
      return;
    }

    const buildInline = window.buildInlineVideoCardHtml;
    const bindInline = window.bindInlineVideoBoxes;
    const videosHtml = (model.videos || []).length && typeof buildInline === "function"
      ? `<div class="lab3d-videos-grid">${model.videos.map((v) => buildInline(v.url, v.title)).join("")}</div>`
      : "";
    const extraHtml = model.extraType === "sleep-chart" ? renderSleepCyclesSvg() : "";

    slot.innerHTML = `
      <article class="card lab3d-main-card">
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
        <div class="lab3d-viewer-mount"></div>
        <div class="lab3d-timer-mount"></div>
        <div class="lab3d-info-grid">
          <div class="lab3d-steps-box">
            <h4>✅ שלבי ביצוע ודגשים</h4>
            <ul class="guide-points">${model.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
          </div>
          <div class="lab3d-science-box">
            <h4>🔬 ביסוס מדעי ועדכני</h4>
            <p>${esc(model.science)}</p>
            ${extraHtml}
          </div>
        </div>
        ${videosHtml ? `<div class="lab3d-video-section"><h4>🎬 סרטוני הדרכה קשורים (נגינה ישירות באתר)</h4>${videosHtml}</div>` : ""}
      </article>`;

    slot.querySelector("[data-toggle-collapse]").onclick = () => onCollapse?.(true);
    mountStudioViewer(slot.querySelector(".lab3d-viewer-mount"), model);

    const timerHost = slot.querySelector(".lab3d-timer-mount");
    if (model.extraType === "dental-timer") mountSimpleTimer(timerHost, 120, "טיימר צחצוח Bass (2 דקות • 30 ש׳ לכל רבע)", true);
    else if (model.extraType === "eye-timer") mountSimpleTimer(timerHost, 20, "טיימר מנוחה לעיניים 20-20-20 (20 שניות מבט רחוק)", false);
    else if (model.extraType === "wall-timer") mountSimpleTimer(timerHost, 45, "טיימר Wall Sit איזומטרי (45 שניות)", false);
    else if (model.extraType === "sun-timer") mountSimpleTimer(timerHost, 900, "טיימר חשיפה מבוקרת לשמש (15 דקות)", false);

    if (typeof bindInline === "function") bindInline(slot);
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
    if (!host) return;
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
          <p style="margin:0 0 10px;font-size:0.86rem;color:var(--text-muted);">התאימו את ההרגל לתרומה המדעית המוכחת שלו:</p>
          <div class="lab3d-game-q">${esc(pair[0])}</div>
          <div class="lab3d-game-opts">${options.map((opt) => `<button type="button" class="btn btn-sm" data-ans="${esc(opt)}">${esc(opt)}</button>`).join("")}</div>
          <div id="labGameFeedback" style="font-size:0.82rem;margin-top:8px;min-height:1.2em;"></div>
        </div>`;
      host.querySelectorAll("[data-ans]").forEach((btn) => {
        btn.onclick = () => {
          const ok = btn.getAttribute("data-ans") === pair[1];
          const fb = host.querySelector("#labGameFeedback");
          if (ok) { score += 10; streak++; fb.style.color = "#4ed2b0"; fb.textContent = "✅ מדויק! ממשיכים לאתגר הבא..."; setTimeout(() => { idx++; draw(); }, 700); }
          else { streak = 0; fb.style.color = "#f07c74"; fb.textContent = "לא הפעם — נסו שוב."; }
        };
      });
    };
    draw();
  }

  function renderEveningOffload(host) {
    if (!host) return;
    const saved = loadLabState();
    const goals = saved.goals || ["", "", ""];
    const grats = saved.grats || ["", "", ""];
    host.innerHTML = `
      <div class="lab3d-tool-card">
        <h4 style="margin:0 0 6px;">📝 סדר בראש לפני שינה — אפקט זייגרניק והוקרת תודה</h4>
        <p style="margin:0 0 10px;font-size:0.83rem;color:var(--text-muted);">כתיבת 3 מטרות למחר משחררת את המוח ממשימות פתוחות ומאיצה הירדמות. נשמר פרטית בדפדפן שלך.</p>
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
      </div>`;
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
        <p style="margin:0 0 10px;font-size:0.83rem;color:var(--text-muted);">אכילת סיבים וירקות תחילה, אחר כך חלבון ושומן טוב ורק לבסוף פחמימות, מפחיתה משמעותית את קפיצת הסוכר שלאחר הארוחה:</p>
        <div class="lab3d-seq-steps">
          <span class="tag-pill">1️⃣ ירקות וסיבים</span><span>←</span>
          <span class="tag-pill blue">2️⃣ חלבון ושומן איכותי</span><span>←</span>
          <span class="tag-pill warm">3️⃣ פחמימות ומתוק</span>
        </div>
        <svg viewBox="0 0 420 96" style="width:100%;height:auto;margin-top:10px;border-radius:10px;background:rgba(47,156,136,0.07);">
          <path d="M18,76 Q95,12 165,70 T390,74" fill="none" stroke="#eb7a72" stroke-width="2.5" stroke-dasharray="5,4"/>
          <path d="M18,76 Q115,44 210,64 T390,72" fill="none" stroke="#4ed2b0" stroke-width="3.2"/>
          <text x="86" y="24" font-size="10" fill="#f08981" font-weight="700">פחמימות תחילה (קפיצה חדה)</text>
          <text x="200" y="54" font-size="10" fill="#63e0be" font-weight="700">ירקות→חלבון→פחמימות (עקומה מתונה ✓)</text>
        </svg>
      </div>`;
  }

  let activeCat = "הכל";
  let activeModelId = MODELS[0].id;
  let isViewerCollapsed = false;

  function updateSelectedCardUI(view) {
    const filtered = MODELS.filter((m) => activeCat === "הכל" || m.category === activeCat);
    if (!filtered.some((m) => m.id === activeModelId)) activeModelId = filtered[0]?.id || MODELS[0].id;
    const model = MODELS.find((m) => m.id === activeModelId) || MODELS[0];

    const grid = view.querySelector("#lab3dSelectorGrid");
    if (grid) {
      grid.innerHTML = filtered.map((m) => `
        <button type="button" class="lab3d-pick-card ${m.id === model.id ? "is-selected" : ""}" data-pick-model="${esc(m.id)}">
          <img class="lab3d-pick-thumb" src="${esc(m.img)}" alt="" loading="lazy">
          <span class="lab3d-pick-body">
            <strong>${m.icon} ${esc(m.title)}</strong>
            <small>${esc(m.category)} • ${esc(m.badge)}</small>
          </span>
        </button>`).join("");
      grid.querySelectorAll("[data-pick-model]").forEach((b) => {
        b.onclick = () => {
          activeModelId = b.getAttribute("data-pick-model");
          isViewerCollapsed = false;
          grid.querySelectorAll(".lab3d-pick-card").forEach((c) => c.classList.toggle("is-selected", c.getAttribute("data-pick-model") === activeModelId));
          const slot = view.querySelector("#lab3dViewerSlot");
          const sel = MODELS.find((x) => x.id === activeModelId);
          const tog = (col) => { isViewerCollapsed = col; renderModelCardInto(slot, sel, { collapsed: col, onCollapse: tog }); };
          renderModelCardInto(slot, sel, { collapsed: false, onCollapse: tog });
        };
      });
    }

    const slot = view.querySelector("#lab3dViewerSlot");
    if (slot) {
      const toggleCollapse = (col) => {
        isViewerCollapsed = col;
        renderModelCardInto(slot, model, { collapsed: col, onCollapse: toggleCollapse });
      };
      renderModelCardInto(slot, model, { collapsed: isViewerCollapsed, onCollapse: toggleCollapse });
    }
  }

  function renderLab3D() {
    const view = document.getElementById("view-lab3d");
    if (!view) return;
    const cats = ["הכל", ...new Set(MODELS.map((m) => m.category))];
    view.innerHTML = `
      <div class="calm-banner">
        <div>
          <div class="eyebrow">WellDone 3D &amp; Motion Lab</div>
          <h2>🧊 מעבדת הדמיות חלקות (60fps) ותנועה אנטומית</h2>
          <p>אנימציות סטודיו חלקות, חדות וללא שום מריחה או הבהוב — עם מעבר בלחיצה אחת להדמיית 3D נקייה, השוואת לפני/אחרי ליציבה וכפתור צמצום.</p>
        </div>
      </div>
      <div class="filter-pills" id="lab3dCatPills">
        ${cats.map((c) => `<button type="button" class="filter-pill ${c === activeCat ? "active" : ""}" data-lcat="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>
      <div class="lab3d-selector-grid" id="lab3dSelectorGrid"></div>
      <div id="lab3dViewerSlot"></div>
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
      <div class="lab3d-library-grid" id="labVideoLibrary"></div>`;

    view.querySelectorAll("[data-lcat]").forEach((b) => {
      b.onclick = () => {
        activeCat = b.getAttribute("data-lcat");
        view.querySelectorAll("[data-lcat]").forEach((p) => p.classList.toggle("active", p.getAttribute("data-lcat") === activeCat));
        updateSelectedCardUI(view);
      };
    });
    updateSelectedCardUI(view);
    renderBrainGame(view.querySelector("#labBrainGameHost"));
    renderEveningOffload(view.querySelector("#labEveningHost"));

    const buildInline = window.buildInlineVideoCardHtml;
    const bindInline = window.bindInlineVideoBoxes;
    const lib = view.querySelector("#labVideoLibrary");
    const libVideos = [
      { url: "https://youtu.be/XMsBC9-vSDs", title: "מתיחת כתפיים וצוואר" },
      { url: "https://youtu.be/QQ3ki1dCcnw", title: "תרגול הרפיית עיניים 1" },
      { url: "https://youtu.be/LRgmxRKWt3A", title: "תרגול הרפיית עיניים 2" },
      { url: "https://youtu.be/Djl07vKvP-I", title: "תרגול הרפיית עיניים 3" },
      { url: "https://youtu.be/oMDrs7dPtxI", title: "סקוואט וחיזוק בסיסי" },
      { url: "https://youtu.be/hinonqqzatk", title: "תנועה ויציבות ליבה" }
    ];
    if (typeof buildInline === "function" && lib) {
      lib.innerHTML = libVideos.map((v) => `
        <div class="card lab3d-lib-card">
          <div style="font-weight:700;font-size:0.9rem;margin-bottom:6px;">▶️ ${esc(v.title)}</div>
          ${buildInline(v.url, v.title)}
        </div>`).join("");
      if (typeof bindInline === "function") bindInline(lib);
    }
  }

  window.toggleInlineLab3D = function (modelId, triggerBtn) {
    const model = MODELS.find((m) => m.id === modelId);
    if (!model || !triggerBtn) return;
    const card = triggerBtn.closest(".card") || triggerBtn.parentElement;
    if (!card) return;
    let slot = card.querySelector(`[data-inline-3d-slot="${modelId}"]`);
    if (slot) {
      stopContainer(slot);
      slot.remove();
      triggerBtn.classList.remove("is-open");
      return;
    }
    slot = document.createElement("div");
    slot.setAttribute("data-inline-3d-slot", modelId);
    slot.className = "lab3d-inline-drawer";
    const row = triggerBtn.closest(".links-row") || triggerBtn;
    row.insertAdjacentElement("afterend", slot);
    triggerBtn.classList.add("is-open");
    renderModelCardInto(slot, model, {
      collapsed: false,
      onCollapse: () => { stopContainer(slot); slot.remove(); triggerBtn.classList.remove("is-open"); }
    });
  };

  window.renderLab3D = renderLab3D;
  window.openLab3DModel = function (modelId, triggerBtn) {
    if (triggerBtn && triggerBtn.closest && triggerBtn.closest(".card")) {
      window.toggleInlineLab3D(modelId, triggerBtn);
      return;
    }
    if (MODELS.some((m) => m.id === modelId)) {
      activeCat = "הכל";
      activeModelId = modelId;
      isViewerCollapsed = false;
    }
    if (typeof window.switchTab === "function") {
      window.switchTab("lab3d", { preserveScroll: true });
    } else {
      renderLab3D();
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    const v = document.getElementById("view-lab3d");
    if (v && v.classList.contains("active") && !v.innerHTML.trim()) renderLab3D();
  });
})();
