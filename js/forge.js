/* Forge: build your own lucky case from two formulas, then play it or share it.
   Formulas are parsed by a small safe parser (no eval). */
(function () {
  const A = (window.A = window.A || {});
  const { trim } = A.fmt;

  /* ---------- safe expression compiler ---------- */
  const DEG = Math.PI / 180;
  const FN = {
    sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    ln: Math.log, log: Math.log10, exp: Math.exp,
    sin: (v) => Math.sin(v * DEG), cos: (v) => Math.cos(v * DEG), tan: (v) => Math.tan(v * DEG),
  };
  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, neg: 3, '^': 4 };
  const RIGHT = { '^': true, neg: true };

  function compile(src) {
    const s = String(src || '').toLowerCase().replace(/\s+/g, '')
      .replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi');
    if (!s) throw new Error('Write a formula.');
    if (s.length > 140) throw new Error('That formula is too long.');
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/[0-9.]/.test(ch)) {
        let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
        const v = Number(s.slice(i, j));
        if (!isFinite(v)) throw new Error(`“${s.slice(i, j)}” isn’t a number.`);
        toks.push({ k: 'n', v }); i = j; continue;
      }
      if (/[a-z]/.test(ch)) {
        let j = i; while (j < s.length && /[a-z]/.test(s[j])) j++;
        let w = s.slice(i, j);
        // allow "2xx" style runs of x, and words glued to x like "xsqrt"
        while (w.length) {
          if (w[0] === 'x') { toks.push({ k: 'x' }); w = w.slice(1); continue; }
          const hit = ['sqrt', 'abs', 'round', 'floor', 'ceil', 'ln', 'log', 'exp', 'sin', 'cos', 'tan', 'pi', 'e'].find((f) => w.startsWith(f));
          if (!hit) throw new Error(`I don’t know “${w}”. Use x for the input.`);
          if (hit === 'pi') toks.push({ k: 'n', v: Math.PI });
          else if (hit === 'e') toks.push({ k: 'n', v: Math.E });
          else toks.push({ k: 'f', v: hit });
          w = w.slice(hit.length);
        }
        i = j; continue;
      }
      if ('+-*/^()'.includes(ch)) { toks.push({ k: 'o', v: ch }); i++; continue; }
      throw new Error(`“${ch}” can’t be used in a formula.`);
    }
    // implicit multiplication: 2x, 3(x+1), (x)(x), x sqrt(x)
    const t2 = [];
    toks.forEach((t, idx) => {
      const p = t2[t2.length - 1];
      const pEnds = p && (p.k === 'n' || p.k === 'x' || (p.k === 'o' && p.v === ')'));
      const tStarts = t.k === 'n' || t.k === 'x' || t.k === 'f' || (t.k === 'o' && t.v === '(');
      if (pEnds && tStarts) t2.push({ k: 'o', v: '*' });
      t2.push(t);
    });
    // shunting-yard
    const out = [], st = [];
    let prev = null;
    for (const t of t2) {
      if (t.k === 'n' || t.k === 'x') out.push(t);
      else if (t.k === 'f') st.push(t);
      else if (t.v === '(') st.push(t);
      else if (t.v === ')') {
        while (st.length && !(st[st.length - 1].k === 'o' && st[st.length - 1].v === '(')) out.push(st.pop());
        if (!st.length) throw new Error('A bracket is missing.');
        st.pop();
        if (st.length && st[st.length - 1].k === 'f') out.push(st.pop());
      } else {
        const unary = !prev || (prev.k === 'o' && prev.v !== ')');
        if (unary) {
          if (t.v === '+') { prev = t; continue; }
          if (t.v === '-') { st.push({ k: 'o', v: 'neg' }); prev = t; continue; }
          throw new Error('An operator is out of place.');
        }
        const o1 = t.v;
        while (st.length) {
          const top = st[st.length - 1];
          if (top.k !== 'o' || top.v === '(') break;
          const o2 = top.v;
          if ((!RIGHT[o1] && PREC[o1] <= PREC[o2]) || (RIGHT[o1] && PREC[o1] < PREC[o2])) out.push(st.pop());
          else break;
        }
        st.push(t);
      }
      prev = t;
    }
    while (st.length) {
      const t = st.pop();
      if (t.k === 'o' && t.v === '(') throw new Error('A bracket is missing.');
      out.push(t);
    }
    // dry run to catch structural errors
    const run = (x) => {
      const s2 = [];
      for (const t of out) {
        if (t.k === 'n') s2.push(t.v);
        else if (t.k === 'x') s2.push(x);
        else if (t.k === 'f') { if (!s2.length) throw new Error('A function is missing its input.'); s2.push(FN[t.v](s2.pop())); }
        else if (t.v === 'neg') { if (!s2.length) throw new Error('Something is missing after a minus.'); s2.push(-s2.pop()); }
        else {
          if (s2.length < 2) throw new Error('Something is missing next to an operator.');
          const b = s2.pop(), a = s2.pop();
          s2.push(t.v === '+' ? a + b : t.v === '-' ? a - b : t.v === '*' ? a * b : t.v === '/' ? a / b : Math.pow(a, b));
        }
      }
      if (s2.length !== 1) throw new Error('That formula doesn’t add up. Check the operators.');
      return s2[0];
    };
    run(1);
    return run;
  }
  A.compile = compile;

  /* ---------- spec -> playable case ---------- */
  const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function normalize(spec) {
    const s = {
      v: 1,
      title: clean(spec.title, 40) || 'Untitled case',
      subject: clean(spec.subject, 20) || 'Forged',
      q: clean(spec.q, 220),
      label: clean(spec.label, 30) || 'input',
      sym: (clean(spec.sym, 6) || 'x').replace(/[^\p{L}\p{N}_]/gu, '') || 'x',
      unit: clean(spec.unit, 8),
      min: Number(spec.min), max: Number(spec.max), step: Number(spec.step),
      rule: clean(spec.rule, 140), shortcut: clean(spec.shortcut, 140),
      lie: clean(spec.lie, 120), reason: clean(spec.reason, 260),
      decoys: (Array.isArray(spec.decoys) ? spec.decoys : []).map((d) => clean(d, 200)).filter(Boolean).slice(0, 2),
      orig: spec.orig == null || spec.orig === '' ? null : Number(spec.orig),
    };
    return s;
  }
  A.agreements = function (truth, method, xs, tol = 0.005) {
    const agree = [], differ = [];
    xs.forEach((x) => {
      const t = truth(x), m = method(x);
      if (!isFinite(t) || !isFinite(m)) return;
      if (Math.abs(t - m) <= tol * Math.max(Math.abs(t), 1e-9) || Math.abs(t - m) < 1e-9) agree.push(x); else differ.push(x);
    });
    return { agree, differ };
  };
  A.rangeOf = function (min, max, step) {
    const n = Math.round((max - min) / step) + 1;
    const xs = [];
    for (let i = 0; i < n; i++) xs.push(Math.round((min + i * step) * 1e6) / 1e6);
    return xs;
  };

  A.buildForged = function (raw) {
    const s = normalize(raw);
    if (!s.q.includes('{x}')) throw new Error('Put {x} in the question where the input goes.');
    if (!isFinite(s.min) || !isFinite(s.max) || !isFinite(s.step)) throw new Error('The range needs three numbers.');
    if (s.step <= 0) throw new Error('The step has to be bigger than 0.');
    if (s.max <= s.min) throw new Error('The largest value has to be bigger than the smallest.');
    const n = Math.round((s.max - s.min) / s.step) + 1;
    if (n < 3) throw new Error('The range needs at least three values.');
    if (n > 2001) throw new Error('That range has too many steps. Use a bigger step.');
    if (!s.lie) throw new Error('Write the line that lies.');
    if (!s.reason) throw new Error('Write the real reason it worked.');
    let truth, method;
    try { truth = compile(s.rule); } catch (e) { throw new Error('Real rule: ' + e.message); }
    try { method = compile(s.shortcut); } catch (e) { throw new Error('Shortcut: ' + e.message); }
    const xs = A.rangeOf(s.min, s.max, s.step);
    const { agree, differ } = A.agreements(truth, method, xs);
    if (!agree.length) throw new Error('The two formulas never agree in this range, so there’s no lucky question.');
    if (!differ.length) throw new Error('They agree everywhere. That isn’t a shortcut, it’s the rule.');
    const orig = s.orig != null && agree.some((a) => Math.abs(a - s.orig) < 1e-9) ? s.orig : agree[0];
    s.orig = orig;
    const id = 'f-' + hash(JSON.stringify(s));
    const u = s.unit ? ' ' + A.esc(s.unit) : '';
    const fx = (x) => trim(x, 4);
    const fy = (y) => (isFinite(y) ? trim(y, Math.abs(y) >= 100 ? 1 : 3) : 'undefined');
    const plug = (formula, x) => {
      const v = x < 0 ? `(${fx(x)})` : fx(x);
      return A.esc(formula.replace(/(\d|\))\s*x\b/gi, '$1×x').replace(/\bx\b/gi, v).replace(/\*/g, '×'));
    };
    return {
      id, forged: true, spec: s,
      subject: A.esc(s.subject), title: A.esc(s.title),
      input: { sym: s.sym, label: s.label, min: s.min, max: s.max, step: s.step, orig, unit: s.unit },
      problem: (x) => A.esc(s.q).replace(/\{x\}/g, `<span class="var">${fx(x)}${u}</span>`),
      work: [
        (x) => `${A.esc(s.label)}: ${fx(x)}${u}`,
        { lie: true, t: () => A.esc(s.lie) },
        (x) => plug(s.shortcut, x),
        (x) => `= ${fy(method(x))}`,
      ],
      answer: (x) => fy(method(x)),
      truth, method,
      showTruth: (x) => fy(truth(x)),
      showMethod: (x) => fy(method(x)),
      xText: (x) => `${s.sym} = ${fx(x)}${s.unit ? ' ' + s.unit : ''}`,
      lieNote: 'Says who?',
      hint: 'Try somewhere far from the given value.',
      whyQ: `Why did it work at ${s.sym} = ${fx(orig)}?`,
      why: s.decoys.length ? [{ ok: true, t: s.reason, r: 'Yes. That’s the reason the author had in mind.' }].concat(s.decoys.map((d) => ({ t: d, r: 'Not quite. Look at where the two lines split.' }))) : null,
      reflect: !s.decoys.length ? s.reason : null,
      close: `Forged by a learner. ${agree.length > 1 ? `It’s lucky at ${agree.length} inputs in this range.` : 'It’s lucky at exactly one input in this range.'}`,
      tol: 0.005,
      no: '✦',
    };
  };

  /* ---------- sharing + storage ---------- */
  A.encodeSpec = (spec) => {
    const b = btoa(unescape(encodeURIComponent(JSON.stringify(spec))));
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  A.decodeSpec = (code) => {
    if (!code || code.length > 6000) throw new Error('That link is broken.');
    const b = code.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))));
  };
  A.forged = {
    list() { return A.store.get('forged', []).filter((s) => s && typeof s === 'object'); },
    save(spec) {
      const kase = A.buildForged(spec);
      const all = this.list().filter((s) => { try { return A.buildForged(s).id !== kase.id; } catch (e) { return false; } });
      all.unshift(kase.spec);
      A.store.set('forged', all.slice(0, 24));
      return kase;
    },
    remove(id) { A.store.set('forged', this.list().filter((s) => { try { return A.buildForged(s).id !== id; } catch (e) { return false; } })); },
    cases() { return this.list().map((s) => { try { return A.buildForged(s); } catch (e) { return null; } }).filter(Boolean); },
  };
  A.shareUrl = (hash) => {
    const u = new URL(location.href);
    u.hash = hash; u.search = '';
    return u.toString();
  };

  /* ---------- the Forge screen ---------- */
  const EXAMPLES = [
    {
      title: 'The falling stone', subject: 'Physics', label: 'time falling', sym: 't', unit: 's',
      q: 'A stone is dropped from a cliff. How far does it fall in {x}? (g = 9.8 m/s²)',
      min: 0.5, max: 6, step: 0.5, rule: '4.9 x^2', shortcut: '9.8 x',
      lie: 'Distance = gravity × time.',
      reason: 'Falling distance is ½gt², not gt. At 2 seconds, ½ × 9.8 × 4 happens to equal 9.8 × 2.',
      decoys: ['Air resistance cancels out the difference.', 'Gravity only matters for heavy objects.'],
    },
    {
      title: 'The round table', subject: 'Geometry', label: 'radius', sym: 'r', unit: 'm',
      q: 'A round table has a radius of {x}. What is the area of its top?',
      min: 0.5, max: 6, step: 0.5, rule: 'pi x^2', shortcut: '2 pi x',
      lie: 'Area of a circle = 2 × π × radius.',
      reason: '2πr is the distance around the edge. Area is πr². At r = 2 both equal 4π.',
      decoys: ['π makes every circle formula come out the same.'],
    },
  ];

  A.mountForge = function (root, opts = {}) {
    const start = Object.assign({ title: '', subject: '', label: '', sym: 'x', unit: '', q: '', min: 0, max: 10, step: 1, rule: '', shortcut: '', lie: '', reason: '', decoys: ['', ''] }, opts.spec || {});
    root.innerHTML = `
      <article class="case forge" data-stage="forge">
        <header class="case-top">
          <a class="back" href="#/"><span aria-hidden="true">←</span> Cases</a>
          <div class="case-id"><span class="no">Forge</span><span class="subj">Build a lucky case</span></div>
          <div class="forge-ex"><span>Start from</span>${EXAMPLES.map((e, i) => `<button type="button" class="chip" data-ex="${i}">${A.esc(e.title)}</button>`).join('')}</div>
        </header>
        <div class="case-grid">
          <form class="forge-form" novalidate autocomplete="off">
            <h2 class="case-title">Forge a case</h2>
            <p class="forge-lede">Two formulas that agree on one question and disagree almost everywhere else.</p>
            <fieldset>
              <legend>1 · The question</legend>
              <div class="row2">
                <label class="field"><span>Title</span><input name="title" maxlength="40" placeholder="The falling stone"></label>
                <label class="field"><span>Subject</span><input name="subject" maxlength="20" placeholder="Physics"></label>
              </div>
              <label class="field"><span>Question, with {x} where the input goes</span><textarea name="q" rows="2" maxlength="220" placeholder="How far does a stone fall in {x}?"></textarea></label>
              <div class="row3">
                <label class="field"><span>Input name</span><input name="label" maxlength="30" placeholder="time falling"></label>
                <label class="field"><span>Symbol</span><input name="sym" maxlength="6" placeholder="t"></label>
                <label class="field"><span>Unit</span><input name="unit" maxlength="8" placeholder="s"></label>
              </div>
              <div class="row3">
                <label class="field"><span>From</span><input name="min" type="number" step="any"></label>
                <label class="field"><span>To</span><input name="max" type="number" step="any"></label>
                <label class="field"><span>Step</span><input name="step" type="number" step="any" min="0"></label>
              </div>
            </fieldset>
            <fieldset>
              <legend>2 · The two formulas <em>use x for the input</em></legend>
              <label class="field"><span>The real rule</span><input name="rule" class="mono" maxlength="140" placeholder="4.9 x^2"></label>
              <label class="field"><span>The shortcut people use</span><input name="shortcut" class="mono pen" maxlength="140" placeholder="9.8 x"></label>
              <p class="tiny">Works with + − × ÷ ^ ( ), and sqrt, abs, round, ln, log, exp, sin, cos, tan (degrees), pi.</p>
            </fieldset>
            <fieldset>
              <legend>3 · The lie and the truth</legend>
              <label class="field"><span>The line that lies, in words</span><input name="lie" maxlength="120" placeholder="Distance = gravity × time."></label>
              <label class="field"><span>The real reason it worked</span><textarea name="reason" rows="2" maxlength="260" placeholder="Falling distance is ½gt², not gt. At 2 s they happen to match."></textarea></label>
              <label class="field"><span>A tempting wrong reason <em>optional</em></span><input name="d0" maxlength="200"></label>
              <label class="field"><span>Another one <em>optional</em></span><input name="d1" maxlength="200"></label>
            </fieldset>
          </form>
          <section class="bench forge-bench">
            <div class="forge-sticky">
              <p class="lede small forge-state">Fill in both formulas.</p>
              <div class="plot-wrap forge-plot"><canvas aria-label="Preview of both formulas"></canvas><div class="forge-empty">Your two lines will appear here.</div></div>
              <div class="lucky-row" hidden><span class="lbl">Lucky at</span><div class="lucky-chips"></div></div>
              <p class="err forge-err" aria-live="polite"></p>
              <div class="forge-actions">
                <button type="button" class="btn primary play" disabled>Save and play <span aria-hidden="true">→</span></button>
                <button type="button" class="btn ghost share" disabled>Copy share link</button>
              </div>
            </div>
          </section>
        </div>
      </article>`;
    const f = root.querySelector('form');
    const fill = (sp) => {
      ['title', 'subject', 'q', 'label', 'sym', 'unit', 'min', 'max', 'step', 'rule', 'shortcut', 'lie', 'reason'].forEach((k) => { f[k].value = sp[k] == null ? '' : sp[k]; });
      f.d0.value = (sp.decoys && sp.decoys[0]) || ''; f.d1.value = (sp.decoys && sp.decoys[1]) || '';
      chosen = sp.orig != null ? Number(sp.orig) : null;
    };
    let chosen = null, plot = null, built = null, timer = null;
    const read = () => ({
      title: f.title.value, subject: f.subject.value, q: f.q.value, label: f.label.value, sym: f.sym.value, unit: f.unit.value,
      min: f.min.value, max: f.max.value, step: f.step.value, rule: f.rule.value, shortcut: f.shortcut.value,
      lie: f.lie.value, reason: f.reason.value, decoys: [f.d0.value, f.d1.value], orig: chosen,
    });
    const err = root.querySelector('.forge-err'), state = root.querySelector('.forge-state');
    const play = root.querySelector('.play'), share = root.querySelector('.share');
    const chipsRow = root.querySelector('.lucky-row'), chips = root.querySelector('.lucky-chips');
    const empty = root.querySelector('.forge-empty');

    function preview() {
      const sp = read();
      built = null;
      play.disabled = share.disabled = true;
      // Preview the plot as soon as the formulas and range work, even before the words are filled in.
      let previewCase = null, msg = '';
      try {
        const temp = Object.assign({}, sp, { q: sp.q.includes('{x}') ? sp.q : '{x}', lie: sp.lie || '·', reason: sp.reason || '·' });
        previewCase = A.buildForged(temp);
      } catch (e) { msg = e.message; }
      if (previewCase) {
        try { built = A.buildForged(sp); } catch (e) { msg = e.message; }
      }
      if (plot) { plot.destroy(); plot = null; }
      chips.innerHTML = '';
      if (previewCase) {
        empty.hidden = true;
        plot = new A.Plot(root.querySelector('.forge-plot canvas'), previewCase, { full: true });
        const { agree } = A.agreements(previewCase.truth, previewCase.method, A.rangeOf(previewCase.input.min, previewCase.input.max, previewCase.input.step));
        chipsRow.hidden = false;
        agree.slice(0, 12).forEach((a) => {
          const c = A.el('button', 'chip' + (a === previewCase.input.orig ? ' on' : ''));
          c.type = 'button'; c.textContent = `${sp.sym || 'x'} = ${trim(a, 4)}`;
          c.addEventListener('click', () => { chosen = a; A.sound.tap(); preview(); });
          chips.appendChild(c);
        });
        if (agree.length > 12) chips.appendChild(A.el('span', 'more', `+${agree.length - 12} more`));
        state.textContent = agree.length === 1 ? 'One lucky question. Perfect.' : `${agree.length} lucky inputs. Pick the question.`;
      } else {
        empty.hidden = false; chipsRow.hidden = true;
        state.textContent = (sp.rule && sp.shortcut) ? 'Not a case yet.' : 'Fill in both formulas.';
      }
      err.textContent = built ? '' : msg;
      if (built) { play.disabled = share.disabled = false; state.textContent = 'Ready to play.'; }
      A.store.set('forge-draft', sp);
    }
    f.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(preview, 160); });
    root.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => { fill(EXAMPLES[+b.dataset.ex]); A.sound.tap(); preview(); A.pop(f, 0.98); }));
    play.addEventListener('click', () => {
      if (!built) return;
      try { const k = A.forged.save(read()); A.sound.thud(); location.hash = '#/case/' + k.id; } catch (e) { err.textContent = e.message; A.shake(err); }
    });
    share.addEventListener('click', async () => {
      if (!built) return;
      const url = A.shareUrl('#/play/' + A.encodeSpec(built.spec));
      const ok = await A.share({ title: 'Alibi: ' + built.spec.title, text: 'The answer is right. Find what isn’t.', url });
      share.textContent = ok === 'shared' ? 'Shared' : ok ? 'Link copied' : 'Copy failed';
      setTimeout(() => (share.textContent = 'Copy share link'), 1800);
    });
    fill(start.rule || start.q ? start : (A.store.get('forge-draft', null) || start));
    if (!f.min.value) { f.min.value = 0; f.max.value = 10; f.step.value = 1; }
    preview();
    return { destroy() { if (plot) plot.destroy(); clearTimeout(timer); root.innerHTML = ''; } };
  };
})();
