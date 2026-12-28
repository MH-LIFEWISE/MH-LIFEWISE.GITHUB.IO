// MH-LIFEWISE v5.4 — WellDone Digital Sanctuary Data Catalog
// מכיל את כל הידע, הפרוטוקולים, התובנות המדעיות, ההדרכות ו-16 המודלים התלת-ממדיים מתוך welldone

export const WELLDONE_CATEGORIES = [
  { id: "all", he: "הכל (16)", en: "All (16)", icon: "✨" },
  { id: "breath", he: "נשימה ורוגע", en: "Breath & Calm", icon: "🌬️" },
  { id: "spine", he: "עמוד שדרה ויציבה", en: "Spine & Posture", icon: "🦴" },
  { id: "fitness", he: "כושר ותנועה", en: "Fitness & Move", icon: "🏋️" },
  { id: "oral", he: "היגיינת פה", en: "Oral Hygiene", icon: "🪥" },
  { id: "mind", he: "עיניים ומוח", en: "Eyes & Brain", icon: "🧠" },
  { id: "nutrition", he: "תזונה ושמש", en: "Nutrition & Sun", icon: "🥗" },
  { id: "pain", he: "מפת כאב 3D", en: "3D Pain Map", icon: "🩺" }
];

export const WELLDONE_MODELS = [
  {
    id: "cat_cow",
    category: "spine",
    icon: "🐈",
    sourceScreens: "welldone_2, welldone_5",
    he: {
      title: "מתיחת חתול-פרה (Marjaryasana-Bitilasana)",
      subtitle: "ניידות עמוד השדרה, שחרור צוואר וגב תחתון והמרצת נוזל סינוביאלי",
      badge: "מודל אנטומי 3D",
      durationSec: 180,
      durationLabel: "3:00 דק׳ • 10–15 חזרות",
      steps: [
        { title: "עמידת שש", desc: "הניחו כפות ידיים בדיוק מתחת לכתפיים וברכיים מתחת למפרקי הירך. שמרו על עמוד שדרה ניטרלי." },
        { title: "שאיפה וקימור (Cow)", desc: "שאפו עמוק, הורידו את הבטן לכיוון המזרן והרימו את החזה והמבט מעלה בעדינות." },
        { title: "נשיפה וקיעור (Cat)", desc: "נשפו לאט, עגלו את הגב לכיוון התקרה, משכו את הטבור פנימה והורידו את הסנטר לכיוון החזה." }
      ],
      safety: ["הימנעו מהעמסת יתר על הצוואר בהרמת המבט", "בצעו את התנועה לאט ובסנכרון עם הנשימה", "אם יש רגישות בברכיים, הניחו כרית דקה מתחתן"],
      science: "תנועה מחזורית של כיפוף ופשיטה בעמוד השדרה משמנת את המפרקים הפאצטליים ומגבירה את זרימת הנוזל הסינוביאלי והתחושה הגופנית (פרופריוספציה) לאורך החוליות.",
      hotspots: [
        { id: "cervical", label: "עמוד שדרה צווארי", tip: "שחרור מתח מצטבר מעבודה מול מסך." },
        { id: "thoracic", label: "חוליות בית החזה", tip: "שיפור גמישות הנשימה ופתיחת הכתפיים." },
        { id: "lumbar", label: "גב תחתון", tip: "הפחתת עומס סטטי ושיפור תנועתיות האגן." }
      ]
    },
    en: {
      title: "Cat-Cow Stretch (Marjaryasana-Bitilasana)",
      subtitle: "Spine mobility, neck & lower-back relief, synovial fluid flow",
      badge: "3D Anatomy",
      durationSec: 180,
      durationLabel: "3:00 min • 10–15 reps",
      steps: [
        { title: "Tabletop Position", desc: "Place wrists directly under shoulders and knees under hips with a neutral spine." },
        { title: "Inhale — Cow Pose", desc: "Drop the belly toward the mat and gently lift chest and gaze upward." },
        { title: "Exhale — Cat Pose", desc: "Round the spine toward the ceiling, draw the navel in, and tuck the chin gently." }
      ],
      safety: ["Avoid over-extending the neck", "Move slowly in sync with your breath", "Pad knees if sensitive"],
      science: "Alternating spinal flexion and extension mobilizes facet joints and encourages synovial circulation along the vertebral column.",
      hotspots: [
        { id: "cervical", label: "Cervical Spine", tip: "Releases screen-related neck tension." },
        { id: "thoracic", label: "Thoracic Spine", tip: "Opens chest and supports breathing." },
        { id: "lumbar", label: "Lumbar Spine", tip: "Relieves lower-back stiffness." }
      ]
    }
  },
  {
    id: "bass_brushing",
    category: "oral",
    icon: "🪥",
    sourceScreens: "welldone_4, welldone_6",
    he: {
      title: "טכניקת Bass: צחצוח ב-45 מעלות",
      subtitle: "הסטנדרט הקליני לפירוק ביופילם (פלאק) בקו החניכיים",
      badge: "הדמיית זווית 45°",
      durationSec: 120,
      durationLabel: "2:00 דק׳ • 30 שנ׳ לכל רבע פה",
      steps: [
        { title: "כיוון סיבים ב-45°", desc: "הפנו את סיבי המברשת בזווית של 45 מעלות אל קו החיבור בין השן לחניכיים." },
        { title: "תנועות רטט קצרות", desc: "בצעו תנועות קצרות ועדינות קדימה-אחורה (1–2 שיניים בכל פעם) ללא הפעלת לחץ חזק." },
        { title: "חלוקה ל-4 רבעים", desc: "הקדישו 30 שניות לכל רבע פה, כולל הצד הפנימי ומשטחי הלעיסה." }
      ],
      safety: ["השתמשו במברשת רכה (Soft) למניעת נסיגת חניכיים", "אל תשטפו את משחת הפלואוריד במים רבים מיד לאחר הצחצוח — ירקו בלבד"],
      science: "זווית 45 מעלות מאפשרת לסיבים הרכים להגיע אל החריץ התת-חניכי (Sulcus) ולפרק את הביופילם הדביק לפני שהוא הופך לאבנית.",
      hotspots: [
        { id: "angle45", label: "זווית 45°", tip: "מפגש אופטימלי של הסיבים עם קו החניכיים." },
        { id: "sulcus", label: "קו החניכיים (Sulcus)", tip: "האזור המרכזי להצטברות רובד חיידקים." },
        { id: "bristles", label: "סיבים רכים", tip: "רטט עדין מונע שחיקת אמייל ונסיגה." }
      ]
    },
    en: {
      title: "Bass Technique: 45° Brushing",
      subtitle: "Clinical standard for removing biofilm along the gumline",
      badge: "45° 3D Angle",
      durationSec: 120,
      durationLabel: "2:00 min • 30s per quadrant",
      steps: [
        { title: "Angle Bristles at 45°", desc: "Aim soft bristles at 45° directly toward the gumline junction." },
        { title: "Short Gentle Vibrations", desc: "Use tiny back-and-forth strokes covering 1–2 teeth at a time." },
        { title: "Four Quadrants", desc: "Spend 30 seconds per quadrant including inner surfaces and chewing tops." }
      ],
      safety: ["Always use soft bristles", "Spit out excess toothpaste rather than rinsing thoroughly"],
      science: "The 45° tilt reaches slightly under the gingival sulcus to disrupt sticky biofilm before mineralization.",
      hotspots: [
        { id: "angle45", label: "45° Angle", tip: "Optimal bristle angle into the gumline." },
        { id: "sulcus", label: "Gingival Sulcus", tip: "Primary zone for biofilm buildup." },
        { id: "bristles", label: "Soft Bristles", tip: "Protects enamel and gum tissue." }
      ]
    }
  },
  {
    id: "floss_waterpik",
    category: "oral",
    icon: "🧵",
    sourceScreens: "welldone_19, welldone_35, welldone_37",
    he: {
      title: "חוט דנטלי (שיטת C) וסילונית 45°",
      subtitle: "ניקוי בין-שיני ותת-חניכי להגנה על החניכיים ומערכת הלב",
      badge: "סימולציה בין-שינית",
      durationSec: 90,
      durationLabel: "1:30 דק׳ • שגרת ערב",
      steps: [
        { title: "טכניקת האות C", desc: "הצמידו כ-45 ס״מ חוט סביב השן בצורת C והחליקו בעדינות מעלה-מטה מתחת לקו החניכיים." },
        { title: "סילונית ב-45°", desc: "כוונו זרם מים פושרים בזווית 45° לקו החניכיים ועברו לאט משן לשן (בלי לפתוח לחץ גבוה מדי)." },
        { title: "שטיפת מי מלח (אופציונלי)", desc: "חצי כפית מלח בכוס מים פושרים (250 מ״ל) לשטיפה עדינה במקרה של רגישות או גירוי חניכיים." }
      ],
      safety: ["הימנעו מ׳הקפצת׳ החוט בכוח לתוך החניכיים", "גללו קטע חוט נקי עבור כל שן", "בשטיפת מי מלח — לא לבלוע"],
      science: "מחקרים קליניים מצביעים על קשר בין דלקות חניכיים כרוניות לבין מדדי דלקת מערכתיים ובריאות כלי הדם; ניקוי בין-שיני יומיומי משלים את מה שמברשת רגילה אינה מגיעה אליו.",
      hotspots: [
        { id: "cshape", label: "עטיפת C", tip: "מכסה את כל קימור השן." },
        { id: "stream", label: "זרם מים פושרים", tip: "שוטף שאריות ופלאק בין השיניים." }
      ]
    },
    en: {
      title: "C-Shape Flossing & Water Flosser",
      subtitle: "Interdental and subgingival cleaning for gum & vascular health",
      badge: "Interdental 3D",
      durationSec: 90,
      durationLabel: "1:30 min • Evening routine",
      steps: [
        { title: "C-Shape Wrap", desc: "Curve clean floss into a C around each tooth and slide gently up and down." },
        { title: "Water Flosser at 45°", desc: "Trace lukewarm water jet along the gumline at medium comfortable pressure." },
        { title: "Saltwater Rinse (Optional)", desc: "Dissolve half a teaspoon of salt in 250 ml warm water when gums feel irritated." }
      ],
      safety: ["Never snap floss into gums", "Use a fresh segment per tooth", "Do not swallow saltwater rinse"],
      science: "Consistent interdental cleaning reduces gum inflammation and plaque where regular bristles cannot reach.",
      hotspots: [
        { id: "cshape", label: "C-Curve", tip: "Conforms smoothly to tooth contour." },
        { id: "stream", label: "Pulsed Water Jet", tip: "Flushes subgingival debris gently." }
      ]
    }
  },
  {
    id: "breathing_946",
    category: "breath",
    icon: "🫁",
    sourceScreens: "welldone_1, welldone_9_4_6",
    he: {
      title: "נשימה 9-4-6 וויסות עצבי",
      subtitle: "הרחבת סרעפת, הפעלת עצב הוואגוס והורדת עוררות מתח",
      badge: "ריאות וסרעפת 3D",
      durationSec: 300,
      durationLabel: "5:00 דק׳ • שאיפה 9 • עצירה 4 • נשיפה 6",
      steps: [
        { title: "שאיפה איטית (9 שנ׳)", desc: "שאפו דרך האף תוך התרחבות הבטן וצלעות התחתית — ללא הרמת כתפיים." },
        { title: "עצירה רגועה (4 שנ׳)", desc: "שמרו על גרון ולסת רפויים בזמן שהחמצן מתאזן." },
        { title: "נשיפה מבוקרת (6 שנ׳)", desc: "נשפו ברכות וברציפות; ניתן לבחור בקצב 4-4-6 אם 9 שניות מאתגרות בהתחלה." }
      ],
      safety: ["אם מורגשת סחרחורת, חזרו לנשימה טבעית או עברו לקצב 4-4-6", "תרגלו בישיבה או שכיבה בלבד"],
      science: "נשימה סרעפתית איטית וקצובה תומכת בוויסות מערכת העצבים האוטונומית (העברת משקל לפארא-סימפתטית) ומשפרת מדדי רגיעה וקצב לב.",
      hotspots: [
        { id: "lungs", label: "הריאות", tip: "התרחבות מלאה בקצב השאיפה." },
        { id: "diaphragm", label: "הסרעפת", tip: "שריר הנשימה העיקרי שמפעיל את עצב הוואגוס." },
        { id: "vagus", label: "ציר וואגוס", tip: "איתות רוגע ללב ולמוח." }
      ]
    },
    en: {
      title: "9-4-6 Breath & Vagal Pacing",
      subtitle: "Diaphragmatic expansion and nervous system down-regulation",
      badge: "3D Lungs",
      durationSec: 300,
      durationLabel: "5:00 min • 9 in • 4 hold • 6 out",
      steps: [
        { title: "Slow Inhale (9s)", desc: "Breathe in gently through the nose expanding the belly and lower ribs." },
        { title: "Relaxed Hold (4s)", desc: "Keep jaw, throat, and shoulders soft." },
        { title: "Steady Exhale (6s)", desc: "Release smoothly; switch to 4-4-6 if 9s feels too long at first." }
      ],
      safety: ["Stop or ease up if dizzy", "Practice seated or lying down"],
      science: "Slow paced diaphragmatic breathing promotes parasympathetic activation and helps calm physiological stress.",
      hotspots: [
        { id: "lungs", label: "Lungs", tip: "Full gentle expansion." },
        { id: "diaphragm", label: "Diaphragm", tip: "Primary breathing muscle." },
        { id: "vagus", label: "Vagal Wave", tip: "Calming autonomic feedback." }
      ]
    }
  },
  {
    id: "desk_ergonomics",
    category: "spine",
    icon: "🪑",
    sourceScreens: "welldone_7",
    he: {
      title: "ארגונומיה במרחב העבודה (90°-90°-90°)",
      subtitle: "זוויות ישיבה אופטימליות במרפקים, באגן ובברכיים",
      badge: "סימולציית ישיבה 3D",
      durationSec: 60,
      durationLabel: "בדיקה מהירה • 1:00 דק׳",
      steps: [
        { title: "גובה המסך", desc: "החלק העליון של המסך בגובה העיניים ובמרחק זרוע שלמה (50–70 ס״מ)." },
        { title: "זוויות של 90°", desc: "מרפקים ניטרליים על משענות, ירכיים מקבילות לרצפה וברכיים בזווית 90°–100°." },
        { title: "תמיכה מותנית והפסקות", desc: "כפות רגליים שטוחות על הרצפה, תמיכה לגב התחתון, וקימה קצרה כל 45–60 דקות." }
      ],
      safety: ["גם היציבה המושלמת הופכת למעייפת אם לא זזים — ׳התנוחה הטובה ביותר היא התנוחה הבאה׳"],
      science: "התאמת גובה מסך, כיסא ותמיכת אמה מפחיתה עומס סטטי על שרירי הצוואר, הטרפז והגב התחתון לאורך יום עבודה ממושך.",
      hotspots: [
        { id: "screen", label: "מסך בגובה העיניים", tip: "מונע כיפוף ראש קדימה." },
        { id: "elbow", label: "זווית מרפק 90°", tip: "מפחיתה עומס מהכתפיים ושורש כף היד." },
        { id: "hip_knee", label: "אגן וברך 90°", tip: "תמיכה אחידה וזרימת דם תקינה." }
      ]
    },
    en: {
      title: "Workspace Ergonomics (90° Rule)",
      subtitle: "Optimal elbow, hip, and knee angles at your desk",
      badge: "3D Desk Setup",
      durationSec: 60,
      durationLabel: "1:00 min check",
      steps: [
        { title: "Monitor Height", desc: "Top of monitor at eye level, about an arm's length away." },
        { title: "90° Joint Angles", desc: "Elbows, hips, and knees near 90° with relaxed shoulders." },
        { title: "Support & Micro-Breaks", desc: "Feet flat on floor and stand up briefly every 45–60 minutes." }
      ],
      safety: ["No static posture beats regular movement breaks"],
      science: "Proper desk geometry reduces sustained mechanical load on cervical muscles and lumbar discs.",
      hotspots: [
        { id: "screen", label: "Eye-Level Screen", tip: "Avoids forward head tilt." },
        { id: "elbow", label: "90° Elbow", tip: "Relaxed wrists & shoulders." },
        { id: "hip_knee", label: "90° Hip & Knee", tip: "Balanced weight support." }
      ]
    }
  },
  {
    id: "standing_posture",
    category: "spine",
    icon: "🧍",
    sourceScreens: "welldone_23",
    he: {
      title: "עמידה ארגונומית וחלוקת משקל",
      subtitle: "קו אנך (אוזן-כתף-אגן-קרסול) וחלוקת 60/30/10 בכף הרגל",
      badge: "מודל יציבה 3D",
      durationSec: 120,
      durationLabel: "2:00 דק׳ • כיול יומי",
      steps: [
        { title: "מנח כפות רגליים", desc: "פזרו משקל באופן שווה בין שתי הרגליים: ~60% עקב, ~30% מרכז, ~10% אצבעות." },
        { title: "נעילה רכה וליבה עדינה", desc: "שמרו על ברכיים רכות (לא נעולות אחורה), אגן ניטרלי ובטן מגויסת בעדינות." },
        { title: "פתיחת חזה וסנטר", desc: "גלגלו כתפיים אחורה ולמטה ושמרו על קו אוזן מעל הכתף." }
      ],
      safety: ["בעמידה ממושכת, החליפו משקל מרגל לרגל או הניחו רגל אחת לסירוגין על דרגש נמוך"],
      science: "יישור קו הכובד דרך המפרקים המרכזיים מצמצם עומס מיותר על רצועות עמוד השדרה ותומך בנשימה עמוקה יותר.",
      hotspots: [
        { id: "plumb", label: "קו אנך (Plumb Line)", tip: "אוזן • כתף • אגן • קרסול." },
        { id: "feet", label: "חלוקת משקל 60/30/10", tip: "יציבות מהקרקע למעלה." }
      ]
    },
    en: {
      title: "Ergonomic Standing & Weight Balance",
      subtitle: "Vertical plumb line and 60/30/10 foot weight distribution",
      badge: "3D Posture",
      durationSec: 120,
      durationLabel: "2:00 min alignment",
      steps: [
        { title: "Foot Distribution", desc: "Balance evenly: roughly 60% heel, 30% midfoot, 10% toes." },
        { title: "Soft Knees & Core", desc: "Avoid locking knees; maintain gentle core engagement." },
        { title: "Stack Head & Shoulders", desc: "Roll shoulders back/down with ears stacked over shoulders." }
      ],
      safety: ["Shift weight periodically during long standing"],
      science: "Stacking joints near the vertical gravity line reduces passive ligament strain.",
      hotspots: [
        { id: "plumb", label: "Plumb Line", tip: "Ear • shoulder • hip • ankle." },
        { id: "feet", label: "60/30/10 Foot Load", tip: "Stable base from the ground up." }
      ]
    }
  },
  {
    id: "squat_3d",
    category: "fitness",
    icon: "🏋️",
    sourceScreens: "welldone_12",
    he: {
      title: "סקוואט קלאסי (ביומכניקה מלאה)",
      subtitle: "חיזוק ליבה, ארבע-ראשי, המסטרינגס ועכוז בדיוק מלא",
      badge: "אנימציית 3D חיה",
      durationSec: 180,
      durationLabel: "3 סטים × 10–15 חזרות",
      steps: [
        { title: "עמידת מוצא", desc: "רגליים ברוחב כתפיים, כפות רגליים פונות קלות החוצה (15°–30°), חזה פתוח." },
        { title: "ירידה מבוקרת", desc: "התחילו מהורדת האגן אחורה ולמטה. שמרו על גב ניטרלי וברכיים בכיוון בהונות הרגליים." },
        { title: "דחיפה מעלה", desc: "לחצו דרך מרכז כף הרגל והעקב חזרה לעמידה ונשפו בעלייה." }
      ],
      safety: ["אל תיתנו לברכיים לקרוס פנימה (Valgus)", "עצרו בעומק שבו הגב התחתון נשאר ניטרלי", "שמרו על עקבים צמודים לרצפה"],
      science: "הסקוואט הוא תנועה פונקציונלית רב-מפרקית המחזקת את מסת השריר הגדולה בגוף, משפרת צפיפות עצם ויציבות מפרקים.",
      hotspots: [
        { id: "core", label: "ליבה וגב ניטרלי", tip: "ייצוב עמוד השדרה תחת עומס." },
        { id: "glutes", label: "שרירי עכוז וירך", tip: "מנוע הדחיפה העיקרי." },
        { id: "knees", label: "מעקב ברכיים", tip: "בקו אחד עם האצבעות." }
      ]
    },
    en: {
      title: "Classic Squat Biomechanics",
      subtitle: "Full-body strength for quads, glutes, hamstrings & core",
      badge: "Animated 3D",
      durationSec: 180,
      durationLabel: "3 sets × 10–15 reps",
      steps: [
        { title: "Setup", desc: "Feet shoulder-width apart, toes turned slightly out (15°–30°)." },
        { title: "Controlled Descent", desc: "Hinge hips back and down keeping spine neutral and knees tracking toes." },
        { title: "Drive Up", desc: "Push through midfoot and heels, exhaling smoothly at the top." }
      ],
      safety: ["Prevent knees caving inward", "Keep heels grounded", "Use only depth with neutral spine"],
      science: "Multi-joint squats build major lower-body strength, bone resilience, and functional balance.",
      hotspots: [
        { id: "core", label: "Neutral Core", tip: "Protects the lower back." },
        { id: "glutes", label: "Glutes & Quads", tip: "Primary power generators." },
        { id: "knees", label: "Knee Tracking", tip: "Aligned over toes." }
      ]
    }
  },
  {
    id: "neck_mobility",
    category: "spine",
    icon: "🔄",
    sourceScreens: "welldone_21, welldone_36",
    he: {
      title: "סיבובי צוואר ומתיחת טרפז",
      subtitle: "שחרור נוקשות צוואר וכתפיים מעבודה ממושכת מול מסך",
      badge: "מודל צווארי 3D",
      durationSec: 90,
      durationLabel: "1:30 דק׳ • 30 שנ׳ לכל צד",
      steps: [
        { title: "שחרור כתפיים", desc: "שבו או עמדו זקוף, הרחיקו כתפיים מהאוזניים." },
        { title: "הטיה עדינה הצידה", desc: "הטו אוזן לכיוון הכתף (בלי להרים את הכתף) והחזיקו 15–30 שניות לכל צד." },
        { title: "חצי סיבוב איטי", desc: "העבירו סנטר באיטיות מצד לצד בקשת קדמית — ללא הטיה חדה לאחור." }
      ],
      safety: ["עצרו מיד אם מורגשת הקרנה, נימול או סחרחורת", "תמיד בצעו תנועות איטיות ושקטות"],
      science: "הפסקות תנועה קצרות לשרירי הצוואר והטרפז משפרות זרימת דם מקומית ומפחיתות עומס סטטי של ישיבה מול מחשב.",
      hotspots: [
        { id: "trap", label: "שריר הטרפז", tip: "אזור עיקרי לאגירת מתח." },
        { id: "c1c7", label: "חוליות C1–C7", tip: "ניידות עדינה ומבוקרת." }
      ]
    },
    en: {
      title: "Neck Mobility & Trap Release",
      subtitle: "Relieves screen-related neck and shoulder stiffness",
      badge: "3D Cervical",
      durationSec: 90,
      durationLabel: "1:30 min • 30s each side",
      steps: [
        { title: "Drop Shoulders", desc: "Sit tall and relax shoulders away from ears." },
        { title: "Gentle Side Tilt", desc: "Tilt ear toward shoulder for 15–30 seconds per side." },
        { title: "Slow Half-Circles", desc: "Trace chin gently along the collarbone from side to side." }
      ],
      safety: ["Stop if you feel dizziness or radiating tingling", "Avoid deep backward neck compression"],
      science: "Short mobility resets relieve sustained static load in the upper trapezius and neck flexors.",
      hotspots: [
        { id: "trap", label: "Trapezius", tip: "Common stress holding zone." },
        { id: "c1c7", label: "C1–C7 Vertebrae", tip: "Smooth controlled rotation." }
      ]
    }
  },
  {
    id: "wall_sit",
    category: "fitness",
    icon: "🧱",
    sourceScreens: "welldone_22",
    he: {
      title: "ישיבה כנגד קיר (Wall Sit)",
      subtitle: "אימון איזומטרי לחיזוק רגליים, יציבה וזרימת דם",
      badge: "מודל איזומטרי 3D",
      durationSec: 60,
      durationLabel: "0:45–1:30 דק׳ (ניתן לעלות עד 5 דק׳ מצטבר)",
      steps: [
        { title: "הצמדת הגב", desc: "הצמידו את הגב התחתון והכתפיים לקיר, כפות רגליים כ-45–60 ס״מ מהקיר." },
        { title: "זווית 90°", desc: "גלשו מטה עד לזווית נוחה (עד 90° בברכיים) ושמרו על ברכיים מעל הקרסוליים." },
        { title: "נשימה קצובה", desc: "הישארו סטטיים עם נשימה רגועה וכתפיים רפויות." }
      ],
      safety: ["אם יש כאב בקדמת הברך, עלו לזווית גבוהה יותר (110°–120°)", "אל תעצרו נשימה במהלך ההחזקה"],
      science: "תרגילים איזומטריים כמו Wall Sit נחקרו גם בהקשר של חיזוק סבולת שרירית ותמיכה באיזון לחץ דם כשמבצעים אותם בעקביות.",
      hotspots: [
        { id: "wall", label: "גב צמוד לקיר", tip: "שמירה על עמוד שדרה נתמך." },
        { id: "quads", label: "עבודה איזומטרית", tip: "חיזוק ארבע-ראשי ללא עומס דינמי חד." }
      ]
    },
    en: {
      title: "Wall Sit (Isometric Hold)",
      subtitle: "Builds leg endurance, posture, and isometric strength",
      badge: "3D Isometric",
      durationSec: 60,
      durationLabel: "0:45–1:30 min hold",
      steps: [
        { title: "Back Against Wall", desc: "Place feet slightly ahead and press lower back flat to the wall." },
        { title: "90° Knee Angle", desc: "Slide down comfortably with knees stacked above ankles." },
        { title: "Steady Breathing", desc: "Maintain relaxed shoulders and steady breathing." }
      ],
      safety: ["Use a higher angle if knees feel uncomfortable", "Never hold your breath"],
      science: "Isometric wall sits build strong muscular endurance and are linked in clinical studies to healthy blood pressure regulation.",
      hotspots: [
        { id: "wall", label: "Wall Support", tip: "Flat aligned spine." },
        { id: "quads", label: "Quad Tension", tip: "Joint-friendly isometric load." }
      ]
    }
  },
  {
    id: "shoulder_press",
    category: "fitness",
    icon: "💪",
    sourceScreens: "welldone_27, welldone_28",
    he: {
      title: "לחיצות כתפיים ורצועות התנגדות",
      subtitle: "פיתוח כוח פלג גוף עליון, דלתא, טרפז ויציבות ליבה",
      badge: "מודל אנטומי 3D",
      durationSec: 180,
      durationLabel: "3 סטים × 10–12 חזרות",
      steps: [
        { title: "אחיזה והתמקמות", desc: "עמדו זקוף עם כפות ידיים מעל הכתפיים ומרפקים מעט קדימה (Scapular Plane)." },
        { title: "דחיפה מעלה בנשיפה", desc: "דחפו מעלה בשליטה מלאה תוך הפעלת ליבה — ללא הקשתת גב תחתון." },
        { title: "ירידה איטית", desc: "רדו בשליטה תוך 2–3 שניות. עם רצועות התנגדות — ההתנגדות גוברת בהדרגה בראש התנועה." }
      ],
      safety: ["אל תקשיתו את הגב התחתון", "נעילה רכה במרפקים למעלה (לא קפיצה חדה)"],
      science: "התנגדות משתנה באמצעות רצועות מספקת עומס הדרגתי לאורך טווח התנועה ותורמת לגיוס מייצבי הכתף והליבה.",
      hotspots: [
        { id: "deltoid", label: "שריר הדלתא", tip: "מנוע ההרמה העיקרי." },
        { id: "bands", label: "רצועת התנגדות", tip: "עומס גובר בהדרגה." }
      ]
    },
    en: {
      title: "Shoulder Press & Resistance Bands",
      subtitle: "Overhead strength, deltoid activation, and variable resistance",
      badge: "3D Upper Body",
      durationSec: 180,
      durationLabel: "3 sets × 10–12 reps",
      steps: [
        { title: "Setup", desc: "Stand tall, elbows slightly forward in the scapular plane." },
        { title: "Press & Exhale", desc: "Drive overhead with braced core and zero lower-back arching." },
        { title: "Controlled Lower", desc: "Lower smoothly in 2–3 seconds to keep tension." }
      ],
      safety: ["Keep ribs down", "Avoid aggressive elbow locking"],
      science: "Variable band resistance increases load gradually toward peak extension while challenging shoulder stabilizers.",
      hotspots: [
        { id: "deltoid", label: "Deltoid", tip: "Primary overhead mover." },
        { id: "bands", label: "Band Tension", tip: "Progressive resistance profile." }
      ]
    }
  },
  {
    id: "eye_relief",
    category: "mind",
    icon: "👁️",
    sourceScreens: "welldone_16",
    he: {
      title: "שחרור מתח לעיניים (חוק 20-20-20)",
      subtitle: "מיפוי תנועת גלגל העין, העלאת קצב מצמוץ והרפיית פוקוס",
      badge: "גלגל העין 3D",
      durationSec: 120,
      durationLabel: "2:00 דק׳ • כל 20 דקות מול מסך",
      steps: [
        { title: "מבט לרחוק (20-20-20)", desc: "כל 20 דקות הביטו לעצם במרחק ~6 מטר (20 רגל) למשך 20 שניות." },
        { title: "מצמוץ מודע", desc: "בצעו 10 מצמוצים איטיים ומלאים להרטבת הקרנית ומניעת יובש." },
        { title: "תנועת 8 עדינה", desc: "עקבו במבט רך אחר מסלול של הספרה 8 באוויר ללא הזזת הראש." }
      ],
      safety: ["ללא הפעלת לחץ על העיניים", "במקרה של טשטוש או כאב מתמשך יש להיבדק אצל רופא עיניים"],
      science: "מול מסכים קצב המצמוץ יורד משמעותית ושריר העדשה (Ciliary) נשאר מכווץ לקרוב; מבט לרחוק ומצמוץ מודע משחררים את המאמץ המצטבר.",
      hotspots: [
        { id: "iris", label: "קשתית ועדשה", tip: "שחרור כיווץ הפוקוס לקרוב." },
        { id: "muscles", label: "שרירי ארובת העין", tip: "שיפור ניידות והרפיה." },
        { id: "optic", label: "עצב הראייה", tip: "הפחתת עומס חזותי." }
      ]
    },
    en: {
      title: "Eye Relief & 20-20-20 Reset",
      subtitle: "Extraocular mobility, mindful blinking, and focus release",
      badge: "3D Eye Globe",
      durationSec: 120,
      durationLabel: "2:00 min • Every 20 min",
      steps: [
        { title: "20-20-20 Rule", desc: "Every 20 minutes look at something 20 ft (6 m) away for 20 seconds." },
        { title: "Mindful Blinks", desc: "Take 10 slow full blinks to refresh tear film." },
        { title: "Soft Figure-8", desc: "Trace a slow infinity shape with eyes only." }
      ],
      safety: ["Do not press on the eyelids", "See an eye specialist for persistent discomfort"],
      science: "Screen viewing suppresses blink rate and holds ciliary muscles in near focus; distance gazing relaxes accommodation.",
      hotspots: [
        { id: "iris", label: "Iris & Lens", tip: "Releases near-focus lock." },
        { id: "muscles", label: "Eye Muscles", tip: "Gentle smooth tracking." },
        { id: "optic", label: "Optic Nerve", tip: "Visual load recovery." }
      ]
    }
  },
  {
    id: "brain_synapses",
    category: "mind",
    icon: "🧠",
    sourceScreens: "welldone_18, welldone_39, welldone_40",
    he: {
      title: "נוירופלסטיות, סינפסות ואימון מוחי",
      subtitle: "קליפת המוח הקדמית, היפוקמפוס, רכישת שפה ואתגר מילים",
      badge: "מוח 3D פעיל",
      durationSec: 180,
      durationLabel: "3:00 דק׳ • אתגר מילים למטה",
      steps: [
        { title: "למידה אקטיבית יומית", desc: "שפה חדשה, נגינה, תשבץ או מיומנות מוטורית מעוררים חיבורים עצביים חדשים." },
        { title: "קשב ממוקד קצר", desc: "10–15 דקות ללא התראות עוזרות לחזק זיכרון עבודה ומהירות עיבוד." },
        { title: "שילוב תנועה ושינה", desc: "הזיכרון מתגבש במהלך שינה איכותית ופעילות אירובית קבועה." }
      ],
      safety: ["גיוון באתגרים חשוב יותר מחזרה על אותו משחק מוכר בלבד"],
      science: "נוירופלסטיות נמשכת לאורך כל החיים: גירוי קוגניטיבי חדשני, לצד שינה טובה ותנועה גופנית, תומך בבריאות הזיכרון ותפקודי הניהול במוח.",
      hotspots: [
        { id: "pfc", label: "קליפת המוח הקדמית", tip: "ריכוז, תכנון וזיכרון עבודה." },
        { id: "hippo", label: "היפוקמפוס", tip: "גיבוש זיכרונות ולמידה חדשה." },
        { id: "synapse", label: "פולסי סינפסות", tip: "חיזוק מסלולים עצביים פעילים." }
      ]
    },
    en: {
      title: "Brain Neuroplasticity & Synapses",
      subtitle: "Prefrontal cortex, hippocampus, learning & word challenges",
      badge: "3D Neural Map",
      durationSec: 180,
      durationLabel: "3:00 min • Word game below",
      steps: [
        { title: "Novel Learning", desc: "New languages, instruments, or puzzles spark fresh neural pathways." },
        { title: "Distraction-Free Block", desc: "10–15 focused minutes train working memory and speed." },
        { title: "Consolidate with Sleep", desc: "Exercise + sleep lock in daily learning." }
      ],
      safety: ["Variety matters more than repeating one easy drill"],
      science: "Lifelong neuroplasticity thrives on novelty, aerobic fitness, social engagement, and restorative sleep.",
      hotspots: [
        { id: "pfc", label: "Prefrontal Cortex", tip: "Executive focus & planning." },
        { id: "hippo", label: "Hippocampus", tip: "Memory consolidation." },
        { id: "synapse", label: "Synaptic Pulses", tip: "Active neural connections." }
      ]
    }
  },
  {
    id: "sunlight_vitd",
    category: "nutrition",
    icon: "☀️",
    sourceScreens: "welldone_9",
    he: {
      title: "הזהב של 15 הדקות — אור שמש וויטמין D",
      subtitle: "סנכרון שעון ביולוגי בבוקר ושכבות ההגנה של העור",
      badge: "שכבות עור וקרינה 3D",
      durationSec: 900,
      durationLabel: "15:00 דק׳ • אור בוקר טבעי",
      steps: [
        { title: "אור טבעי בבוקר", desc: "צאו החוצה ל-10–15 דקות סמוך ליקיצה (ללא משקפי שמש כהים במידת האפשר, ללא בהייה ישירה בשמש)." },
        { title: "שעון ביולוגי", desc: "חשיפה לאור יום מוקדם מאותתת למוח על ערנות ותומכת בהפרשת מלטונין תקינה בלילה." },
        { title: "הגנה בשעות שיא", desc: "הימנעו מכוויות שמש; בשעות צהריים חזקות השתמשו בקרם הגנה, כובע וצל." }
      ],
      safety: ["לעולם אל תביטו ישירות בשמש", "התאימו זמן חשיפה לגוון העור, עונה ומזג אוויר; בעלי רגישות עורית יתייעצו עם רופא"],
      science: "אור יום טבעי בבוקר מעגן את המקצב הצירקדי (Circadian Rhythm) ותומך בייצור ויטמין D בעור כתלות בעונה ובזווית השמש.",
      hotspots: [
        { id: "rays", label: "קרני אור יום", tip: "מאותתות על תחילת היום." },
        { id: "epidermis", label: "אפידרמיס", tip: "שכבת העור החיצונית." },
        { id: "clock", label: "שעון צירקדי", tip: "שיפור עומק השינה בלילה." }
      ]
    },
    en: {
      title: "Golden 15 Minutes — Morning Light & Vitamin D",
      subtitle: "Circadian rhythm anchoring and skin layer model",
      badge: "3D Skin & Sun",
      durationSec: 900,
      durationLabel: "15:00 min • Morning daylight",
      steps: [
        { title: "Early Daylight", desc: "Step outside for 10–15 minutes soon after waking (never stare at the sun)." },
        { title: "Circadian Sync", desc: "Morning brightness helps trigger timely melatonin release at night." },
        { title: "Midday Protection", desc: "Prevent sunburn using shade, hats, and sunscreen during peak UV." }
      ],
      safety: ["Never look directly at the sun", "Adjust exposure for skin type and UV index"],
      science: "Natural morning light anchors the internal circadian clock and supports mood, alertness, and vitamin D synthesis.",
      hotspots: [
        { id: "rays", label: "Daylight Rays", tip: "Morning alertness cue." },
        { id: "epidermis", label: "Epidermis", tip: "Protective outer layer." },
        { id: "clock", label: "Circadian Ring", tip: "Better sleep timing." }
      ]
    }
  },
  {
    id: "balanced_plate",
    category: "nutrition",
    icon: "🥗",
    sourceScreens: "welldone_10, welldone_17, welldone_26",
    he: {
      title: "הצלחת המנצחת 50 / 25 / 25 וסדר אכילה",
      subtitle: "ירקות תחילה • חלבון ושומן • פחמימה מורכבת בסוף",
      badge: "צלחת תלת-ממדית",
      durationSec: 60,
      durationLabel: "עיקרון לכל ארוחה עיקרית",
      steps: [
        { title: "01. ירקות וסיבים תחילה (50%)", desc: "ירקות טריים או מאודים יוצרים מארג סיבים שמאט את ספיגת הסוכר בהמשך." },
        { title: "02. חלבון איכותי ושומן טוב (25%)", desc: "תומך בשובע מתמשך, שימור מסת שריר ואנרגיה יציבה." },
        { title: "03. פחמימה מורכבת בסוף (25%)", desc: "קינואה, בטטה, שיבולת שועל או אורז מלא — עוזר למתן עלייה חדה בסוכר." }
      ],
      safety: ["מומלץ לסיים ארוחה כבדה כ-2.5–3 שעות לפני השינה לעיכול רגוע יותר"],
      science: "סדר אכילת סיבים וחלבון לפני פחמימות נמצא במחקרים כתורם לתגובת גלוקוז מתונה יותר לאחר הארוחה ולתחושת שובע ממושכת.",
      hotspots: [
        { id: "veg50", label: "50% ירקות וסיבים", tip: "ריפוד עיכולי וויסות סוכר." },
        { id: "prot25", label: "25% חלבון", tip: "שובע ובניית רקמות." },
        { id: "carb25", label: "25% פחמימה מורכבת", tip: "אנרגיה מבוקרת ומתמשכת." }
      ]
    },
    en: {
      title: "Winning 50/25/25 Plate & Meal Sequencing",
      subtitle: "Veggies first • Protein & fat • Complex carbs last",
      badge: "3D Plate Model",
      durationSec: 60,
      durationLabel: "Every main meal",
      steps: [
        { title: "01. Fiber & Veggies (50%)", desc: "Creates a viscous fiber mesh slowing downstream glucose absorption." },
        { title: "02. Protein & Healthy Fats (25%)", desc: "Supports lasting satiety and muscle maintenance." },
        { title: "03. Complex Carbs Last (25%)", desc: "Helps smooth post-meal energy and glycemic curve." }
      ],
      safety: ["Finish heavier meals ~2.5–3 hours before sleep"],
      science: "Eating vegetables and protein ahead of carbohydrates softens post-prandial glucose spikes.",
      hotspots: [
        { id: "veg50", label: "50% Vegetables", tip: "Fiber matrix for steady energy." },
        { id: "prot25", label: "25% Protein", tip: "Satiety and tissue repair." },
        { id: "carb25", label: "25% Complex Carbs", tip: "Slow-release fuel." }
      ]
    }
  },
  {
    id: "aerobic_stride",
    category: "fitness",
    icon: "🏃",
    sourceScreens: "welldone_13, welldone_29, welldone_30, welldone_38",
    he: {
      title: "ביומכניקה אירובית — ריצה, הליכה, שחייה ורכיבה",
      subtitle: "קצב צעדים, נחיתה רכה והפסקות תנועה נגד יושבנות",
      badge: "אנימציית תנועה 3D",
      durationSec: 420,
      durationLabel: "7:00 דק׳ הפסקת הליכה • 30–45 דק׳ אירובי",
      steps: [
        { title: "הפסקת הליכה של 7 דק׳", desc: "גם הליכה קלה באמצע יום עבודה שוברת יושבנות ומחדשת ריכוז." },
        { title: "טכניקה נקייה בריצה", desc: "יציבה זקופה, נחיתה קצרה מתחת למרכז הכובד וקצב צעדים נעים (רבים מרגישים בנוח באזור 165–180)." },
        { title: "חלופות עדינות למפרקים", desc: "שחייה ורכיבה מאפשרות חיזוק לב-ריאה בעומס מפרקי מופחת." }
      ],
      safety: ["העלו מרחק ועצימות בהדרגה (חוק ~10% בשבוע)", "בכאב חד במפרק — עצרו ועברו לעצימות נמוכה/שחייה"],
      science: "שילוב אימון אירובי שבועי עם שבירת ישיבה ממושכת לאורך היום משפר תפקוד לב-ריאה, חילוף חומרים וערנות מנטלית.",
      hotspots: [
        { id: "knee_angle", label: "זווית ברך דינמית", tip: "בלימת זעזועים חלקה." },
        { id: "cadence", label: "קצב צעדים", tip: "הפחתת עומס על הברכיים." },
        { id: "posture", label: "גב זקוף ורפוי", tip: "נשימה אירובית פתוחה." }
      ]
    },
    en: {
      title: "Aerobic Biomechanics — Run, Walk, Swim & Cycle",
      subtitle: "Stride rhythm, gentle landing, and anti-sedentary breaks",
      badge: "Animated 3D",
      durationSec: 420,
      durationLabel: "7:00 min walk break • 30–45 min cardio",
      steps: [
        { title: "7-Minute Reset Walk", desc: "Breaks up prolonged sitting and refreshes focus." },
        { title: "Smooth Stride Mechanics", desc: "Tall posture, soft landing beneath center of mass." },
        { title: "Low-Impact Options", desc: "Swimming and cycling protect joints while training VO2." }
      ],
      safety: ["Progress volume gradually", "Switch to low-impact if joints ache"],
      science: "Pairing weekly cardio with frequent light walking breaks improves cardiometabolic and cognitive health.",
      hotspots: [
        { id: "knee_angle", label: "Knee Mechanics", tip: "Smooth shock absorption." },
        { id: "cadence", label: "Cadence", tip: "Reduces braking impact." },
        { id: "posture", label: "Tall Posture", tip: "Supports open breathing." }
      ]
    }
  },
  {
    id: "pain_map",
    category: "pain",
    icon: "🩺",
    sourceScreens: "welldone_34",
    he: {
      title: "מפת גוף וכאב אינטראקטיבית 3D",
      subtitle: "סובבו את הגוף, בחרו אזור כאב ותעדו ישר ליומן + המלצת שיקום",
      badge: "מיפוי גוף 3D",
      durationSec: 0,
      durationLabel: "לחיצה ישירה על אזור בגוף",
      steps: [
        { title: "בחירת אזור במודל", desc: "סובבו בין חזית לגב ולחצו על האזור (צוואר, כתף, גב תחתון, ברך, קרסול, ראש)." },
        { title: "דירוג עוצמה 1–10", desc: "הגדירו עוצמת תחושה ותיאור קצר — התיעוד נשמר ישירות ליומן הכאבים שלך." },
        { title: "תרגיל משקם מותאם", desc: "קבלו מיד הפניה למודל התלת-ממדי המתאים לשחרור עדין." }
      ],
      safety: ["מפת הכאב היא כלי מעקב עצמי ואינה מחליפה ייעוץ רפואי; בכאב חד, חריג או מוקרן יש לפנות לרופא"],
      science: "תיעוד עקבי של מיקום ועוצמת אי-נוחות לאורך זמן מסייע לזהות דפוסי יציבה, עומס יתר או טריגרים יומיומיים.",
      hotspots: [
        { id: "head", label: "ראש / עיניים", tip: "מומלץ: שחרור עיניים 20-20-20 + נשימה" },
        { id: "neck", label: "צוואר", tip: "מומלץ: סיבובי צוואר עדינים" },
        { id: "shoulder", label: "כתפיים", tip: "מומלץ: לחיצות כתפיים עדינות / מתיחות" },
        { id: "lower_back", label: "גב תחתון", tip: "מומלץ: מתיחת חתול-פרה" },
        { id: "knee", label: "ברכיים", tip: "מומלץ: ישיבה כנגד קיר בזווית גבוהה" }
      ]
    },
    en: {
      title: "Interactive 3D Body Pain Map",
      subtitle: "Rotate body, pick zone, log directly to journal + rehab suggestion",
      badge: "3D Body Map",
      durationSec: 0,
      durationLabel: "Tap any body zone",
      steps: [
        { title: "Pick Zone", desc: "Rotate front/back and click neck, shoulder, lower back, knee, or head." },
        { title: "Rate 1–10", desc: "Log intensity and notes directly to your MH-LIFEWISE pain log." },
        { title: "Matched Relief", desc: "Jump straight to the recommended 3D mobility routine." }
      ],
      safety: ["Self-tracking tool only; seek medical care for severe or persistent pain"],
      science: "Tracking location and intensity reveals posture and workload patterns over time.",
      hotspots: [
        { id: "head", label: "Head / Eyes", tip: "Try: 20-20-20 eye reset" },
        { id: "neck", label: "Neck", tip: "Try: Neck mobility" },
        { id: "shoulder", label: "Shoulders", tip: "Try: Gentle mobility / bands" },
        { id: "lower_back", label: "Lower Back", tip: "Try: Cat-Cow stretch" },
        { id: "knee", label: "Knees", tip: "Try: High-angle wall sit" }
      ]
    }
  }
];

