/* Coquille de l'app : préférences, actif BTC/ETH, langue, onglets, mode hors ligne. */
(function () {
  'use strict';

  const PREF_KEY = 'zones-trading-prefs';
  const prefs = { symbol: 'BTCUSDT', interval: '1h', impulse: '1.8', alerts: false, lang: null, tab: 'chart' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (e) { /* stockage indisponible */ }
  if (!['BTCUSDT', 'ETHUSDT'].includes(prefs.symbol)) prefs.symbol = 'BTCUSDT';
  if (!prefs.lang) prefs.lang = /^fr\b/i.test(navigator.language || '') ? 'fr' : 'en';

  const handlers = {};
  const App = {
    prefs,
    save() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } },
    on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); },
    emit(evt, v) { (handlers[evt] || []).forEach(fn => fn(v)); },
    symbolName(sym) { return { BTCUSDT: 'BTC/USDT', ETHUSDT: 'ETH/USDT' }[sym || prefs.symbol]; },
    // nombres et dates selon la langue
    num(x, d = 2) { return x.toLocaleString(I18n.locale(), { minimumFractionDigits: d, maximumFractionDigits: d }); },
    price(x) { return App.num(x, 2); },
    date(t, withTime = true) {
      const o = withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' };
      return new Date(t * 1000).toLocaleString(I18n.locale(), o);
    },
    setSeg(seg, value) {
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === value)));
    },

    start() {
      const $ = id => document.getElementById(id);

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
        prefs.tab = tab === 'strategy' ? 'strategy' : 'chart'; App.save();
        $('view-chart').hidden = prefs.tab !== 'chart';
        $('view-strategy').hidden = prefs.tab !== 'strategy';
        $('tabs').querySelectorAll('button').forEach(b =>
          b.dataset.tab === prefs.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
        App.emit('tab', prefs.tab);
        window.scrollTo(0, 0);
      };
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
