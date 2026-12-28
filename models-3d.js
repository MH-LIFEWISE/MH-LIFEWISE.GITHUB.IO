// MH-LIFEWISE v5.4 — Pure Self-Contained Interactive 3D Engine (CSP-safe, 100% Offline)
// תמיכה ב-16 מודלים אנטומיים ומדעיים בתלת-ממד עם סיבוב במגע/עכבר, זום, אנימציה, שכבות ונקודות חמות אינטראקטיביות

export class LifeWise3DViewer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.modelId = options.modelId || "cat_cow";
    this.lang = options.lang || "he";
    this.onZoneClick = options.onZoneClick || null;
    this.activeZone = options.activeZone || "lower_back";

    // Camera
    this.rotY = -0.55;
    this.rotX = 0.24;
    this.zoom = 1.0;
    this.autoRotate = true;
    this.playing = true;
    this.wireframe = false;
    this.showLabels = true;
    this.time = 0;
    this.rafId = null;
    this.lastTs = 0;
    this.dragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.hitTargets = [];

    this._bindEvents();
    this.resize();
    this._startLoop();
  }

  setModel(modelId) {
    this.modelId = modelId;
    this.rotY = modelId === "balanced_plate" ? -0.3 : modelId === "desk_ergonomics" ? -0.75 : modelId === "bass_brushing" ? 0.35 : -0.45;
    this.rotX = modelId === "balanced_plate" ? 0.72 : modelId === "sunlight_vitd" ? 0.3 : 0.2;
    this.zoom = 1.0;
    this.time = 0;
  }

  setLang(lang) { this.lang = lang; }
  setActiveZone(zoneId) { this.activeZone = zoneId; }
  togglePlay() { this.playing = !this.playing; return this.playing; }
  toggleAutoRotate() { this.autoRotate = !this.autoRotate; return this.autoRotate; }
  toggleWireframe() { this.wireframe = !this.wireframe; return this.wireframe; }
  toggleLabels() { this.showLabels = !this.showLabels; return this.showLabels; }
  resetCamera() { this.setModel(this.modelId); }
  zoomBy(delta) { this.zoom = Math.max(0.65, Math.min(1.85, this.zoom + delta)); }

  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    this.w = w;
    this.h = h;
    this.dpr = dpr;
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    window.removeEventListener("resize", this._onResize);
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);

    const start = (x, y) => {
      this.dragging = true;
      this.dragMoved = false;
      this.lastX = x;
      this.lastY = y;
      this.autoRotate = false;
    };
    const move = (x, y) => {
      if (!this.dragging) return;
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
      this.rotY += dx * 0.0095;
      this.rotX = Math.max(-1.25, Math.min(1.25, this.rotX + dy * 0.0095));
      this.lastX = x;
      this.lastY = y;
    };
    const end = (x, y) => {
      const wasClick = this.dragging && !this.dragMoved;
      this.dragging = false;
      if (wasClick && typeof x === "number" && typeof y === "number") {
        this._handleClick(x, y);
      }
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture?.(e.pointerId);
      start(e.clientX, e.clientY);
    });
    this.canvas.addEventListener("pointermove", (e) => move(e.clientX, e.clientY));
    this.canvas.addEventListener("pointerup", (e) => end(e.clientX, e.clientY));
    this.canvas.addEventListener("pointercancel", () => { this.dragging = false; });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoomBy(e.deltaY > 0 ? -0.08 : 0.08);
    }, { passive: false });
  }

  _handleClick(clientX, clientY) {
    if (!this.onZoneClick || !this.hitTargets.length) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best = null;
    let bestDist = 28;
    for (const t of this.hitTargets) {
      const d = Math.hypot(t.x - px, t.y - py);
      if (d < Math.max(t.r + 10, bestDist) && d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (best && best.zoneId) {
      this.activeZone = best.zoneId;
      this.onZoneClick(best.zoneId);
    }
  }

  _project(x, y, z) {
    const cy = Math.cos(this.rotY), sy = Math.sin(this.rotY);
    const cx = Math.cos(this.rotX), sx = Math.sin(this.rotX);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    const fov = 4.6;
    const dist = fov + z2;
    const scale = (Math.min(this.w, this.h) * 0.34 * this.zoom * fov) / Math.max(1.2, dist);
    return { x: this.w * 0.5 + x1 * scale, y: this.h * 0.52 - y2 * scale, z: z2, s: scale };
  }

  _drawFloorGrid(ctx, y = -1.25) {
    ctx.save();
    ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      const a = this._project(i * 0.55, y, -1.65);
      const b = this._project(i * 0.55, y, 1.65);
      ctx.strokeStyle = i === 0 ? "rgba(176,206,183,0.16)" : "rgba(176,206,183,0.06)";
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      const c = this._project(-1.65, y, i * 0.55);
      const d = this._project(1.65, y, i * 0.55);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.restore();
  }

  _addSphere(prims, x, y, z, r, color, opts = {}) {
    const p = this._project(x, y, z);
    prims.push({
      type: "sphere",
      z: p.z,
      x: p.x,
      y: p.y,
      r: Math.max(1.8, r * p.s),
      color,
      glow: opts.glow || false,
      label: opts.label || "",
      zoneId: opts.zoneId || null,
      ring: opts.ring || false
    });
  }

  _addLine(prims, a, b, width, color, opts = {}) {
    const p1 = this._project(a[0], a[1], a[2]);
    const p2 = this._project(b[0], b[1], b[2]);
    prims.push({
      type: "line",
      z: (p1.z + p2.z) * 0.5 + (opts.zBias || 0),
      x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
      w: Math.max(1.2, width * ((p1.s + p2.s) * 0.5)),
      color,
      dash: opts.dash || null,
      label: opts.label || ""
    });
  }

  _addBox(prims, cx, cy, cz, sx, sy, sz, color, alpha = 0.85) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const pts = [
      [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz],
      [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz],
      [cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz],
      [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]
    ];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    edges.forEach(([i, j]) => this._addLine(prims, pts[i], pts[j], 0.025, color));
    if (!this.wireframe) {
      const faces = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[0,3,7,4],[1,2,6,5]];
      faces.forEach((f) => {
        const pp = f.map((idx) => this._project(pts[idx][0], pts[idx][1], pts[idx][2]));
        const avgZ = pp.reduce((s, p) => s + p.z, 0) / 4;
        prims.push({ type: "poly", z: avgZ, pts: pp, color, alpha });
      });
    }
  }

  _addLabel(prims, x, y, z, text, color = "#edf4f2") {
    if (!this.showLabels || !text) return;
    const p = this._project(x, y, z);
    prims.push({ type: "label", z: p.z - 2.5, x: p.x, y: p.y, text, color });
  }

  _startLoop() {
    const tick = (ts) => {
      if (!this.lastTs) this.lastTs = ts;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      if (this.playing) this.time += dt;
      if (this.autoRotate && !this.dragging) this.rotY += dt * 0.28;
      this._render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _render() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.w, this.h);

    // Subtle radial background aura
    const grad = ctx.createRadialGradient(this.w * 0.5, this.h * 0.45, 20, this.w * 0.5, this.h * 0.5, this.w * 0.58);
    grad.addColorStop(0, "rgba(134,163,142,0.14)");
    grad.addColorStop(1, "rgba(13,18,19,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    this._drawFloorGrid(ctx, this.modelId === "balanced_plate" ? -0.55 : -1.25);

    const prims = [];
    this.hitTargets = [];
    this._buildModel(prims);

    prims.sort((a, b) => b.z - a.z);

    for (const p of prims) {
      if (p.type === "poly") {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.pts[0].x, p.pts[0].y);
        for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i].x, p.pts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      } else if (p.type === "line") {
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.w;
        ctx.lineCap = "round";
        if (p.dash) ctx.setLineDash(p.dash);
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
        ctx.restore();
      } else if (p.type === "sphere") {
        ctx.save();
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = p.r * 1.4;
        }
        if (this.wireframe) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
          g.addColorStop(0, "#ffffff");
          g.addColorStop(0.28, p.color);
          g.addColorStop(1, "#121a1a");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (p.ring) {
          ctx.strokeStyle = "#f2c980";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 5 + Math.sin(this.time * 5) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        if (p.zoneId) {
          this.hitTargets.push({ x: p.x, y: p.y, r: p.r, zoneId: p.zoneId });
        }
      } else if (p.type === "label") {
        ctx.save();
        ctx.font = "700 11px Heebo, Manrope, sans-serif";
        const tw = ctx.measureText(p.text).width;
        ctx.fillStyle = "rgba(15, 22, 24, 0.82)";
        ctx.beginPath();
        ctx.roundRect(p.x - tw * 0.5 - 7, p.y - 11, tw + 14, 21, 7);
        ctx.fill();
        ctx.fillStyle = p.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  _buildModel(prims) {
    const t = this.time;
    const he = this.lang === "he";

    switch (this.modelId) {
      case "cat_cow": {
        const phase = Math.sin(t * 1.45); // +1 Cat (arch up), -1 Cow (dip down)
        const n = 15;
        let prev = null;
        for (let i = 0; i < n; i++) {
          const u = (i / (n - 1)) * 2 - 1;
          const x = u * 1.15;
          const arch = (1 - u * u) * phase * 0.48;
          const y = 0.05 + arch;
          const isDisk = i % 2 === 1;
          const col = Math.abs(u) < 0.25 ? "#f2c980" : isDisk ? "#6ec4a8" : "#d8e5dc";
          this._addSphere(prims, x, y, 0, isDisk ? 0.075 : 0.115, col, { glow: isDisk });
          // ribs / transverse processes
          this._addLine(prims, [x, y, -0.18], [x, y, 0.18], 0.03, "rgba(176,206,183,0.45)");
          if (prev) this._addLine(prims, prev, [x, y, 0], 0.06, "#86a38e");
          prev = [x, y, 0];
        }
        // Head & pelvis supports
        const headY = 0.15 - phase * 0.28;
        this._addSphere(prims, 1.38, headY, 0, 0.2, "#b0ceb7");
        this._addSphere(prims, -1.28, -0.02 - phase * 0.1, 0, 0.18, "#89b4d4");
        // Arms & thighs in tabletop
        this._addLine(prims, [1.02, 0.02, -0.22], [1.02, -1.22, -0.22], 0.06, "#9eb6b2");
        this._addLine(prims, [1.02, 0.02, 0.22], [1.02, -1.22, 0.22], 0.06, "#9eb6b2");
        this._addLine(prims, [-1.08, 0.02, -0.24], [-1.08, -1.22, -0.24], 0.07, "#89b4d4");
        this._addLine(prims, [-1.08, 0.02, 0.24], [-1.08, -1.22, 0.24], 0.07, "#89b4d4");
        this._addLabel(prims, 0, 0.78 + phase * 0.15, 0, phase > 0 ? (he ? "חתול — נשיפה" : "Cat — Exhale") : (he ? "פרה — שאיפה" : "Cow — Inhale"), "#f2c980");
        break;
      }

      case "bass_brushing": {
        // Curved dental arch (upper & lower)
        const teeth = 9;
        for (let row = -1; row <= 1; row += 2) {
          for (let i = 0; i < teeth; i++) {
            const ang = ((i / (teeth - 1)) - 0.5) * 1.9;
            const x = Math.sin(ang) * 1.1;
            const z = Math.cos(ang) * 0.65 - 0.3;
            const y = row * 0.28;
            this._addSphere(prims, x, y, z, 0.145, "#f2f5f3");
            this._addSphere(prims, x, y + row * 0.14, z + 0.02, 0.115, "#e28a94");
          }
        }
        // Toothbrush vibrating at 45° angle
        const sweep = Math.sin(t * 1.2) * 0.68;
        const vib = Math.sin(t * 18) * 0.04;
        const bx = sweep + vib;
        const bz = 0.58;
        this._addLine(prims, [bx, 0.48, bz + 0.45], [bx + 0.9, 1.05, bz + 0.95], 0.065, "#6ec4a8");
        this._addBox(prims, bx, 0.36, bz + 0.18, 0.38, 0.12, 0.14, "#6ec4a8", 0.9);
        for (let b = -3; b <= 3; b++) {
          this._addLine(prims, [bx + b * 0.045, 0.36, bz + 0.14], [bx + b * 0.045, 0.21, bz - 0.14], 0.018, "#f2c980");
        }
        this._addLabel(prims, bx, 0.9, bz + 0.1, he ? "זווית Bass: 45°" : "Bass Angle: 45°", "#f2c980");
        this._addLabel(prims, 0, -0.78, 0.2, he ? "קו החניכיים (Sulcus)" : "Gingival Sulcus", "#e28a94");
        break;
      }

      case "floss_waterpik": {
        // Two large close-up teeth with interdental gap
        this._addBox(prims, -0.58, 0.15, 0, 0.72, 1.15, 0.55, "#eef3f0", 0.85);
        this._addBox(prims, 0.58, 0.15, 0, 0.72, 1.15, 0.55, "#eef3f0", 0.85);
        this._addBox(prims, 0, -0.55, 0, 2.2, 0.38, 0.72, "#e0848e", 0.88);
        // C-shape floss wrapping left tooth
        const fy = Math.sin(t * 2.2) * 0.28 + 0.05;
        this._addLine(prims, [-0.14, fy, 0.38], [-0.14, fy, -0.35], 0.028, "#f2c980");
        this._addLine(prims, [-0.14, fy, 0.38], [-0.55, fy - 0.1, 0.42], 0.028, "#f2c980");
        this._addLine(prims, [-0.14, fy, -0.35], [-0.55, fy - 0.1, -0.42], 0.028, "#f2c980");
        // Waterpik jet stream pulsing
        const p = (t * 2.4) % 1;
        this._addLine(prims, [1.25, 0.45, 0.78], [0.02, -0.18, 0.18], 0.032, "#6ec4ff", { dash: [6, 5] });
        this._addSphere(prims, 1.25 - p * 1.2, 0.45 - p * 0.62, 0.78 - p * 0.58, 0.075, "#8dd9ff", { glow: true });
        this._addLabel(prims, -0.45, 0.95, 0.2, he ? "טכניקת C" : "C-Shape Floss", "#f2c980");
        this._addLabel(prims, 0.85, 0.8, 0.4, he ? "סילונית 45°" : "45° Water Jet", "#8dd9ff");
        break;
      }

      case "breathing_946": {
        // 19s cycle: 9s inhale, 4s hold, 6s exhale
        const c = t % 19;
        let fill = 0.2, phaseLbl = he ? "שאיפה" : "Inhale";
        if (c < 9) { fill = c / 9; phaseLbl = `${he ? "שאיפה" : "Inhale"} ${Math.ceil(9 - c)}`; }
        else if (c < 13) { fill = 1; phaseLbl = `${he ? "עצירה" : "Hold"} ${Math.ceil(13 - c)}`; }
        else { fill = 1 - (c - 13) / 6; phaseLbl = `${he ? "נשיפה" : "Exhale"} ${Math.ceil(19 - c)}`; }
        const sc = 0.78 + fill * 0.36;
        // Trachea
        this._addLine(prims, [0, 1.15, 0], [0, 0.55, 0], 0.08, "#b0ceb7");
        // Left & right lungs
        for (const s of [-1, 1]) {
          this._addSphere(prims, s * 0.46 * sc, 0.15, 0, 0.42 * sc, "#6ec4a8", { glow: true });
          this._addSphere(prims, s * 0.48 * sc, -0.22, 0, 0.36 * sc, "#86a38e");
          // Ribs rings
          for (let r = -1; r <= 1; r++) {
            this._addLine(prims, [0, r * 0.28 + 0.15, 0.36 * sc], [s * 0.82 * sc, r * 0.28 + 0.08, 0], 0.025, "rgba(237,244,242,0.35)");
            this._addLine(prims, [s * 0.82 * sc, r * 0.28 + 0.08, 0], [0, r * 0.28 + 0.15, -0.36 * sc], 0.025, "rgba(237,244,242,0.28)");
          }
        }
        // Diaphragm arc moving down on inhale
        const dy = -0.68 - fill * 0.24;
        this._addLine(prims, [-0.85, dy - 0.12, 0], [0, dy + 0.15, 0], 0.075, "#f2c980");
        this._addLine(prims, [0, dy + 0.15, 0], [0.85, dy - 0.12, 0], 0.075, "#f2c980");
        this._addLabel(prims, 0, 1.25, 0, phaseLbl, "#b0ceb7");
        this._addLabel(prims, 0, dy - 0.32, 0, he ? "סרעפת + עצב וואגוס" : "Diaphragm + Vagus", "#f2c980");
        break;
      }

      case "desk_ergonomics": {
        // Desk & monitor
        this._addBox(prims, 0.95, 0.08, 0, 0.65, 0.06, 1.15, "#5c706b", 0.9);
        this._addLine(prims, [1.15, 0.08, -0.48], [1.15, -1.2, -0.48], 0.04, "#4b5a57");
        this._addLine(prims, [1.15, 0.08, 0.48], [1.15, -1.2, 0.48], 0.04, "#4b5a57");
        this._addBox(prims, 1.05, 0.66, 0, 0.06, 0.56, 0.92, "#6ec4a8", 0.72);
        // Chair
        this._addBox(prims, -0.42, -0.42, 0, 0.62, 0.07, 0.62, "#424843", 0.9);
        this._addBox(prims, -0.72, 0.18, 0, 0.07, 0.92, 0.58, "#424843", 0.9);
        this._addLine(prims, [-0.42, -0.45, 0], [-0.42, -1.2, 0], 0.06, "#67726d");
        // Seated skeleton highlighting 90° angles
        this._addSphere(prims, -0.4, 0.92, 0, 0.21, "#b0ceb7");
        this._addLine(prims, [-0.4, 0.72, 0], [-0.4, -0.32, 0], 0.085, "#edf4f2"); // spine
        this._addLine(prims, [-0.4, 0.55, 0], [-0.36, 0.12, 0], 0.055, "#f2c980"); // upper arm
        this._addLine(prims, [-0.36, 0.12, 0], [0.22, 0.12, 0], 0.055, "#f2c980"); // forearm 90
        this._addLine(prims, [-0.4, -0.32, 0], [0.35, -0.32, 0], 0.075, "#6ec4a8"); // thigh
        this._addLine(prims, [0.35, -0.32, 0], [0.35, -1.18, 0], 0.07, "#6ec4a8"); // shin 90
        this._addLabel(prims, 1.05, 1.12, 0, he ? "מסך בגובה העיניים" : "Eye-Level Screen", "#6ec4a8");
        this._addLabel(prims, -0.02, -0.1, 0, "90°", "#f2c980");
        this._addLabel(prims, 0.52, -0.45, 0, "90°", "#6ec4a8");
        break;
      }

      case "standing_posture": {
        // Plumb line
        this._addLine(prims, [0, 1.35, 0], [0, -1.25, 0], 0.022, "#f2c980", { dash: [5, 5] });
        // Figure
        this._addSphere(prims, 0, 1.08, 0, 0.21, "#b0ceb7", { glow: true });
        this._addLine(prims, [0, 0.85, 0], [0, 0.08, 0], 0.085, "#edf4f2");
        this._addLine(prims, [-0.32, 0.72, 0], [0.32, 0.72, 0], 0.065, "#b0ceb7");
        this._addLine(prims, [-0.32, 0.72, 0], [-0.38, 0.06, 0], 0.05, "#9eb6b2");
        this._addLine(prims, [0.32, 0.72, 0], [0.38, 0.06, 0], 0.05, "#9eb6b2");
        this._addLine(prims, [-0.18, 0.08, 0], [-0.18, -1.18, 0], 0.065, "#6ec4a8");
        this._addLine(prims, [0.18, 0.08, 0], [0.18, -1.18, 0], 0.065, "#6ec4a8");
        // Foot distribution discs
        this._addSphere(prims, -0.18, -1.2, -0.1, 0.12, "#f2c980", { glow: true });
        this._addSphere(prims, 0.18, -1.2, -0.1, 0.12, "#f2c980", { glow: true });
        this._addLabel(prims, 0, 1.42, 0, he ? "אוזן • כתף • אגן • קרסול" : "Ear • Shoulder • Hip • Ankle", "#f2c980");
        this._addLabel(prims, 0, -1.0, 0.45, he ? "עקב 60% • מרכז 30% • אצבעות 10%" : "60% Heel • 30% Mid • 10% Toes", "#6ec4a8");
        break;
      }

      case "squat_3d": {
        const d = (Math.sin(t * 1.9) + 1) * 0.5; // 0 standing, 1 bottom squat
        const hipY = 0.05 - d * 0.58;
        const hipZ = -d * 0.45;
        const kneeZ = 0.05 + d * 0.34;
        const kneeY = -0.58 - d * 0.04;
        const torsoLean = d * 0.34;
        const shY = hipY + 0.78 * Math.cos(torsoLean);
        const shZ = hipZ + 0.78 * Math.sin(torsoLean);
        // Legs
        for (const s of [-0.22, 0.22]) {
          this._addLine(prims, [s, -1.2, 0], [s, kneeY, kneeZ], 0.075, "#6ec4a8");
          this._addLine(prims, [s, kneeY, kneeZ], [s * 0.85, hipY, hipZ], 0.095, d > 0.45 ? "#f2c980" : "#89b4d4");
          this._addSphere(prims, s, kneeY, kneeZ, 0.09, "#b0ceb7");
        }
        // Torso & head
        this._addLine(prims, [0, hipY, hipZ], [0, shY, shZ], 0.11, "#edf4f2");
        this._addSphere(prims, 0, shY + 0.26, shZ + 0.05, 0.19, "#b0ceb7");
        // Counter-balance arms
        this._addLine(prims, [-0.28, shY, shZ], [-0.28, shY - 0.1 + d * 0.12, shZ + 0.25 + d * 0.55], 0.05, "#9eb6b2");
        this._addLine(prims, [0.28, shY, shZ], [0.28, shY - 0.1 + d * 0.12, shZ + 0.25 + d * 0.55], 0.05, "#9eb6b2");
        this._addLabel(prims, 0, shY + 0.62, shZ, he ? (d > 0.5 ? "שמור על גב ניטרלי" : "ירידה מבוקרת") : (d > 0.5 ? "Neutral Spine" : "Controlled Descent"), "#f2c980");
        break;
      }

      case "neck_mobility": {
        const yaw = Math.sin(t * 1.4) * 0.55;
        const tilt = Math.cos(t * 0.9) * 0.25;
        // Cervical spine C1-C7
        for (let i = 0; i < 7; i++) {
          const u = i / 6;
          this._addSphere(prims, Math.sin(tilt) * u * 0.22, -0.55 + u * 1.1, Math.sin(yaw) * u * 0.1, 0.11, i > 4 ? "#f2c980" : "#b0ceb7", { glow: i > 4 });
        }
        // Head sphere rotating
        const hx = Math.sin(tilt) * 0.32;
        const hz = Math.sin(yaw) * 0.15;
        this._addSphere(prims, hx, 0.85, hz, 0.34, "#d8e5dc");
        // Trapezius muscles
        this._addLine(prims, [hx, 0.45, 0], [-0.88, -0.55, 0], 0.09, "#e27878");
        this._addLine(prims, [hx, 0.45, 0], [0.88, -0.55, 0], 0.09, "#e27878");
        this._addLabel(prims, 0, 1.38, 0, he ? "C1–C7 ניידות עדינה" : "C1–C7 Gentle Mobility", "#f2c980");
        this._addLabel(prims, -0.82, -0.25, 0, he ? "טרפז" : "Trapezius", "#e27878");
        break;
      }

      case "wall_sit": {
        // Wall
        this._addBox(prims, -0.78, 0, 0, 0.12, 2.5, 1.8, "#354240", 0.72);
        // Figure against wall
        this._addSphere(prims, -0.44, 0.94, 0, 0.2, "#b0ceb7");
        this._addLine(prims, [-0.52, 0.72, 0], [-0.52, -0.25, 0], 0.095, "#edf4f2");
        this._addLine(prims, [-0.52, -0.25, -0.18], [0.28, -0.25, -0.18], 0.095, "#f2c980");
        this._addLine(prims, [-0.52, -0.25, 0.18], [0.28, -0.25, 0.18], 0.095, "#f2c980");
        this._addLine(prims, [0.28, -0.25, -0.18], [0.28, -1.2, -0.18], 0.075, "#6ec4a8");
        this._addLine(prims, [0.28, -0.25, 0.18], [0.28, -1.2, 0.18], 0.075, "#6ec4a8");
        this._addLabel(prims, 0.35, 0.08, 0.25, "90°", "#f2c980");
        this._addLabel(prims, -0.25, 0.32, 0, he ? "גב צמוד לקיר" : "Flat Back", "#6ec4a8");
        break;
      }

      case "shoulder_press": {
        const press = (Math.sin(t * 2.1) + 1) * 0.5;
        const elbowY = 0.28 + press * 0.55;
        const handY = 0.65 + press * 0.72;
        // Torso
        this._addLine(prims, [0, -1.15, 0], [0, 0.52, 0], 0.11, "#9eb6b2");
        this._addSphere(prims, 0, 0.78, 0, 0.2, "#d8e5dc");
        for (const s of [-1, 1]) {
          // Deltoid highlight
          this._addSphere(prims, s * 0.42, 0.46, 0, 0.145, press > 0.3 ? "#f2c980" : "#6ec4a8", { glow: press > 0.3 });
          // Arms
          this._addLine(prims, [s * 0.42, 0.46, 0], [s * (0.72 - press * 0.22), elbowY, 0.08], 0.065, "#edf4f2");
          this._addLine(prims, [s * (0.72 - press * 0.22), elbowY, 0.08], [s * (0.62 - press * 0.22), handY, 0.08], 0.06, "#6ec4a8");
          // Resistance band anchored underfoot
          this._addLine(prims, [s * 0.2, -1.2, 0], [s * (0.62 - press * 0.22), handY, 0.08], 0.025, "#e27878", { dash: [4, 3] });
          // Handle / dumbbell
          this._addSphere(prims, s * (0.62 - press * 0.22), handY, 0.08, 0.095, "#b0ceb7");
        }
        this._addLabel(prims, 0, 1.5, 0, he ? "דלתא + רצועת התנגדות" : "Deltoid + Band Tension", "#f2c980");
        break;
      }

      case "eye_relief": {
        const lx = Math.sin(t * 1.4) * 0.35;
        const ly = Math.sin(t * 2.8) * 0.16;
        // Optic nerve behind eye
        this._addLine(prims, [0, 0, -0.78], [0, -0.05, -1.45], 0.13, "#f2c980");
        // Eyeball outer
        this._addSphere(prims, 0, 0, 0, 0.78, "#eef3f0");
        // Iris & pupil moving in figure-8
        this._addSphere(prims, lx, ly, 0.68, 0.28, "#6ec4a8", { glow: true });
        this._addSphere(prims, lx * 1.05, ly * 1.05, 0.85, 0.12, "#0e1416");
        // Extraocular muscles
        this._addLine(prims, [0, 0.84, -0.2], [lx, 0.62, 0.48], 0.045, "#e27878");
        this._addLine(prims, [0, -0.84, -0.2], [lx, -0.62, 0.48], 0.045, "#e27878");
        this._addLine(prims, [-0.84, 0, -0.2], [-0.58, ly, 0.48], 0.045, "#e27878");
        this._addLine(prims, [0.84, 0, -0.2], [0.58, ly, 0.48], 0.045, "#e27878");
        this._addLabel(prims, 0, 1.15, 0, he ? "חוק 20-20-20 • מסלול 8" : "20-20-20 • Figure-8", "#6ec4a8");
        break;
      }

      case "brain_synapses": {
        const nodes = [];
        for (let i = 0; i < 34; i++) {
          const phi = Math.acos(1 - 2 * ((i + 0.5) / 34));
          const theta = Math.PI * (1 + Math.sqrt(5)) * i;
          const side = i % 2 === 0 ? -0.14 : 0.14;
          const x = Math.sin(phi) * Math.cos(theta) * 0.88 + side;
          const y = Math.cos(phi) * 0.64 + 0.08;
          const z = Math.sin(phi) * Math.sin(theta) * 1.02;
          nodes.push([x, y, z]);
          const fire = Math.sin(t * 4 + i * 0.9) > 0.72;
          this._addSphere(prims, x, y, z, fire ? 0.095 : 0.06, fire ? "#f2c980" : "#6ec4a8", { glow: fire });
        }
        // Synaptic links
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const dist = Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1], nodes[i][2] - nodes[j][2]);
            if (dist < 0.72) {
              const pulse = Math.sin(t * 3 + i + j) > 0.8;
              this._addLine(prims, nodes[i], nodes[j], pulse ? 0.024 : 0.012, pulse ? "#f2c980" : "rgba(176,206,183,0.28)");
            }
          }
        }
        this._addLabel(prims, 0, 1.05, 0.72, he ? "קליפת המוח הקדמית" : "Prefrontal Cortex", "#f2c980");
        this._addLabel(prims, 0, -0.82, -0.1, he ? "היפוקמפוס וסינפסות" : "Hippocampus & Synapses", "#6ec4a8");
        break;
      }

      case "sunlight_vitd": {
        // Sun orb
        this._addSphere(prims, 0, 1.05, 0, 0.34, "#f2c980", { glow: true });
        // Layered skin slab
        this._addBox(prims, 0, -0.22, 0, 1.9, 0.16, 1.4, "#dfbe8f", 0.72); // epidermis
        this._addBox(prims, 0, -0.52, 0, 1.9, 0.32, 1.4, "#c98b82", 0.65); // dermis
        // Moving sun rays
        for (let i = -2; i <= 2; i++) {
          const p = (t * 0.9 + (i + 2) * 0.2) % 1;
          this._addLine(prims, [i * 0.24, 0.75, 0], [i * 0.32, -0.14, 0], 0.022, "rgba(242,201,128,0.65)", { dash: [5, 4] });
          this._addSphere(prims, i * (0.24 + p * 0.08), 0.75 - p * 0.88, 0, 0.055, "#f2c980", { glow: true });
        }
        this._addLabel(prims, 0, 1.5, 0, he ? "15 דק׳ אור בוקר" : "15 min Morning Light", "#f2c980");
        this._addLabel(prims, 0, -0.15, 0.88, he ? "אפידרמיס • ויטמין D" : "Epidermis • Vitamin D", "#dfbe8f");
        break;
      }

      case "balanced_plate": {
        // Circular plate segments
        const segs = 24;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const x = Math.cos(a) * 1.15;
          const z = Math.sin(a) * 1.15;
          const col = a < Math.PI ? "#6ec4a8" : a < Math.PI * 1.5 ? "#e28a6b" : "#f2c980";
          this._addSphere(prims, x * 0.58, 0.05, z * 0.58, 0.22, col);
          this._addSphere(prims, x * 0.96, 0.02, z * 0.96, 0.075, "#edf4f2");
        }
        this._addLabel(prims, 0, 0.52, 0.72, he ? "50% ירקות וסיבים (תחילה)" : "50% Veggies (First)", "#6ec4a8");
        this._addLabel(prims, -0.78, 0.52, -0.62, he ? "25% חלבון" : "25% Protein", "#e28a6b");
        this._addLabel(prims, 0.78, 0.52, -0.62, he ? "25% פחמימה" : "25% Carbs", "#f2c980");
        break;
      }

      case "aerobic_stride": {
        const ph = t * 5.2;
        const bounce = Math.abs(Math.sin(ph)) * 0.14;
        const lA = Math.sin(ph) * 0.65;
        const rA = -lA;
        // Head & leaning torso
        this._addSphere(prims, 0.14, 1.05 + bounce, 0, 0.19, "#b0ceb7");
        this._addLine(prims, [0, 0.02 + bounce, 0], [0.1, 0.84 + bounce, 0], 0.095, "#edf4f2");
        // Legs
        const leg = (ang, col) => {
          const kx = Math.sin(ang) * 0.52;
          const ky = 0.02 + bounce - Math.cos(ang) * 0.52;
          const fx = kx + Math.sin(ang - 0.65) * 0.54;
          const fy = ky - Math.cos(ang - 0.65) * 0.54;
          this._addLine(prims, [0, 0.02 + bounce, 0], [kx, ky, 0], 0.08, col);
          this._addLine(prims, [kx, ky, 0], [fx, Math.max(-1.22, fy), 0], 0.07, "#b0ceb7");
        };
        leg(lA, "#6ec4a8");
        leg(rA, "#89b4d4");
        // Arms counter-swing
        this._addLine(prims, [0.1, 0.72 + bounce, 0], [0.1 + Math.sin(rA) * 0.48, 0.36 + bounce, 0.14], 0.055, "#f2c980");
        this._addLine(prims, [0.1, 0.72 + bounce, 0], [0.1 + Math.sin(lA) * 0.48, 0.36 + bounce, -0.14], 0.055, "#f2c980");
        this._addLabel(prims, 0, 1.45, 0, he ? "קצב צעדים מאוזן • נחיתה רכה" : "Balanced Cadence • Soft Landing", "#6ec4a8");
        break;
      }

      case "pain_map":
      default: {
        // Full 3D human body with clickable anatomical pain hotspots
        this._addSphere(prims, 0, 1.12, 0, 0.21, "#b0ceb7", { zoneId: "head", ring: this.activeZone === "head", glow: this.activeZone === "head" });
        // Spine/torso
        this._addLine(prims, [0, 0.9, 0], [0, 0.0, 0], 0.13, "#60706c");
        this._addLine(prims, [-0.42, 0.76, 0], [0.42, 0.76, 0], 0.09, "#60706c");
        // Arms
        this._addLine(prims, [-0.42, 0.76, 0], [-0.56, 0.02, 0], 0.065, "#60706c");
        this._addLine(prims, [0.42, 0.76, 0], [0.56, 0.02, 0], 0.065, "#60706c");
        // Legs
        this._addLine(prims, [-0.2, 0.0, 0], [-0.22, -1.16, 0], 0.085, "#60706c");
        this._addLine(prims, [0.2, 0.0, 0], [0.22, -1.16, 0], 0.085, "#60706c");

        const zones = [
          { id: "neck", x: 0, y: 0.86, z: 0.1, lbl: he ? "צוואר" : "Neck" },
          { id: "shoulder_l", x: -0.44, y: 0.76, z: 0.1, lbl: he ? "כתף" : "L Shldr" },
          { id: "shoulder_r", x: 0.44, y: 0.76, z: 0.1, lbl: he ? "כתף" : "R Shldr" },
          { id: "upper_back", x: 0, y: 0.52, z: -0.16, lbl: he ? "גב עליון" : "Upper Back" },
          { id: "lower_back", x: 0, y: 0.12, z: -0.16, lbl: he ? "גב תחתון" : "Lower Back" },
          { id: "knee_l", x: -0.21, y: -0.62, z: 0.12, lbl: he ? "ברך" : "L Knee" },
          { id: "knee_r", x: 0.21, y: -0.62, z: 0.12, lbl: he ? "ברך" : "R Knee" },
          { id: "ankle", x: 0.22, y: -1.12, z: 0.12, lbl: he ? "קרסול" : "Ankle" }
        ];
        zones.forEach((z) => {
          const active = this.activeZone === z.id;
          this._addSphere(prims, z.x, z.y, z.z, active ? 0.135 : 0.09, active ? "#e27878" : "#f2c980", {
            glow: active,
            ring: active,
            zoneId: z.id
          });
          if (active) this._addLabel(prims, z.x, z.y + 0.24, z.z, z.lbl, "#e27878");
        });
        break;
      }
    }
  }
}
