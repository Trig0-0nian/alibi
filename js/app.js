/* Home page: hero, casebook, and the case layer. */
(function () {
  const A = window.A;
  const layer = A.$('#case-layer');
  const layerInner = A.$('#case-layer .case-host');
  let current = null, layerSpring = null, lastFocus = null;

  /* ---------- casebook ---------- */
  function renderBook() {
    const grid = A.$('#book');
    const all = A.progress.all();
    grid.innerHTML = '';
    let closedCount = 0;
    A.CASES.forEach((c) => {
      const p = all[c.id] || {};
      if (p.explained) closedCount++;
      const state = p.explained ? 'closed' : p.found ? 'open' : 'new';
      const a = A.el('a', `card is-${state}`);
      a.href = `#/case/${c.id}`;
      a.setAttribute('aria-label', `Case ${c.no}, ${c.title}, ${c.subject}`);
      a.innerHTML = `
        <div class="card-in">
          <div class="card-top"><span class="no">No. ${c.no}</span><span class="subj">${c.subject}</span></div>
          <h3>${c.title}</h3>
          <p class="hand">${c.problem(c.input.orig).replace(/<span class="var">|<\/span>/g, '')}</p>
          <div class="card-foot">
            <span class="ans">${c.answer(c.input.orig)} <i class="tick" aria-hidden="true">✓</i></span>
            <span class="st">${state === 'closed' ? 'Broken at ' + A.esc(c.xText(p.broken)) : state === 'open' ? 'In progress' : 'Unopened'}</span>
          </div>
          ${state === 'closed' ? '<span class="mini-stamp">Lucky</span>' : ''}
        </div>`;
      tilt(a);
      grid.appendChild(a);
    });
    renderMine(all);
    const meta = A.$('#book-meta');
    if (meta) meta.textContent = closedCount ? `${closedCount} of ${A.CASES.length} closed` : `${A.CASES.length} cases`;
    const reset = A.$('#reset');
    if (reset) reset.hidden = !Object.keys(all).length;
    const start = A.$('#start');
    if (start) {
      const nextOpen = A.CASES.find((c) => !(all[c.id] && all[c.id].explained)) || A.CASES[0];
      start.href = `#/case/${nextOpen.id}`;
      start.querySelector('span').textContent = closedCount === 0 ? `Open case No. ${nextOpen.no}` : closedCount >= A.CASES.length ? 'Start again from No. 01' : `Continue with No. ${nextOpen.no}`;
    }
  }

  function renderMine(all) {
    const grid = A.$('#mine');
    if (!grid) return;
    grid.innerHTML = '';
    const forge = A.el('a', 'card forge-card');
    forge.href = '#/forge';
    forge.innerHTML = `<div class="card-in"><div class="card-top"><span class="no">New</span><span class="subj">Forge</span></div><h3>Forge a case</h3><p class="hand">Two formulas, one lucky question. Then send it to someone.</p><div class="card-foot"><span class="plus" aria-hidden="true">+</span><span class="st">Build your own</span></div></div>`;
    tilt(forge);
    grid.appendChild(forge);
    A.forged.cases().forEach((c) => {
      const p = all[c.id] || {};
      const state = p.explained ? 'closed' : p.found ? 'open' : 'new';
      const a = A.el('a', `card is-${state} is-forged`);
      a.href = `#/case/${c.id}`;
      a.innerHTML = `
        <div class="card-in">
          <div class="card-top"><span class="no">Forged</span><span class="subj">${c.subject}</span></div>
          <h3>${c.title}</h3>
          <p class="hand">${c.problem(c.input.orig).replace(/<span class="var">|<\/span>/g, '')}</p>
          <div class="card-foot">
            <span class="ans">${c.answer(c.input.orig)} <i class="tick" aria-hidden="true">✓</i></span>
            <span class="st">${state === 'closed' ? 'Broken at ' + A.esc(c.xText(p.broken)) : state === 'open' ? 'In progress' : 'Unopened'}</span>
          </div>
          ${state === 'closed' ? '<span class="mini-stamp">Lucky</span>' : ''}
          <button class="card-x" type="button" aria-label="Remove this case">×</button>
        </div>`;
      a.querySelector('.card-x').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const b = e.currentTarget;
        if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Remove?'; b.classList.add('armed'); setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '×'; b.classList.remove('armed'); } }, 2600); return; }
        A.forged.remove(c.id); A.sound.thud(); renderBook();
      });
      tilt(a);
      grid.appendChild(a);
    });
  }

  /* Cards lean toward the pointer on springs, and settle when it leaves. */
  function tilt(card) {
    if (A.reduced || !matchMedia('(hover: hover)').matches) return;
    const rx = new A.Spring(0, { k: 160, c: 16, eps: 0.01 }), ry = new A.Spring(0, { k: 160, c: 16, eps: 0.01 }), lift = new A.Spring(0, { k: 200, c: 20, eps: 0.01 });
    const apply = () => { card.firstElementChild.style.transform = `perspective(900px) rotateX(${rx.x}deg) rotateY(${ry.x}deg) translateY(${-lift.x}px)`; };
    rx.onUpdate = ry.onUpdate = lift.onUpdate = apply;
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      ry.to(px * 9); rx.to(-py * 9); lift.to(6);
    });
    card.addEventListener('pointerleave', () => { rx.to(0); ry.to(0); lift.to(0); });
    card.addEventListener('pointerdown', () => { lift.to(1); A.sound.tap(); });
  }

  /* ---------- hero: two lines that agree at exactly one point ---------- */
  function hero() {
    const cv = A.$('#hero-canvas');
    if (!cv) return;
    const g = cv.getContext('2d');
    let w = 0, h = 0, t = 0, visible = true;
    const cx = new A.Spring(0.62, { k: 26, c: 9, eps: 0.0005 }), cy = new A.Spring(0.56, { k: 26, c: 9, eps: 0.0005 });
    const size = () => {
      const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = r.height; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    };
    size();
    new ResizeObserver(size).observe(cv);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
    const heroEl = A.$('.hero');
    heroEl.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      cx.to(Math.max(0.15, Math.min(0.92, (e.clientX - r.left) / r.width)));
      cy.to(Math.max(0.2, Math.min(0.85, (e.clientY - r.top) / r.height)));
    });
    heroEl.addEventListener('pointerleave', () => { cx.to(0.62); cy.to(0.56); });
    let ink, pen, red, rule;
    const readColors = () => { ink = A.css('--ink'); pen = A.css('--pen'); red = A.css('--red'); rule = A.css('--rule-solid'); };
    readColors();
    window.addEventListener('alibi-theme', readColors);
    A.loop((dt) => {
      if (!visible || document.hidden || document.body.classList.contains('case-open')) return true;
      t += A.reduced ? 0 : dt;
      g.clearRect(0, 0, w, h);
      const X = cx.x * w, Y = cy.x * h;
      // faint grid
      g.strokeStyle = rule; g.lineWidth = 1; g.globalAlpha = 0.6;
      for (let x = (X % 48); x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = (Y % 48); y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.globalAlpha = 1;
      const s1 = -0.32 + Math.sin(t * 0.35) * 0.12;
      const k = 0.0016 + Math.sin(t * 0.27 + 1) * 0.0005;
      const s2 = 0.45 + Math.cos(t * 0.31) * 0.2;
      // the true rule: a gentle curve through the point
      g.lineCap = 'round';
      g.strokeStyle = ink; g.lineWidth = 2.6; g.beginPath();
      for (let x = -10; x <= w + 10; x += 6) { const d = x - X; const y = Y + d * s1 - d * d * k * (d > 0 ? 1 : 0.6); x === -10 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
      // the shortcut: a straight line through the same point
      g.strokeStyle = pen; g.lineWidth = 2.6; g.setLineDash([10, 8]); g.lineDashOffset = -t * 18; g.beginPath();
      g.moveTo(-10, Y + (-10 - X) * s2); g.lineTo(w + 10, Y + (w + 10 - X) * s2); g.stroke(); g.setLineDash([]);
      // a few cracks where they disagree
      g.strokeStyle = red; g.lineWidth = 1.8; g.globalAlpha = 0.85;
      [-0.34, -0.2, 0.22, 0.38].forEach((f, i) => {
        const x = X + f * w; if (x < 0 || x > w) return;
        const d = x - X; const ya = Y + d * s1 - d * d * k * (d > 0 ? 1 : 0.6), yb = Y + d * s2;
        const grow = (Math.sin(t * 0.9 + i * 1.7) + 1) / 2;
        g.beginPath(); g.moveTo(x, ya);
        for (let j = 1; j <= 6; j++) { const p = j / 6; g.lineTo(x + (j < 6 ? Math.sin(j * 7.1 + i) * 3 : 0), ya + (yb - ya) * p * grow); }
        g.stroke();
      });
      g.globalAlpha = 1;
      // the point where they agree
      const r = 11 + Math.sin(t * 2.2) * 2;
      g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 0.25; g.beginPath(); g.arc(X, Y, r + 10 + Math.sin(t * 2.2) * 4, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = ink; g.beginPath(); g.arc(X, Y, 3.5, 0, Math.PI * 2); g.fill();
      return true;
    });
  }

  /* ---------- the case layer ---------- */
  function openCase(id) {
    const kase = A.caseById(id);
    if (!kase) { A.toast('That case isn’t in this casebook.'); location.hash = '#/'; return; }
    openLayer(() => A.mountCase(layerInner, kase), `${kase.title.replace(/&amp;/g, '&')} · Alibi`);
  }
  function openForge() { openLayer(() => A.mountForge(layerInner), 'Forge · Alibi'); }
  function openShared(code) {
    try {
      const k = A.forged.save(A.decodeSpec(code));
      location.replace('#/case/' + k.id);
    } catch (e) { A.toast('That share link is broken or incomplete.'); location.replace('#/'); }
  }
  function openLayer(mount, title) {
    const switching = layer.classList.contains('on') && current;
    if (current) current.destroy();
    if (!switching) lastFocus = document.activeElement;
    layer.hidden = false;
    layer.classList.add('on');
    document.body.classList.add('case-open');
    layer.scrollTop = 0;
    current = mount();
    if (switching && !A.reduced) {
      const s = new A.Spring(1, { k: 210, c: 24, eps: 0.002, onUpdate: (v) => { layerInner.style.opacity = 1 - v; layerInner.style.transform = v > 0.002 ? `translateX(${v * 60}px)` : ''; } });
      s.to(0);
    }
    document.title = title;
    slideLayer(0);
    setTimeout(() => { const b = layer.querySelector('.back'); if (b) b.focus({ preventScroll: true }); }, 60);
  }
  function closeCase() {
    if (!layer.classList.contains('on')) return;
    document.title = 'Alibi · The answer is right';
    slideLayer(1, () => {
      if (current) { current.destroy(); current = null; }
      layer.classList.remove('on'); layer.hidden = true;
      document.body.classList.remove('case-open');
      renderBook();
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    });
  }
  function slideLayer(to, done) {
    if (!layerSpring) {
      layerSpring = new A.Spring(1, { k: 190, c: 25, eps: 0.0008, onUpdate: (v) => { layer.style.transform = `translate3d(${(v * 100).toFixed(3)}%,0,0)`; } });
    }
    layerSpring.onRest = done || null;
    layerSpring.to(to);
  }

  function route() {
    const h = location.hash;
    let m;
    if ((m = h.match(/^#\/case\/([\w-]+)/))) openCase(m[1]);
    else if ((m = h.match(/^#\/play\/([\w-]+)/))) openShared(m[1]);
    else if (/^#\/forge/.test(h)) openForge();
    else closeCase();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && layer.classList.contains('on') && !e.target.closest('input, textarea')) location.hash = '#/';
  });

  A.wireSoundToggle();
  renderBook();
  hero();
  const reset = A.$('#reset');
  if (reset) reset.addEventListener('click', () => {
    if (reset.dataset.armed) { A.progress.reset(); delete reset.dataset.armed; reset.textContent = 'Reset casebook'; renderBook(); A.sound.thud(); return; }
    reset.dataset.armed = '1'; reset.textContent = 'Tap again to clear everything';
    setTimeout(() => { delete reset.dataset.armed; reset.textContent = 'Reset casebook'; }, 3200);
  });
  window.addEventListener('hashchange', route);
  route();
  A.$('#year') && (A.$('#year').textContent = new Date().getFullYear());
})();
