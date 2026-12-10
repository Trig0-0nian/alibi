/* One case: Find the line that lied, Break the method, Explain the luck. */
(function () {
  const A = (window.A = window.A || {});
  const HOLDS = ['This line holds.', 'Nothing wrong here.', 'True as written.', 'That one’s fine.', 'Look again.'];

  A.mountCase = function (root, kase, opts = {}) {
    const live = opts.mode === 'live';
    const prog = live ? {} : A.progress.get(kase.id);
    const inp = kase.input;
    const state = { stage: 'find', misses: 0, probes: new Set(), broken: prog.broken != null ? prog.broken : null, explained: !!prog.explained };

    const sfx = (n, ...a) => { if (!state.quiet) A.sound[n](...a); };
    const lieIndex = kase.work.findIndex((s) => typeof s === 'object' && s.lie);
    root.innerHTML = `
      <article class="case" data-stage="find">
        <header class="case-top">
          ${live ? '<span class="live-tag"><i></i>Live</span>' : '<a class="back" href="#/" aria-label="Back to all cases"><span aria-hidden="true">←</span> Cases</a>'}
          <div class="case-id"><span class="no">${kase.forged ? 'Forged' : 'No. ' + kase.no}</span><span class="subj">${kase.subject}</span></div>
          <ol class="stages" aria-label="Progress">
            <li data-s="find"><span>Find</span></li>
            <li data-s="break"><span>Break</span></li>
            <li data-s="explain"><span>Explain</span></li>
          </ol>
        </header>
        <div class="case-grid">
          <section class="sheet" aria-label="The worked solution">
            <h2 class="case-title">${kase.title}</h2>
            <p class="problem"></p>
            <ol class="work"></ol>
            <div class="answer-row">
              <span class="ans-label">Answer</span>
              <span class="ans"></span>
              <div class="stamp-slot">
                <div class="stamp ok" aria-label="Marked correct">
                  <span class="half l"><b>Correct</b></span><span class="half r"><b>Correct</b></span>
                </div>
              </div>
            </div>
            <p class="scrawl" aria-live="polite"></p>
          </section>
          <section class="bench">
            <div class="panel p-find">
              <p class="lede">The answer checks out.<br><em>One line of the working doesn’t.</em></p>
              <p class="sub">Tap the line that lied.</p>
              <div class="found-box" hidden>
                <p class="lede small">Found it. Now prove it.</p>
                <button class="btn primary go-break">Break it <span aria-hidden="true">→</span></button>
              </div>
            </div>
            <div class="panel p-break" hidden>
              <p class="lede">Change the <em>${inp.label}</em>.<br>Make their method give a wrong answer.</p>
              <div class="plot-wrap"><canvas aria-label="Drag to change the ${A.esc(inp.label)}"></canvas><span class="drag-cue" aria-hidden="true">drag or throw</span></div>
              <div class="readout">
                <div class="ro method"><span class="lbl">Their method</span><span class="val"></span></div>
                <div class="ro truth"><span class="lbl">Actually</span><span class="val"></span></div>
                <div class="gap"><span class="bar"></span></div>
              </div>
              <div class="controls">
                <button class="round minus" aria-label="Decrease">−</button>
                <label class="num"><span>${A.esc(inp.sym)} =</span><input type="number" inputmode="decimal" min="${inp.min}" max="${inp.max}" step="${inp.step}"><em>${A.esc(inp.unit)}</em></label>
                <button class="round plus" aria-label="Increase">+</button>
              </div>
              <p class="status" aria-live="polite"></p>
              <button class="btn primary go-explain" hidden>Explain it <span aria-hidden="true">→</span></button>
            </div>
            <div class="panel p-explain" hidden>
              <p class="lede">${A.esc(kase.whyQ)}</p>
              <div class="opts"></div>
              <div class="closed" hidden></div>
            </div>
          </section>
        </div>
      </article>`;

    const $ = (s) => root.querySelector(s);
    const el = { case: $('.case'), sheet: $('.sheet'), problem: $('.problem'), work: $('.work'), ans: $('.ans'), stampSlot: $('.stamp-slot'), scrawl: $('.scrawl') };

    /* ----- sheet ----- */
    const steps = kase.work.map((s, i) => {
      const li = A.el('li', 'step');
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.innerHTML = `<span class="n">${i + 1}</span><span class="t"></span>`;
      el.work.appendChild(li);
      return li;
    });
    function renderSheet(x) {
      el.problem.innerHTML = kase.problem(x);
      kase.work.forEach((s, i) => { steps[i].querySelector('.t').innerHTML = A.stepText(s, x); });
      el.ans.innerHTML = kase.answer(x);
    }
    renderSheet(inp.orig);

    // entrance: stagger the lines in like they're being written
    steps.forEach((li, i) => {
      li.style.opacity = 0;
      const s = new A.Spring(24, { k: 210, c: 21, eps: 0.05, onUpdate: (v) => { li.style.transform = `translateY(${v}px)`; li.style.opacity = Math.max(0, 1 - v / 24); } });
      setTimeout(() => s.to(0), 140 + i * 90);
    });
    const stampEl = $('.stamp');
    stampEl.style.opacity = 0;
    setTimeout(() => slam(stampEl, -9), 140 + steps.length * 90 + 120);

    function slam(node, rot) {
      node.style.opacity = 1;
      if (A.reduced) { node.style.transform = `rotate(${rot}deg)`; return; }
      const s = new A.Spring(2.4, {
        k: 520, c: 26, eps: 0.001,
        onUpdate: (v) => { node.style.transform = `rotate(${rot + (v - 1) * 12}deg) scale(${v})`; node.style.opacity = Math.min(1, 2.6 - v); },
      });
      s.to(1);
      setTimeout(() => { sfx('thud'); A.shake(el.sheet, 260); }, 110);
    }

    /* ----- stage: find ----- */
    function wrongTap(li, i) {
      state.misses++;
      sfx('miss');
      A.shake(li, 640);
      li.classList.add('cleared');
      const b = A.el('span', 'holds', HOLDS[(state.misses - 1) % HOLDS.length]);
      li.appendChild(b);
      A.pop(b, 0.6);
      setTimeout(() => b.classList.add('gone'), 1300);
      setTimeout(() => b.remove(), 1800);
      if (state.misses === 3) {
        $('.p-find .sub').textContent = 'Look for a line that states a rule, not a number.';
        A.pop($('.p-find .sub'), 0.9);
      }
      if (opts.onEvent) opts.onEvent('miss', { i });
    }
    function found(li) {
      if (state.stage !== 'find' || li.classList.contains('lied')) return;
      li.classList.add('lied');
      const r = li.getBoundingClientRect();
      const W = Math.max(60, r.width + 18), H = Math.max(30, r.height + 10);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'loop'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none');
      svg.innerHTML = `<path d="${A.scribbleEllipse(W, H)}"/>`;
      li.appendChild(svg);
      const path = svg.querySelector('path');
      const len = path.getTotalLength();
      path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
      requestAnimationFrame(() => { path.style.transition = A.reduced ? 'none' : 'stroke-dashoffset .62s cubic-bezier(.6,.05,.3,1)'; path.style.strokeDashoffset = 0; });
      sfx('found');
      el.scrawl.textContent = kase.lieNote;
      el.scrawl.style.setProperty('--top', `${li.offsetTop + li.offsetHeight / 2}px`);
      el.scrawl.classList.add('on');
      A.pop(el.scrawl, 0.4, { k: 300, c: 14 });
      steps.forEach((s) => s.classList.add('locked'));
      $('.p-find .sub').hidden = true;
      const box = $('.found-box'); box.hidden = false; A.pop(box, 0.9);
      setTimeout(() => $('.go-break').focus({ preventScroll: true }), 50);
      if (!live) A.progress.patch(kase.id, { found: true });
      if (opts.onEvent) opts.onEvent('found', { misses: state.misses });
    }
    steps.forEach((li, i) => {
      const act = () => {
        if (state.stage !== 'find' || li.classList.contains('locked')) return;
        if (i === lieIndex) found(li); else if (!li.classList.contains('cleared')) wrongTap(li, i); else { A.shake(li, 300); sfx('tap'); }
      };
      li.addEventListener('click', act);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    });

    /* ----- stage switching ----- */
    function setStage(s) {
      state.stage = s;
      el.case.dataset.stage = s;
      ['find', 'break', 'explain'].forEach((k) => {
        const p = $('.p-' + k);
        const show = k === s || (k === 'break' && s === 'explain' && false);
        if (show && p.hidden) {
          p.hidden = false;
          if (!A.reduced) {
            const sp = new A.Spring(1, { k: 200, c: 22, eps: 0.002, onUpdate: (v) => { p.style.opacity = 1 - v; p.style.transform = `translateY(${v * 26}px)`; } });
            sp.to(0);
          }
        } else if (!show) p.hidden = true;
      });
      const order = ['find', 'break', 'explain'];
      root.querySelectorAll('.stages li').forEach((li) => {
        const k = order.indexOf(li.dataset.s), cur = order.indexOf(s);
        li.classList.toggle('done', k < cur); li.classList.toggle('now', k === cur);
      });
      if (window.innerWidth < 900) {
        const target = s === 'find' ? el.sheet : $('.p-' + s);
        target.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' });
      }
    }

    /* ----- stage: break ----- */
    let plot = null;
    const numIn = $('.num input');
    numIn.value = inp.orig;
    const roM = $('.ro.method .val'), roT = $('.ro.truth .val'), gapBar = $('.gap .bar'), status = $('.status');
    const gapSpring = new A.Spring(0, { k: 260, c: 24, eps: 0.001, onUpdate: (v) => { gapBar.style.width = (Math.max(0, v) * 100).toFixed(2) + '%'; } });

    function update(x) {
      renderSheet(x);
      roM.textContent = kase.showMethod(x);
      roT.textContent = kase.showTruth(x);
      if (document.activeElement !== numIn) numIn.value = x;
      gapSpring.to(A.gapRatio(kase, x));
      const broken = A.isBroken(kase, x);
      el.case.classList.toggle('is-broken-now', broken);
      if (x !== inp.orig) state.probes.add(x);
      if (Math.abs(x - inp.orig) < 1e-9) status.innerHTML = 'This is the original question. They agree.';
      else if (broken) {
        status.innerHTML = `<b>Broken.</b> At ${A.esc(kase.xText(x))} their method says <span class="m">${A.esc(kase.showMethod(x))}</span>. The real answer is <span class="t">${A.esc(kase.showTruth(x))}</span>.`;
        if (!state._celebrated) firstBreak(x);
      } else if (state.probes.size > 0) status.innerHTML = 'Still agrees here. Lucky again.';
      if (!broken && state.broken == null && state.probes.size >= 16 && !state._hinted) {
        state._hinted = true;
        const h = A.el('p', 'hint', A.esc(kase.hint)); status.after(h); A.pop(h, 0.85);
      }
    }
    function firstBreak(x) {
      state._celebrated = true;
      state.broken = x;
      if (!live) A.progress.patch(kase.id, { broken: x });
      breakStamp();
      plot.broken = true;
      plot.revealAll(x);
      const btn = $('.go-explain'); btn.hidden = false; A.pop(btn, 0.85);
      const hint = root.querySelector('.hint'); if (hint) hint.remove();
      if (opts.onEvent) opts.onEvent('broken', { x });
    }
    function breakStamp() {
      const ok = root.querySelector('.stamp.ok');
      if (!ok || ok.dataset.broken) return;
      ok.dataset.broken = '1';
      sfx('crack');
      A.shake(el.sheet, 900);
      const [l, r] = ok.querySelectorAll('.half');
      ok.classList.add('split');
      A.fall(l, { vx: -170, vy: -420, vr: -50 });
      A.fall(r, { vx: 210, vy: -360, vr: 64 });
      setTimeout(() => {
        const lucky = A.el('div', 'stamp lucky', '<b>Lucky</b>');
        lucky.setAttribute('aria-label', 'Right by luck');
        el.stampSlot.appendChild(lucky);
        slam(lucky, 7);
        setTimeout(() => sfx('chime'), 260);
      }, 380);
    }
    function startBreak() {
      setStage('break');
      if (!plot) {
        plot = new A.Plot($('.plot-wrap canvas'), kase, { interactive: true, onChange: (x) => { sfx('tick', 0.8 + A.gapRatio(kase, x) * 0.7); update(x); hideCue(); } });
        update(inp.orig);
        status.innerHTML = 'This is the original question. They agree.';
      }
      setTimeout(() => $('.plot-wrap canvas').focus({ preventScroll: true }), 120);
    }
    const hideCue = () => { const c = root.querySelector('.drag-cue'); if (c) { c.classList.add('gone'); setTimeout(() => c.remove(), 500); } };
    $('.go-break').addEventListener('click', startBreak);
    $('.minus').addEventListener('click', () => { plot.nudge(-inp.step); });
    $('.plus').addEventListener('click', () => { plot.nudge(inp.step); });
    numIn.addEventListener('change', () => {
      const v = parseFloat(numIn.value);
      if (isNaN(v)) { numIn.value = plot.value; return; }
      plot.set(v);
    });
    numIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') numIn.blur(); });

    /* ----- stage: explain ----- */
    const optsBox = $('.opts'), closed = $('.closed');
    function startExplain() {
      setStage('explain');
      if (live) return renderLiveExplain();
      if (optsBox.childElementCount) return;
      if (kase.reflect) return renderReflect();
      const shuffled = kase.why.map((w, i) => ({ w, k: Math.sin((i + 1) * 91.7 + kase.no * 13) })).sort((a, b) => a.k - b.k).map((o) => o.w);
      shuffled.forEach((w, i) => {
        const b = A.el('button', 'opt');
        b.innerHTML = `<span class="key">${'ABC'[i]}</span><span class="txt">${A.esc(w.t)}</span><span class="reply"></span>`;
        b.addEventListener('click', () => choose(b, w));
        optsBox.appendChild(b);
        b.style.opacity = 0;
        const s = new A.Spring(30, { k: 220, c: 22, eps: 0.05, onUpdate: (v) => { b.style.transform = `translateY(${v}px)`; b.style.opacity = 1 - v / 30; } });
        setTimeout(() => s.to(0), 80 + i * 80);
      });
    }
    function choose(b, w) {
      if (b.disabled) return;
      b.querySelector('.reply').textContent = w.r;
      if (w.ok) {
        b.classList.add('right'); sfx('chime'); A.pop(b, 0.96);
        optsBox.querySelectorAll('.opt').forEach((o) => { o.disabled = true; if (o !== b && !o.classList.contains('wrong')) o.classList.add('faded'); });
        state.explained = true;
        A.progress.patch(kase.id, { explained: true });
        showClosed();
      } else {
        b.classList.add('wrong'); b.disabled = true; sfx('miss'); A.shake(b, 500);
      }
    }
    function luckyMap() {
      const i = kase.input, cells = [];
      let ok = 0;
      for (let k = 0; i.min + k * i.step <= i.max + 1e-9 && k < 600; k++) {
        const x = Math.round((i.min + k * i.step) * 1000) / 1000;
        const good = !A.isBroken(kase, x);
        if (good) ok++;
        cells.push(`<i class="${good ? 'g' : ''}${Math.abs(x - i.orig) < 1e-9 ? ' o' : ''}"></i>`);
      }
      const n = cells.length;
      const line = ok === 1 ? `Their method is right at exactly one of ${n} inputs: the one in the question.` : `Their method is right at ${ok} of ${n} inputs. Everywhere else it fails.`;
      return `<figure class="lucky-map"><div class="lm-strip" role="img" aria-label="${A.esc(line)}">${cells.join('')}</div><figcaption>${A.esc(line)} <span class="lm-key"><b class="g"></b>agrees <b class="r"></b>fails</span></figcaption></figure>`;
    }
    function showClosed() {
      const all = A.progress.all();
      const next = A.CASES.find((c, i) => i > A.CASES.indexOf(kase) && !(all[c.id] && all[c.id].explained)) || A.CASES.find((c) => !(all[c.id] && all[c.id].explained) && c !== kase);
      const done = A.CASES.filter((c) => all[c.id] && all[c.id].explained).length;
      closed.innerHTML = `
        <p class="close-line">${A.esc(kase.close)}</p>
        ${luckyMap()}
        <div class="filed">
          <span class="filed-k">Filed in your casebook</span>
          <span class="filed-v">Broken at ${A.esc(kase.xText(state.broken))}</span>
        </div>
        <div class="close-actions">
          ${!next ? (kase.forged ? '<a class="btn primary" href="#/forge">Forge another <span aria-hidden="true">→</span></a>' : '<a class="btn primary" href="#/forge">Every case closed. Now forge your own <span aria-hidden="true">→</span></a>') : `<a class="btn primary" href="#/case/${next.id}">Next: ${A.esc(next.title)} <span aria-hidden="true">→</span></a>`}
          <button class="btn ghost share-case" type="button">Challenge a friend</button>
          <a class="btn ghost" href="#/">All cases</a>
        </div>`;
      closed.hidden = false;
      A.pop(closed, 0.92);
      const sh = closed.querySelector('.share-case');
      sh.addEventListener('click', async () => {
        const url = A.shareUrl(kase.forged ? '#/play/' + A.encodeSpec(kase.spec) : '#/case/' + kase.id);
        const r = await A.share({ title: 'Alibi: ' + kase.title.replace(/&amp;/g, '&'), text: 'The answer is right. Can you find what isn’t?', url });
        sh.textContent = r === 'shared' ? 'Shared' : r ? 'Link copied' : 'Copy failed';
        setTimeout(() => (sh.textContent = 'Challenge a friend'), 1800);
      });
      if (opts.onEvent) opts.onEvent('explained', {});
    }
    function renderReflect() {
      optsBox.innerHTML = `
        <label class="why-input"><span class="sr">Your reason</span>
          <textarea maxlength="200" rows="3" placeholder="Your reason first, in one line"></textarea>
        </label>
        <div class="why-row"><span class="count">Then compare with the author’s</span><button class="btn primary send-why">Compare <span aria-hidden="true">→</span></button></div>`;
      const ta = optsBox.querySelector('textarea'), go = optsBox.querySelector('.send-why');
      go.addEventListener('click', () => {
        const text = ta.value.trim();
        if (text.length < 3) { A.shake(ta, 420); ta.focus(); return; }
        optsBox.innerHTML = `<div class="compare"><div><span class="filed-k">You wrote</span><p class="hand-note"></p></div><div><span class="filed-k">The author wrote</span><p class="print-note"></p></div></div>`;
        optsBox.querySelector('.hand-note').textContent = text;
        optsBox.querySelector('.print-note').textContent = kase.reflect;
        sfx('chime'); A.pop(optsBox, 0.95);
        state.explained = true;
        A.progress.patch(kase.id, { explained: true, note: text.slice(0, 200) });
        showClosed();
      });
      setTimeout(() => ta.focus({ preventScroll: true }), 200);
    }
    function renderLiveExplain() {
      if (optsBox.childElementCount) return;
      optsBox.innerHTML = `
        <label class="why-input"><span class="sr">Your reason</span>
          <textarea maxlength="160" rows="3" placeholder="In one line, in your own words"></textarea>
        </label>
        <div class="why-row"><span class="count">0 / 160</span><button class="btn primary send-why">Send to the board <span aria-hidden="true">→</span></button></div>`;
      const ta = optsBox.querySelector('textarea'), cnt = optsBox.querySelector('.count'), send = optsBox.querySelector('.send-why');
      ta.addEventListener('input', () => { cnt.textContent = `${ta.value.length} / 160`; });
      send.addEventListener('click', async () => {
        const text = ta.value.trim();
        if (text.length < 3) { A.shake(ta, 420); ta.focus(); return; }
        send.disabled = true; send.textContent = 'Sending…';
        const ok = opts.onWhy ? await opts.onWhy(text, state.broken) : true;
        if (ok === false) { send.disabled = false; send.innerHTML = 'Try again <span aria-hidden="true">→</span>'; return; }
        sfx('chime');
        optsBox.innerHTML = `<p class="sent">Sent. Watch the board.</p><p class="close-line">${A.esc(kase.close)}</p>`;
        A.pop(optsBox, 0.94);
      });
      setTimeout(() => ta.focus({ preventScroll: true }), 200);
    }
    $('.go-explain').addEventListener('click', () => {
      // file the counterexample the learner settled on, if it still breaks the method
      if (plot && A.isBroken(kase, plot.value)) { state.broken = plot.value; if (!live) A.progress.patch(kase.id, { broken: plot.value }); }
      startExplain();
    });

    /* ----- resume a case already in progress ----- */
    if (!live && prog.found) {
      setTimeout(() => {
        state.quiet = true;
        setTimeout(() => { state.quiet = false; }, 1400);
        found(steps[lieIndex]);
        if (prog.broken != null) {
          startBreak();
          state._celebrated = true;
          plot.set(prog.broken);
          setTimeout(() => {
            const ok = root.querySelector('.stamp.ok');
            if (ok) { ok.remove(); const lucky = A.el('div', 'stamp lucky', '<b>Lucky</b>'); el.stampSlot.appendChild(lucky); slam(lucky, 7); }
            plot.revealAll(prog.broken);
            $('.go-explain').hidden = false;
            if (prog.explained && kase.reflect) { setStage('explain'); optsBox.innerHTML = `<div class="compare"><div><span class="filed-k">You wrote</span><p class="hand-note"></p></div><div><span class="filed-k">The author wrote</span><p class="print-note"></p></div></div>`; optsBox.querySelector('.hand-note').textContent = prog.note || ''; optsBox.querySelector('.print-note').textContent = kase.reflect; showClosed(); }
            else if (prog.explained) { startExplain(); const right = kase.why.find((w) => w.ok); const btn = Array.from(optsBox.querySelectorAll('.opt')).find((b) => b.querySelector('.txt').textContent === right.t); if (btn) { btn.classList.add('right'); btn.querySelector('.reply').textContent = right.r; optsBox.querySelectorAll('.opt').forEach((o) => { o.disabled = true; if (o !== btn) o.classList.add('faded'); }); } showClosed(); }
          }, 600);
        }
      }, 140 + steps.length * 90 + 500);
    }

    return {
      destroy() { if (plot) plot.destroy(); root.innerHTML = ''; },
      kase,
    };
  };
})();
