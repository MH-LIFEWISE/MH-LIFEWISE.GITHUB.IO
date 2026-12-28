/* =====================================================================
   MH-LIFEWISE — WellDone 3D & Evidence Lab (Animated Studio 3D Edition)
   - 8 photorealistic studio 3D renders with LIVE animated clinical overlays
   - Real-time Canvas particle/wave/vector animations synced to every model
   - Zero scroll-jump: targeted DOM updates + inline guide-card drawer mode
   - Collapse/Expand back to compact button anywhere
   - Dark & Light ready • Zero external deps • 100% offline
   ===================================================================== */
(function () {
  "use strict";

  const LAB_STORAGE_KEY = "mh_lifewise_lab3d_state_v3";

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
      subtitle: "הדמיית קשת שיניים תלת-ממדית עם אנימציית תנועת סיבים ב-45° וטיימר 2 דקות",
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
      title: "מתיחת חתול-פרה — אנטומיית עמוד השדרה",
      subtitle: "הדמיית גל תנועה לאורך חוליות הגב בין קימור (Cat) לקיעור (Cow)",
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
      category: "יציבה וגב",
      icon: "🪑",
      title: "יציבה וארגונומיה — ישיבה מול מסך",
      subtitle: "הדמיית קו יישור אנכי, זוויות 90° וטווח מבט חי למסך (50–70 ס״מ)",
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
      id: "eye-relax",
      img: "./assets/3d/eye-relax.webp",
      category: "עיניים ומסכים",
      icon: "👁️",
      title: "גלגל העין ומנוחה דיגיטלית (כלל 20-20-20)",
      subtitle: "מסלול שמינייה חי לשחרור שרירי העין, גלי מיקוד רחוק וטיימר 20 שניות",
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
      subtitle: "הדמיית ציר כוח אנכי, פעימות מפרקי ירך-ברך וטיימר Wall Sit איזומטרי",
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
      subtitle: "הדמיה חיה: הריאות מתרחבות ומתכווצות בזמן אמת בקצב 4-4-6 מרגיע",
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
      subtitle: "הדמיית גלי תנועה עדינים ב-7 חוליות הצוואר וטכניקת Chin Tuck",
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
      subtitle: "הדמיית קרני UV-A / UV-B חיות שפוגעות ונהדפות מעל שכבת SPF 30+",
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

  // ---- Per-model Live Canvas Animation Engine ----
  function drawLiveOverlay(ctx, w, h, t, modelId, imgEl) {
    ctx.clearRect(0, 0, w, h);

    if (modelId === "dental-bass") {
      // Sweeping 45-deg brushing wave + vanishing biofilm sparkles
      const sx = w * (0.34 + 0.34 * (Math.sin(t * 2.3) * 0.5 + 0.5));
      const sy = h * 0.36;
      const vib = Math.sin(t * 22) * 3;
      const g = ctx.createRadialGradient(sx, sy + vib, 4, sx, sy + vib, 56);
      g.addColorStop(0, "rgba(99,224,190,0.48)");
      g.addColorStop(1, "rgba(99,224,190,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy + vib, 56, 0, Math.PI * 2);
      ctx.fill();

      // 45° angle vector indicator
      ctx.strokeStyle = "rgba(169,234,212,0.88)";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx - 44, sy - 44);
      ctx.lineTo(sx, sy);
      ctx.lineTo(sx + 54, sy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(sx, sy, 22, Math.PI, Math.PI * 1.25);
      ctx.stroke();

      // Live badge
      ctx.fillStyle = "rgba(10,24,20,0.82)";
      ctx.beginPath();
      ctx.rect(sx - 28, sy - 66, 56, 20);
      ctx.fill();
      ctx.fillStyle = "#82e8ca";
      ctx.font = "700 11px Heebo, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("45° Bass", sx, sy - 52);

      // Gentle plaque-removal sparkles drifting away
      for (let i = 0; i < 6; i++) {
        const p = ((t * 1.1 + i * 0.19) % 1);
        const px = sx + Math.sin(i * 2.1 + t * 2) * (18 + p * 38);
        const py = sy - p * 36 + Math.cos(i) * 14;
        ctx.fillStyle = `rgba(245, 210, 105, ${(1 - p) * 0.85})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.8 * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (modelId === "cat-cow") {
      // Travelling glowing wave along the spine (pelvis -> neck)
      const u = (t * 0.35) % 1;
      const pts = [
        [0.37, 0.44], [0.43, 0.45], [0.50, 0.42], [0.57, 0.36], [0.64, 0.29], [0.71, 0.27]
      ];
      ctx.strokeStyle = "rgba(99,224,190,0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const wave = Math.sin(t * 2.0) * 10 * Math.sin((idx / (pts.length - 1)) * Math.PI);
        const x = w * p[0], y = h * p[1] + wave;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      const iFloat = u * (pts.length - 1);
      const i0 = Math.floor(iFloat), i1 = Math.min(pts.length - 1, i0 + 1);
      const frac = iFloat - i0;
      const gx = w * (pts[i0][0] + (pts[i1][0] - pts[i0][0]) * frac);
      const gy = h * (pts[i0][1] + (pts[i1][1] - pts[i0][1]) * frac);
      const rg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 38);
      rg.addColorStop(0, "rgba(255,212,110,0.85)");
      rg.addColorStop(1, "rgba(255,212,110,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(gx, gy, 38, 0, Math.PI * 2);
      ctx.fill();

      // Gently breathe the image
      if (imgEl) {
        const s = 1.02 + Math.sin(t * 1.45) * 0.015;
        const ty = Math.sin(t * 1.45) * 4;
        imgEl.style.transform = `scale(${s.toFixed(3)}) translateY(${ty.toFixed(1)}px)`;
      }
    } else if (modelId === "ergo-posture") {
      // Vertical alignment plumb line scanning softly + monitor sight-line pulses
      const px = w * 0.375;
      ctx.strokeStyle = "rgba(99,224,190,0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(px, h * 0.12);
      ctx.lineTo(px, h * 0.88);
      ctx.stroke();
      ctx.setLineDash([]);

      const scanY = h * (0.14 + 0.72 * ((Math.sin(t * 1.1) + 1) / 2));
      const sg = ctx.createRadialGradient(px, scanY, 2, px, scanY, 26);
      sg.addColorStop(0, "rgba(130,232,202,0.9)");
      sg.addColorStop(1, "rgba(130,232,202,0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(px, scanY, 26, 0, Math.PI * 2);
      ctx.fill();

      // Sight-line ray from eye to monitor
      const ex = w * 0.42, ey = h * 0.19, mx = w * 0.62, my = h * 0.27;
      ctx.strokeStyle = "rgba(245,190,65,0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(mx, my);
      ctx.stroke();
      const pulse = (t * 0.65) % 1;
      ctx.fillStyle = "#f7ca59";
      ctx.beginPath();
      ctx.arc(ex + (mx - ex) * pulse, ey + (my - ey) * pulse, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (modelId === "eye-relax") {
      // Smooth figure-8 tracking path + expanding calm focus rings
      const cx = w * 0.37, cy = h * 0.50;
      const fx = cx + Math.sin(t * 1.5) * w * 0.16;
      const fy = cy + Math.sin(t * 3.0) * h * 0.14;

      // Dashed infinity path
      ctx.strokeStyle = "rgba(99,224,190,0.34)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const x = cx + Math.sin(a) * w * 0.16;
        const y = cy + Math.sin(a * 2) * h * 0.14;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Calm expanding focus ring
      const rp = (t * 0.45) % 1;
      ctx.strokeStyle = `rgba(99,224,190,${(1 - rp) * 0.65})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 24 + rp * 82, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing tracking dot
      const dg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 18);
      dg.addColorStop(0, "rgba(255,220,120,0.95)");
      dg.addColorStop(1, "rgba(255,220,120,0)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(fx, fy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff5d6";
      ctx.beginPath();
      ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (modelId === "squat-biomech") {
      // Load line over midfoot + pulsing knee/hip joint halos
      const lx = w * 0.49;
      ctx.strokeStyle = "rgba(245,190,65,0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(lx, h * 0.12);
      ctx.lineTo(lx, h * 0.90);
      ctx.stroke();
      ctx.setLineDash([]);

      const p = (Math.sin(t * 2.1) + 1) / 2;
      const joints = [[0.59, 0.64], [0.46, 0.64], [0.56, 0.45]];
      joints.forEach(([jx, jy], i) => {
        const rad = 14 + p * 18;
        const jg = ctx.createRadialGradient(w * jx, h * jy, 2, w * jx, h * jy, rad);
        jg.addColorStop(0, i === 0 ? "rgba(255,198,92,0.75)" : "rgba(99,224,190,0.75)");
        jg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.arc(w * jx, h * jy, rad, 0, Math.PI * 2);
        ctx.fill();
      });

      if (imgEl) {
        const s = 1.02 + Math.sin(t * 1.9) * 0.015;
        const ty = Math.sin(t * 1.9) * 7;
        imgEl.style.transform = `scale(${s.toFixed(3)}) translateY(${ty.toFixed(1)}px)`;
      }
    } else if (modelId === "breath-sleep") {
      // Living rhythmic breathing cycle (4-4-6) expanding lungs
      const cyc = t % 14;
      let fill = 0;
      if (cyc < 4) fill = cyc / 4;
      else if (cyc < 8) fill = 1;
      else fill = 1 - (cyc - 8) / 6;

      if (imgEl) {
        const s = 1.0 + fill * 0.055;
        imgEl.style.transform = `scale(${s.toFixed(3)})`;
      }
      const cx = w * 0.50, cy = h * 0.44;
      const r1 = 36 + fill * 78;
      const bg = ctx.createRadialGradient(cx, cy, r1 * 0.25, cx, cy, r1);
      bg.addColorStop(0, `rgba(99,224,190,${0.12 + fill * 0.2})`);
      bg.addColorStop(1, "rgba(99,224,190,0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, r1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(130,232,202,${0.32 + fill * 0.35})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r1 * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } else if (modelId === "neck-mobility") {
      // Gentle bilateral mobility arc around C1-C7
      const cx = w * 0.53, cy = h * 0.46;
      const swing = Math.sin(t * 1.45) * 0.55;
      ctx.strokeStyle = "rgba(130,232,202,0.55)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 58, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      const dx = cx + Math.sin(swing) * 58;
      const dy = cy - Math.cos(swing) * 58;
      ctx.fillStyle = "#f5be41";
      ctx.beginPath();
      ctx.arc(dx, dy, 6, 0, Math.PI * 2);
      ctx.fill();

      if (imgEl) {
        imgEl.style.transform = `scale(1.02) rotate(${(Math.sin(t * 1.45) * 1.2).toFixed(2)}deg)`;
      }
    } else if (modelId === "uv-skin") {
      // Falling UV rays bouncing off the teal SPF barrier shield!
      for (let i = 0; i < 6; i++) {
        const xBase = w * (0.35 + i * 0.062);
        const prog = (t * 0.75 + i * 0.17) % 1;
        const shieldY = h * 0.32;
        const isViolet = i % 2 === 0;
        const col = isViolet ? "rgba(190,130,255,0.9)" : "rgba(255,212,102,0.9)";
        if (prog < 0.55) {
          const p = prog / 0.55;
          const y = h * 0.02 + (shieldY - h * 0.02) * p;
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(xBase - 14, y - 28);
          ctx.lineTo(xBase, y);
          ctx.stroke();
        } else {
          const p = (prog - 0.55) / 0.45;
          const bx = xBase + p * 44;
          const by = shieldY - p * 44;
          ctx.strokeStyle = isViolet ? `rgba(190,130,255,${(1 - p) * 0.85})` : `rgba(255,212,102,${(1 - p) * 0.85})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(xBase, shieldY);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.fillStyle = `rgba(130,232,202,${(1 - p) * 0.85})`;
          ctx.beginPath();
          ctx.arc(xBase, shieldY, 4 + p * 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Track active animation loops cleanly per mount container
  const activeCleanups = new WeakMap();
  function stopContainer(el) {
    const fn = activeCleanups.get(el);
    if (typeof fn === "function") { fn(); activeCleanups.delete(el); }
  }

  function mountStudioViewer(container, model) {
    if (!container || !model) return;
    stopContainer(container);

    let zoom = 1;
    let showPins = true;
    let playing = true;
    let hoverActive = false;
    let activePinIdx = -1;

    container.innerHTML = `
      <div class="lab3d-studio-frame" data-studio-frame>
        <div class="lab3d-studio-tilt" data-studio-tilt>
          <img class="lab3d-studio-img" src="${esc(model.img)}" alt="${esc(model.title)}" draggable="false">
          <canvas class="lab3d-fx-canvas" data-fx-canvas></canvas>
          <div class="lab3d-studio-sheen" data-studio-sheen></div>
          ${model.breathSync ? `<div class="lab3d-breath-overlay"><div class="lab3d-breath-ring" data-breath-ring></div><span data-breath-lbl>שאיפה (4 ש׳)</span></div>` : ""}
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
          <span class="lab3d-badge-glass">● LIVE • ${esc(model.badge)}</span>
          <span class="lab3d-drag-hint">הזיזו עכבר / אצבע לתנועת 3D</span>
        </div>
        <div class="lab3d-controls-bar">
          <button type="button" class="btn btn-xs btn-primary" data-anim-toggle>⏸ השהה אנימציה</button>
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
    const fxCanvas = container.querySelector("[data-fx-canvas]");
    const fxCtx = fxCanvas.getContext("2d");
    const pinsLayer = container.querySelector("[data-pins-layer]");
    const tip = container.querySelector("[data-pin-tip]");
    const breathLbl = container.querySelector("[data-breath-lbl]");
    const breathRing = container.querySelector("[data-breath-ring]");

    const resizeFx = () => {
      const r = tilt.getBoundingClientRect();
      const cw = r.width || container.clientWidth || 720;
      const ch = r.height || Math.round(cw * 9 / 16);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      fxCanvas.width = Math.round(cw * dpr);
      fxCanvas.height = Math.round(ch * dpr);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeFx();
    window.addEventListener("resize", resizeFx);

    const handleMove = (clientX, clientY) => {
      hoverActive = true;
      const r = frame.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = (clientX - r.left) / r.width;
      const ny = (clientY - r.top) / r.height;
      const ry = (nx - 0.5) * 14;
      const rx = (0.5 - ny) * 10;
      tilt.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      img.style.transform = `scale(${zoom.toFixed(2)})`;
      sheen.style.background = `radial-gradient(circle at ${(nx * 100).toFixed(1)}% ${(ny * 100).toFixed(1)}%, rgba(168,236,214,0.2), transparent 52%)`;
    };
    frame.addEventListener("pointermove", (e) => handleMove(e.clientX, e.clientY));
    frame.addEventListener("pointerleave", () => { hoverActive = false; sheen.style.background = "transparent"; });

    const animBtn = container.querySelector("[data-anim-toggle]");
    animBtn.onclick = () => {
      playing = !playing;
      animBtn.textContent = playing ? "⏸ השהה אנימציה" : "▶ הפעל הדמיה";
    };
    container.querySelector("[data-zoom-in]").onclick = () => { zoom = Math.min(1.6, zoom + 0.15); img.style.transform = `scale(${zoom.toFixed(2)})`; };
    container.querySelector("[data-zoom-out]").onclick = () => { zoom = Math.max(1, zoom - 0.15); img.style.transform = `scale(${zoom.toFixed(2)})`; };
    container.querySelector("[data-tilt-reset]").onclick = () => {
      zoom = 1;
      tilt.style.transform = "perspective(1200px) rotateX(0deg) rotateY(0deg)";
      img.style.transform = "scale(1)";
      activePinIdx = -1;
      tip.hidden = true;
    };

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
        if (activePinIdx === idx && !tip.hidden) { tip.hidden = true; activePinIdx = -1; return; }
        activePinIdx = idx;
        const h = model.hotspots[idx];
        tip.innerHTML = `<strong>${esc(h.title)}</strong><span>${esc(h.desc)}</span>`;
        tip.hidden = false;
      };
    });

    // Main live RAF loop — runs immediately so the model IS alive!
    let rafId = 0;
    let simT = 0;
    let lastTs = performance.now();
    const tick = (ts) => {
      if (!document.body.contains(fxCanvas)) {
        window.removeEventListener("resize", resizeFx);
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing) {
        simT += dt;
        const r = tilt.getBoundingClientRect();
        const w = r.width || 720, h = r.height || 405;
        drawLiveOverlay(fxCtx, w, h, simT, model.id, zoom === 1 ? img : null);

        // Gentle ambient 3D sway when pointer isn't steering
        if (!hoverActive) {
          const autoRy = Math.sin(simT * 0.55) * 3.0;
          const autoRx = Math.cos(simT * 0.42) * 1.8;
          tilt.style.transform = `perspective(1200px) rotateX(${autoRx.toFixed(2)}deg) rotateY(${autoRy.toFixed(2)}deg)`;
        }
        // Sync breathing overlay text & ring
        if (model.breathSync && breathLbl && breathRing) {
          const c = simT % 14;
          if (c < 4) {
            breathLbl.textContent = `שאיפה (${Math.ceil(4 - c)} ש׳)`;
            breathRing.style.transform = `scale(${(0.75 + (c / 4) * 0.45).toFixed(2)})`;
          } else if (c < 8) {
            breathLbl.textContent = `עצירה רכה (${Math.ceil(8 - c)} ש׳)`;
            breathRing.style.transform = "scale(1.2)";
          } else {
            breathLbl.textContent = `נשיפה איטית (${Math.ceil(14 - c)} ש׳)`;
            breathRing.style.transform = `scale(${(1.2 - ((c - 8) / 6) * 0.45).toFixed(2)})`;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    activeCleanups.set(container, () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resizeFx);
    });
  }

  function mountSimpleTimer(host, seconds, label, quadrantMode) {
    if (!host) return;
    let rem = seconds, id = null;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const qText = (s) => {
      const done = seconds - s;
      const q = Math.min(4, Math.floor(done / 30) + 1);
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

  // ---- Build Full Model Card into ANY slot (zero scroll jump!) ----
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

  // ---- Brain Game, Evening Offload & Meal Sequencing ----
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

  // ---- Main Lab State (Targeted DOM updates = ZERO scroll jump!) ----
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
          // Update ONLY selection highlight + viewer slot (zero page wipe, zero scroll jump!)
          grid.querySelectorAll(".lab3d-pick-card").forEach((c) => c.classList.toggle("is-selected", c.getAttribute("data-pick-model") === activeModelId));
          const slot = view.querySelector("#lab3dViewerSlot");
          renderModelCardInto(slot, MODELS.find((x) => x.id === activeModelId), {
            collapsed: false,
            onCollapse: (col) => { isViewerCollapsed = col; renderModelCardInto(slot, MODELS.find((x) => x.id === activeModelId), { collapsed: col, onCollapse: (c2) => { isViewerCollapsed = c2; updateSelectedCardUI(view); } }); }
          });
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
          <div class="eyebrow">WellDone 3D &amp; Evidence Lab</div>
          <h2>🧊 מעבדת הדמיות 3D חיות, סרטונים ומדע מעודכן</h2>
          <p>מודלים אנטומיים באיכות סטודיו עם אנימציה חיה, נקודות הסבר, כפתור צמצום, טיימרים מבוססי מחקר ונגינת וידאו ישירות באתר.</p>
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
      <div class="lab3d-library-grid" id="labVideoLibrary"></div>
    `;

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

  // ---- INLINE toggle right inside Guide cards (ZERO jump to top, ZERO tab switch!) ----
  window.toggleInlineLab3D = function (modelId, triggerBtn) {
    const model = MODELS.find((m) => m.id === modelId);
    if (!model || !triggerBtn) return;
    const card = triggerBtn.closest(".card") || triggerBtn.parentElement;
    if (!card) return;
    let slot = card.querySelector(`[data-inline-3d-slot="${modelId}"]`);
    if (slot) {
      // Collapse back to the button cleanly!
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
      onCollapse: () => {
        stopContainer(slot);
        slot.remove();
        triggerBtn.classList.remove("is-open");
      }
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
    if (v && v.classList.contains("active") && !v.innerHTML.trim()) {
      renderLab3D();
    }
  });
})();
