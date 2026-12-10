/* Casebook filters, paper worksheets, and keyboard play. */
(function () {
  const A = window.A;
  const book = A.$('#book');
  const strip = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };

  /* ================= filters ================= */
  let filter = A.store.get('filter', 'all');
  let query = '';
  function buildFilters() {
    if (!book) return;
    const bar = A.el('div', 'filters');
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Filter the casebook');
    const subjects = [...new Set(A.CASES.map((c) => c.subject))];
    const opts = [['all', 'All'], ['todo', 'Not closed yet'], ...subjects.map((s) => ['s:' + s, s])];
    opts.forEach(([k, label]) => {
      const b = A.el('button', 'chip');
      b.type = 'button'; b.dataset.f = k; b.textContent = label;
      b.addEventListener('click', () => { filter = k; A.store.set('filter', k); A.sound.tap(); apply(true); });
      bar.appendChild(b);
    });
    const q = A.el('input', 'search');
    q.type = 'search'; q.placeholder = 'Search cases'; q.setAttribute('aria-label', 'Search cases'); q.maxLength = 30;
    q.addEventListener('input', () => { query = q.value.trim().toLowerCase(); apply(true); });
    bar.appendChild(q);
    book.before(bar);
    if (!opts.some((o) => o[0] === filter)) filter = 'all';
  }
  function matches(c) {
    if (query && !(c.title + ' ' + c.subject + ' ' + c.no).toLowerCase().includes(query)) return false;
    if (filter === 'all') return true;
    if (filter === 'todo') return !(A.progress.get(c.id).explained);
    return 'Subject ' + c.subject === 'Subject ' + filter.slice(2);
  }
  let applying = false;
  function apply(animate) {
    if (!book) return;
    applying = true;
    A.$$('.filters .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filter)));
    const cards = A.$$('.card', book);
    const before = new Map(cards.map((c) => [c, c.hidden ? null : c.getBoundingClientRect()]));
    let shown = 0;
    cards.forEach((card) => {
      const id = (card.getAttribute('href') || '').split('/').pop();
      const c = A.caseById(id);
      const ok = !c || matches(c);
      card.hidden = !ok;
      if (ok) shown++;
    });
    let empty = A.$('.filter-empty');
    if (!shown) {
      if (!empty) { empty = A.el('p', 'filter-empty', 'Nothing here. Clear the search or pick another filter.'); book.after(empty); }
    } else if (empty) empty.remove();
    if (animate && !A.reduced) {
      cards.forEach((card) => {
        if (card.hidden) return;
        const a = before.get(card), b = card.getBoundingClientRect();
        if (!a) { card.animate([{ opacity: 0, transform: 'translateY(18px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1.15)' }); return; }
        const dx = a.left - b.left, dy = a.top - b.top;
        if (dx || dy) card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.9,.25,1.1)' });
      });
    }
    applying = false;
  }

  /* ================= worksheets ================= */
  function firstBreak(c) {
    const i = c.input;
    let best = null;
    for (let x = i.min; x <= i.max + 1e-9; x += i.step) {
      const v = Math.round(x * 1000) / 1000;
      if (A.isBroken(c, v) && (best === null || Math.abs(v - i.orig) < Math.abs(best - i.orig))) best = v;
    }
    return best;
  }
  function sheetHTML(c) {
    const o = c.input.orig;
    const lines = c.work.map((s, i) => `<li><span class="pn">${i + 1}</span>${A.stepText(s, o)}</li>`).join('');
    return `
      <section class="ws">
        <header class="ws-head"><span>alibi. · Case No. ${A.esc(c.no)} · ${A.esc(c.subject)}</span><span>Name ______________________</span></header>
        <h1>${c.title}</h1>
        <p class="ws-q">${c.problem(o)}</p>
        <ol class="ws-work">${lines}</ol>
        <p class="ws-ans">Answer: <b>${c.answer(o)}</b> <span class="ws-stamp">Correct</span></p>
        <div class="ws-task"><b>1. Find.</b> The answer is right, but one line of the working is false. Circle it.</div>
        <div class="ws-task"><b>2. Break.</b> Choose a new ${A.esc(c.input.label)}. Work it out their way and the right way until the two disagree.
          <table><tr><th>${A.esc(c.input.label)}</th><th>Their method</th><th>Actually</th></tr><tr><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td></tr></table>
        </div>
        <div class="ws-task"><b>3. Explain.</b> ${A.esc(c.whyQ)}<div class="ws-lines"><i></i><i></i><i></i></div></div>
      </section>`;
  }
  function keyHTML(list) {
    const rows = list.map((c) => {
      const lie = c.work.findIndex((s) => typeof s === 'object' && s.lie) + 1;
      const x = firstBreak(c);
      const right = c.why.find((w) => w.ok);
      return `<tr><td>${A.esc(c.no)}</td><td><b>${c.title}</b></td><td>Line ${lie}</td><td>${x == null ? '–' : `${A.esc(c.xText(x))}: ${A.esc(strip(c.showMethod(x)))} vs ${A.esc(strip(c.showTruth(x)))}`}</td><td>${A.esc(right ? right.t : '')}</td></tr>`;
    }).join('');
    return `<section class="ws ws-key"><header class="ws-head"><span>alibi. · Answer key, for the teacher</span><span></span></header>
      <h1>Answer key</h1>
      <table class="key"><thead><tr><th>No.</th><th>Case</th><th>Lied</th><th>One way to break it</th><th>Why it worked</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }
  A.printCases = function (list) {
    list = list.filter(Boolean);
    if (!list.length) return;
    let root = A.$('#print-root');
    if (!root) { root = A.el('div'); root.id = 'print-root'; document.body.appendChild(root); }
    root.innerHTML = list.map(sheetHTML).join('') + keyHTML(list);
    document.body.classList.add('printing');
    const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(() => { if (document.body.classList.contains('printing') && !matchMedia('print').matches) done(); }, 1500); }, 60);
  };
  const currentCase = () => { const m = location.hash.match(/^#\/case\/([\w-]+)/); return m ? A.caseById(m[1]) : null; };

  /* add a Print button to every solo case header */
  const layer = A.$('#case-layer');
  if (layer) {
    new MutationObserver(() => {
      const top = layer.querySelector('.case-top');
      if (!top || top.querySelector('.print-btn') || !top.querySelector('.back')) return;
      const b = A.el('button', 'print-btn', '<span aria-hidden="true">⎙</span> Print');
      b.type = 'button';
      b.title = 'Print this case as a worksheet (P)';
      b.addEventListener('click', () => A.printCases([currentCase()]));
      const stages = top.querySelector('.stages');
      stages ? stages.after(b) : top.appendChild(b);
    }).observe(layer, { childList: true, subtree: true });
  }

  /* ================= keyboard ================= */
  const HELP = [
    ['1 – 9', 'Pick a line of the working'],
    ['← →', 'Move the probe (Shift for ten steps)'],
    ['A B C', 'Choose an explanation'],
    ['N', 'Next case, once this one is closed'],
    ['P', 'Print the case as a worksheet'],
    ['R', 'Read the case aloud'],
    ['Esc', 'Back to the casebook'],
    ['?', 'Show or hide this list'],
  ];
  let help = null;
  function toggleHelp(force) {
    const open = force != null ? force : !help;
    if (!open) { if (help) { const h = help; help = null; h.classList.add('gone'); setTimeout(() => h.remove(), 250); } return; }
    if (help) return;
    help = A.el('div', 'keyhelp');
    help.setAttribute('role', 'dialog');
    help.setAttribute('aria-label', 'Keyboard shortcuts');
    help.innerHTML = `<div class="keyhelp-in"><h2>Keys</h2><dl>${HELP.map(([k, v]) => `<dt>${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join(' ')}</dt><dd>${v}</dd>`).join('')}</dl><button class="link-btn" type="button">Close</button></div>`;
    help.addEventListener('click', (e) => { if (e.target === help || e.target.closest('.link-btn')) toggleHelp(false); });
    document.body.appendChild(help);
    A.pop(help.firstElementChild, 0.9);
    help.querySelector('.link-btn').focus({ preventScroll: true });
  }
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const k = e.key;
    if (k === '?') { e.preventDefault(); toggleHelp(); return; }
    if (k === 'Escape' && help) { e.stopImmediatePropagation(); toggleHelp(false); return; }
    const kase = layer && layer.classList.contains('on') ? layer.querySelector('.case') : document.querySelector('.student-case .case');
    if (!kase) return;
    const stage = kase.dataset.stage;
    if (/^[1-9]$/.test(k) && stage === 'find') {
      const li = kase.querySelectorAll('.work .step')[+k - 1];
      if (li) { e.preventDefault(); li.focus({ preventScroll: true }); li.click(); }
    } else if (/^[abc]$/i.test(k) && stage === 'explain') {
      const b = kase.querySelectorAll('.opts .opt')[k.toLowerCase().charCodeAt(0) - 97];
      if (b && !b.disabled) { e.preventDefault(); b.focus({ preventScroll: true }); b.click(); }
    } else if ((k === 'n' || k === 'N') && stage === 'explain') {
      const next = kase.querySelector('.closed:not([hidden]) .close-actions .btn.primary');
      if (next) { e.preventDefault(); next.click(); }
    } else if ((k === 'p' || k === 'P') && currentCase()) {
      e.preventDefault(); A.printCases([currentCase()]);
    } else if ((k === 'ArrowLeft' || k === 'ArrowRight') && stage === 'break') {
      const cv = kase.querySelector('.plot-wrap canvas');
      if (cv && document.activeElement !== cv) { cv.focus({ preventScroll: true }); cv.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey: e.shiftKey, bubbles: true })); e.preventDefault(); }
    }
  }, true);

  /* ================= boot ================= */
  if (book) {
    buildFilters();
    apply(false);
    new MutationObserver(() => { if (!applying) apply(false); }).observe(book, { childList: true });
    const tools = A.$('.book-tools');
    if (tools) {
      const pr = A.el('button', 'link-btn', 'Print all as worksheets');
      pr.type = 'button';
      pr.addEventListener('click', () => A.printCases(A.CASES.filter(matches)));
      tools.prepend(pr);
      const kb = A.el('button', 'link-btn', 'Keyboard keys');
      kb.type = 'button';
      kb.addEventListener('click', () => toggleHelp(true));
      tools.prepend(kb);
    }
  }
})();

/* Read aloud, surprise case, record, backup. */
(function () {
  const A = window.A;
  const book = A.$('#book');
  const layer = A.$('#case-layer');
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };

  /* ----- read aloud ----- */
  const canSpeak = 'speechSynthesis' in window;
  function speakCase(btn) {
    const kase = layer && layer.querySelector('.case');
    if (!kase) return;
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn.classList.remove('on'); return; }
    const q = plain(kase.querySelector('.problem').innerHTML);
    const lines = Array.from(kase.querySelectorAll('.work .step .t')).map((t, i) => `Line ${i + 1}. ${plain(t.innerHTML)}`);
    const ans = plain(kase.querySelector('.answer-row .ans').innerHTML);
    const u = new SpeechSynthesisUtterance(`${q} ${lines.join(' ')} Answer: ${ans}.`.replace(/−/g, 'minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by '));
    u.rate = 0.95;
    u.onend = u.onerror = () => btn.classList.remove('on');
    btn.classList.add('on');
    speechSynthesis.speak(u);
  }
  if (layer) {
    new MutationObserver(() => {
      const top = layer.querySelector('.case-top');
      if (!top || !canSpeak || top.querySelector('.speak-btn') || !top.querySelector('.back')) return;
      const b = A.el('button', 'print-btn speak-btn', '<span aria-hidden="true">♪</span> Read');
      b.type = 'button'; b.title = 'Read the case aloud (R)';
      b.addEventListener('click', () => speakCase(b));
      top.appendChild(b);
    }).observe(layer, { childList: true, subtree: true });
    window.addEventListener('hashchange', () => { if (canSpeak) speechSynthesis.cancel(); });
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.target.closest('input, textarea, select')) {
        const b = layer.querySelector('.speak-btn'); if (b && layer.classList.contains('on')) { e.preventDefault(); b.click(); }
      }
    });
  }
  if (!book) return;

  /* ----- record ----- */
  const rec = A.el('section', 'record');
  rec.setAttribute('aria-label', 'Your record');
  A.$('.book-tools').before(rec);
  function renderRecord() {
    const all = A.progress.all();
    const closed = A.CASES.filter((c) => all[c.id] && all[c.id].explained);
    const broken = A.CASES.filter((c) => all[c.id] && all[c.id].broken != null).length;
    const subs = [...new Set(A.CASES.map((c) => c.subject))];
    const bars = subs.map((s) => {
      const list = A.CASES.filter((c) => c.subject === s);
      const n = list.filter((c) => all[c.id] && all[c.id].explained).length;
      return `<li title="${A.esc(s)}: ${n} of ${list.length}"><span>${A.esc(s)}</span><i style="--f:${n / list.length}"></i></li>`;
    }).join('');
    rec.innerHTML = `
      <div class="rec-nums">
        <div><b>${closed.length}<small>/${A.CASES.length}</small></b><span>Closed</span></div>
        <div><b>${broken}</b><span>Methods broken</span></div>
        <div><b>${A.forged ? A.forged.cases().length : 0}</b><span>Forged</span></div>
      </div>
      <ul class="rec-bars">${bars}</ul>`;
  }
  renderRecord();
  new MutationObserver(renderRecord).observe(book, { childList: true });

  /* ----- surprise me ----- */
  const hero = A.$('.hero-copy');
  if (hero) {
    const s = A.el('button', 'btn ghost big surprise', 'Surprise me <b aria-hidden="true">⤳</b>');
    s.type = 'button';
    s.addEventListener('click', () => {
      const all = A.progress.all();
      const open = A.CASES.filter((c) => !(all[c.id] && all[c.id].explained));
      const pool = open.length ? open : A.CASES;
      A.sound.tap();
      location.hash = '#/case/' + pool[Math.floor(Math.random() * pool.length)].id;
    });
    const wrap = A.el('div', 'hero-actions');
    const start = A.$('#start');
    start.before(wrap); wrap.append(start, s);
  }

  /* ----- backup / restore ----- */
  const tools = A.$('.book-tools');
  const save = A.el('button', 'link-btn', 'Save progress to a file'); save.type = 'button';
  save.addEventListener('click', () => {
    const data = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('alibi:')) data[k] = localStorage.getItem(k); } } catch (e) { /* storage off */ }
    const blob = new Blob([JSON.stringify({ app: 'alibi', v: 1, saved: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `alibi-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const load = A.el('button', 'link-btn', 'Load progress'); load.type = 'button';
  const file = A.el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
  load.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== 'alibi' || typeof j.data !== 'object') throw 0;
      Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('alibi:') && typeof v === 'string') localStorage.setItem(k, v); });
      A.sound.chime();
      location.reload();
    } catch (e) { (A.toast || alert)('That file isn’t an Alibi progress file.'); }
  });
  tools.append(save, load, file);
})();

