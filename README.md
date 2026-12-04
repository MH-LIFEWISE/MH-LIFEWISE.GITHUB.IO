# MH Life OS — מדריך החיים החכם (מוכן להעלאה ישירה ל-GitHub Pages)

אתר אישי חכם, נקי, מבוסס מדע וניתן לעריכה מלאה — נבנה באותה ארכיטקטורה של `MH-PAGE`, `MH Link Manager Pro` ו-`Meir Director's Cut` (ללא שרתים, חינם לגמרי ב-GitHub Pages, תמיכה ב-PWA להתקנה בטלפון, מצב כהה/בהיר, סל מחזור, גיבוי JSON/TXT ואופציה לסנכרון ענן ב-Firebase).

## קבצים בתיקייה הראשית (Root)
העלה את **כל** הקבצים הבאים ישירות לדף הראשי (Root) של הריפו שלך ב-GitHub:
- `index.html` — עמוד האתר הראשי
- `styles.css` — עיצוב רספונסיבי (מחשב + מובייל, מצב לילה/יום)
- `app.js` — המנוע המלא (עריכה חיה, טיימרים, נשימה, מעקב מים, תחזוקה, חיפוש גלובלי, יומנים, גיבוי וסנכרון ענן)
- `default-data.js` — כל המידע שלך לאחר סינון כפילויות ודיוק מדעי ובטיחותי מלא
- `firebase-config.js` — הגדרת Firebase אופציונלית לסנכרון חי בין הטלפון למחשב
- `firestore.rules` — חוקי אבטחה מוכנים ל-Firestore (אם תבחר לחבר ענן)
- `manifest.json` + `sw.js` + `icon.svg` — התקנה כאפליקציה (PWA) ועבודה חלקה באופליין
- `README.md` — מדריך זה

## איך להעלות לאינטרנט בחינם ב-60 שניות (GitHub Pages)
1. פתח ריפו חדש וציבורי ב-GitHub (למשל `mh-life-os`).
2. לחץ **Add file → Upload files**, גרור את **כל 10 הקבצים** ישירות אל הדף הראשי של הריפו ולחץ **Commit changes**.
3. היכנס ל-**Settings → Pages**.
4. תחת **Build and deployment → Source** בחר **Deploy from a branch**, בחר `main` ותיקיית `/ (root)` ולחץ **Save**.
5. תוך דקה-שתיים האתר באוויר בחינם בכתובת: `https://<username>.github.io/<repo-name>/` — ותוכל גם להתקין אותו כאפליקציה בטלפון (`📲 התקן`).

## איך לחבר סנכרון ענן בין טלפון למחשב (אופציונלי)
האתר עובד ושומר הכל מקומית כבר מהשנייה הראשונה. אם תרצה סנכרון חי בין מכשירים:
1. צור פרויקט חינמי ב-[Firebase Console](https://console.firebase.google.com/).
2. הפעל **Authentication → Google** והוסף את דומיין ה-GitHub Pages שלך ב-Authorized domains.
3. צור **Firestore Database** והדבק את תוכן `firestore.rules` בלשונית Rules.
4. הדבק את אובייקט ה-`firebaseConfig` שלך בקובץ `firebase-config.js` (או ישירות באתר תחת **⚙️ הגדרות וגיבוי → סנכרון ענן**).