export const PAIN_ZONES = [
  { id: "head", he: "ראש / עיניים", en: "Head / Eyes", rehabModel: "eye_relief", rehabLabelHe: "שחרור מתח לעיניים 20-20-20", rehabLabelEn: "20-20-20 Eye Reset" },
  { id: "neck", he: "צוואר", en: "Neck", rehabModel: "neck_mobility", rehabLabelHe: "סיבובי צוואר ומתיחת טרפז", rehabLabelEn: "Neck Mobility" },
  { id: "shoulder_l", he: "כתף שמאל", en: "Left Shoulder", rehabModel: "shoulder_press", rehabLabelHe: "תנועת כתפיים עדינה", rehabLabelEn: "Gentle Shoulder Mobility" },
  { id: "shoulder_r", he: "כתף ימין", en: "Right Shoulder", rehabModel: "shoulder_press", rehabLabelHe: "תנועת כתפיים עדינה", rehabLabelEn: "Gentle Shoulder Mobility" },
  { id: "upper_back", he: "גב עליון", en: "Upper Back", rehabModel: "desk_ergonomics", rehabLabelHe: "בדיקת ארגונומיה 90°", rehabLabelEn: "90° Ergonomics Check" },
  { id: "lower_back", he: "גב תחתון", en: "Lower Back", rehabModel: "cat_cow", rehabLabelHe: "מתיחת חתול-פרה", rehabLabelEn: "Cat-Cow Stretch" },
  { id: "knee_l", he: "ברך שמאל", en: "Left Knee", rehabModel: "wall_sit", rehabLabelHe: "ישיבה כנגד קיר (זווית עדינה)", rehabLabelEn: "High-Angle Wall Sit" },
  { id: "knee_r", he: "ברך ימין", en: "Right Knee", rehabModel: "wall_sit", rehabLabelHe: "ישיבה כנגד קיר (זווית עדינה)", rehabLabelEn: "High-Angle Wall Sit" },
  { id: "ankle", he: "קרסול / כף רגל", en: "Ankle / Foot", rehabModel: "standing_posture", rehabLabelHe: "איזון עמידה 60/30/10", rehabLabelEn: "60/30/10 Standing Balance" }
];

