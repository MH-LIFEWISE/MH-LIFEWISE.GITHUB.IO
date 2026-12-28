/* =====================================================================
   MH-LIFEWISE — WellDone 3D & Evidence Lab (lab3d.js)
   Interactive 3D anatomical/wellness models, inline video library,
   timers, cognitive game, Zeigarnik evening offload, and evidence cards.
   Zero external dependencies • Works 100% offline • Light & Dark ready
   ===================================================================== */
(function () {
  "use strict";

  const LAB_STORAGE_KEY = "mh_lifewise_lab3d_state_v1";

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
      const cur = loadLabState();
      localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(Object.assign({}, cur, patch)));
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

  // ---- Lightweight 3D Math & Projection Engine ----
  function rotX(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
  }
  function rotY(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
  }
  function project(p, cam) {
    let q = rotY(p, cam.yaw);
    q = rotX(q, cam.pitch);
    const z = q[2] + cam.dist;
    const f = cam.fov / Math.max(1.2, z);
    return {
      x: cam.cx + q[0] * f,
      y: cam.cy - q[1] * f,
      z,
      s: f
    };
  }

  function drawLine3D(ctx, cam, a, b, color, width) {
    const pa = project(a, cam);
    const pb = project(b, cam);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.8, width * ((pa.s + pb.s) / 2) / 140);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  function drawSphere3D(ctx, cam, p, r, fill, stroke, alpha) {
    const pr = project(p, cam);
    const rad = Math.max(1.2, r * pr.s);
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(pr.x - rad * 0.32, pr.y - rad * 0.32, rad * 0.1, pr.x, pr.y, rad);
    grad.addColorStop(0, "rgba(255,255,255,0.65)");
    grad.addColorStop(0.28, fill);
    grad.addColorStop(1, stroke || fill);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBox3D(ctx, cam, center, size, color, strokeColor, alpha) {
    const [cx, cy, cz] = center;
    const [sx, sy, sz] = size;
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const v = [
      [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz],
      [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz],
      [cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz],
      [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]
    ];
    const faces = [
      [0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4],
      [2, 3, 7, 6], [0, 3, 7, 4], [1, 2, 6, 5]
    ];
    const projected = v.map((p) => project(p, cam));
    const sorted = faces
      .map((f) => ({ f, z: f.reduce((acc, idx) => acc + projected[idx].z, 0) / 4 }))
      .sort((a, b) => b.z - a.z);
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    sorted.forEach(({ f }, i) => {
      ctx.beginPath();
      f.forEach((idx, k) => {
        const pt = projected[idx];
        if (k === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (strokeColor) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (i >= 4) {
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawGridFloor(ctx, cam, yLevel, radius, step, isDark) {
    const col = isDark ? "rgba(176,206,183,0.12)" : "rgba(26,95,86,0.11)";
    for (let x = -radius; x <= radius; x += step) {
      drawLine3D(ctx, cam, [x, yLevel, -radius], [x, yLevel, radius], col, 0.9);
    }
    for (let z = -radius; z <= radius; z += step) {
      drawLine3D(ctx, cam, [-radius, yLevel, z], [radius, yLevel, z], col, 0.9);
    }
  }

  function drawJointChain(ctx, cam, pts, boneColor, jointColor, boneW, jointR) {
    for (let i = 0; i < pts.length - 1; i++) {
      drawLine3D(ctx, cam, pts[i], pts[i + 1], boneColor, boneW);
    }
    pts.forEach((p, idx) => {
      const r = idx === 0 ? jointR * 1.1 : jointR;
      drawSphere3D(ctx, cam, p, r, jointColor, boneColor);
    });
  }

  function drawLabel3D(ctx, cam, p, text, isDark) {
    const pr = project(p, cam);
    ctx.save();
    ctx.font = "700 11px Heebo, sans-serif";
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = isDark ? "rgba(19,26,24,0.84)" : "rgba(255,255,255,0.9)";
    ctx.strokeStyle = isDark ? "rgba(176,206,183,0.35)" : "rgba(26,95,86,0.28)";
    ctx.lineWidth = 1;
    const rx = pr.x - w / 2, ry = pr.y - 10, rw = w, rh = 20, rr = 10;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(rx, ry, rw, rh, rr);
    } else {
      ctx.moveTo(rx + rr, ry);
      ctx.lineTo(rx + rw - rr, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
      ctx.lineTo(rx + rw, ry + rh - rr);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
      ctx.lineTo(rx + rr, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
      ctx.lineTo(rx, ry + rr);
      ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isDark ? "#e6f2ec" : "#15413b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, pr.x, pr.y);
    ctx.restore();
  }

  // ---- Catalog of 8 Interactive 3D Models from WellDone ----
  const MODELS = [
    {
      id: "dental-bass",
      category: "שיניים והיגיינה",
      icon: "🦷",
      title: "טכניקת Bass — צחצוח ב-45° והסרת ביופילם",
      subtitle: "הדמיית קשת שיניים תלת-ממדית, זווית סיבים אופטימלית וטיימר 2 דקות (4 רבעים)",
      badge: "מבוסס ADA",
      defaultYaw: 0.35,
      defaultPitch: 0.28,
      defaultDist: 6.0,
      modes: [
        { id: "bass", label: "זווית Bass (45°)" },
        { id: "vertical", label: "שחיקת צחצוח שגוי (90°)" }
      ],
      steps: [
        "מקמו את סיבי המברשת בזווית 45° בדיוק בקו החיבור בין השן לחניכיים.",
        "בצעו תנועות רטט קצרות ועדינות (2–3 מ״מ) — ללא הפעלת לחץ חזק ששוחק אמייל.",
        "חלקו את הפה ל-4 רבעים (30 שניות לכל רבע = 2 דקות סה״כ).",
        "השלימו בערב בחוט דנטלי / סילונית ומגרדת לשון להסרת רובד חיידקים (Biofilm)."
      ],
      science: "הביופילם הדנטלי הופך לאבנית תוך 24–72 שעות אם אינו מוסר מכנית. שיטת Modified Bass נמצאה במחקרים קליניים כיעילה ביותר להסרת פלאק תת-חניכי ומניעת דלקות חניכיים (Gingivitis). שטיפת מי מלח: ½ כפית בכוס מים פושרים בלבד להרגעה זמנית.",
      videos: [
        { url: "https://youtu.be/XMsBC9-vSDs", title: "הדרכת שגרת בוקר ויציבה" }
      ],
      extraType: "dental-timer",
      render(ctx, cam, t, mode, isDark) {
        drawGridFloor(ctx, cam, -1.65, 3.0, 0.75, isDark);
        const sweep = Math.sin(t * 2.4) * 1.45;
        const micro = Math.sin(t * 26) * 0.04;
        const isWrong = mode === "vertical";

        // Draw upper & lower dental arches
        const drawArch = (yBase, dir) => {
          const teeth = 12;
          for (let i = 0; i < teeth; i++) {
            const ang = -1.2 + (i / (teeth - 1)) * 2.4;
            const r = 1.65;
            const x = Math.sin(ang) * r;
            const z = Math.cos(ang) * r - 0.7;
            const cleaned = !isWrong && Math.abs(x - sweep) < 0.7;
            const toothCol = cleaned ? "#f8fffd" : "#ebe6d8";
            const edgeCol = isDark ? "rgba(80,100,96,0.45)" : "rgba(130,145,140,0.45)";
            // Gum cushion
            drawSphere3D(ctx, cam, [x, yBase + dir * 0.32, z - 0.06], 0.25, isWrong ? "#d97575" : "#de8792", "#9e4d57", 0.92);
            // Tooth crown
            drawBox3D(ctx, cam, [x, yBase, z], [0.29, 0.42, 0.24], toothCol, edgeCol, 0.96);
            // Biofilm indicator strip along gumline
            if (dir === -1 || dir === 1) {
              const bioAlpha = cleaned ? 0.08 : 0.72;
              drawSphere3D(ctx, cam, [x, yBase + dir * 0.19, z + 0.12], 0.055, "#f5be41", "#b58415", bioAlpha);
            }
          }
        };
        drawArch(0.46, 1);
        drawArch(-0.46, -1);

        // Brush head & angled bristles
        const brushAng = Math.max(-1.0, Math.min(1.0, sweep / 1.45));
        const bx = Math.sin(brushAng) * 1.95;
        const bz = Math.cos(brushAng) * 1.95 - 0.45;
        const by = 0.52 + micro;
        const tilt = isWrong ? 0 : 0.78; // 45 degrees in radians

        const handleEnd = [bx + Math.sin(brushAng) * 1.35 + (isWrong ? 0 : 0.4), by + Math.sin(tilt) * 0.65, bz + 1.55];
        drawLine3D(ctx, cam, [bx, by, bz], handleEnd, isWrong ? "#e06c65" : "#2f9c88", 12);
        drawBox3D(ctx, cam, [bx, by, bz], [0.55, 0.2, 0.18], isWrong ? "#f4978e" : "#86c8b6", "#1a5f56", 0.95);
        // Bristles pointing to gumline
        for (let b = -2; b <= 2; b++) {
          const ox = b * 0.08;
          drawLine3D(ctx, cam, [bx + ox, by, bz], [bx + ox, by + (isWrong ? -0.05 : 0.2), bz - 0.34], "#ffffff", 2.2);
        }

        // Angle arc label
        drawLabel3D(ctx, cam, [bx, by + 0.68, bz], isWrong ? "90° — לחץ מוגזם!" : "45° שיטת Bass", isDark);
        drawLabel3D(ctx, cam, [0, -1.25, 1.0], "הסרת ביופילם בקו החניכיים", isDark);
      }
    },
    {
      id: "cat-cow",
      category: "יציבה וגב",
      icon: "🐈",
      title: "מתיחת חתול-פרה — אנטומיית עמוד השדרה",
      subtitle: "הדמיית חוליות צוואר, חזה ומותן במעבר בין קימור (Cat) לקיעור (Cow)",
      badge: "תנועתיות גב",
      defaultYaw: 0.78,
      defaultPitch: 0.22,
      defaultDist: 6.2,
      modes: [
        { id: "auto", label: "תנועה אוטומטית" },
        { id: "cat", label: "מצב חתול (נשיפה)" },
        { id: "cow", label: "מצב פרה (שאיפה)" }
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
      ],
      render(ctx, cam, t, mode, isDark) {
        drawGridFloor(ctx, cam, -1.25, 3.2, 0.8, isDark);
        const phase = mode === "cat" ? 1 : mode === "cow" ? -1 : Math.sin(t * 1.45);
        // Spine curve from pelvis (-1.5) to neck (+1.4)
        const spine = [];
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs; // 0 = pelvis, 1 = C1
          const x = -1.4 + u * 2.85;
          const arch = Math.sin(u * Math.PI) * phase * 0.58;
          const y = 0.08 + arch;
          const z = 0;
          spine.push([x, y, z]);
        }

        // Draw arms & thighs anchored to floor
        const hip = spine[0];
        const shoulder = spine[segs - 2];
        const lKnee = [hip[0] - 0.1, -1.2, 0.52], rKnee = [hip[0] - 0.1, -1.2, -0.52];
        const lHand = [shoulder[0] + 0.08, -1.2, 0.5], rHand = [shoulder[0] + 0.08, -1.2, -0.5];
        drawJointChain(ctx, cam, [hip, lKnee, [hip[0] - 0.85, -1.2, 0.52]], "#6fa193", "#9ad0bf", 7, 0.11);
        drawJointChain(ctx, cam, [hip, rKnee, [hip[0] - 0.85, -1.2, -0.52]], "#58877b", "#86c0af", 7, 0.11);
        drawJointChain(ctx, cam, [shoulder, lHand], "#6fa193", "#9ad0bf", 6.5, 0.11);
        drawJointChain(ctx, cam, [shoulder, rHand], "#58877b", "#86c0af", 6.5, 0.11);

        // Vertebrae along spine
        for (let i = 0; i < spine.length; i++) {
          const p = spine[i];
          if (i < spine.length - 1) drawLine3D(ctx, cam, p, spine[i + 1], "#d9efe7", 6);
          const col = i < 4 ? "#4aa38b" : i < 9 ? "#f5be41" : "#67b7e8";
          drawSphere3D(ctx, cam, p, i === 0 ? 0.18 : 0.125, col, "#1e3a34");
        }
        // Head following phase
        const neck = spine[segs];
        const head = [neck[0] + 0.42, neck[1] + (phase < 0 ? 0.25 : -0.35), 0];
        drawLine3D(ctx, cam, neck, head, "#d9efe7", 6);
        drawSphere3D(ctx, cam, head, 0.28, "#bfe3d6", "#2a5d52");

        const lbl = phase >= 0 ? "קימור (Cat) — נשיפה" : "קיעור (Cow) — שאיפה";
        drawLabel3D(ctx, cam, [0, 1.05, 0], lbl, isDark);
        drawLabel3D(ctx, cam, [-1.4, 0.65, 0], "מותני (Lumbar)", isDark);
      }
    },
    {
      id: "ergo-posture",
      category: "יציבה וגב",
      icon: "🪑",
      title: "יציבה וארגונומיה — ישיבה מול עמידה",
      subtitle: "השוואה תלת-ממדית של עומס צווארי, זוויות 90° וגובה מסך בעבודה",
      badge: "מבוסס ארגונומיה",
      defaultYaw: 0.65,
      defaultPitch: 0.18,
      defaultDist: 6.4,
      modes: [
        { id: "sit-good", label: "ישיבה נכונה (90°)" },
        { id: "sit-bad", label: "רכינה למסך (שגוי)" },
        { id: "stand-good", label: "עמידה ארגונומית" }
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
      ],
      render(ctx, cam, t, mode, isDark) {
        drawGridFloor(ctx, cam, -1.6, 3.2, 0.8, isDark);
        const breathe = Math.sin(t * 1.8) * 0.03;

        if (mode === "stand-good") {
          const feetL = [-0.15, -1.55, 0.25], feetR = [-0.15, -1.55, -0.25];
          const kneeL = [-0.1, -0.78, 0.25], kneeR = [-0.1, -0.78, -0.25];
          const hip = [-0.1, 0.0, 0];
          const chest = [-0.08, 0.88 + breathe, 0];
          const neck = [-0.08, 1.15 + breathe, 0];
          const head = [-0.08, 1.48 + breathe, 0];
          drawJointChain(ctx, cam, [hip, kneeL, feetL], "#52a390", "#9be5cd", 8, 0.12);
          drawJointChain(ctx, cam, [hip, kneeR, feetR], "#3f8776", "#7ec8b4", 8, 0.12);
          drawJointChain(ctx, cam, [hip, chest, neck], "#2f9c88", "#d7f5eb", 11, 0.15);
          drawSphere3D(ctx, cam, head, 0.28, "#bfe3d6", "#25584e");
          // Alignment plumb line
          drawLine3D(ctx, cam, [-0.08, -1.6, 0], [-0.08, 1.8, 0], "rgba(245,190,65,0.65)", 1.5);
          // Standing desk + monitor
          drawBox3D(ctx, cam, [0.95, 0.35, 0], [0.85, 0.08, 1.4], isDark ? "#33443f" : "#cfdcd7", "#5a7a70", 0.9);
          drawBox3D(ctx, cam, [1.22, 1.15, 0], [0.08, 0.65, 1.05], "#2c3d38", "#86c8b6", 0.95);
          drawLabel3D(ctx, cam, [-0.08, 1.92, 0], "אוזן–כתף–אגן בקו אחד ✓", isDark);
        } else {
          const isBad = mode === "sit-bad";
          // Chair
          drawBox3D(ctx, cam, [-0.4, -0.58, 0], [0.88, 0.1, 0.9], isDark ? "#2d3b37" : "#cad8d3", "#5c756d", 0.9);
          drawBox3D(ctx, cam, [-0.82, 0.05, 0], [0.1, 1.18, 0.85], isDark ? "#2d3b37" : "#cad8d3", "#5c756d", 0.85);
          drawLine3D(ctx, cam, [-0.4, -0.58, 0], [-0.4, -1.55, 0], "#5c756d", 7);

          // Body
          const hip = [-0.42, -0.42, 0];
          const midBack = isBad ? [-0.28, 0.12, 0] : [-0.48, 0.14 + breathe, 0];
          const shoulder = isBad ? [0.12, 0.56, 0] : [-0.44, 0.66 + breathe, 0];
          const head = isBad ? [0.56, 0.82, 0] : [-0.42, 1.12 + breathe, 0];
          const kneeL = [0.42, -0.44, 0.24], kneeR = [0.42, -0.44, -0.24];
          const footL = [0.44, -1.52, 0.24], footR = [0.44, -1.52, -0.24];
          const elbow = isBad ? [0.48, 0.16, 0.34] : [-0.15, 0.08, 0.34];
          const hand = [0.78, 0.06, 0.26];

          drawJointChain(ctx, cam, [hip, kneeL, footL], isBad ? "#c96f68" : "#52a390", "#d8f0e8", 8, 0.12);
          drawJointChain(ctx, cam, [hip, kneeR, footR], isBad ? "#b05c55" : "#3f8776", "#b8dcd1", 8, 0.12);
          drawJointChain(ctx, cam, [hip, midBack, shoulder], isBad ? "#e06c65" : "#2f9c88", isBad ? "#ffb3ad" : "#9be5cd", 11, 0.15);
          drawJointChain(ctx, cam, [shoulder, elbow, hand], isBad ? "#d97a73" : "#4aa38b", "#e6f5ef", 6, 0.1);
          drawSphere3D(ctx, cam, head, 0.28, isBad ? "#f4978e" : "#bfe3d6", isBad ? "#a83d37" : "#25584e");

          // Desk & monitor
          drawBox3D(ctx, cam, [1.05, 0.0, 0], [0.9, 0.08, 1.4], isDark ? "#33443f" : "#cfdcd7", "#5a7a70", 0.9);
          const monY = isBad ? 0.38 : 0.95;
          drawBox3D(ctx, cam, [1.34, monY, 0], [0.08, 0.62, 1.0], "#26332f", isBad ? "#e06c65" : "#86c8b6", 0.95);
          drawLine3D(ctx, cam, head, [1.3, monY, 0], isBad ? "rgba(224,108,101,0.7)" : "rgba(134,200,182,0.7)", 1.6);

          drawLabel3D(ctx, cam, [head[0], head[1] + 0.5, 0], isBad ? "עומס מוגבר על הצוואר!" : "קו מבט 50–70 ס״מ ✓", isDark);
          drawLabel3D(ctx, cam, [0.42, -0.95, 0.4], "זווית 90°", isDark);
        }
      }
    },
    {
      id: "eye-relax",
      category: "עיניים ומסכים",
      icon: "👁️",
      title: "גלגל העין ומנוחה דיגיטלית (כלל 20-20-20)",
      subtitle: "מיפוי תנועת שרירי העין החיצוניים, מיקוד למרחק וטיימר 20 שניות",
      badge: "מבוסס AAO",
      defaultYaw: 0.25,
      defaultPitch: 0.14,
      defaultDist: 5.5,
      modes: [
        { id: "fig8", label: "מסלול שמינייה רכה" },
        { id: "far", label: "מיקוד רחוק (20-20-20)" }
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
      extraType: "eye-timer",
      render(ctx, cam, t, mode, isDark) {
        const gazeX = mode === "far" ? 0 : Math.sin(t * 1.4) * 0.58;
        const gazeY = mode === "far" ? 0.05 : Math.sin(t * 2.8) * 0.25;
        // Sclera
        drawSphere3D(ctx, cam, [0, 0, 0], 1.25, "#f5f8f7", "#9fb8b1", 0.96);
        // Optic nerve behind
        drawLine3D(ctx, cam, [0, 0, -1.1], [0, -0.1, -2.2], "#f2cc8f", 14);
        // Extraocular muscles
        drawLine3D(ctx, cam, [0.95, 0.35, -0.2], [0.2, 0.2, -1.6], "#c96f68", 5);
        drawLine3D(ctx, cam, [-0.95, 0.35, -0.2], [-0.2, 0.2, -1.6], "#c96f68", 5);
        drawLine3D(ctx, cam, [0, 1.05, -0.2], [0, 0.4, -1.6], "#b85c55", 5);
        drawLine3D(ctx, cam, [0, -1.05, -0.2], [0, -0.4, -1.6], "#b85c55", 5);

        // Iris & pupil
        const ix = gazeX * 0.72, iy = gazeY * 0.72;
        const iz = Math.sqrt(Math.max(0.2, 1.22 * 1.22 - ix * ix - iy * iy));
        drawSphere3D(ctx, cam, [ix, iy, iz], 0.46, "#3a8f82", "#1c544b", 0.95);
        drawSphere3D(ctx, cam, [ix * 1.07, iy * 1.07, iz + 0.08], 0.2, "#111817", "#000000", 1);

        // Gaze ray
        const rayLen = mode === "far" ? 2.6 : 1.75;
        drawLine3D(ctx, cam, [ix, iy, iz], [ix * 2.1, iy * 2.1, iz + rayLen], mode === "far" ? "#2f9c88" : "#f5be41", 2.2);
        if (mode === "far") {
          drawSphere3D(ctx, cam, [ix * 2.1, iy * 2.1, iz + rayLen], 0.14, "#9be5cd", "#2f9c88", 0.9);
          drawLabel3D(ctx, cam, [ix * 2.1, iy * 2.1 + 0.45, iz + rayLen], "נקודת מיקוד רחוקה (6 מ׳)", isDark);
        } else {
          drawLabel3D(ctx, cam, [0, 1.68, 0], "שחרור שרירי עין בתנועה רכה", isDark);
        }
      }
    },
    {
      id: "squat-biomech",
      category: "תנועה וכושר",
      icon: "🏋️",
      title: "סקוואט קלאסי וישיבה כנגד קיר — ביומכניקה",
      subtitle: "מעקב אחר ציר ירך, ברך ועמוד שדרה נייטרלי + טיימר Wall Sit איזומטרי",
      badge: "ביומכניקה",
      defaultYaw: 0.95,
      defaultPitch: 0.16,
      defaultDist: 6.4,
      modes: [
        { id: "squat", label: "סקוואט דינמי" },
        { id: "wall", label: "ישיבה כנגד קיר (Wall Sit)" }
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
      extraType: "wall-timer",
      render(ctx, cam, t, mode, isDark) {
        drawGridFloor(ctx, cam, -1.6, 3.2, 0.8, isDark);
        const depth = mode === "wall" ? 0.92 : (Math.sin(t * 1.9) * 0.5 + 0.5);
        if (mode === "wall") {
          drawBox3D(ctx, cam, [-1.15, 0.1, 0], [0.18, 3.3, 2.0], isDark ? "#2d3c37" : "#d0ddd8", "#5a7a70", 0.55);
        }
        const footL = [0.18, -1.55, 0.34], footR = [0.18, -1.55, -0.34];
        const kneeL = [0.18 + depth * 0.35, -0.78 - depth * 0.12, 0.36];
        const kneeR = [0.18 + depth * 0.35, -0.78 - depth * 0.12, -0.36];
        const hip = mode === "wall" ? [-0.72, -0.76, 0] : [0.05 - depth * 0.72, 0.0 - depth * 0.78, 0];
        const chest = mode === "wall" ? [-0.72, 0.12, 0] : [hip[0] + depth * 0.42, hip[1] + 0.86, 0];
        const head = [chest[0] + (mode === "wall" ? 0.02 : depth * 0.1), chest[1] + 0.42, 0];
        const hand = mode === "wall" ? [0.15, -0.05, 0.32] : [chest[0] + 0.45 + depth * 0.55, chest[1] - 0.12, 0.3];

        drawJointChain(ctx, cam, [hip, kneeL, footL], "#52a390", "#9be5cd", 9, 0.13);
        drawJointChain(ctx, cam, [hip, kneeR, footR], "#3f8776", "#7ec8b4", 9, 0.13);
        drawJointChain(ctx, cam, [hip, chest], "#2f9c88", "#f5be41", 11, 0.16);
        drawJointChain(ctx, cam, [chest, hand], "#69b8a4", "#d9f3eb", 6, 0.1);
        drawSphere3D(ctx, cam, head, 0.28, "#bfe3d6", "#23554b");

        // Midfoot vertical line
        drawLine3D(ctx, cam, [0.18, -1.55, 0], [0.18, 1.35, 0], "rgba(245,190,65,0.45)", 1.3);
        drawLabel3D(ctx, cam, [hip[0], hip[1] + 1.55, 0], mode === "wall" ? "Wall Sit — גב צמוד לקיר" : `עומק ירידה: ${Math.round(depth * 100)}%`, isDark);
      }
    },
    {
      id: "breath-sleep",
      category: "נשימה ושינה",
      icon: "🌬️",
      title: "נשימה סרעפתית ומחזורי שינה (90 דק׳)",
      subtitle: "הדמיית ריאות וסרעפת מתרחבות בקצב 4-4-6 וגרף מחזורי REM ושינה עמוקה",
      badge: "הרגעת מערכת העצבים",
      defaultYaw: 0.25,
      defaultPitch: 0.15,
      defaultDist: 5.8,
      modes: [
        { id: "446", label: "נשימה 4-4-6 (מומלץ)" },
        { id: "box", label: "קופסה 4-4-4-4" }
      ],
      steps: [
        "שאיפה שקטה מהאף 4 שניות — הבטן מתרחבת החוצה והסרעפת יורדת.",
        "עצירה רכה ללא מאמץ למשך 4 שניות.",
        "נשיפה איטית וממושכת (6 שניות) שמפעילה את המערכת הפאראסימפתטית.",
        "לקראת שינה: כיבוי מסכים בהירים כשעה לפני השינה ושמירה על חדר קריר וחשוך."
      ],
      science: "הארכת הנשיפה ביחס לשאיפה (כמו ב-4-4-6) מאיטה את קצב הלב דרך עצב הוואגוס ומפחיתה תחושת לחץ. שינה סדירה של 4–6 מחזורי 90 דקות (7–9 שעות) קריטית לעיבוד זיכרון ולתיקון רקמות.",
      extraType: "sleep-chart",
      render(ctx, cam, t, mode, isDark) {
        const cycle = mode === "box" ? 16 : 14;
        const p = t % cycle;
        let fill = 0, phaseTxt = "שאיפה מהאף";
        if (p < 4) { fill = p / 4; phaseTxt = `שאיפה (${Math.ceil(4 - p)} ש׳)`; }
        else if (p < 8) { fill = 1; phaseTxt = `עצירה רכה (${Math.ceil(8 - p)} ש׳)`; }
        else if (mode === "box" && p < 12) { fill = 1 - (p - 8) / 4; phaseTxt = `נשיפה (${Math.ceil(12 - p)} ש׳)`; }
        else if (mode === "box") { fill = 0; phaseTxt = `המתנה (${Math.ceil(16 - p)} ש׳)`; }
        else { fill = 1 - (p - 8) / 6; phaseTxt = `נשיפה איטית (${Math.ceil(14 - p)} ש׳)`; }

        const scale = 0.78 + fill * 0.34;
        // Trachea
        drawLine3D(ctx, cam, [0, 1.55, 0], [0, 0.78, 0], "#cde6dd", 9);
        drawLine3D(ctx, cam, [0, 0.78, 0], [-0.55, 0.4, 0], "#b6d9cc", 6);
        drawLine3D(ctx, cam, [0, 0.78, 0], [0.55, 0.4, 0], "#b6d9cc", 6);

        // Left & Right Lungs
        drawSphere3D(ctx, cam, [-0.66, 0.15, 0], 0.72 * scale, "#52a390", "#22574c", 0.85);
        drawSphere3D(ctx, cam, [0.66, 0.15, 0], 0.72 * scale, "#52a390", "#22574c", 0.85);
        drawSphere3D(ctx, cam, [-0.62, -0.35, 0], 0.56 * scale, "#7ec4b1", "#2f6e60", 0.78);
        drawSphere3D(ctx, cam, [0.62, -0.35, 0], 0.56 * scale, "#7ec4b1", "#2f6e60", 0.78);

        // Diaphragm dome moving downward on inhale
        const dY = -0.82 - fill * 0.42;
        for (let i = -3; i <= 3; i++) {
          const x = i * 0.32;
          const dome = Math.cos((i / 3) * (Math.PI / 2)) * 0.22;
          drawSphere3D(ctx, cam, [x, dY + dome, 0], 0.14, "#f5be41", "#a37918", 0.9);
        }

        drawLabel3D(ctx, cam, [0, 1.75, 0], phaseTxt, isDark);
        drawLabel3D(ctx, cam, [0, -1.52, 0], "סרעפת יורדת בשאיפה", isDark);
      }
    },
    {
      id: "neck-mobility",
      category: "תנועה וכושר",
      icon: "🧘",
      title: "סיבובי צוואר וכתפיים — מוביליות בטוחה",
      subtitle: "הדמיית חוליות צוואר ותנועת הטיה עדינה להקלת מתח ללא עומס יתר",
      badge: "שחרור מתח",
      defaultYaw: 0.3,
      defaultPitch: 0.18,
      defaultDist: 5.5,
      modes: [
        { id: "tilt", label: "הטיית צד עדינה" },
        { id: "tuck", label: "סנטר פנימה (Chin Tuck)" }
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
      ],
      render(ctx, cam, t, mode, isDark) {
        const s = Math.sin(t * 1.6);
        const shoulderL = [-1.15, -0.5, 0], shoulderR = [1.15, -0.5, 0];
        const baseNeck = [0, -0.35, 0];
        const topNeck = mode === "tilt" ? [s * 0.35, 0.55, 0] : [0, 0.58, -s * 0.18];
        const head = mode === "tilt" ? [s * 0.55, 1.05, 0] : [0, 1.12, -s * 0.25];

        drawLine3D(ctx, cam, shoulderL, shoulderR, "#3e8b7a", 12);
        drawSphere3D(ctx, cam, shoulderL, 0.25, "#7ec4b1", "#235a4e");
        drawSphere3D(ctx, cam, shoulderR, 0.25, "#7ec4b1", "#235a4e");
        // Cervical vertebrae
        for (let i = 0; i <= 6; i++) {
          const u = i / 6;
          const p = [
            baseNeck[0] + (topNeck[0] - baseNeck[0]) * u,
            baseNeck[1] + (topNeck[1] - baseNeck[1]) * u,
            baseNeck[2] + (topNeck[2] - baseNeck[2]) * u
          ];
          drawSphere3D(ctx, cam, p, 0.11, i % 2 === 0 ? "#f5be41" : "#d9f3eb", "#345950");
        }
        drawSphere3D(ctx, cam, head, 0.42, "#bfe3d6", "#23554b");
        drawLabel3D(ctx, cam, [head[0], head[1] + 0.65, head[2]], mode === "tilt" ? "הטיה איטית ומבוקרת" : "יישור צווארי (Chin Tuck)", isDark);
      }
    },
    {
      id: "uv-skin",
      category: "מוח ורוגע",
      icon: "☀️",
      title: "הזהב של 15 הדקות — חשיפה חכמה ושכבות הגנה",
      subtitle: "הדמיית שכבות העור מול קרני UV-A / UV-B וטיימר חשיפה מבוקרת",
      badge: "בריאות מונעת",
      defaultYaw: 0.52,
      defaultPitch: 0.34,
      defaultDist: 6.2,
      modes: [
        { id: "spf", label: "עם מסנן SPF 30+" },
        { id: "bare", label: "ללא הגנה (סיכון UV)" }
      ],
      steps: [
        "חשיפה קצרה ומתונה לאור בוקר טבעי (10–15 דקות) מסייעת לכיול השעון הביולוגי ולעירנות.",
        "בחשיפה ממושכת או בשמש ישראלית חזקה: קרם הגנה SPF 30+ רחב טווח, כובע ומשקפי UV400.",
        "בדיקת רמת ויטמין D בדם מומלצת במסגרת בדיקות שנתיות שגרתיות."
      ],
      science: "קרני UV-B פועלות בעיקר בשכבת האפידרמיס ומייצרות ויטמין D אך גם כוויות; קרני UV-A חודרות עמוק יותר לדרמיס ותורמות להזדקנות מוקדמת של העור. הגנה רחבת טווח חוסמת את רוב הקרינה המזיקה.",
      extraType: "sun-timer",
      render(ctx, cam, t, mode, isDark) {
        const hasSpf = mode === "spf";
        // Skin cross-section layers
        drawBox3D(ctx, cam, [0, -0.95, 0], [3.0, 0.65, 2.0], "#f1c27d", "#b58b4e", 0.85);
        drawBox3D(ctx, cam, [0, -0.25, 0], [3.0, 0.72, 2.0], "#d97a73", "#9c4b45", 0.85);
        drawBox3D(ctx, cam, [0, 0.32, 0], [3.0, 0.38, 2.0], "#f4c9a8", "#b38362", 0.9);
        if (hasSpf) {
          drawBox3D(ctx, cam, [0, 0.56, 0], [3.04, 0.1, 2.04], "#9be5cd", "#2f9c88", 0.55);
        }

        // Animated UV rays
        for (let i = -2; i <= 2; i++) {
          const prog = (t * 1.1 + (i + 2) * 0.25) % 1;
          const x = i * 0.52;
          const topY = 1.9;
          const hitY = hasSpf ? 0.62 : (i % 2 === 0 ? -0.55 : 0.22);
          const curY = topY - (topY - hitY) * prog;
          const rayCol = i % 2 === 0 ? "#a970ff" : "#f5be41";
          drawLine3D(ctx, cam, [x, curY + 0.35, 0], [x, curY, 0], rayCol, 3);
          if (hasSpf && prog > 0.75) {
            drawLine3D(ctx, cam, [x, 0.62, 0], [x + 0.25, 1.05, 0.2], "#9be5cd", 2);
          }
        }
        drawLabel3D(ctx, cam, [0, 2.05, 0], hasSpf ? "חסימת SPF 30+ פעילה ✓" : "חדירת UV-A לדרמיס!", isDark);
        drawLabel3D(ctx, cam, [1.55, 0.32, 0], "אפידרמיס", isDark);
        drawLabel3D(ctx, cam, [1.55, -0.25, 0], "דרמיס", isDark);
      }
    }
  ];

  // ---- Interactive 3D Viewport Controller ----
  const activeLoops = new Map();

  function destroyLabLoops() {
    activeLoops.forEach((cancel) => cancel());
    activeLoops.clear();
  }

  function mountModelViewer(container, model) {
    if (!container || !model) return;
    let mode = model.modes[0]?.id || "default";
    let playing = true;
    let yaw = model.defaultYaw;
    let pitch = model.defaultPitch;
    let dist = model.defaultDist;
    let dragging = false;
    let lastX = 0, lastY = 0;

    container.innerHTML = `
      <div class="lab3d-stage-wrap">
        <canvas class="lab3d-canvas" aria-label="${esc(model.title)}"></canvas>
        <div class="lab3d-hud-top">
          <span class="tag-pill">${esc(model.badge)}</span>
          <span class="lab3d-drag-hint">🖱️ גרור לסיבוב 360°</span>
        </div>
        <div class="lab3d-controls-bar">
          <button type="button" class="btn btn-xs btn-primary" data-3d-toggle>⏸ השהה</button>
          <button type="button" class="btn btn-xs" data-3d-reset>↺ איפוס זווית</button>
          <button type="button" class="btn btn-xs" data-3d-zoom-in>+</button>
          <button type="button" class="btn btn-xs" data-3d-zoom-out>−</button>
          <div class="lab3d-mode-pills">
            ${model.modes.map((m, idx) => `<button type="button" class="btn btn-xs ${idx === 0 ? "btn-soft is-active" : ""}" data-3d-mode="${esc(m.id)}">${esc(m.label)}</button>`).join("")}
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector("canvas");
    const ctx = canvas.getContext("2d");

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const cw = rect.width || container.clientWidth || 640;
      const ch = rect.height || 360;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.round(cw * dpr));
      canvas.height = Math.max(240, Math.round(ch * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.01;
      pitch = Math.max(-1.05, Math.min(1.05, pitch + (e.clientY - lastY) * 0.01));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    canvas.addEventListener("pointerup", () => { dragging = false; });
    canvas.addEventListener("pointercancel", () => { dragging = false; });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      dist = Math.max(3.6, Math.min(10.0, dist + e.deltaY * 0.004));
    }, { passive: false });

    const toggleBtn = container.querySelector("[data-3d-toggle]");
    toggleBtn.onclick = () => {
      playing = !playing;
      toggleBtn.textContent = playing ? "⏸ השהה" : "▶ הפעל";
    };
    container.querySelector("[data-3d-reset]").onclick = () => {
      yaw = model.defaultYaw;
      pitch = model.defaultPitch;
      dist = model.defaultDist;
    };
    container.querySelector("[data-3d-zoom-in]").onclick = () => { dist = Math.max(3.6, dist - 0.6); };
    container.querySelector("[data-3d-zoom-out]").onclick = () => { dist = Math.min(10.0, dist + 0.6); };
    container.querySelectorAll("[data-3d-mode]").forEach((btn) => {
      btn.onclick = () => {
        mode = btn.getAttribute("data-3d-mode");
        container.querySelectorAll("[data-3d-mode]").forEach((b) => b.classList.remove("btn-soft", "is-active"));
        btn.classList.add("btn-soft", "is-active");
      };
    });

    let rafId = 0;
    let simTime = 0;
    let lastTs = performance.now();
    const onResize = () => resize();
    window.addEventListener("resize", onResize);

    const frame = (ts) => {
      if (!document.body.contains(canvas)) {
        window.removeEventListener("resize", onResize);
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing) simTime += dt;
      if (playing && !dragging && model.id === "eye-relax") {
        // Keep eye viewer mostly frontal for clarity
      }

      const rect = canvas.getBoundingClientRect();
      const w = rect.width || container.clientWidth || 640;
      const h = rect.height || 360;
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";

      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      if (isDark) {
        bg.addColorStop(0, "#1d2926");
        bg.addColorStop(1, "#101614");
      } else {
        bg.addColorStop(0, "#f2faf6");
        bg.addColorStop(1, "#dcece5");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cam = {
        yaw, pitch, dist,
        fov: Math.min(w, h) * 1.18,
        cx: w / 2,
        cy: h / 2 - 4
      };
      model.render(ctx, cam, simTime, mode, isDark);
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    activeLoops.set(model.id, () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    });
  }

  // ---- Generic Inline Timer Widget ----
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

  // ---- Sleep Cycle SVG Visualizer ----
  function renderSleepCyclesSvg() {
    return `
      <div class="lab3d-extra-box">
        <div style="font-weight:800;font-size:0.9rem;margin-bottom:6px;">🌙 מפת מחזורי שינה (5 × 90 דקות ≈ 7.5 שעות)</div>
        <svg viewBox="0 0 420 110" style="width:100%;height:auto;border-radius:12px;background:rgba(26,95,86,0.06);">
          <text x="10" y="18" font-size="10" fill="currentColor" opacity="0.7">ערות / קל</text>
          <text x="10" y="54" font-size="10" fill="#2f9c88" font-weight="700">REM</text>
          <text x="10" y="92" font-size="10" fill="#2b6cb0" font-weight="700">עמוקה</text>
          <path d="M55,22 L75,88 L108,88 L122,44 L138,24 L162,84 L188,84 L204,40 L220,24 L245,70 L265,70 L282,36 L300,24 L322,55 L340,34 L365,24 L390,32 L408,20"
                fill="none" stroke="#2f9c88" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
          <circle cx="122" cy="44" r="4" fill="#f5be41"/>
          <circle cx="204" cy="40" r="4" fill="#f5be41"/>
          <circle cx="282" cy="36" r="4" fill="#f5be41"/>
          <circle cx="340" cy="34" r="4" fill="#f5be41"/>
          <text x="58" y="105" font-size="9" fill="currentColor" opacity="0.6">מחזור 1</text>
          <text x="142" y="105" font-size="9" fill="currentColor" opacity="0.6">מחזור 2</text>
          <text x="224" y="105" font-size="9" fill="currentColor" opacity="0.6">מחזור 3</text>
          <text x="302" y="105" font-size="9" fill="currentColor" opacity="0.6">מחזור 4</text>
          <text x="368" y="105" font-size="9" fill="currentColor" opacity="0.6">מחזור 5</text>
        </svg>
        <div style="font-size:0.78rem;color:var(--text-muted);margin-top:6px;">
          שינה עמוקה בולטת במחצית הראשונה של הלילה (שיקום פיזי), ו-REM מתארך לקראת הבוקר (זיכרון וויסות רגשי).
        </div>
      </div>
    `;
  }

  // ---- Cognitive Word Challenge Game (welldone_40) ----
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
          const ok = btn.dataset.ans === pair[1];
          const fb = host.querySelector("#labGameFeedback");
          if (ok) {
            score += 10;
            streak++;
            fb.style.color = "#1a7f64";
            fb.textContent = "✅ מדויק! מעולה — ממשיכים לאתגר הבא...";
            setTimeout(() => { idx++; draw(); }, 700);
          } else {
            streak = 0;
            fb.style.color = "#c0392b";
            fb.textContent = "לא הפעם — נסו שוב או שימו לב למילת המפתח.";
          }
        };
      });
    };
    draw();
  }

  // ---- Zeigarnik Evening Offload & Gratitude (welldone_33 / welldone_41) ----
  function renderEveningOffload(host) {
    const saved = loadLabState();
    const goals = saved.goals || ["", "", ""];
    const grats = saved.grats || ["", "", ""];
    host.innerHTML = `
      <div class="lab3d-tool-card">
        <h4 style="margin:0 0 6px;">📝 סדר בראש לפני שינה — אפקט זייגרניק והוקרת תודה</h4>
        <p style="margin:0 0 10px;font-size:0.83rem;color:var(--text-muted);">
          כתיבת 3 מטרות מרכזיות למחר משחררת את המוח מהחזקת משימות פתוחות ומאיצה הירדמות. נשמר פרטית בדפדפן שלך.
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

  // ---- Meal Sequencing Glycemic Illustration (welldone_26) ----
  function renderMealSeqCard() {
    return `
      <div class="lab3d-tool-card">
        <h4 style="margin:0 0 6px;">🥗 פרוטוקול סדר אכילה חכם (מיתון עקומת סוכר)</h4>
        <p style="margin:0 0 10px;font-size:0.83rem;color:var(--text-muted);">
          מחקרים קליניים מראים שאכילת סיבים וירקות תחילה, אחר כך חלבון ושומן טוב ורק לבסוף פחמימות, מפחיתה משמעותית את קפיצת הסוכר שלאחר הארוחה:
        </p>
        <div class="lab3d-seq-steps">
          <span class="tag-pill">1️⃣ ירקות וסיבים</span>
          <span>←</span>
          <span class="tag-pill blue">2️⃣ חלבון ושומן איכותי</span>
          <span>←</span>
          <span class="tag-pill warm">3️⃣ פחמימות ומתוק</span>
        </div>
        <svg viewBox="0 0 420 96" style="width:100%;height:auto;margin-top:10px;border-radius:10px;background:rgba(26,95,86,0.05);">
          <path d="M18,76 Q95,12 165,70 T390,74" fill="none" stroke="#e06c65" stroke-width="2.5" stroke-dasharray="5,4"/>
          <path d="M18,76 Q115,44 210,64 T390,72" fill="none" stroke="#2f9c88" stroke-width="3.2"/>
          <text x="86" y="24" font-size="10" fill="#c0392b" font-weight="700">פחמימות תחילה (קפיצה חדה)</text>
          <text x="200" y="54" font-size="10" fill="#1a7f64" font-weight="700">ירקות→חלבון→פחמימות (עקומה מתונה ✓)</text>
        </svg>
      </div>
    `;
  }

  // ---- Main Lab Render Function ----
  let activeCat = "הכל";
  let activeModelId = MODELS[0].id;

  function renderLab3D() {
    const view = document.getElementById("view-lab3d");
    if (!view) return;
    destroyLabLoops();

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
          ${model.videos.map((v) => buildInline(v.url, v.title, { compact: false })).join("")}
         </div>`
      : "";

    const extraHtml = model.extraType === "sleep-chart" ? renderSleepCyclesSvg() : "";

    view.innerHTML = `
      <div class="calm-banner">
        <div>
          <div class="eyebrow">WellDone 3D &amp; Evidence Lab</div>
          <h2>🧊 מעבדת הדמיות 3D, סרטונים ומדע מעודכן</h2>
          <p>מודלים תלת-ממדיים אינטראקטיביים (סיבוב 360°), סרטוני הדרכה שמופעלים ישירות כאן, טיימרים מבוססי מחקר וכלים לאיזון יומי.</p>
        </div>
      </div>

      <div class="filter-pills" id="lab3dCatPills">
        ${cats.map((c) => `<button type="button" class="filter-pill ${c === activeCat ? "active" : ""}" data-lcat="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>

      <div class="lab3d-selector-grid">
        ${filtered.map((m) => `
          <button type="button" class="lab3d-pick-card ${m.id === model.id ? "is-selected" : ""}" data-pick-model="${esc(m.id)}">
            <span class="lab3d-pick-icon">${m.icon}</span>
            <span class="lab3d-pick-body">
              <strong>${esc(m.title)}</strong>
              <small>${esc(m.category)} • ${esc(m.badge)}</small>
            </span>
          </button>
        `).join("")}
      </div>

      <article class="card lab3d-main-card">
        <div class="card-head">
          <div>
            <div class="card-title-row">
              <span style="font-size:1.4rem;">${model.icon}</span>
              <h3 class="card-title">${esc(model.title)}</h3>
              <span class="tag-pill warm">${esc(model.badge)}</span>
            </div>
            <p class="card-subtitle">${esc(model.subtitle)}</p>
          </div>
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
      </article>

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

    // Wire filter & model selection
    view.querySelectorAll("[data-lcat]").forEach((b) => {
      b.onclick = () => { activeCat = b.dataset.lcat; renderLab3D(); };
    });
    view.querySelectorAll("[data-pick-model]").forEach((b) => {
      b.onclick = () => { activeModelId = b.dataset.pickModel; renderLab3D(); };
    });

    // Mount 3D viewer
    mountModelViewer(view.querySelector("#lab3dViewerMount"), model);

    // Mount contextual timers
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

    // Mount cognitive game & evening offload
    renderBrainGame(view.querySelector("#labBrainGameHost"));
    renderEveningOffload(view.querySelector("#labEveningHost"));

    // Populate central video library from all guide & featured workout videos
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

    // Bind ALL inline video players inside the new tab
    if (typeof bindInline === "function") bindInline(view);
  }

  window.renderLab3D = renderLab3D;
  document.addEventListener("DOMContentLoaded", () => {
    const v = document.getElementById("view-lab3d");
    if (v && v.classList.contains("active") && !v.innerHTML.trim()) {
      renderLab3D();
    }
  });
  window.openLab3DModel = function (modelId) {
    if (MODELS.some((m) => m.id === modelId)) {
      activeCat = "הכל";
      activeModelId = modelId;
    }
    if (typeof window.switchTab === "function") {
      window.switchTab("lab3d");
    } else {
      renderLab3D();
    }
  };
})();
