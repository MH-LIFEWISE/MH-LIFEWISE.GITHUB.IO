/* =====================================================================
   MH-LIFEWISE — WellDone Photorealistic 3D Lab (Clean Studio Edition)
   - 100% original photorealistic dark-emerald 3D studio renders ONLY
   - ZERO overlays, ZERO badges, ZERO text, ZERO dots covering the image
   - Hotspot pins OFF by default (1-tap toggle below the image)
   - Clean crisp pose buttons & optional auto-cycle below the image
   - Ergonomics interactive Before/After drag slider
   - Zero scroll-jump • Collapse-to-button • 100% offline • Dark & Light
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
      video: "./assets/3d/video/dental-bass.mp4",
      videoCaption: "צחצוח Bass — רטט עדין וגלישה לאורך קו החניכיים בזווית 45°",
      videoPhases: [[0, "רטט עדין בזווית 45° בקו החניכיים"], [0.65, "גלגול רך הרחק מקו החניכיים"]],
      frames: [
        { src: "./assets/3d/dental-bass.webp", label: "שן אחורית — זווית 45°" },
        { src: "./assets/3d/dental-bass-2.webp", label: "שיניים קדמיות — זווית 45°" }
      ],
      frameMs: 2200,
      category: "שיניים והיגיינה",
      icon: "🦷",
      title: "טכניקת Bass — צחצוח ב-45° והסרת ביופילם",
      subtitle: "הדמיית 3D פוטוריאליסטית נקייה של זווית 45° מהצד למרכז + טיימר 2 דקות",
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
      video: "./assets/3d/video/cat-cow.mp4",
      videoCaption: "חתול־פרה — קימור וקיעור חלקים של עמוד השדרה בקצב הנשימה",
      videoPhases: [[0, "נייטרלי — עמידת שש"], [0.18, "נשיפה — קימור Cat"], [0.55, "שאיפה — קיעור Cow"], [0.9, "חזרה לנייטרלי"]],
      frames: [
        { src: "./assets/3d/cat-cow-cow.webp", label: "שאיפה — קיעור (Cow)" },
        { src: "./assets/3d/cat-cow.webp", label: "מעבר נייטרלי" },
        { src: "./assets/3d/cat-cow-cat.webp", label: "נשיפה — קימור (Cat)" }
      ],
      frameMs: 2200,
      category: "יציבה וגב",
      icon: "🐈",
      title: "מתיחת חתול-פרה — תנועת עמוד השדרה",
      subtitle: "הדמיית 3D פוטוריאליסטית של 3 מנחים אנטומיים: פרה (שאיפה), נייטרלי וחתול (נשיפה)",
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
      video: "./assets/3d/video/ergo-posture.mp4",
      videoCaption: "ארגונומיה — מעבר מישיבה זקופה 90° לרכינה קלה וחזרה",
      videoPhases: [[0, "ישיבה זקופה 90°"], [0.35, "רכינה קדימה — עומס על הצוואר"], [0.7, "חזרה לישיבה זקופה"]],
      compare: {
        goodSrc: "./assets/3d/ergo-posture.webp",
        goodLabel: "ישיבה נכונה 90°",
        badSrc: "./assets/3d/ergo-slouch.webp",
        badLabel: "רכינה ועומס צווארי"
      },
      category: "יציבה וגב",
      icon: "🪑",
      title: "יציבה וארגונומיה — השוואת לפני/אחרי חיה",
      subtitle: "גררו את הסליידר להשוואה חדה בין ישיבה תקנית (90°) לרכינה למסך",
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
      video: "./assets/3d/video/squat-biomech.mp4",
      videoCaption: "סקוואט — ירידה ועלייה חלקות עם גב נייטרלי",
      videoPhases: [[0, "סקוואט עמוק — גב נייטרלי"], [0.25, "עלייה לעמידה"], [0.5, "עמידה זקופה"], [0.65, "ירידה מבוקרת לסקוואט"]],
      frames: [
        { src: "./assets/3d/squat-stand.webp", label: "עמידת מוצא זקופה" },
        { src: "./assets/3d/squat-biomech.webp", label: "סקוואט — גב נייטרלי" }
      ],
      frameMs: 2200,
      category: "תנועה וכושר",
      icon: "🏋️",
      title: "סקוואט קלאסי וישיבה כנגד קיר — ביומכניקה",
      subtitle: "הדמיית 3D חדה של עמידה זקופה מול ירידה לסקוואט + טיימר Wall Sit",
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
      video: "./assets/3d/video/breath-sleep.mp4",
      videoCaption: "נשימה סרעפתית — הריאות מתמלאות, הסרעפת יורדת, וחזרה רכה",
      videoPhases: [[0, "שאיפה — ריאות מתמלאות, סרעפת יורדת"], [0.45, "החזקה רכה"], [0.6, "נשיפה ארוכה — הכול מתרפה"]],
      frames: [
        { src: "./assets/3d/breath-exhale.webp", label: "נשיפה מלאה — סרעפת עולה" },
        { src: "./assets/3d/breath-sleep.webp", label: "שאיפה עמוקה — ריאות מתמלאות" }
      ],
      frameMs: 3000,
      category: "נשימה ושינה",
      icon: "🌬️",
      title: "נשימה סרעפתית ומחזורי שינה (90 דק׳)",
      subtitle: "הדמיית 3D פוטוריאליסטית של הריאות והסרעפת בשאיפה מול נשיפה + מפת מחזורי שינה",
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
      img: "./assets/3d/eye-relax-poster.webp",
      video: "./assets/3d/video/eye-relax.mp4?v=6",
      videoCaption: "כלל 20-20-20: 20 דקות עבודה מול מסך ← 20 שניות מבט לרחוק (6 מטרים)",
      videoPhases: [[0, "עבודה מול המסך — 20 דקות, מרחק כ־60 ס״מ"], [0.33, "הרמת מבט לקיר הרחוק"], [0.5, "מנוחה במבט רחוק — 20 שניות, מרחק 6 מטרים לפחות"], [0.75, "חזרה לעבודה מול המסך"]],
      category: "עיניים ומסכים",
      icon: "👁️",
      title: "מנוחת עיניים ומסכים (כלל 20-20-20)",
      subtitle: "מהמסך הקרוב לקיר הרחוק — הדמיית תנועה ברורה + טיימר 20 שניות ו-3 סרטוני הרפיה",
      badge: "מבוסס AAO",
      hotspots: [
        { x: 33, y: 42, title: "מסך קרוב", desc: "מיקוד קרוב ממושך מכווץ את שריר המיקוד ומפחית מצמוץ." },
        { x: 90, y: 34, title: "קיר רחוק", desc: "מבט למרחק 6 מטרים לפחות משחרר את מערכת המיקוד." },
        { x: 18, y: 28, title: "הרמת מבט ומנוחה", desc: "כל 20 דקות: 20 שניות מבט לרחוק ומצמוץ רך." }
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
      video: "./assets/3d/video/neck-mobility.mp4",
      videoCaption: "מוביליות צוואר — Chin Tuck, הנהון עדין וחזרה לנייטרלי",
      videoPhases: [[0, "נייטרלי"], [0.2, "Chin Tuck — סנטר אחורה"], [0.45, "הנהון עדין למטה"], [0.75, "מבט קל למעלה"], [0.92, "חזרה לנייטרלי"]],
      category: "תנועה וכושר",
      icon: "🧘",
      title: "סיבובי צוואר וכתפיים — מוביליות בטוחה",
      subtitle: "הדמיית 3D נקייה של 7 חוליות הצוואר וטכניקת Chin Tuck להפחתת מתח",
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
      video: "./assets/3d/video/uv-skin.mp4",
      videoCaption: "הגנת UV — הקרניים נחסמות בשכבת ההגנה ולא חודרות לעור",
      videoPhases: [[0, "קרני UV יורדות לעבר העור"], [0.35, "שכבת ההגנה מחזירה את הקרניים"], [0.75, "העור מתחת נשאר מוגן"]],
      category: "מוח ורוגע",
      icon: "☀️",
      title: "הזהב של 15 הדקות — חשיפה חכמה ושכבות הגנה",
      subtitle: "חתך 3D פוטוריאליסטי של שכבות העור (אפידרמיס, דרמיס ותת-עור) מול קרינת UV",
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

  // Track active timers cleanly per mount container
  const activeCleanups = new WeakMap();
  function stopContainer(el) {
    const fn = activeCleanups.get(el);
    if (typeof fn === "function") { fn(); activeCleanups.delete(el); }
  }

  function mountStudioViewer(container, model, opts = {}) {
    if (!container || !model) return;
    stopContainer(container);


    // MODE 0: Lightweight seamless motion loop (MP4, lazy-loaded only when visible)
    if (model.video && opts.mode !== "compare") {
      const hasFrames = Array.isArray(model.frames) && model.frames.length > 1;
      const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let playing = !reduceMotion;
      let showingStill = false;
      let zoom = 1;
      let showPins = false;
      let activePinIdx = -1;
      container.innerHTML = `
        <div class="lab3d-studio-frame" data-studio-frame>
          <div class="lab3d-studio-tilt" data-studio-tilt>
            <video class="lab3d-studio-video" data-main-video muted loop playsinline preload="none"
                   poster="${esc(model.img)}" data-src="${esc(model.video)}" aria-label="${esc(model.title)}"></video>
            <img class="lab3d-studio-img" data-still-img src="${esc(model.img)}" alt="${esc(model.title)}" draggable="false" hidden>
            <div class="lab3d-pins-layer" data-pins-layer hidden>
              ${(model.hotspots || []).map((h, i) => `
                <button type="button" class="lab3d-pin" style="left:${h.x}%;top:${h.y}%;" data-pin="${i}" aria-label="${esc(h.title)}">
                  <span class="lab3d-pin-dot"></span>
                </button>`).join("")}
            </div>
            <div class="lab3d-pin-tooltip" data-pin-tip hidden></div>
          </div>
          <div class="lab3d-caption-strip" data-pose-caption>${esc(model.videoCaption || model.badge)}</div>
          <div class="lab3d-controls-bar">
            <div class="lab3d-mode-tabs">
              <button type="button" class="btn btn-xs btn-primary" data-video-toggle>${playing ? "⏸ השהה תנועה" : "▶ הפעל תנועה"}</button>
              ${model.compare ? `<button type="button" class="btn btn-xs" data-video-compare>↔ השוואה לפני/אחרי</button>` : ""}
              ${hasFrames ? model.frames.map((fr, idx) => `<button type="button" class="btn btn-xs" data-kf-jump="${idx}">${esc(fr.label.split("—")[0].trim())}</button>`).join("") : ""}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-xs" data-pins-toggle>📍 הצג נקודות</button>
              <button type="button" class="btn btn-xs" data-zoom-in>+</button>
              <button type="button" class="btn btn-xs" data-zoom-out>−</button>
              <button type="button" class="btn btn-xs" data-zoom-reset>↺ איפוס</button>
            </div>
          </div>
        </div>`;

      const videoEl = container.querySelector("[data-main-video]");
      videoEl.muted = true; // attribute alone is not reliable for autoplay in every browser
      videoEl.playsInline = true;
      const stillEl = container.querySelector("[data-still-img]");
      const capEl = container.querySelector("[data-pose-caption]");
      const pinsLayer = container.querySelector("[data-pins-layer]");
      const tip = container.querySelector("[data-pin-tip]");
      const tBtn = container.querySelector("[data-video-toggle]");

      const ensureLoaded = () => {
        if (!videoEl.getAttribute("src")) {
          videoEl.src = videoEl.getAttribute("data-src");
          videoEl.load();
        }
      };
      const playVideo = () => {
        ensureLoaded();
        showingStill = false;
        stillEl.hidden = true;
        videoEl.hidden = false;
        if (capEl) capEl.textContent = model.videoCaption || model.badge;
        container.querySelectorAll("[data-kf-jump]").forEach((b) => b.classList.remove("btn-soft"));
        const pr = videoEl.play();
        if (pr && pr.catch) pr.catch(() => {});
      };
      const syncToggle = () => { if (tBtn) tBtn.textContent = playing ? "⏸ השהה תנועה" : "▶ הפעל תנועה"; };

      // Download + play only while the viewer is actually on screen (saves data/CPU).
      let observer = null;
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) { if (playing && !showingStill) playVideo(); }
            else videoEl.pause();
          });
        }, { rootMargin: "160px" });
        observer.observe(videoEl);
      } else if (playing) {
        playVideo();
      }
      // Phase caption follows the loop so each stage is labeled as it happens.
      if (Array.isArray(model.videoPhases) && model.videoPhases.length) {
        videoEl.addEventListener("timeupdate", () => {
          if (showingStill || !videoEl.duration || !capEl) return;
          const frac = videoEl.currentTime / videoEl.duration;
          let label = model.videoPhases[0][1];
          for (const [at, text] of model.videoPhases) if (frac >= at) label = text;
          if (capEl.textContent !== label) capEl.textContent = label;
        });
      }
      const onVis = () => { if (document.hidden) videoEl.pause(); else if (playing && !showingStill) playVideo(); };
      document.addEventListener("visibilitychange", onVis);

      if (tBtn) {
        tBtn.onclick = () => {
          playing = !playing;
          syncToggle();
          if (playing) playVideo(); else videoEl.pause();
        };
      }
      const cmpBtn = container.querySelector("[data-video-compare]");
      if (cmpBtn) cmpBtn.onclick = () => mountStudioViewer(container, model, { mode: "compare" });

      if (hasFrames) {
        container.querySelectorAll("[data-kf-jump]").forEach((b) => {
          b.onclick = () => {
            const idx = Number(b.getAttribute("data-kf-jump"));
            playing = false;
            showingStill = true;
            syncToggle();
            videoEl.pause();
            videoEl.hidden = true;
            stillEl.src = model.frames[idx].src;
            stillEl.hidden = false;
            if (capEl) capEl.textContent = model.frames[idx].label;
            container.querySelectorAll("[data-kf-jump]").forEach((x) => x.classList.toggle("btn-soft", x === b));
          };
        });
      }

      const applyZoom = () => {
        videoEl.style.transform = `scale(${zoom.toFixed(2)})`;
        stillEl.style.transform = `scale(${zoom.toFixed(2)})`;
      };
      container.querySelector("[data-zoom-in]").onclick = () => { zoom = Math.min(1.8, zoom + 0.15); applyZoom(); };
      container.querySelector("[data-zoom-out]").onclick = () => { zoom = Math.max(1, zoom - 0.15); applyZoom(); };
      container.querySelector("[data-zoom-reset]").onclick = () => { zoom = 1; applyZoom(); };

      const pinToggleBtn = container.querySelector("[data-pins-toggle]");
      pinToggleBtn.onclick = () => {
        showPins = !showPins;
        pinsLayer.hidden = !showPins;
        if (!showPins) tip.hidden = true;
        pinToggleBtn.classList.toggle("btn-soft", showPins);
        pinToggleBtn.textContent = showPins ? "📍 הסתר נקודות" : "📍 הצג נקודות";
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

      activeCleanups.set(container, () => {
        if (observer) observer.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        try { videoEl.pause(); videoEl.removeAttribute("src"); videoEl.load(); } catch {}
      });
      return;
    }

    // MODE 1: Interactive Before/After Comparison Slider (Ergonomics — zero text on images!)
    if (model.compare) {
      let splitPct = 50;
      container.innerHTML = `
        <div class="lab3d-studio-frame lab3d-compare-frame" data-compare-frame>
          <div class="lab3d-compare-stage" data-compare-stage>
            <img class="lab3d-studio-img" src="${esc(model.compare.goodSrc)}" alt="${esc(model.compare.goodLabel)}" draggable="false">
            <div class="lab3d-compare-overlay" data-compare-overlay style="clip-path:inset(0 ${100 - splitPct}% 0 0);">
              <img class="lab3d-studio-img" src="${esc(model.compare.badSrc)}" alt="${esc(model.compare.badLabel)}" draggable="false">
            </div>
            <div class="lab3d-compare-handle" data-compare-handle style="left:${splitPct}%;">
              <span class="lab3d-compare-knob">↔</span>
            </div>
          </div>
          <div class="lab3d-caption-strip" data-cmp-caption>גררו את הקו להשוואה: מימין ${esc(model.compare.goodLabel)} • משמאל ${esc(model.compare.badLabel)}</div>
          <div class="lab3d-controls-bar">
            <button type="button" class="btn btn-xs btn-primary" data-cmp-auto>⏸ השהה סריקה</button>
            ${model.video ? `<button type="button" class="btn btn-xs" data-cmp-video>▶ תנועה חלקה</button>` : ""}
            <button type="button" class="btn btn-xs btn-soft" data-cmp-set="0">✅ ${esc(model.compare.goodLabel)}</button>
            <button type="button" class="btn btn-xs" data-cmp-set="50">↔ 50/50</button>
            <button type="button" class="btn btn-xs btn-danger" data-cmp-set="100">⚠️ ${esc(model.compare.badLabel)}</button>
          </div>
        </div>`;

      const stage = container.querySelector("[data-compare-stage]");
      const overlay = container.querySelector("[data-compare-overlay]");
      const handle = container.querySelector("[data-compare-handle]");
      const cap = container.querySelector("[data-cmp-caption]");
      const setSplit = (pct) => {
        splitPct = Math.max(0, Math.min(100, pct));
        overlay.style.clipPath = `inset(0 ${100 - splitPct}% 0 0)`;
        handle.style.left = `${splitPct}%`;
        if (cap) {
          if (splitPct <= 5) cap.textContent = `✅ ${model.compare.goodLabel}`;
          else if (splitPct >= 95) cap.textContent = `⚠️ ${model.compare.badLabel}`;
          else cap.textContent = `השוואה חיה: מימין ${model.compare.goodLabel} • משמאל ${model.compare.badLabel}`;
        }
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
      let autoSweep = true;
      let sweepT = 0;
      let sweepRaf = null;
      const autoBtn = container.querySelector("[data-cmp-auto]");
      const cmpVideoBtn = container.querySelector("[data-cmp-video]");
      if (cmpVideoBtn) cmpVideoBtn.onclick = () => mountStudioViewer(container, model, { mode: "video" });
      const sweepLoop = () => {
        if (!document.body.contains(stage)) return;
        if (autoSweep && !dragging) {
          sweepT += 0.016;
          setSplit(50 + Math.sin(sweepT) * 42);
        }
        sweepRaf = requestAnimationFrame(sweepLoop);
      };
      sweepRaf = requestAnimationFrame(sweepLoop);
      if (autoBtn) {
        autoBtn.onclick = () => {
          autoSweep = !autoSweep;
          autoBtn.textContent = autoSweep ? "⏸ השהה סריקה" : "▶ הפעל סריקה";
        };
      }
      stage.addEventListener("pointerdown", () => { autoSweep = false; if (autoBtn) autoBtn.textContent = "▶ הפעל סריקה"; });
      container.querySelectorAll("[data-cmp-set]").forEach((b) => {
        b.onclick = () => {
          autoSweep = false;
          if (autoBtn) autoBtn.textContent = "▶ הפעל סריקה";
          setSplit(Number(b.getAttribute("data-cmp-set")));
        };
      });
      activeCleanups.set(container, () => {
        if (sweepRaf) cancelAnimationFrame(sweepRaf);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      });
      return;
    }

    // MODE 2: Clean Photorealistic Studio 3D Viewer (Zero Overlays, Zero Ghosting!)
    const hasFrames = Array.isArray(model.frames) && model.frames.length > 1;
    let curIdx = 0;
    let playing = true; // Auto-plays smooth photorealistic motion immediately
    let timerId = null;
    let zoom = 1;
    let showPins = false; // Strictly OFF by default so nothing covers the image!
    let activePinIdx = -1;

    container.innerHTML = `
      <div class="lab3d-studio-frame" data-studio-frame>
        <div class="lab3d-studio-tilt" data-studio-tilt>
          <img class="lab3d-studio-img is-motion-playing motion-${esc(model.id)}" data-main-img src="${esc(hasFrames ? model.frames[0].src : model.img)}" alt="${esc(model.title)}" draggable="false">
          <div class="lab3d-pins-layer" data-pins-layer hidden>
            ${(model.hotspots || []).map((h, i) => `
              <button type="button" class="lab3d-pin" style="left:${h.x}%;top:${h.y}%;" data-pin="${i}" aria-label="${esc(h.title)}">
                <span class="lab3d-pin-dot"></span>
              </button>`).join("")}
          </div>
          <div class="lab3d-pin-tooltip" data-pin-tip hidden></div>
        </div>
        <div class="lab3d-caption-strip" data-pose-caption>${esc(hasFrames ? model.frames[0].label : model.badge)}</div>
        <div class="lab3d-controls-bar">
          <div class="lab3d-mode-tabs">
            <button type="button" class="btn btn-xs btn-primary" data-kf-toggle>⏸ השהה תנועה</button>
            ${hasFrames ? model.frames.map((fr, idx) => `<button type="button" class="btn btn-xs ${idx === 0 ? "btn-soft" : ""}" data-kf-jump="${idx}">${esc(fr.label.split("—")[0].trim())}</button>`).join("") : ""}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-xs" data-pins-toggle>📍 הצג נקודות</button>
            <button type="button" class="btn btn-xs" data-zoom-in>+</button>
            <button type="button" class="btn btn-xs" data-zoom-out>−</button>
            <button type="button" class="btn btn-xs" data-zoom-reset>↺ איפוס</button>
          </div>
        </div>
      </div>`;

    const imgEl = container.querySelector("[data-main-img]");
    const capEl = container.querySelector("[data-pose-caption]");
    const pinsLayer = container.querySelector("[data-pins-layer]");
    const tip = container.querySelector("[data-pin-tip]");

    // Preload alternate pose images cleanly for zero-flicker crisp swap
    if (hasFrames) {
      model.frames.forEach((fr) => { const pre = new Image(); pre.src = fr.src; });
    }

    const showFrame = (idx) => {
      if (!hasFrames) return;
      curIdx = ((idx % model.frames.length) + model.frames.length) % model.frames.length;
      imgEl.src = model.frames[curIdx].src;
      if (capEl) capEl.textContent = model.frames[curIdx].label;
      container.querySelectorAll("[data-kf-jump]").forEach((b) => {
        b.classList.toggle("btn-soft", Number(b.getAttribute("data-kf-jump")) === curIdx);
      });
    };

    const stopLoop = () => { if (timerId) { clearInterval(timerId); timerId = null; } };
    const startLoop = () => {
      stopLoop();
      timerId = setInterval(() => {
        if (!document.body.contains(imgEl)) { stopLoop(); return; }
        if (playing) showFrame(curIdx + 1);
      }, model.frameMs || 2200);
    };

    const tBtn = container.querySelector("[data-kf-toggle]");
    const syncMotionClass = () => {
      imgEl.classList.toggle("is-motion-playing", playing);
      if (tBtn) tBtn.textContent = playing ? "⏸ השהה תנועה" : "▶ הפעל תנועה";
    };
    if (tBtn) {
      tBtn.onclick = () => {
        playing = !playing;
        syncMotionClass();
        if (hasFrames) { if (playing) startLoop(); else stopLoop(); }
      };
    }
    if (hasFrames) {
      startLoop();
      container.querySelectorAll("[data-kf-jump]").forEach((b) => {
        b.onclick = () => {
          playing = false;
          stopLoop();
          syncMotionClass();
          showFrame(Number(b.getAttribute("data-kf-jump")));
        };
      });
    }

    const applyZoom = () => { imgEl.style.transform = `scale(${zoom.toFixed(2)})`; };
    container.querySelector("[data-zoom-in]").onclick = () => { zoom = Math.min(1.8, zoom + 0.15); applyZoom(); };
    container.querySelector("[data-zoom-out]").onclick = () => { zoom = Math.max(1, zoom - 0.15); applyZoom(); };
    container.querySelector("[data-zoom-reset]").onclick = () => { zoom = 1; applyZoom(); };

    const pinToggleBtn = container.querySelector("[data-pins-toggle]");
    pinToggleBtn.onclick = () => {
      showPins = !showPins;
      pinsLayer.hidden = !showPins;
      if (!showPins) tip.hidden = true;
      pinToggleBtn.classList.toggle("btn-soft", showPins);
      pinToggleBtn.textContent = showPins ? "📍 הסתר נקודות" : "📍 הצג נקודות";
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

    activeCleanups.set(container, stopLoop);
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
            ${model.icon} פתח הדמיית 3D: ${esc(model.title)} ⤢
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
      <div class="calm-banner lab3d-banner">
        <div class="calm-banner-content">
          <div class="lab3d-banner-text">
            <span class="calm-banner-eyebrow">WellDone 3D • הדמיות מבוססות ראיות</span>
            <h2>🧊 מעבדת הדמיות 3D</h2>
            <p>8 הדמיות תנועה חלקות שמראות בדיוק מה לעשות — עם כתובית שלב מתחלפת מתחת לכל הדמיה, בחירת מנחים, והשוואת לפני/אחרי ליציבה. שום דבר לא מסתיר את ההדמיה עצמה.</p>
          </div>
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