export const ORAL_HYGIENE_CHECKLIST = [
  { id: "brush_am", he: "צחצוח בוקר בשיטת Bass (45°, 2 דק׳)", en: "Morning Bass brushing (45°, 2 min)" },
  { id: "brush_pm", he: "צחצוח ערב לפני שינה (2 דק׳)", en: "Evening brushing before sleep (2 min)" },
  { id: "floss", he: "חוט דנטלי בשיטת C", en: "C-shape flossing" },
  { id: "waterpik", he: "סילונית מים פושרים (45°)", en: "Water flosser at 45°" },
  { id: "tongue", he: "ניקוי לשון עדין", en: "Gentle tongue cleaning" },
  { id: "saltwater", he: "שטיפת מי מלח (אופציונלי)", en: "Saltwater rinse (optional)" }
];

export const PREVENTIVE_CHECKUPS = [
  { id: "blood", icon: "🩸", he: "בדיקת דם כללית", en: "Annual Blood Panel", descHe: "פרופיל שומנים, סוכר, HbA1c, ויטמין D ותפקודי כבד", descEn: "Lipids, glucose, HbA1c, vitamin D & liver", interval: "פעם בשנה" },
  { id: "dental", icon: "🦷", he: "שיננית וביקורת רופא שיניים", en: "Dental Cleaning & Check", descHe: "הסרת אבנית ובדיקת בריאות חניכיים", descEn: "Scale, polish & gum health check", interval: "כל 6 חודשים" },
  { id: "eyes", icon: "👁️", he: "בדיקת ראייה", en: "Eye Exam", descHe: "בדיקת מיקוד, יובש ולחץ תוך-עיני", descEn: "Acuity, dryness & eye pressure", interval: "כל 1–2 שנים" },
  { id: "bp", icon: "❤️", he: "לחץ דם ודופק מנוחה", en: "Blood Pressure & HR", descHe: "מעקב תקופתי פשוט למניעה מוקדמת", descEn: "Simple preventive cardiovascular baseline", interval: "כל 3–6 חודשים" }
];

