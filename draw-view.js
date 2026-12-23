/*
 * Outils de dessin du graphique (bouton crayon) : ligne, flèche, ligne horizontale, Fibonacci, rectangle, trait libre, texte.
 * On choisit un outil, on glisse sur le graphique. Tant que les outils sont ouverts, toucher un dessin le sélectionne : on le
 * déplace, on tire ses points, on change sa couleur, on le supprime. Outils fermés : les dessins restent visibles, le
 * graphique se manipule comme avant. Enregistré sur l'appareil, par crypto.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const KEY = 'zones-drawings', HIT = 16, GRIP = 22, SNAP = 12;
  const TOOLS = {
    fibo: '<path d="M3 5h18M3 10h18M3 14h18M3 19h18"/><path d="M5 19 19 5" stroke-dasharray="2 3"/>',
    line: '<path d="M5 19 19 5"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
    arrow: '<path d="M5 19 19 5M10 5h9v9"/>',
    hline: '<path d="M2 12h20"/><circle cx="12" cy="12" r="2"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    pencil: '<path d="M3 16c3-8 6-8 7-3s3 6 5 1 3-6 6-7"/>',
    text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  };
  const ACTS = { undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>' };
  const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;

  let all = {}, open = false, tool = null, color = 'ink', sel = null, drag = null, draft = null, past = [], dirty = true, last = '', ctx = null, canvas = null, touch = 0;
  try { all = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { all = {}; }
  all = Object.fromEntries(App.SYMBOLS.map(s => [s, Drawings.clean(all[s])]));
  const list = () => all[App.prefs.symbol];
  const picked = () => list().find(d => d.id === sel) || null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* stockage plein ou indisponible */ } dirty = true; };
  /** À appeler avant chaque changement : « Annuler » revient ici. */
  const keep = () => { past.push([App.prefs.symbol, JSON.stringify(list())]); if (past.length > 50) past.shift(); };

  // ---------- pixels ↔ heure et prix ----------
  const px = q => ChartView.at(q);
  function point(x, y, magnet) {
    const m = ChartView.map(), i = m.index(x), k = magnet ? Drawings.snap(m.rows, i, y, m.y, SNAP) : null;
    return k || { t: Math.round(Drawings.toTime(m.rows, m.sec, i)), p: m.price(y) };
  }
  const textBox = (d, q) => { ctx.font = font(15); return { x: q[0].x - 4, y: q[0].y - 12, w: ctx.measureText(d.text).width + 8, h: 24 }; };
  const font = (n, w = 600) => `${w} ${n}px ` + getComputedStyle(document.body).fontFamily;

  // ---------- dessin ----------
  function paint() {
    requestAnimationFrame(paint);
    if ($('view-market').hidden || !window.ChartView) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1, m = ChartView.map();
    if (!w || !h) return;
    const key = m ? [w, h, m.w, m.h, m.x(0), m.x(100), m.price(0), m.price(100), m.rows.length, m.sec, App.prefs.symbol].join('|') : 'vide';
    if (key === last && !dirty) return;
    last = key; dirty = false;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    if (!m) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, m.w, m.h); ctx.clip();
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.textBaseline = 'middle';
    for (const d of list()) one(d, m, open && d.id === sel);
    if (draft) one(draft, m, true);
    ctx.restore();
  }
  function one(d, m, on) {
    const c = App.colors().chart, q = d.pts.map(px), col = c[d.color];
    if (q.some(z => z.x == null || z.y == null || !Number.isFinite(z.x + z.y))) return;
    ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = on ? 2.5 : 2;
    const path = (...z) => { ctx.beginPath(); z.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.stroke(); };
    const tag = (s, x, y, size) => { ctx.font = font(size); ctx.lineWidth = 4; ctx.strokeStyle = c.bg; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); };
    if (d.kind === 'line') path(...q);
    else if (d.kind === 'pencil') path(...q);
    else if (d.kind === 'arrow') {
      const [a, b] = q, r = Math.atan2(b.y - a.y, b.x - a.x), n = Math.min(14, Math.hypot(b.x - a.x, b.y - a.y) / 2), tip = s => ({ x: b.x - n * Math.cos(r + s), y: b.y - n * Math.sin(r + s) });
      path(a, b); path(tip(0.5), b, tip(-0.5));
    } else if (d.kind === 'hline') { path({ x: 0, y: q[0].y }, { x: m.w, y: q[0].y }); tag(App.price(d.pts[0].p), 8, q[0].y - 10, 12); }
    else if (d.kind === 'rect') {
      const x = Math.min(q[0].x, q[1].x), y = Math.min(q[0].y, q[1].y), w = Math.abs(q[1].x - q[0].x), h = Math.abs(q[1].y - q[0].y);
      ctx.globalAlpha = 0.14; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; ctx.strokeRect(x, y, w, h);
    } else if (d.kind === 'text') tag(d.text, q[0].x, q[0].y, 15);
    else if (d.kind === 'fibo') {
      const [x0, x1] = Drawings.span(q), lv = Drawings.fibo(d.pts[0], d.pts[1]), ys = lv.map(l => m.y(l.p));
      ctx.globalAlpha = 0.12; ctx.fillRect(x0, Math.min(ys[3], ys[4]), x1 - x0, Math.abs(ys[4] - ys[3])); // entre 0,5 et 0,618
      ctx.globalAlpha = 0.6; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); path(...q); ctx.setLineDash([]); ctx.globalAlpha = 1;
      lv.forEach((l, i) => { ctx.lineWidth = l.r === 0 || l.r === 1 || on ? 2 : 1.25; ctx.strokeStyle = col; path({ x: x0, y: ys[i] }, { x: x1, y: ys[i] }); });
      const side = x1 + 122 < m.w ? 1 : x0 > 122 ? -1 : 0, put = []; // prix à droite des lignes, sinon à gauche, sinon dessus
      for (const i of [6, 0, 3, 4, 2, 5, 1]) { // les plus utiles d'abord : on saute ceux qui se chevaucheraient
        if (put.some(y => Math.abs(y - ys[i]) < 13)) continue;
        put.push(ys[i]); ctx.textAlign = side < 0 ? 'right' : 'left';
        tag(`${String(lv[i].r).replace('.', t('dw.dot'))}  ${App.price(lv[i].p)}`, side > 0 ? x1 + 12 : side < 0 ? x0 - 12 : Math.max(4, x0 + 4), side ? ys[i] : ys[i] - 8, 11);
      }
      ctx.textAlign = 'left';
    }
    if (!on) return;
    ctx.lineWidth = 2;
    for (const z of grips(d, q, m)) { ctx.beginPath(); ctx.arc(z.x, z.y, 6, 0, 7); ctx.fillStyle = c.bg; ctx.fill(); ctx.strokeStyle = col; ctx.stroke(); }
  }
  /** Points à tirer. Trait libre et texte : on les déplace en entier. */
  const grips = (d, q, m) => (d.kind === 'pencil' || d.kind === 'text' ? [] : d.kind === 'hline' ? [{ x: m.w / 2, y: q[0].y }] : q);

  // ---------- doigt et souris ----------
  function hit(x, y, m) {
    const s = picked();
    if (s) { const i = grips(s, s.pts.map(px), m).findIndex(z => Math.hypot(z.x - x, z.y - y) < GRIP); if (i >= 0) return { d: s, grip: i }; }
    let best = null, n = HIT;
    for (const d of list()) { const q = d.pts.map(px), v = Drawings.distance(d, q, x, y, m.w, d.kind === 'text' ? textBox(d, q) : null); if (v < n || (v === n && best)) { n = v; best = d; } }
    return best && { d: best, grip: -1 };
  }
  /** true : le geste est pour nous, le graphique ne doit pas le voir. */
  function down(x, y) {
    const m = ChartView.map();
    if (!open || !m || x > m.w || y > m.h) return false;
    if (draft && draft.wait) { draft.pts[1] = point(x, y, true); drag = { x, y, mode: 'draw' }; draft.wait = false; dirty = true; return true; } // 2e appui : le point d'arrivée
    if (tool) {
      const a = point(x, y, tool !== 'pencil' && tool !== 'text');
      sel = null; drag = { x, y, mode: 'draw' };
      draft = { id: App.uid(), kind: tool, color, pts: Drawings.KINDS[tool] === 1 ? [a] : [a, Object.assign({}, a)] };
      if (tool === 'text') draft.text = t('dw.sample');
      dirty = true; return true;
    }
    const h = hit(x, y, m);
    if (!h) { if (sel) { sel = null; dirty = true; bar(); } return false; }
    sel = h.d.id; color = h.d.color;
    drag = { x, y, mode: 'move', grip: h.grip, from: h.d.pts.map(px), done: false };
    dirty = true; bar(); return true;
  }
  function move(x, y) {
    if (!drag) return;
    const far = Math.hypot(x - drag.x, y - drag.y);
    if (drag.mode === 'draw') {
      if (draft.kind === 'pencil') { const z = px(draft.pts[draft.pts.length - 1]); if (Math.hypot(z.x - x, z.y - y) >= 3 && draft.pts.length < Drawings.MAX_PTS) draft.pts.push(point(x, y)); } else draft.pts[draft.pts.length - 1] = point(x, y, draft.kind !== 'text');
      if (far > 8) drag.far = true;
    } else {
      const d = picked();
      if (!d || (!drag.done && far < 4)) return;
      if (!drag.done) { keep(); drag.done = true; }
      if (drag.grip >= 0) d.pts[drag.grip] = point(x, y, true);
      else d.pts = drag.from.map(z => point(z.x + x - drag.x, z.y + y - drag.y));
    }
    dirty = true;
  }
  function up() {
    const g = drag; drag = null;
    if (!g) return;
    if (g.mode === 'move') { if (g.done) save(); bar(); return; }
    // appui sans glisser avec un outil à 2 points : le prochain appui pose le 2e (comme à la souris sur TradingView)
    if (Drawings.KINDS[draft.kind] === 2 && !g.far) { const q = draft.pts.map(px); if (Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y) < 8) { draft.wait = true; hint(); return; } }
    const d = draft; draft = null; dirty = true;
    if (d.kind === 'pencil' && d.pts.length < 3) return;
    if (list().length >= Drawings.MAX) { hint('dw.full'); return; }
    keep(); delete d.wait; list().push(d); sel = d.id; tool = null; save(); bar();
    if (d.kind === 'text') { $('dw-text').focus(); $('dw-text').select(); }
  }
  const cancel = () => { drag = draft = null; dirty = true; };

  function listen(wrap) {
    const at = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, stop = e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
    const o = { capture: true, passive: false };
    wrap.addEventListener('touchstart', e => {
      if (e.touches.length > 1) { if (drag) cancel(); return; } // deux doigts : zoom du graphique
      if (down(...at(e.touches[0]))) { touch = Date.now(); stop(e); }
    }, o);
    wrap.addEventListener('touchmove', e => { if (drag) { stop(e); move(...at(e.touches[0])); } }, o);
    wrap.addEventListener('touchend', e => { if (drag) { stop(e); up(); } }, o);
    wrap.addEventListener('touchcancel', cancel, o);
    wrap.addEventListener('mousedown', e => { if (e.button === 0 && Date.now() - touch > 800 && down(...at(e))) stop(e); }, o);
    window.addEventListener('mousemove', e => { if (drag) move(...at(e)); else if (draft && draft.wait) { draft.pts[1] = point(...at(e), true); dirty = true; } }, o);
    window.addEventListener('mouseup', e => { if (drag) { stop(e); up(); } }, o);
    window.addEventListener('keydown', e => {
      if (!open || $('view-market').hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') { cancel(); tool = sel = null; bar(); } else if (e.key === 'Delete' || e.key === 'Backspace') { if (picked()) { e.preventDefault(); remove(); } } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    });
  }

  // ---------- barre d'outils ----------
  function undo() {
    if (draft) { cancel(); hint(); return; }
    const i = past.map(p => p[0]).lastIndexOf(App.prefs.symbol);
    if (i < 0) return;
    all[App.prefs.symbol] = JSON.parse(past.splice(i, 1)[0][1]); sel = null; save(); bar();
  }
  function remove() { if (!picked()) return; keep(); all[App.prefs.symbol] = list().filter(d => d.id !== sel); sel = null; save(); bar(); }
  function hint(k) { $('dw-hint').textContent = t(k || (draft && draft.wait ? 'dw.second' : tool ? 'dw.t.' + tool : picked() ? (/pencil|text/.test(picked().kind) ? 'dw.moving' : 'dw.picked') : list().length ? 'dw.pick' : 'dw.start')); }
  function bar() {
    const d = picked(), box = $('draw-bar');
    $('dw-open').setAttribute('aria-pressed', String(open)); box.hidden = !open;
    if (!open) return;
    for (const b of box.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    for (const b of box.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed', String(b.dataset.color === (d ? d.color : color)));
    $('dw-undo').disabled = !past.some(p => p[0] === App.prefs.symbol); $('dw-del').disabled = !d; $('dw-clear').disabled = !list().length;
    const f = $('dw-text'); f.hidden = !d || d.kind !== 'text'; if (!f.hidden && document.activeElement !== f) f.value = d.text;
    hint();
  }
  function build() {
    const row = (cls, html) => `<div class="${cls}">${html}</div>`;
    const name = k => t('dw.n.' + k);
    $('dw-open').innerHTML = svg('<path d="m4 20 1-5L16 4l4 4L9 19z"/><path d="m13 7 4 4"/>');
    $('dw-open').setAttribute('aria-label', t('dw.open')); $('dw-open').title = t('dw.open');
    $('draw-bar').innerHTML = `<input id="dw-text" type="text" maxlength="${Drawings.MAX_TEXT}" autocomplete="off" aria-label="${name('text')}" hidden>` + row('tools', Object.keys(TOOLS).map(k => `<button type="button" data-tool="${k}" aria-label="${name(k)}" title="${name(k)}">${svg(TOOLS[k])}</button>`).join(''))
      + '<p id="dw-hint" class="fine" aria-live="polite"></p>'
      + row('dw-row', Drawings.COLORS.map(k => `<button type="button" class="dot" data-color="${k}" aria-label="${t('dw.c.' + k)}"><i style="background:${App.colors().chart[k]}"></i></button>`).join('')
        + `<span></span><button type="button" id="dw-undo" aria-label="${t('dw.undo')}" title="${t('dw.undo')}">${svg(ACTS.undo)}</button><button type="button" id="dw-del" aria-label="${t('dw.del')}" title="${t('dw.del')}">${svg(ACTS.del)}</button><button type="button" id="dw-clear" class="text">${t('dw.clear')}</button>`);
    bar(); dirty = true;
  }
  function click(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tool) { cancel(); tool = tool === b.dataset.tool ? null : b.dataset.tool; sel = null; } else if (b.dataset.color) { color = b.dataset.color; const d = picked(); if (d && d.color !== color) { keep(); d.color = color; save(); } } else if (b.id === 'dw-undo') return undo(); else if (b.id === 'dw-del') return remove(); else if (b.id === 'dw-clear') { if (!window.confirm(t('dw.confirm', { c: App.coin() }))) return; keep(); all[App.prefs.symbol] = []; sel = null; save(); }
    dirty = true; bar();
  }
  function typed(e) {
    const d = picked(), v = e.target.value.trim().slice(0, Drawings.MAX_TEXT);
    if (!d || d.kind !== 'text' || !v || v === d.text) return;
    d.text = v; save();
  }

  App.on('start', () => {
    canvas = $('draw'); ctx = canvas.getContext('2d');
    listen(document.querySelector('.chart-wrap'));
    $('dw-open').addEventListener('click', () => { open = !open; cancel(); tool = sel = null; bar(); });
    $('draw-bar').addEventListener('click', click);
    $('draw-bar').addEventListener('input', e => { if (e.target.id === 'dw-text') typed(e); });
    $('draw-bar').addEventListener('keydown', e => { if (e.target.id === 'dw-text' && e.key === 'Enter') e.target.blur(); });
    build(); paint();
  });
  App.on('symbol', () => { cancel(); sel = null; bar(); });
  App.on('theme', () => { if (canvas) build(); });
  I18n.onChange(() => { if (canvas) build(); });
})();
