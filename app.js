/* Coquille de l'app : préférences, mode Spot / Long-Short, actif, langue, thème, onglets, mode hors ligne. */
(function () {
  'use strict';

  const PREF_KEY = 'zones-trading-prefs';
  const TABS = ['chart', 'strategy', 'settings'];
  const prefs = {
    symbol: 'BTCUSDT', interval: '1h', impulse: '1.8', alerts: false, lang: null, tab: 'chart',
    mode: 'spot',                    // spot | ls
    theme: Object.assign({}, Theme.DEFAULT),
    positions: {},                   // { BTCUSDT: { entry, time } } — achats Spot déclarés
  };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (e) { /* stockage indisponible */ }
  if (!['BTCUSDT', 'ETHUSDT'].includes(prefs.symbol)) prefs.symbol = 'BTCUSDT';
  if (!['spot', 'ls'].includes(prefs.mode)) prefs.mode = 'spot';
  if (!TABS.includes(prefs.tab)) prefs.tab = 'chart';
  if (!prefs.theme || typeof prefs.theme !== 'object') prefs.theme = Object.assign({}, Theme.DEFAULT);
  if (!prefs.positions || typeof prefs.positions !== 'object') prefs.positions = {};
  if (!prefs.lang) prefs.lang = /^fr\b/i.test(navigator.language || '') ? 'fr' : 'en';

  const handlers = {};
  let colors = Theme.resolve(prefs.theme);

  const App = {
    prefs,
    save() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } },
    on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); },
    emit(evt, v) { (handlers[evt] || []).forEach(fn => fn(v)); },
    symbolName(sym) { return { BTCUSDT: 'BTC/USDT', ETHUSDT: 'ETH/USDT' }[sym || prefs.symbol]; },
    // nombres et dates selon la langue
    num(x, d = 2) { return x.toLocaleString(I18n.locale(), { minimumFractionDigits: d, maximumFractionDigits: d }); },
    price(x) { return App.num(x, 2); },
    pct(x, d = 2) { return (x > 0 ? '+' : '') + App.num(x, d) + ' %'; },
    date(t, withTime = true) {
      const o = withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' };
      return new Date(t * 1000).toLocaleString(I18n.locale(), o);
    },
    // durée lisible à partir d'un nombre de secondes
    duration(sec) {
      if (sec < 3600) return I18n.t('dur.m', { n: Math.max(1, Math.round(sec / 60)) });
      if (sec < 2 * 86400) return I18n.t('dur.h', { n: Math.round(sec / 3600) });
      return I18n.t('dur.d', { n: App.num(sec / 86400, sec < 10 * 86400 ? 1 : 0) });
    },
    setSeg(seg, value) {
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === value)));
    },

    // ---------- thème ----------
    colors() { return colors; },
    setTheme(patch) {
      prefs.theme = patch === null ? Object.assign({}, Theme.DEFAULT) : Object.assign({}, prefs.theme, patch);
      App.save();
      App.applyTheme();
    },
    applyTheme() {
      colors = Theme.resolve(prefs.theme);
      const root = document.documentElement.style;
      for (const [k, v] of Object.entries(colors.vars)) root.setProperty(k, v);
      root.setProperty('color-scheme', colors.scheme);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', colors.vars['--bg']);
      // barre d'état de l'iPhone (app installée) : texte sombre sur le thème Clair
      const bar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
      if (bar) bar.setAttribute('content', colors.scheme === 'light' ? 'default' : 'black-translucent');
      App.emit('theme', colors);
    },

    // ---------- position Spot déclarée ----------
    position(sym) { const p = prefs.positions[sym || prefs.symbol]; return p && p.entry > 0 ? p : null; },
    setPosition(sym, p) {
      if (p) prefs.positions[sym] = { entry: p.entry, time: p.time || Math.floor(Date.now() / 1000) };
      else delete prefs.positions[sym];
      App.save();
      App.emit('position', sym);
    },

    setMode(mode) {
      if (!['spot', 'ls'].includes(mode)) return;
      prefs.mode = mode; App.save();
      document.body.classList.toggle('mode-spot', mode === 'spot');
      document.body.classList.toggle('mode-ls', mode === 'ls');
      App.setSeg(document.getElementById('modes'), mode);
      App.emit('mode', mode);
    },
    showTab: null,

    start() {
      const $ = id => document.getElementById(id);
      App.applyTheme();

      // langue
      I18n.setLang(prefs.lang);
      App.setSeg($('langs'), prefs.lang);
      $('langs').addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || b.dataset.v === prefs.lang) return;
        prefs.lang = b.dataset.v; App.save();
        App.setSeg($('langs'), prefs.lang);
        I18n.setLang(prefs.lang);
      });

      // mode
      document.body.classList.add(prefs.mode === 'spot' ? 'mode-spot' : 'mode-ls');
      App.setSeg($('modes'), prefs.mode);
      $('modes').addEventListener('click', e => {
        const b = e.target.closest('button');
        if (b && b.dataset.v !== prefs.mode) App.setMode(b.dataset.v);
      });

      // actif
      App.setSeg($('symbols'), prefs.symbol);
      $('symbols').addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || b.dataset.v === prefs.symbol) return;
        prefs.symbol = b.dataset.v; App.save();
        App.setSeg($('symbols'), prefs.symbol);
        App.emit('symbol', prefs.symbol);
      });

      // onglets
      const showTab = tab => {
        prefs.tab = TABS.includes(tab) ? tab : 'chart'; App.save();
        for (const k of TABS) $('view-' + k).hidden = prefs.tab !== k;
        $('tabs').querySelectorAll('button').forEach(b =>
          b.dataset.tab === prefs.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
        App.emit('tab', prefs.tab);
        window.scrollTo(0, 0);
      };
      App.showTab = showTab;
      $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); });

      // indication d'installation sur iPhone/iPad (Safari, pas encore installée)
      const standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      $('install-hint').hidden = !(ios && !standalone);

      App.emit('start');
      showTab(prefs.tab);

      // mode hors ligne / installation (uniquement servi en https ou localhost)
      if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
        navigator.serviceWorker.register('sw.js').catch(() => { /* facultatif */ });
      }
    },
  };
  window.App = App;
})();