export const MEAL_IDEAS = [
  { id: "oat", slot: "בוקר", icon: "🥣", he: "שיבולת שועל פרימיום עם פירות יער ואגוזים", en: "Oats with berries & nuts", kcal: "~340 קק״ל", noteHe: "פחמימות מורכבות + סיבים מסיסים לאנרגיה יציבה" },
  { id: "omelette", slot: "בוקר", icon: "🍳", he: "חביתת ירוקים (תרד, ברוקולי ועשבי תיבול)", en: "Greens omelette", kcal: "~280 קק״ל", noteHe: "חלבון מלא + נוגדי חמצון לתחילת יום חדה" },
  { id: "dinner_balanced", slot: "ערב", icon: "🍽️", he: "קערת שינה מאוזנת: קינואה, ירקות מאודים וטופו/דג", en: "Balanced sleep bowl: quinoa, greens & protein", kcal: "~480 קק״ל", noteHe: "50% סיבים • 25% חלבון • 25% פחמימה מורכבת • 3 שעות לפני שינה" }
];

export const READING_RECOMMENDATIONS = [
  { he: "הרגלים אטומיים — ג׳יימס קליר", en: "Atomic Habits — James Clear", cat: "הרגלים" },
  { he: "למה אנחנו ישנים — מת׳יו ווקר", en: "Why We Sleep — Matthew Walker", cat: "שינה" },
  { he: "האדם מחפש משמעות — ויקטור פראנקל", en: "Man's Search for Meaning — Viktor Frankl", cat: "חוסן" },
  { he: "נשימה — ג׳יימס נסטור", en: "Breath — James Nestor", cat: "נשימה" }
];

