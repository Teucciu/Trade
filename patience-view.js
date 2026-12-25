/*
 * « Le prix monte sans vous ? » : rappel affiché sur l'accueil quand on attend la zone et que le prix a pris 2 % en 24 h, avec
 * la différence, sur 12 mois, entre attendre vers 80 % et acheter vers 75 % (patience.js). Même graphique dans Stratégie.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const RISE = 2, QUIET = 3 * 864e5; // % en 24 h ; après « Compris », pas de rappel pendant 3 jours
  const data = () => (App.cfg().allIn ? AllIn.patience : Patience), ALL = { 'pt.wait': 'pt.waitA', 'pt.text': 'pt.textA', 'pt.h': 'pt.hA', 'pt.short': 'pt.shortA' }, say = k => t(App.cfg().allIn ? ALL[k] : k); // en ALL IN : sa propre règle
  let shown = '';

  /** Deux courbes et leurs chiffres ; glisser le doigt donne les gains au mois touché. */
  function difference() {
    const P = data(), k = App.cfg().totalEur / P.capital, a = P.wait.curve, b = P.now.curve, end = a.length - 1, W = 340, H = 150, hi = Math.max(...a, ...b), c = App.colors().chart;
    const X = i => (i / end) * (W - 10) + 5, Y = v => 10 + (1 - v / hi) * (H - 34), path = q => q.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
    const root = el('div', 'versus'), head = el('p', 'fine'), keys = el('div', 'keys'), val = {};
    for (const s of ['wait', 'now']) { const r = el('p', s); val[s] = el('b'); r.append(el('i'), el('span', '', s === 'wait' ? say('pt.wait') : t('pt.now')), val[s]); keys.append(r); }
    const g = el('div'), month = m => Math.round((m * 365) / 12 / P.step);
    g.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="equity" role="img" aria-label="${t('pt.aria', { w: say('pt.wait'), a: App.eur(a[end] * k), b: App.eur(b[end] * k) })}"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="${c.line}"/>`
      + `<path d="${path(b)}" fill="none" stroke="${c.text}" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/><path d="${path(a)}" fill="none" stroke="${c.accent}" stroke-width="2.5" stroke-linejoin="round"/>`
      + `<line class="at" y1="4" y2="${Y(0)}" stroke="${c.text}" stroke-width="1"/><circle class="da" r="4" fill="${c.accent}" stroke="${c.bg}" stroke-width="2"/><circle class="db" r="4" fill="${c.text}" stroke="${c.bg}" stroke-width="2"/>`
      + [3, 6, 9, 12].map(m => `<text x="${X(Math.min(end, month(m)))}" y="${H - 4}" font-size="11" fill="${c.text}" text-anchor="${m === 12 ? 'end' : 'middle'}">${t('pt.months', { n: m })}</text>`).join('') + '</svg>';
    const svg = g.firstChild, at = i => {
      head.textContent = t('pt.after', { n: Math.max(1, Math.round((i * P.step * 12) / 365)) });
      val.wait.textContent = App.eur(a[i] * k); val.now.textContent = App.eur(b[i] * k);
      const l = svg.querySelector('.at'); l.setAttribute('x1', X(i)); l.setAttribute('x2', X(i)); l.style.opacity = i === end ? 0 : 0.6;
      for (const [q, v] of [['.da', a], ['.db', b]]) { const d = svg.querySelector(q); d.setAttribute('cx', X(i)); d.setAttribute('cy', Y(v[i])); }
    };
    const move = e => { const r = svg.getBoundingClientRect(); at(Math.max(month(1), Math.min(end, Math.round((((e.clientX - r.left) / r.width) * W - 5) / (W - 10) * end)))); };
    svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
    for (const q of ['pointerleave', 'pointercancel']) svg.addEventListener(q, () => at(end));
    at(end);
    const facts = el('dl', 'facts');
    for (const [q, v] of [[t('pt.lose'), t('pt.loseV', { a: P.wait.lose, b: P.now.lose })], [t('pt.better'), t('pt.betterV', { n: P.better })]]) { const r = el('div'); r.append(el('dt', '', q), el('dd', '', v)); facts.append(r); }
    root.append(head, keys, svg, facts, el('p', 'fine', say('pt.short')), el('p', 'fine', t('pt.note', { n: P.n, k: App.eur(App.cfg().totalEur, false) })));
    return root;
  }

  function due(s) {
    if (!s || !s.rb || !s.price || s.held.length || !s.verdict || s.verdict.kind === 'buy') return false;
    if (Date.now() - (App.prefs.patience || 0) < QUIET) return false;
    const h1 = Feed.get(App.prefs.symbol).h1, ref = h1 && h1.length > 24 ? h1[h1.length - 25].close : null;
    return !!ref && (s.price / ref - 1) * 100 >= RISE;
  }
  function remind(s) {
    const box = $('patience'), on = due(s), key = on ? [I18n.getLang(), App.cfg().totalEur, App.cfg().allIn, JSON.stringify(App.prefs.theme)].join() : '';
    if (key === shown) return; // ne pas refermer le graphique ouvert
    shown = key; box.hidden = !on; box.textContent = '';
    if (!on) return;
    const d = el('details'), ok = el('button', 'line', t('pt.ok')); ok.type = 'button'; ok.id = 'pt-ok';
    d.append(el('summary', '', t('pt.show')), difference());
    ok.addEventListener('click', () => { App.prefs.patience = Date.now(); App.save(); remind(null); });
    box.append(el('h2', '', t('pt.title')), el('p', '', say('pt.text')), d, ok);
  }
  function lesson() {
    if ($('view-strategy').hidden) return;
    $('st-patience').textContent = ''; $('st-patience').append(el('p', '', say('pt.text')), difference()); $('st-patience-h').textContent = say('pt.h');
  }

  const all = () => { remind(HomeView.state()); lesson(); };
  App.on('home', remind);
  for (const e of ['tab', 'theme', 'capital']) App.on(e, all);
  I18n.onChange(all);
})();
