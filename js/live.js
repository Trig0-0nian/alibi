/* Live Room. A teacher opens a room, pushes a case, and every student's
   counterexample lands on one shared board in real time.
   Relay: ntfy.sh (open source pub/sub over plain HTTPS). Override with ?relay=https://your-server
   Same-device demo without internet: add ?local to the URL (uses BroadcastChannel across tabs). */
(function () {
  const A = window.A;
  const params = new URLSearchParams(location.search);
  const LOCAL = params.has('local');
  const RELAY = (params.get('relay') || 'https://ntfy.sh').replace(/\/+$/, '');
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rand = (n, alpha = ALPHA) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => alpha[b % alpha.length]).join('');
  const topicFor = (code) => 'alibi-room-v1-' + code.toLowerCase();
  const view = A.$('#live-view');
  const conn = A.$('#conn');
  const ss = {
    get(k) { try { return JSON.parse(sessionStorage.getItem('alibi-live:' + k)); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem('alibi-live:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del(k) { try { sessionStorage.removeItem('alibi-live:' + k); } catch (e) { /* ignore */ } },
  };

  /* ---------- connection state pill ---------- */
  function setConn(state) {
    conn.className = 'conn ' + state;
    conn.querySelector('span').textContent = { live: 'Connected', wait: 'Connecting', down: 'Offline', idle: 'Needs internet' }[state] || state;
  }
  setConn(LOCAL ? 'live' : navigator.onLine ? 'idle' : 'down');
  window.addEventListener('offline', () => setConn('down'));
  window.addEventListener('online', () => setConn(current ? 'wait' : 'idle'));
  let current = null;
  const resolve = (id, spec) => {
    if (spec) { try { return A.buildForged(spec); } catch (e) { return null; } }
    return A.caseById(id);
  };

  function toast(msg, ms = 3200) {
    const t = A.el('div', 'toast'); t.textContent = msg; document.body.appendChild(t); A.pop(t, 0.85);
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = 0; setTimeout(() => t.remove(), 450); }, ms);
  }

  /* ---------- transport ---------- */
  function connect(code, since, onMsg) {
    const topic = topicFor(code);
    if (LOCAL) {
      const bc = new BroadcastChannel(topic);
      bc.onmessage = (e) => onMsg(e.data);
      setConn('live');
      return { send: async (m) => { bc.postMessage(m); onMsg(m); return true; }, close: () => bc.close() };
    }
    const seen = new Set();
    let es = null;
    setConn('wait');
    try {
      es = new EventSource(`${RELAY}/${topic}/sse?since=${encodeURIComponent(since)}`);
      es.onopen = () => setConn('live');
      es.onmessage = (e) => {
        let d; try { d = JSON.parse(e.data); } catch (err) { return; }
        if (!d || d.event !== 'message' || seen.has(d.id)) return;
        seen.add(d.id);
        let m; try { m = JSON.parse(d.message); } catch (err) { return; }
        if (m && typeof m === 'object' && typeof m.t === 'string') onMsg(m);
      };
      es.onerror = () => setConn(navigator.onLine ? 'wait' : 'down');
    } catch (e) { setConn('down'); }
    async function send(m, tries = 0) {
      try {
        const r = await fetch(`${RELAY}/${topic}`, { method: 'POST', body: JSON.stringify(m) });
        if (r.ok) return true;
        if ((r.status === 429 || r.status >= 500) && tries < 4) { await wait(2000 * 2 ** tries); return send(m, tries + 1); }
        return false;
      } catch (e) {
        if (tries < 3) { await wait(1500 * 2 ** tries); return send(m, tries + 1); }
        setConn('down');
        return false;
      }
    }
    return { send, close: () => es && es.close() };
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const joinUrl = (code) => {
    const u = new URL(location.href);
    u.search = ''; u.hash = '';
    u.searchParams.set('room', code);
    if (LOCAL) u.searchParams.set('local', '');
    if (params.get('relay')) u.searchParams.set('relay', params.get('relay'));
    return u.toString().replace('local=&', 'local&').replace(/local=$/, 'local');
  };

  /* ================= landing ================= */
  function landing(prefill) {
    teardown();
    view.innerHTML = `
      <div class="live-intro">
        <h1>Live Room</h1>
        <p class="lead">One case on every screen. Every broken method lands on one board.</p>
      </div>
      <div class="choose">
        <form class="choice" id="host-form" autocomplete="off">
          <h2>Host</h2>
          <p>For the teacher, on the big screen. You pick the case, the class breaks it.</p>
          <button class="btn primary big" type="submit">Open a room <b aria-hidden="true">→</b></button>
        </form>
        <form class="choice" id="join-form" autocomplete="off">
          <h2>Join</h2>
          <label class="field"><span>Room code</span><input class="code" name="code" maxlength="5" required value="${A.esc(prefill || '')}" placeholder="K7Q2X" autocapitalize="characters" spellcheck="false"></label>
          <label class="field"><span>First name</span><input name="name" maxlength="24" required placeholder="Just your first name"></label>
          <p class="err" aria-live="polite"></p>
          <button class="btn primary big" type="submit">Join <b aria-hidden="true">→</b></button>
        </form>
      </div>`;
    A.$('#host-form').addEventListener('submit', (e) => { e.preventDefault(); startHost(); });
    const jf = A.$('#join-form');
    jf.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = jf.code.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const name = jf.name.value.trim().replace(/\s+/g, ' ').slice(0, 24);
      const err = jf.querySelector('.err');
      if (code.length !== 5) { err.textContent = 'Room codes have 5 characters.'; A.shake(jf.code); return; }
      if (!name) { err.textContent = 'Add your first name so your teacher knows who broke it.'; A.shake(jf.name); return; }
      if (!LOCAL && !navigator.onLine) { err.textContent = 'You’re offline. The Live Room needs an internet connection.'; return; }
      startStudent(code, name);
    });
    (prefill ? jf.name : null)?.focus();
  }

  function teardown() {
    if (current) { current.close(); current = null; }
  }

  /* ================= host ================= */
  function startHost(resume) {
    if (!LOCAL && !navigator.onLine) { toast('You’re offline. The Live Room needs an internet connection.'); return; }
    teardown();
    const room = resume || { code: rand(5), rid: rand(10), since: Math.floor(Date.now() / 1000) - 5, round: 0, caseId: null };
    ss.set('host', room);
    const roster = new Map();            // sid -> { name, rounds: { [round]: { found, broken, why } } }
    const breaks = new Map();            // `${round}:${sid}` -> x
    const whys = [];                     // { round, sid, name, x, text }

    view.innerHTML = `
      <div class="host">
        <aside class="host-side">
          <div class="room-card">
            <span class="k">Room code</span>
            <span class="room-code">${room.code}</span>
            <div class="qr" aria-label="QR code to join"></div>
            <div class="copy-row"><code class="jl"></code><button type="button" class="copy">Copy</button></div>
          </div>
          <div class="counts">
            <div class="count"><b data-c="in">0</b><span>In room</span></div>
            <div class="count"><b data-c="broken">0</b><span>Broken</span></div>
            <div class="count"><b data-c="why">0</b><span>Explained</span></div>
          </div>
          <div class="picker">
            <h3>Send a case</h3>
            <div class="pick-grid"></div>
            <h3 class="mine-h" hidden>Your forged cases</h3>
            <div class="pick-grid mine"></div>
          </div>
          <button class="btn ghost export" type="button" disabled>Download results (CSV)</button>
          <button class="link-btn end" type="button">End this room</button>
        </aside>
        <section class="host-main">
          <div class="board"></div>
          <div><h3>Who’s here</h3><div class="roster"><span class="none">Waiting for the first student…</span></div></div>
          <div><h3>Why it worked the first time</h3><div class="feed"></div></div>
        </section>
      </div>`;

    const url = joinUrl(room.code);
    A.$('.jl').textContent = url.replace(/^https?:\/\//, '');
    try {
      const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      A.$('.qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
    } catch (e) { A.$('.qr').textContent = room.code; }
    A.$('.copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(url); A.$('.copy').textContent = 'Copied'; } catch (e) { A.$('.copy').textContent = 'Select it'; }
      setTimeout(() => (A.$('.copy').textContent = 'Copy'), 1600);
    });

    const grid = A.$('.pick-grid');
    const addPick = (c, into) => {
      const b = A.el('button', 'pick');
      b.type = 'button'; b.dataset.id = c.id;
      b.innerHTML = `<span class="no">${c.forged ? 'Forged' : 'No. ' + c.no}</span><span class="ti">${c.forged ? c.title : A.esc(c.title)}</span>`;
      b.addEventListener('click', () => sendCase(c));
      into.appendChild(b);
    };
    A.CASES.forEach((c) => addPick(c, grid));
    const mine = A.forged.cases();
    if (mine.length) { A.$('.mine-h').hidden = false; mine.forEach((c) => addPick(c, A.$('.pick-grid.mine'))); }

    let plot = null, boardCase = null;
    function renderBoard() {
      const board = A.$('.board');
      if (plot) { plot.destroy(); plot = null; }
      A.$$('.pick').forEach((p) => p.classList.toggle('on', p.dataset.id === room.caseId));
      if (!room.caseId) {
        board.innerHTML = `<div class="board-empty"><b>The board is empty.</b>Pick a case on the left. It appears on every student’s screen.</div>`;
        return;
      }
      const c = resolve(room.caseId, room.spec);
      boardCase = c;
      if (!c) { board.innerHTML = `<div class="board-empty"><b>That case couldn’t be loaded.</b>Pick another.</div>`; return; }
      board.innerHTML = `
        <div class="board-head">
          <div><span class="subj">Round ${room.round} · ${c.forged ? 'Forged' : 'No. ' + c.no} · ${c.subject}</span><h2>${c.forged ? c.title : A.esc(c.title)}</h2></div>
          <span class="meta">Each red crack is a student’s counterexample</span>
        </div>
        <div class="plot-wrap board-plot"><canvas aria-label="Class board"></canvas></div>`;
      plot = new A.Plot(A.$('.board canvas'), c, { full: true });
      breaks.forEach((x, key) => { if (key.startsWith(room.round + ':')) plot.addMark(x); });
      renderFeed();
      tally();
    }
    function renderFeed() {
      const feed = A.$('.feed');
      feed.innerHTML = '';
      whys.filter((w) => w.round === room.round).forEach((w) => feed.prepend(whyCard(w, false)));
    }
    function whyCard(w, animate) {
      const c = boardCase;
      const card = A.el('button', 'why-card');
      card.type = 'button';
      card.title = 'Show this on the big screen';
      card.addEventListener('click', () => spotlight(w, c));
      const who = A.el('div', 'who');
      const nm = A.el('span'); nm.textContent = w.name;
      const at = A.el('em'); at.textContent = c && w.x != null ? 'broke it at ' + c.xText(w.x) : '';
      who.append(nm, at);
      const p = A.el('p'); p.textContent = w.text;
      card.append(who, p);
      if (animate && !A.reduced) {
        const s = new A.Spring(-60, { k: 260, c: 18, eps: 0.05, onUpdate: (v) => { card.style.transform = `translateY(${v}px) rotate(${v * 0.06}deg)`; card.style.opacity = Math.min(1, 1 + v / 60); } });
        s.to(0);
      }
      return card;
    }
    function spotlight(w, c) {
      const o = A.el('div', 'spotlight');
      o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Explanation from ' + w.name);
      const inner = A.el('div', 'spot-in');
      const who = A.el('p', 'spot-who'); who.textContent = w.name + (c && w.x != null ? ' · broke it at ' + c.xText(w.x) : '');
      const txt = A.el('p', 'spot-text'); txt.textContent = w.text;
      const hint = A.el('p', 'spot-close'); hint.textContent = 'Click anywhere or press Esc to close';
      inner.append(who, txt, hint); o.appendChild(inner); document.body.appendChild(o);
      A.pop(inner, 0.85); A.sound.tap();
      const close = () => { o.classList.add('out'); setTimeout(() => o.remove(), 260); document.removeEventListener('keydown', key); };
      const key = (e) => { if (e.key === 'Escape') close(); };
      o.addEventListener('click', close); document.addEventListener('keydown', key);
    }
    function exportCsv() {
      const rows = [['round', 'case', 'name', 'counterexample', 'reason']];
      const titles = {};
      roundCases.forEach((v, k) => { titles[k] = v; });
      const seen = new Set();
      whys.forEach((w) => { seen.add(w.round + ':' + w.sid); rows.push([w.round, titles[w.round] || '', w.name, w.x == null ? '' : w.x, w.text]); });
      breaks.forEach((x, key) => {
        if (seen.has(key)) return;
        const [r, sid] = key.split(':'); const st = roster.get(sid);
        rows.push([r, titles[r] || '', st ? st.name : '', x, '']);
      });
      const csv = rows.map((r) => r.map((v) => { const t = String(v).replace(/"/g, '""'); return /^[=+\-@]/.test(t) ? `"'${t}"` : `"${t}"`; }).join(',')).join('\r\n');
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
      const a = A.el('a'); a.href = URL.createObjectURL(blob); a.download = `alibi-room-${room.code}.csv`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }
    const roundCases = new Map();
    function tally() {
      const ex = A.$('.export'); if (ex) ex.disabled = !breaks.size && !whys.length;
      A.$('[data-c="in"]').textContent = roster.size;
      let br = 0, wy = 0;
      roster.forEach((r) => { const s = r.rounds[room.round]; if (s && s.broken) br++; if (s && s.why) wy++; });
      A.$('[data-c="broken"]').textContent = br;
      A.$('[data-c="why"]').textContent = wy;
      const rs = A.$('.roster');
      if (!roster.size) return;
      rs.innerHTML = '';
      roster.forEach((r) => {
        const s = r.rounds[room.round] || {};
        const chip = A.el('span', s.why ? 'why' : s.broken ? 'broken' : s.found ? 'found' : '');
        chip.append(A.el('i'));
        chip.append(document.createTextNode(r.name));
        rs.appendChild(chip);
      });
    }
    function refreshMarks() {
      if (!plot) return;
      const xs = [];
      breaks.forEach((bx, key) => { if (key.startsWith(room.round + ':')) xs.push(bx); });
      plot.setMarks(xs);
    }
    function bump(sel) { const n = A.$(sel); if (n) A.pop(n, 1.5, { k: 400, c: 14 }); }

    const link = connect(room.code, room.since, (m) => {
      if (m.t === 'hello' && m.sid) {
        if (!roster.has(m.sid)) { roster.set(m.sid, { name: String(m.name || 'Student').slice(0, 24), rounds: {} }); tally(); bump('[data-c="in"]'); }
        return;
      }
      if (m.rid !== room.rid) return;
      if (m.t === 'case') {
        const cc = resolve(m.caseId, m.spec); if (cc) roundCases.set(m.round, cc.forged ? cc.spec.title : cc.title);
        if (m.round > room.round) { room.round = m.round; room.caseId = m.caseId; room.spec = m.spec || null; ss.set('host', room); renderBoard(); }
        return;
      }
      const r = roster.get(m.sid) || (m.sid ? roster.set(m.sid, { name: String(m.name || 'Student').slice(0, 24), rounds: {} }).get(m.sid) : null);
      if (!r) return;
      const s = (r.rounds[m.round] = r.rounds[m.round] || {});
      const x = Number(m.x);
      if (m.t === 'found') { s.found = true; }
      else if (m.t === 'break' && isFinite(x)) {
        s.found = true; s.broken = true;
        breaks.set(m.round + ':' + m.sid, x);
        if (m.round === room.round) { refreshMarks(); A.sound.crack(); bump('[data-c="broken"]'); }
      } else if (m.t === 'why' && typeof m.text === 'string') {
        if (s.why) return;
        s.found = s.broken = s.why = true;
        if (isFinite(x)) breaks.set(m.round + ':' + m.sid, x);
        const w = { round: m.round, sid: m.sid, name: r.name, x: isFinite(x) ? x : null, text: m.text.slice(0, 160) };
        whys.push(w);
        if (m.round === room.round) { refreshMarks(); A.$('.feed').prepend(whyCard(w, true)); A.sound.chime(); bump('[data-c="why"]'); }
      }
      tally();
    });
    current = link;

    async function sendCase(c) {
      room.round += 1; room.caseId = c.id; room.spec = c.forged ? c.spec : null; ss.set('host', room);
      roundCases.set(room.round, c.forged ? c.spec.title : c.title);
      renderBoard();
      A.sound.thud();
      const msg = { t: 'case', rid: room.rid, round: room.round, caseId: c.id };
      if (c.forged) msg.spec = c.spec;
      const ok = await link.send(msg);
      if (!ok) toast('Couldn’t reach the relay. Check the connection and send the case again.');
    }
    A.$('.export').addEventListener('click', exportCsv);
    A.$('.end').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to end the room for everyone'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'End this room'; }, 3000); return; }
      await link.send({ t: 'end', rid: room.rid });
      ss.del('host');
      landing();
    });
    renderBoard();
  }

  /* ================= student ================= */
  function startStudent(code, name) {
    teardown();
    const saved = ss.get('student');
    const sid = saved && saved.code === code ? saved.sid : rand(10);
    ss.set('student', { code, name, sid });
    let rid = null, round = 0, mounted = null, mountTimer = null, ended = false;

    const waitingHTML = (title, line) => `
      <div class="waiting">
        <div class="orbit" aria-hidden="true"></div>
        <h2>${title}</h2>
        <p>${line}</p>
        <button class="link-btn leave" type="button">Leave the room</button>
      </div>`;
    function showWaiting(title, line) {
      if (mounted) { mounted.destroy(); mounted = null; }
      view.innerHTML = waitingHTML(title, line);
      A.$('.leave').addEventListener('click', () => { ss.del('student'); landing(); });
    }
    showWaiting(`You’re in, ${A.esc(name)}.`, `Room ${code}. Waiting for your teacher to send a case.`);

    function mountCase(caseId, r, spec) {
      const kase = resolve(caseId, spec);
      if (!kase) { showWaiting('That case didn’t load.', 'Ask your teacher to send it again.'); return; }
      if (mounted) mounted.destroy();
      view.innerHTML = '<div class="student-case"></div>';
      mounted = A.mountCase(A.$('.student-case'), kase, {
        mode: 'live',
        onEvent: (type, d) => {
          if (type === 'broken') link.send({ t: 'break', rid, round: r, sid, name, x: d.x });
        },
        onWhy: (text, x) => link.send({ t: 'why', rid, round: r, sid, name, x, text: text.slice(0, 160) }),
      });
      window.scrollTo({ top: 0, behavior: A.reduced ? 'auto' : 'smooth' });
    }

    const link = connect(code, '6h', (m) => {
      if (m.t === 'case' && typeof m.caseId === 'string') {
        if (m.round == null) return;
        if (rid !== m.rid) { rid = m.rid; round = 0; ended = false; }
        if (m.round <= round) return;
        round = m.round;
        clearTimeout(mountTimer);
        mountTimer = setTimeout(() => { if (!ended) { mountCase(m.caseId, m.round, m.spec); A.sound.thud(); } }, 350);
      } else if (m.t === 'end' && m.rid === rid) {
        ended = true; clearTimeout(mountTimer);
        showWaiting('This room has closed.', 'Thanks for breaking things.');
      }
    });
    current = link;
    link.send({ t: 'hello', sid, name }).then((ok) => { if (!ok) toast('Couldn’t reach the room. Check your connection.'); });
  }

  /* ---------- boot ---------- */
  A.wireSoundToggle();
  const roomParam = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const savedHost = ss.get('host');
  const savedStudent = ss.get('student');
  if (savedHost && !roomParam) startHost(savedHost);
  else if (savedStudent && roomParam && savedStudent.code === roomParam) startStudent(savedStudent.code, savedStudent.name);
  else landing(roomParam);
})();