export const COGNITIVE_WORDS_HE = [
  { word: "שלווה", hint: "מצב פנימי של רוגע ואיזון" },
  { word: "נשימה", hint: "מפתח להפעלת עצב הוואגוס" },
  { word: "יציבה", hint: "בסיס לבריאות עמוד השדרה" },
  { word: "התמדה", hint: "מנצחת שלמות ליום אחד" },
  { word: "זיכרון", hint: "מתגבש במהלך שינה עמוקה" },
  { word: "גמישות", hint: "משתפרת בתרגול חתול-פרה" },
  { word: "בריאות", hint: "הנכס החשוב ביותר" },
  { word: "סינפסה", hint: "נקודת חיבור בין נוירונים" },
  { word: "חלבון", hint: "25% מהצלחת המנצחת" },
  { word: "ארגונומיה", hint: "זוויות 90° בעמדת עבודה" },
  { word: "מלטונין", hint: "הורמון השינה המושפע מאור כחול" },
  { word: "הוקרה", hint: "3 דברים טובים בכל ערב" }
];

export const COGNITIVE_WORDS_EN = [
  { word: "CALM", hint: "Balanced inner state" },
  { word: "BREATH", hint: "Activates the vagus nerve" },
  { word: "POSTURE", hint: "Foundation of spine health" },
  { word: "SLEEP", hint: "Consolidates daily memory" },
  { word: "FOCUS", hint: "Strengthened by micro-breaks" },
  { word: "SYNAPSE", hint: "Bridge between neurons" },
  { word: "PROTEIN", hint: "25% of the winning plate" },
  { word: "HYDRATE", hint: "Keeps attention sharp" }
];
