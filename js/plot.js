/* The bench plot. Both rules are drawn only where the learner has explored,
   so the picture is something they uncover rather than something they are shown. */
(function () {
  const A = (window.A = window.A || {});
  const PAD0 = { l: 54, r: 20, t: 22, b: 46 };

  class Plot {
    constructor(canvas, kase, opts = {}) {
      this.cv = canvas; this.c = kase; this.o = opts;
      this.g = canvas.getContext('2d');
      const inp = kase.input;
      this.xs = [];
      for (let x = inp.min; x <= inp.max + 1e-9; x += inp.step) this.xs.push(Math.round(x * 1000) / 1000);
      this.n = this.xs.length;
      this.tv = this.xs.map(kase.truth);
      this.mv = this.xs.map(kase.method);
      this.revealed = new Float32Array(this.n);
      this.marks = [];
      this.full = !!opts.full;
      this.p = inp.orig; this.vel = 0; this.dragging = false;
      this.value = inp.orig;
      this.broken = false; this.pulse = 0;

      // robust y-range: ignore non-finite values and, for long ranges, extreme tails
      const vals = [];
      for (let i = 0; i < this.n; i++) { if (isFinite(this.tv[i])) vals.push(this.tv[i]); if (isFinite(this.mv[i])) vals.push(this.mv[i]); }
      vals.sort((a, b) => a - b);
      let lo = vals.length ? vals[0] : 0, hi = vals.length ? vals[vals.length - 1] : 1;
      if (kase.forged && vals.length > 60) { lo = vals[Math.floor(vals.length * 0.02)]; hi = vals[Math.ceil(vals.length * 0.98) - 1]; }
      const oy = kase.truth(inp.orig);
      if (isFinite(oy)) { lo = Math.min(lo, oy); hi = Math.max(hi, oy); }
      if (kase.lanes) { lo = 0; hi = 1; }
      const span = hi - lo || Math.abs(hi) || 1;
      this.y0 = lo - span * 0.08; this.y1 = hi + span * 0.1;

      this.colors();
      this.resize();
      this.ro = new ResizeObserver(() => { this.resize(); this.draw(); });
      this.ro.observe(canvas);
      if (opts.interactive) this.bind();
      this.revealAround(inp.orig, 1);
      this.draw();
      this.onTheme = () => { this.colors(); this.draw(); };
      window.addEventListener('alibi-theme', this.onTheme);
      this.idle = A.loop((dt) => {
        if (this.dead) return false;
        if (document.hidden || !this.cv.isConnected) return true;
        this.pulse += dt; this.draw(); return true;
      });
    }
    colors() {
      this.col = {
        ink: A.css('--ink') || '#15120e', ink3: A.css('--ink-3') || '#8b8476',
        rule: A.css('--rule-solid') || '#d9d2c4', pen: A.css('--pen') || '#27469a',
        red: A.css('--red') || '#c9341f', card: A.css('--card') || '#f8f5ee', mark: A.css('--mark') || '#f3d45c',
      };
    }
    destroy() { this.dead = true; this.ro.disconnect(); window.removeEventListener('alibi-theme', this.onTheme); }
    resize() {
      const r = this.cv.getBoundingClientRect();
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      this.w = Math.max(10, r.width); this.h = Math.max(10, r.height);
      this.cv.width = Math.round(this.w * dpr); this.cv.height = Math.round(this.h * dpr);
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    get P() { return this.c.lanes ? { l: 78, r: 20, t: 22, b: 46 } : PAD0; }
    X(x) { const i = this.c.input; return this.P.l + ((x - i.min) / (i.max - i.min)) * (this.w - this.P.l - this.P.r); }
    invX(px) { const i = this.c.input; return i.min + ((px - this.P.l) / (this.w - this.P.l - this.P.r)) * (i.max - i.min); }
    Y(y) { return this.h - this.P.b - ((y - this.y0) / (this.y1 - this.y0)) * (this.h - this.P.t - this.P.b); }
    laneY(which) { const top = this.P.t + 12, bot = this.h - this.P.b - 12; return which === 'truth' ? top + (bot - top) * 0.28 : top + (bot - top) * 0.74; }
    idx(x) { const i = this.c.input; return Math.max(0, Math.min(this.n - 1, Math.round((x - i.min) / i.step))); }
    snap(x) { const i = this.c.input; const s = i.min + Math.round((x - i.min) / i.step) * i.step; return Math.round(Math.max(i.min, Math.min(i.max, s)) * 1000) / 1000; }

    revealAround(x, strength = 1) {
      const i = this.idx(x);
      const rad = Math.max(1, Math.round(this.n * 0.035));
      for (let k = -rad; k <= rad; k++) {
        const j = i + k; if (j < 0 || j >= this.n) continue;
        const f = strength * (1 - Math.abs(k) / (rad + 1));
        this.revealed[j] = Math.max(this.revealed[j], f);
      }
    }
    revealAll(fromX) {
      const from = this.idx(fromX ?? this.value);
      if (A.reduced) { this.revealed.fill(1); return; }
      let t = 0;
      A.loop((dt) => {
        t += dt;
        const reach = (t / 1.1) * this.n;
        for (let j = 0; j < this.n; j++) {
          const d = Math.abs(j - from);
          if (d < reach) this.revealed[j] = Math.max(this.revealed[j], Math.min(1, (reach - d) / (this.n * 0.15)));
        }
        return t < 1.6;
      });
    }
    addMark(x, who) { this.marks.push({ x, who, born: this.pulse }); }
    clearMarks() { this.marks = []; }
    setMarks(xs) {
      const old = new Map(this.marks.map((m) => [m.x, m.born]));
      this.marks = xs.map((x) => ({ x, born: old.has(x) ? old.get(x) : this.pulse }));
    }

    /* ---------- interaction: drag, throw, glide, snap ---------- */
    bind() {
      const cv = this.cv;
      cv.tabIndex = 0;
      cv.setAttribute('role', 'slider');
      cv.setAttribute('aria-valuemin', this.c.input.min);
      cv.setAttribute('aria-valuemax', this.c.input.max);
      let lastX = 0, lastT = 0;
      const pos = (e) => { const r = cv.getBoundingClientRect(); return this.invX(e.clientX - r.left); };
      cv.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        cv.setPointerCapture(e.pointerId);
        this.dragging = true; this.vel = 0;
        lastX = pos(e); lastT = performance.now();
        this.springTo(lastX);
        cv.classList.add('grabbing');
      });
      cv.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const x = pos(e), now = performance.now();
        const dt = Math.max(1, now - lastT) / 1000;
        const inst = (x - lastX) / dt;
        this.vel = this.vel * 0.6 + inst * 0.4;
        lastX = x; lastT = now;
        this.moveTo(x);
      });
      const end = () => {
        if (!this.dragging) return;
        this.dragging = false; cv.classList.remove('grabbing');
        if (performance.now() - lastT > 80) this.vel = 0;
        this.glide();
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      cv.addEventListener('keydown', (e) => {
        const st = this.c.input.step * (e.shiftKey ? 10 : 1);
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { this.nudge(st); e.preventDefault(); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { this.nudge(-st); e.preventDefault(); }
        else if (e.key === 'Home') { this.set(this.c.input.min); e.preventDefault(); }
        else if (e.key === 'End') { this.set(this.c.input.max); e.preventDefault(); }
      });
    }
    clampP(x) { const i = this.c.input; return Math.max(i.min, Math.min(i.max, x)); }
    moveTo(x) {
      if (this._sp) { this._sp.active = false; this._sp = null; }
      this.p = this.clampP(x);
      this.emit();
    }
    springTo(x) {
      const target = this.clampP(x);
      const s = new A.Spring(this.p, { k: 420, c: 34, eps: this.c.input.step * 0.002, onUpdate: (v) => { this.p = v; this.emit(); } });
      this._sp = s; s.to(target);
    }
    glide() {
      const i = this.c.input, range = i.max - i.min;
      if (A.reduced || Math.abs(this.vel) < range * 0.05) { this.springTo(this.snap(this.p)); return; }
      A.loop((dt) => {
        if (this.dragging) return false;
        this.p += this.vel * dt;
        this.vel *= Math.pow(0.025, dt);
        if (this.p < i.min) { this.p = i.min; this.vel = -this.vel * 0.45; A.sound.tap(); }
        if (this.p > i.max) { this.p = i.max; this.vel = -this.vel * 0.45; A.sound.tap(); }
        this.emit();
        if (Math.abs(this.vel) < range * 0.04) { this.springTo(this.snap(this.p)); return false; }
      });
    }
    nudge(d) { this.set(this.snap(this.value + d)); }
    set(x) { this.springTo(this.snap(x)); }
    emit() {
      this.revealAround(this.p, 1);
      const v = this.snap(this.p);
      if (v !== this.value) {
        this.value = v;
        this.cv.setAttribute('aria-valuenow', v);
        this.cv.setAttribute('aria-valuetext', A.fmtX(this.c, v));
        if (this.o.onChange) this.o.onChange(v);
      }
    }

    /* ---------- drawing ---------- */
    draw() {
      const g = this.g, c = this.c, col = this.col, w = this.w, h = this.h;
      g.clearRect(0, 0, w, h);
      g.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
      g.textBaseline = 'middle';

      // frame + grid
      g.strokeStyle = col.rule; g.lineWidth = 1;
      g.beginPath(); g.moveTo(this.P.l, h - this.P.b + 0.5); g.lineTo(w - this.P.r, h - this.P.b + 0.5); g.stroke();
      if (!c.lanes) {
        const ticks = niceTicks(this.y0, this.y1, 4);
        g.fillStyle = col.ink3; g.textAlign = 'right';
        ticks.forEach((t) => {
          const y = Math.round(this.Y(t)) + 0.5;
          g.globalAlpha = 0.5; g.setLineDash([2, 4]);
          g.beginPath(); g.moveTo(this.P.l, y); g.lineTo(w - this.P.r, y); g.stroke();
          g.setLineDash([]); g.globalAlpha = 1;
          g.fillText(compact(t), this.P.l - 10, y);
        });
      } else {
        g.fillStyle = col.ink3; g.textAlign = 'right';
        g.fillText('actually', this.P.l - 8, this.laneY('truth'));
        g.fillStyle = col.pen;
        g.fillText('method', this.P.l - 8, this.laneY('method'));
      }
      const xt = niceTicks(c.input.min, c.input.max, Math.max(3, Math.floor((w - this.P.l) / 90)));
      g.fillStyle = col.ink3; g.textAlign = 'center';
      xt.forEach((t) => {
        if (t < c.input.min || t > c.input.max) return;
        const x = this.X(t);
        g.beginPath(); g.moveTo(x, h - this.P.b); g.lineTo(x, h - this.P.b + 5); g.stroke();
        g.fillText(compact(t), x, h - this.P.b + 16);
      });
      g.textAlign = 'right';
      g.fillText(c.input.label + (c.input.unit ? ` (${c.input.unit})` : ''), w - this.P.r, h - 10);

      const rev = this.full ? null : this.revealed;
      g.save();
      g.beginPath(); g.rect(this.P.l - 8, this.P.t - 14, w - this.P.l - this.P.r + 16, h - this.P.t - this.P.b + 14); g.clip();
      if (c.lanes) this.drawLanes(rev); else this.drawCurves(rev);
      g.restore();

      // the given problem
      const ox = this.X(c.input.orig);
      const oyv = c.truth(c.input.orig);
      const oy = c.lanes || !isFinite(oyv) ? null : this.Y(oyv);
      g.strokeStyle = col.ink; g.lineWidth = 1.5;
      if (oy != null) {
        const r = 9 + Math.sin(this.pulse * 2.4) * 1.5;
        g.beginPath(); g.arc(ox, oy, r, 0, Math.PI * 2); g.stroke();
        g.textAlign = 'left'; g.lineWidth = 5; g.strokeStyle = col.card; g.lineJoin = 'round';
        g.strokeText('given', ox + 12, oy + 20); g.fillStyle = col.ink; g.fillText('given', ox + 12, oy + 20);
      } else {
        g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(ox, this.P.t); g.lineTo(ox, h - this.P.b); g.stroke(); g.setLineDash([]);
        g.fillStyle = col.ink; g.textAlign = 'center'; g.fillText('given', ox, this.P.t - 8);
      }

      // classroom marks
      this.marks.forEach((m) => this.drawCrack(m.x, Math.min(1, (this.pulse - m.born) * 3), 0.85));

      if (this.o.interactive) this.drawProbe();
    }
    drawCurves(rev) {
      const g = this.g, col = this.col;
      const series = [
        { v: this.tv, color: col.ink, width: 2.4, dash: [] },
        { v: this.mv, color: col.pen, width: 2.4, dash: [7, 5] },
      ];
      series.forEach((s) => {
        g.strokeStyle = s.color; g.lineWidth = s.width; g.setLineDash(s.dash); g.lineCap = 'round';
        for (let i = 0; i < this.n - 1; i++) {
          const a = rev ? Math.min(rev[i], rev[i + 1]) : 1;
          if (a <= 0.01 || !isFinite(s.v[i]) || !isFinite(s.v[i + 1])) continue;
          g.globalAlpha = a;
          g.beginPath(); g.moveTo(this.X(this.xs[i]), this.Y(s.v[i])); g.lineTo(this.X(this.xs[i + 1]), this.Y(s.v[i + 1])); g.stroke();
        }
        if (this.n < 40) {
          g.setLineDash([]); g.fillStyle = s.color;
          for (let i = 0; i < this.n; i++) {
            const a = rev ? rev[i] : 1; if (a <= 0.01 || !isFinite(s.v[i])) continue;
            g.globalAlpha = a; g.beginPath(); g.arc(this.X(this.xs[i]), this.Y(s.v[i]), 2.6, 0, Math.PI * 2); g.fill();
          }
        }
        g.globalAlpha = 1; g.setLineDash([]);
      });
    }
    drawLanes(rev) {
      const g = this.g, col = this.col;
      const yt = this.laneY('truth'), ym = this.laneY('method');
      g.strokeStyle = col.rule; g.lineWidth = 1;
      [yt, ym].forEach((y) => { g.beginPath(); g.moveTo(this.P.l, y); g.lineTo(this.w - this.P.r, y); g.stroke(); });
      const dx = Math.max(1, (this.w - this.P.l - this.P.r) / this.n);
      for (let i = 0; i < this.n; i++) {
        const a = rev ? rev[i] : 1; if (a <= 0.01) continue;
        const x = this.X(this.xs[i]);
        g.globalAlpha = a;
        if (this.tv[i]) { g.fillStyle = col.ink; g.fillRect(x - dx / 2, yt - 14, Math.max(1, dx * 0.7), 28); }
        if (this.mv[i]) { g.fillStyle = col.pen; g.fillRect(x - dx / 2, ym - 14, Math.max(1, dx * 0.7), 28); }
        if (this.tv[i] !== this.mv[i]) {
          g.fillStyle = col.red; g.globalAlpha = a * 0.9;
          g.beginPath(); g.arc(x, (yt + ym) / 2, 3.2, 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    }
    drawCrack(x, grow = 1, alpha = 1) {
      const g = this.g, c = this.c, col = this.col;
      const px = this.X(x);
      const ya = c.lanes ? this.laneY('truth') : this.Y(c.truth(x));
      const yb = c.lanes ? this.laneY('method') : this.Y(c.method(x));
      if (!isFinite(ya) || !isFinite(yb)) return;
      if (Math.abs(ya - yb) < 0.5 && !c.lanes) return;
      if (c.lanes && c.truth(x) === c.method(x)) return;
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = col.red; g.lineWidth = 2.2; g.lineCap = 'round';
      g.shadowColor = col.red; g.shadowBlur = 8;
      const segs = 7, y0 = ya, y1 = ya + (yb - ya) * grow;
      g.beginPath(); g.moveTo(px, y0);
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const jit = i === segs ? 0 : Math.sin(i * 12.9898 + x * 78.233) * 4;
        g.lineTo(px + jit, y0 + (y1 - y0) * t);
      }
      g.stroke();
      g.restore();
    }
    drawProbe() {
      const g = this.g, c = this.c, col = this.col, h = this.h;
      const px = this.X(this.p);
      const v = this.value;
      // stem
      g.strokeStyle = col.ink; g.globalAlpha = 0.35; g.lineWidth = 1; g.setLineDash([2, 3]);
      g.beginPath(); g.moveTo(px, this.P.t); g.lineTo(px, h - this.P.b); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      const broken = A.isBroken(c, v);
      if (broken) this.drawCrack(v, 1, 0.75 + Math.sin(this.pulse * 6) * 0.25);
      if (!c.lanes) {
        const yt = this.Y(c.truth(v)), ym = this.Y(c.method(v));
        const vx = this.X(v);
        const clampY = (y) => Math.max(this.P.t - 6, Math.min(h - this.P.b, y));
        g.fillStyle = col.card; g.lineWidth = 2.4;
        if (isFinite(ym)) { g.strokeStyle = col.pen; g.beginPath(); g.arc(vx, clampY(ym), 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); }
        if (isFinite(yt)) { g.strokeStyle = col.ink; g.beginPath(); g.arc(vx, clampY(yt), 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); }
      }
      // handle
      const label = A.fmt.trim(v) + (c.input.unit && c.input.unit.length < 4 ? ' ' + c.input.unit : '');
      g.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
      const tw = g.measureText(label).width + 22;
      const hx = Math.max(this.P.l, Math.min(this.w - this.P.r - tw, px - tw / 2));
      const hy = h - this.P.b - 13;
      g.fillStyle = broken ? col.red : col.ink;
      roundRect(g, hx, hy, tw, 26, 13); g.fill();
      g.fillStyle = col.card; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, hx + tw / 2, hy + 13.5);
    }
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function niceTicks(lo, hi, count) {
    const span = hi - lo; if (span <= 0) return [lo];
    const raw = span / count, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const out = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(Math.round(t * 1e6) / 1e6);
    return out;
  }
  function compact(n) {
    const a = Math.abs(n);
    if (a >= 1e6) return A.fmt.trim(n / 1e6, 1) + 'M';
    if (a >= 1e4) return A.fmt.trim(n / 1e3, 1) + 'k';
    if (a > 0 && a < 1) return A.fmt.trim(n, 2);
    return A.fmt.trim(n, 1);
  }

  A.Plot = Plot;
})();
