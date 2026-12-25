/* Réglages : une ligne par sujet, avec sa valeur : capital, liaison (sync-view.js), notifications (push-view.js), apparence, langue (app.js), version. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const prefs = App.prefs;

  function build() {
    // thèmes : aperçu fond + deux bougies
    const themes = $('themes');
    for (const [id, th] of Object.entries(Theme.THEMES)) {
      const b = el('button', 'theme-opt');
      b.type = 'button'; b.dataset.v = id;
      const prev = el('span', 'theme-prev');
      prev.style.background = th.bg;
      const bars = [[10, 22, 'up'], [22, 14, 'down'], [34, 26, 'up']];
      for (const [left, h, kind] of bars) {
        const i = el('i'); i.dataset.kind = kind;
        i.style.left = left + 'px'; i.style.height = h + 'px'; i.style.bottom = (kind === 'up' ? 10 : 18) + 'px';
        prev.appendChild(i);
      }
      const name = el('span'); name.dataset.i18n = 'th.' + id; name.textContent = t('th.' + id);
      b.append(prev, name);
      themes.appendChild(b);
    }
    themes.addEventListener('click', e => { const b = e.target.closest('button'); if (b) App.setTheme({ theme: b.dataset.v }); });

    // accents
    const acc = $('accents');
    for (const c of Theme.ACCENTS) {
      const b = el('button', 'swatch');
      b.type = 'button'; b.dataset.v = c; b.style.background = c; b.setAttribute('aria-label', c);
      acc.appendChild(b);
    }
    const custom = el('label', 'swatch-custom');
    const input = el('input'); input.type = 'color'; input.id = 'accent-custom'; input.setAttribute('aria-label', t('set.custom'));
    custom.title = t('set.custom'); custom.appendChild(input);
    acc.appendChild(custom);
    acc.addEventListener('click', e => { const b = e.target.closest('button'); if (b) App.setTheme({ accent: b.dataset.v }); });
    input.addEventListener('input', () => App.setTheme({ accent: input.value }));

    // bougies : préréglages (effacent les couleurs personnalisées) + sélecteurs
    const cdl = $('candles');
    for (const [id, c] of Object.entries(Theme.CANDLES)) {
      const b = el('button', 'candle-opt');
      b.type = 'button'; b.dataset.v = id;
      const ic = el('span', 'cdl');
      [[c.up, 18], [c.down, 12], [c.up, 22]].forEach(([col, h]) => { const i = el('i'); i.style.background = col; i.style.height = h + 'px'; ic.appendChild(i); });
      const name = el('span'); name.dataset.i18n = 'cd.' + id; name.textContent = t('cd.' + id);
      b.append(ic, name);
      cdl.appendChild(b);
    }
    cdl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) App.setTheme({ candles: b.dataset.v, up: null, down: null }); });
    $('up-color').addEventListener('input', e => App.setTheme({ up: e.target.value }));
    $('down-color').addEventListener('input', e => App.setTheme({ down: e.target.value }));
    $('theme-reset').addEventListener('click', () => App.setTheme(null));
  }

  let built = false;
  function sync(colors) {
    if (!built) return;
    const s = Object.assign({}, Theme.DEFAULT, prefs.theme);
    $('themes').querySelectorAll('button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.v === s.theme));
      b.querySelectorAll('i').forEach(i => { i.style.background = i.dataset.kind === 'up' ? colors.chart.up : colors.chart.down; });
    });
    const accent = colors.vars['--accent'];
    let preset = false;
    $('accents').querySelectorAll('button').forEach(b => {
      const on = b.dataset.v.toLowerCase() === accent; preset = preset || on;
      b.setAttribute('aria-pressed', String(on));
    });
    $('accent-custom').value = accent;
    $('accent-custom').parentNode.classList.toggle('on', !preset);
    const customCandles = Theme.isHex(s.up) || Theme.isHex(s.down);
    $('candles').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!customCandles && b.dataset.v === s.candles)));
    $('up-color').value = colors.chart.up;
    $('down-color').value = colors.chart.down;
  }

  function capital() {
    const v = Ladder.normalize({ totalEur: $('capital').value }).totalEur;
    $('capital').value = App.num(v, 0);
    if (v !== prefs.capital) { prefs.capital = v; App.save(); App.emit('capital'); }
    split();
  }
  function split() {
    const c = App.cfg();
    $('capital-label').textContent = t(c.allIn ? 'set.amountA' : 'set.amount');
    $('capital-split').textContent = c.allIn ? t('set.whole') : t('set.split', { a: App.eur(Ladder.trancheEur(c), false) });
    $('sv-capital').textContent = App.eur(c.totalEur, false);
    $('sv-look').textContent = t('th.' + Object.assign({}, Theme.DEFAULT, prefs.theme).theme);
  }
  /** Version vraiment installée sur cet appareil : le nom du cache de sw.js. */
  let asked = 0;
  async function version() {
    const my = ++asked; let v = null, live = null; // deux lectures qui se croisent : seule la dernière écrit
    try { v = (await caches.keys()).map(x => (/^zones-(v\d+)/.exec(x) || [])[1]).filter(Boolean).pop(); } catch (e) { /* stockage refusé */ }
    if (!v || my !== asked) return;
    if (!$('sv-about').textContent) $('sv-about').textContent = t('set.version', { v });
    try { live = (/VERSION = '(v\d+)'/.exec(await (await fetch('sw.js', { cache: 'no-store' })).text()) || [])[1]; } catch (e) { /* hors ligne */ }
    if (live && my === asked) $('sv-about').textContent = t(live === v ? 'set.latest' : 'set.newer', { v, n: live });
  }

  App.on('start', () => {
    build(); built = true; sync(App.colors());
    $('capital').value = App.num(prefs.capital, 0); split();
    $('capital').addEventListener('change', capital);
    $('capital').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  });
  App.on('capital', () => { $('capital').value = App.num(prefs.capital, 0); split(); }); // changé sur un autre appareil
  App.on('theme', c => { sync(c); if (built) split(); });
  App.on('tab', x => { if (x === 'settings') { split(); version(); } });
  I18n.onChange(() => { if ($('accent-custom')) { $('accent-custom').parentNode.title = t('set.custom'); $('accent-custom').setAttribute('aria-label', t('set.custom')); } if ($('capital')) { $('capital').value = App.num(prefs.capital, 0); split(); } if (!$('view-settings').hidden) version(); });
})();
