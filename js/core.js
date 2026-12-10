/* Core: frame loop, springs, falling bodies, sound, haptics, storage. */
(function () {
  const A = (window.A = window.A || {});
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  A.reduced = mq.matches;

  /* ---------- frame loop ---------- */
  const tasks = new Set();
  let running = false, last = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    for (const f of Array.from(tasks)) {
      let keep;
      try { keep = f(dt, now); } catch (e) { console.error(e); keep = false; }
      if (keep === false) tasks.delete(f);
    }
    if (tasks.size) requestAnimationFrame(frame);
    else running = false;
  }
  A.loop = (f) => {
    tasks.add(f);
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    return () => tasks.delete(f);
  };

  /* ---------- spring (semi-implicit Euler, substepped) ---------- */
  class Spring {
    constructor(value = 0, o = {}) {
      this.x = value; this.v = 0; this.target = value;
      this.k = o.k ?? 170; this.c = o.c ?? 20; this.eps = o.eps ?? 0.002;
      this.onUpdate = o.onUpdate || null; this.onRest = o.onRest || null;
      this.active = false;
    }
    to(target, velocity) {
      this.target = target;
      if (velocity !== undefined) this.v = velocity;
      this._go();
      return this;
    }
    kick(velocity) { this.v += velocity; this._go(); return this; }
    set(value) {
      this.x = this.target = value; this.v = 0;
      if (this.onUpdate) this.onUpdate(value);
      return this;
    }
    _go() {
      if (A.reduced) { this.set(this.target); if (this.onRest) this.onRest(); return; }
      if (this.active) return;
      this.active = true;
      A.loop((dt) => {
        const n = 6, h = dt / n;
        for (let i = 0; i < n; i++) {
          const a = -this.k * (this.x - this.target) - this.c * this.v;
          this.v += a * h;
          this.x += this.v * h;
        }
        if (this.onUpdate) this.onUpdate(this.x);
        if (Math.abs(this.v) < this.eps && Math.abs(this.x - this.target) < this.eps) {
          this.x = this.target; this.v = 0; this.active = false;
          if (this.onUpdate) this.onUpdate(this.x);
          if (this.onRest) this.onRest();
          return false;
        }
      });
    }
  }
  A.Spring = Spring;

  /* Lateral shake through the independent `translate` property, so it never
     fights an element's own transform. */
  A.shake = (el, strength = 520) => {
    if (!el) return;
    if (A.reduced) return;
    if (el._shake) { el._shake.kick(strength * (Math.random() > 0.5 ? 1 : -1)); return; }
    el._shake = new Spring(0, {
      k: 1100, c: 16, eps: 0.05,
      onUpdate: (x) => { el.style.translate = `${x.toFixed(2)}px 0`; },
      onRest: () => { el.style.translate = ''; el._shake = null; },
    });
    el._shake.kick(strength);
  };

  /* Pop: spring a CSS scale from `from` to 1. */
  A.pop = (el, from = 0.8, o = {}) => {
    if (!el) return;
    const s = new Spring(from, {
      k: o.k ?? 340, c: o.c ?? 18, eps: 0.001,
      onUpdate: (v) => { el.style.scale = v.toFixed(4); },
      onRest: () => { el.style.scale = ''; },
    });
    s.to(1);
  };

  /* Rigid pieces that fall under gravity, spin, and fade. */
  A.fall = (el, o = {}) => {
    if (!el || A.reduced) { if (el) el.style.opacity = 0; return; }
    let x = 0, y = 0, r = 0, life = 0;
    let vx = o.vx ?? 0, vy = o.vy ?? -260, vr = o.vr ?? 0;
    const g = o.g ?? 2600;
    A.loop((dt) => {
      life += dt;
      vy += g * dt; x += vx * dt; y += vy * dt; r += vr * dt;
      el.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg)`;
      el.style.opacity = Math.max(0, 1 - Math.max(0, life - 0.35) * 2.2);
      if (life > 1.2) { el.style.opacity = 0; return false; }
    });
  };

  /* ---------- storage (never throws) ---------- */
  A.store = {
    get(key, fallback) {
      try { const v = localStorage.getItem('alibi:' + key); return v == null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('alibi:' + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
  };
  A.progress = {
    all() { return A.store.get('progress', {}); },
    get(id) { return this.all()[id] || {}; },
    patch(id, data) {
      const all = this.all();
      all[id] = Object.assign({}, all[id], data);
      A.store.set('progress', all);
    },
    reset() { A.store.set('progress', {}); },
  };

  /* ---------- sound: synthesised, no files ---------- */
  let ctx = null, master = null, noiseBuf = null;
  A.muted = A.store.get('muted', false);
  function audio() {
    if (A.muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function env(g, t, a, peak, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
  }
  function tone(freq, { type = 'sine', peak = 0.2, a = 0.004, decay = 0.12, glideTo = null, when = 0 } = {}) {
    const c = audio(); if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + a + decay);
    env(g, t, a, peak, decay);
    o.connect(g).connect(master); o.start(t); o.stop(t + a + decay + 0.05);
  }
  function noise({ hp = 800, lp = 12000, peak = 0.3, decay = 0.2, when = 0 } = {}) {
    const c = audio(); if (!c) return;
    const t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = noiseBuf;
    const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
    const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp;
    const g = c.createGain(); env(g, t, 0.002, peak, decay);
    s.connect(h).connect(l).connect(g).connect(master);
    s.start(t, Math.random() * 0.3); s.stop(t + decay + 0.05);
  }
  let lastTick = 0;
  A.sound = {
    tick(pitch = 1) {
      const now = performance.now(); if (now - lastTick < 28) return; lastTick = now;
      tone(1650 * pitch * (0.97 + Math.random() * 0.06), { type: 'triangle', peak: 0.06, decay: 0.025 });
      A.buzz(4);
    },
    tap() { tone(520, { type: 'triangle', peak: 0.12, decay: 0.07, glideTo: 380 }); },
    miss() { tone(160, { type: 'sine', peak: 0.25, decay: 0.16, glideTo: 90 }); noise({ hp: 200, lp: 900, peak: 0.08, decay: 0.08 }); A.buzz([12, 40, 12]); },
    found() {
      noise({ hp: 2200, peak: 0.16, decay: 0.09 });
      tone(880, { type: 'triangle', peak: 0.12, decay: 0.25, when: 0.03 });
      tone(1320, { type: 'sine', peak: 0.07, decay: 0.35, when: 0.08 });
      A.buzz(18);
    },
    crack() {
      noise({ hp: 1400, peak: 0.42, decay: 0.32 });
      noise({ hp: 3000, peak: 0.2, decay: 0.06, when: 0.05 });
      noise({ hp: 2500, peak: 0.16, decay: 0.05, when: 0.11 });
      tone(110, { peak: 0.3, decay: 0.3, glideTo: 50 });
      A.buzz([30, 30, 50]);
    },
    thud() { tone(95, { peak: 0.45, decay: 0.22, glideTo: 42 }); noise({ hp: 100, lp: 700, peak: 0.25, decay: 0.12 }); A.buzz(25); },
    chime() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, { peak: 0.08, decay: 0.6, when: i * 0.07 }));
    },
    unlock() { audio(); },
  };
  A.buzz = (p) => { try { if (!A.muted && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* no haptics */ } };
  A.setMuted = (m) => { A.muted = m; A.store.set('muted', m); };

  /* ---------- helpers ---------- */
  A.$ = (sel, root = document) => root.querySelector(sel);
  A.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  A.el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  A.esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  A.css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* A hand-drawn loop: two slightly different passes, like a pen circling a line. */
  A.scribbleEllipse = (w, h) => {
    const cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2;
    const pts = [];
    const turns = 1.12, n = 64;
    const start = -2.6 + Math.random() * 0.3;
    for (let i = 0; i <= n; i++) {
      const p = i / n, a = start + p * Math.PI * 2 * turns;
      const wob = 1 + Math.sin(p * 9 + start) * 0.025 + (p - 0.5) * 0.05;
      pts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob * (1 + p * 0.06)]);
    }
    return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  };

  /* ---------- theme ---------- */
  A.theme = () => document.documentElement.dataset.theme || 'light';
  A.setTheme = (t) => {
    document.documentElement.dataset.theme = t;
    A.store.set('theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'dark' ? '#13110E' : '#F1ECE2';
    window.dispatchEvent(new CustomEvent('alibi-theme'));
  };
  A.wireThemeToggle = () => {
    const b = A.$('[data-theme-toggle]');
    if (!b) return;
    const paint = () => { const d = A.theme() === 'dark'; b.setAttribute('aria-pressed', String(d)); b.setAttribute('aria-label', d ? 'Switch to light paper' : 'Switch to dark paper'); };
    paint();
    b.addEventListener('click', () => {
      const next = A.theme() === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.add('theme-anim');
      A.setTheme(next); paint(); A.sound.tap();
      setTimeout(() => document.documentElement.classList.remove('theme-anim'), 500);
    });
  };

  /* ---------- toast + share ---------- */
  A.toast = (msg, ms = 3000) => {
    const t = A.el('div', 'toast'); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); A.pop(t, 0.85);
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = 0; setTimeout(() => t.remove(), 450); }, ms);
  };
  A.share = async ({ title, text, url }) => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, text, url }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return false; }
    try { await navigator.clipboard.writeText(url); return true; } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = 0;
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  };

  /* ---------- offline install (only over http/https) ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]nosw\b/.test(location.search)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* optional */ }); });
  }

  /* Shared header controls: sound toggle. */
  A.wireSoundToggle = () => {
    A.wireThemeToggle();
    const b = A.$('[data-sound]');
    if (!b) return;
    const paint = () => {
      b.setAttribute('aria-pressed', String(!A.muted));
      b.setAttribute('aria-label', A.muted ? 'Sound off' : 'Sound on');
      b.classList.toggle('off', A.muted);
    };
    paint();
    b.addEventListener('click', () => { A.setMuted(!A.muted); paint(); if (!A.muted) A.sound.tap(); });
    const unlock = () => { A.sound.unlock(); window.removeEventListener('pointerdown', unlock); };
    window.addEventListener('pointerdown', unlock);
  };
})();
