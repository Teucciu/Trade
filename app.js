/* Coquille de l'app : préférences, actif, langue, thème, onglets, mode hors ligne. */
(function () {
  'use strict';

  const PREF_KEY = 'zones-trading-prefs';
  const TABS = ['market', 'strategy', 'journal', 'settings'];
  const INTERVALS = ['15m', '1h', '4h', '1d'];
  const SYMBOLS = ['BTCUSDT', 'ETHUSDT'];

  let saved = {}, raw = null;
  try { raw = localStorage.getItem(PREF_KEY); saved = JSON.parse(raw || '{}') || {}; } catch (e) { /* stockage indisponible */ }
  if (raw && saved.v !== 23) { try { localStorage.setItem('zones-prefs-v22', raw); } catch (e) { /* copie de sécurité facultative */ } }
  const prefs = Migrate.v23(saved);
  if (!SYMBOLS.includes(prefs.symbol)) prefs.symbol = SYMBOLS[0];
  if (!INTERVALS.includes(prefs.interval)) prefs.interval = '1h';
  if (!TABS.includes(prefs.tab)) prefs.tab = 'market';
  if (!prefs.lang) prefs.lang = /^fr\b/i.test(navigator.language || '') ? 'fr' : 'en';

  const handlers = {};
  let colors = Theme.resolve(prefs.theme);
  const $ = id => document.getElementById(id);

  const App = {
    prefs, SYMBOLS,
    save() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } App.emit('saved'); },
    on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); },
    emit(evt, v) { (handlers[evt] || []).forEach(fn => fn(v)); },

    coin(sym) { return (sym || prefs.symbol).replace(/USDT$/, ''); },
    cfg() { return Ladder.normalize({ totalEur: prefs.capital, allIn: prefs.allIn }); },
    /** Chance (%) exigée pour acheter la crypto affichée, dans le mode choisi. */
    need() { return Rebound.need(App.cfg(), prefs.symbol); },
    held(sym) { const s = sym || prefs.symbol; return (prefs.held[s] = prefs.held[s] || []); },
    rate() { return prefs.eur && prefs.eur.rate > 0 ? prefs.eur.rate : null; },

    // nombres et dates selon la langue
    num(x, d = 2) { return x.toLocaleString(I18n.locale(), { minimumFractionDigits: d, maximumFractionDigits: d }); },
    price(x) { return App.num(x, x >= 10000 ? 0 : x >= 1000 ? 1 : 2); },
    exact(x, sym) { return App.num(x, (sym || prefs.symbol) === 'BTCUSDT' ? 1 : 2); },
    pct(x, d = 1) { const r = +Math.abs(x).toFixed(d); return (r === 0 ? '' : x > 0 ? '+' : '−') + App.num(r, d) + App.per(); },
    per: () => (I18n.getLang() === 'en' ? '%' : '\u00a0%'), // signe pour cent, selon la langue
    eur(x, sign = true) { const r = Math.round(Math.abs(x)); return (sign && r ? (x > 0 ? '+' : '−') : '') + App.num(r, 0) + '\u00a0€'; },
    date(t, withTime = true) {
      const o = withTime ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' };
      return new Date(t * 1000).toLocaleString(I18n.locale(), o);
    },
    duration(sec) {
      if (sec < 3600) return I18n.t('dur.m', { n: Math.max(1, Math.round(sec / 60)) });
      if (sec < 2 * 86400) return I18n.t('dur.h', { n: Math.round(sec / 3600) });
      return I18n.t('dur.d', { n: Math.round(sec / 86400) });
    },
    readNumber(v) { return Number(String(v).replace(/[\s  ]/g, '').replace(',', '.')); },
    uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
    setSeg(seg, value) { seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === value))); },
    async copy(text, btn) {
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
        const a = document.createElement('textarea'); a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
        (btn.closest('dialog') || document.body).appendChild(a); a.select();
        try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        a.remove();
      }
      if (!ok) return;
      btn.classList.add('done');
      clearTimeout(btn._t);
      btn._t = setTimeout(() => btn.classList.remove('done'), 1400);
    },

    // ---------- thème ----------
    colors() { return colors; },
    setTheme(patch) {
      prefs.theme = patch === null ? Object.assign({}, Theme.DEFAULT) : Object.assign({}, prefs.theme, patch);
      App.save(); App.applyTheme();
    },
    applyTheme() {
      colors = Theme.resolve(prefs.theme);
      const root = document.documentElement.style;
      for (const [k, v] of Object.entries(colors.vars)) root.setProperty(k, v);
      root.setProperty('color-scheme', colors.scheme);
      document.querySelector('meta[name="theme-color"]').setAttribute('content', colors.vars['--bg']);
      // barre d'état de l'iPhone (app installée) : texte sombre sur le thème Clair
      document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').setAttribute('content', colors.scheme === 'light' ? 'default' : 'black-translucent');
      App.emit('theme', colors);
    },

    setSymbol(sym) {
      if (sym === prefs.symbol) return;
      prefs.symbol = sym; App.save();
      App.setSeg($('symbols'), sym);
      App.emit('symbol', sym);
    },

    showTab(tab) {
      prefs.tab = TABS.includes(tab) ? tab : 'market'; App.save();
      for (const k of TABS) $('view-' + k).hidden = prefs.tab !== k;
      $('tabs').querySelectorAll('button').forEach(b => (b.dataset.tab === prefs.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
      App.pickers();
      App.emit('tab', prefs.tab);
      window.scrollTo(0, 0);
    },
    /** Choix de la crypto en haut : seulement là où il change quelque chose. */
    pickers() {
      $('symbols').hidden = !(prefs.tab === 'market' || (prefs.tab === 'strategy' && !prefs.allIn));
      $('jr-scope').hidden = prefs.tab !== 'journal';
    },

    /** Nouvelle version : cherchée à l'ouverture et au retour dans l'app (10 min au plus tôt), affichée à l'ouverture ou au retour, jamais pendant une saisie. */
    update() {
      const sw = navigator.serviceWorker, born = Date.now();
      let reg = null, asked = born, known = !!sw.controller, waiting = false;
      const swap = back => { if (waiting && (back || Date.now() - born < 15000) && !document.querySelector('dialog[open], #view-journal:not([hidden]) form:not([hidden])')) location.reload(); };
      sw.addEventListener('controllerchange', () => { if (!known) { known = true; return; } waiting = true; swap(document.hidden); });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        if (waiting) swap(true);
        else if (reg && Date.now() - asked > 600e3) { asked = Date.now(); reg.update().catch(() => { /* hors ligne */ }); }
      });
      sw.register('sw.js').then(r => { reg = r; }).catch(() => { /* facultatif */ });
    },

    start() {
      App.save();
      App.applyTheme();
      I18n.setLang(prefs.lang);
      App.setSeg($('langs'), prefs.lang);
      $('langs').addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || b.dataset.v === prefs.lang) return;
        prefs.lang = b.dataset.v; App.save();
        App.setSeg($('langs'), prefs.lang);
        I18n.setLang(prefs.lang);
      });
      App.setSeg($('symbols'), prefs.symbol);
      $('symbols').addEventListener('click', e => { const b = e.target.closest('button'); if (b) App.setSymbol(b.dataset.v); });
      $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) App.showTab(b.dataset.tab); });

      // indication d'installation sur iPhone / iPad (Safari, pas encore installée)
      const standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      $('install-hint').hidden = !(ios && !standalone);

      // feuilles (dialog) : un appui en dehors ou sur la croix ferme
      document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));

      App.on('capital', App.pickers);
      App.emit('start');
      App.showTab(prefs.tab);
      if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) App.update();
    },
  };
  window.App = App;
})();