/* Case of the day, case file, reading mode. */
(function () {
  const A = window.A;
  const book = A.$('#book');

  /* ----- reading mode: print-style text instead of handwriting, a little larger ----- */
  const setReading = (on) => { document.documentElement.dataset.read = on ? 'plain' : ''; A.store.set('reading', !!on); };
  setReading(A.store.get('reading', false));
  if (!book) return;

  /* ----- case of the day: same case for everyone on the same date ----- */
  const d = new Date();
  const dayNo = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const today = A.CASES[dayNo % A.CASES.length];
  const done = !!(A.progress.get(today.id).explained);
  const strip = A.el('a', 'today');
  strip.href = '#/case/' + today.id;
  strip.innerHTML = `<span class="today-k">Case of the day</span><span class="today-t">No. ${today.no}, ${today.title}</span><span class="today-s">${done ? 'Closed ✓' : today.subject + ' →'}</span>`;
  A.$('.book-head').after(strip);

  /* ----- reading mode toggle + case file ----- */
  const tools = A.$('.book-tools');
  const rd = A.el('button', 'link-btn'); rd.type = 'button';
  const paint = () => { rd.textContent = A.store.get('reading', false) ? 'Reading mode: on' : 'Reading mode: off'; rd.setAttribute('aria-pressed', String(!!A.store.get('reading', false))); };
  rd.addEventListener('click', () => { setReading(!A.store.get('reading', false)); paint(); A.sound.tap(); });
  paint();

  const cf = A.el('button', 'link-btn', 'Print my case file'); cf.type = 'button';
  cf.addEventListener('click', () => {
    const all = A.progress.all();
    const closed = A.CASES.filter((c) => all[c.id] && all[c.id].explained && all[c.id].broken != null);
    if (!closed.length) { A.toast('Close a case first. Your case file lists the methods you broke.'); return; }
    const m = A.el('div', 'keyhelp');
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Case file');
    m.innerHTML = `<form class="keyhelp-in"><h2>Case file</h2><p class="cf-p">Add your name if you want it on the page. It stays on this device.</p><label class="field"><span>Name</span><input maxlength="40" placeholder="Optional"></label><div class="cf-row"><button class="btn primary" type="submit">Print</button><button class="link-btn" type="button">Cancel</button></div></form>`;
    const inp = m.querySelector('input'); inp.value = A.store.get('name', '');
    const close = () => m.remove();
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.link-btn')) close(); });
    m.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = inp.value.trim(); A.store.set('name', name); close();
      const rows = closed.map((c) => {
        const x = all[c.id].broken, tmp = (h) => { const t = document.createElement('div'); t.innerHTML = h; return t.textContent; };
        return `<tr><td>${A.esc(c.no)}</td><td><b>${c.title}</b><br>${A.esc(c.subject)}</td><td>${A.esc(c.xText(x))}</td><td>${A.esc(tmp(c.showMethod(x)))}</td><td>${A.esc(tmp(c.showTruth(x)))}</td></tr>`;
      }).join('');
      let root = A.$('#print-root'); if (!root) { root = A.el('div'); root.id = 'print-root'; document.body.appendChild(root); }
      root.innerHTML = `<section class="ws"><header class="ws-head"><span>alibi. · Case file</span><span>${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</span></header>
        <h1>${name ? A.esc(name) + '’s case file' : 'Case file'}</h1>
        <p class="ws-q">${closed.length} of ${A.CASES.length} cases closed. Each row is a method that gave the right answer once, and the input that proved it wrong.</p>
        <table class="key"><thead><tr><th>No.</th><th>Case</th><th>Broke it at</th><th>Their method</th><th>Actually</th></tr></thead><tbody>${rows}</tbody></table></section>`;
      document.body.classList.add('printing');
      const end = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', end); };
      window.addEventListener('afterprint', end);
      setTimeout(() => window.print(), 60);
    });
    document.body.appendChild(m);
    inp.focus();
  });
  tools.prepend(cf); tools.prepend(rd);
})();
