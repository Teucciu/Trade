/*
 * Carte « Trade de l'app » (accueil, onglet Marché) : le trade que l'app propose en direct avec la strategy Spot active.
 * Même calcul que les trades en vert du Journal (apptrade.js) : position en cours, sinon prochain achat proposé.
 * Bougies de l'intervalle de la strategy depuis le début du mois, complétées toutes les minutes.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const STAKE = 5000;
  const data = {};     // sym → { key, candles, status, at, run, prop }
  const eurStr = x => (x > 0 ? '+' : x < 0 ? '−' : '') + App.num(Math.abs(x), 0) + ' €';
  const cls = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');
  const stratKey = s => JSON.stringify([s.interval, s.lookback, s.minTouches, s.tolerance, s.minProfitPct, s.avoidDowntrend, s.confirm, s.stopPct, s.feePct, s.trendDays]);
  const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  const lower = x => x.charAt(0).toLowerCase() + x.slice(1);
  const livePrice = () => { const st = window.ChartView ? ChartView.state() : null; return st && st.price != null ? st.price : null; };

  async function load() {
    const sym = prefs.symbol, s = Strategies.activeSpot(), from = monthStart();
    const key = stratKey(s) + '|' + from;
    let d = data[sym];
    if (!d || d.key !== key) d = data[sym] = { key, candles: null, status: 'loading' };
    if (d.busy) return;
    d.busy = true;
    if (sym === prefs.symbol) render();
    try {
      const step = Market.INTERVAL_MS[s.interval];
      if (!d.candles) {
        const warm = Math.max(250, s.lookback || 300) * step;
        d.candles = (await Market.fetchHistory(sym, s.interval, from - warm, null, 60000)).candles;
      } else d.candles = AppTrade.merge(d.candles, await Market.fetchCandles(sym, s.interval, 5));
      d.run = AppTrade.run(d.candles, s, from / 1000, STAKE);
      const closed = d.candles.filter(k => k.time * 1000 + step <= Date.now());
      const last = d.candles[d.candles.length - 1];
      d.prop = d.run.open ? null : AppTrade.proposal(closed, (sym === prefs.symbol && livePrice()) || last.close, s);
      d.status = 'ok';
      d.at = Date.now();
    } catch (e) { if (d.status !== 'ok') d.status = 'error'; }
    d.busy = false;
    if (sym === prefs.symbol) { render(); App.emit('ladder'); }
  }

  function kv(dl, rows) {
    dl.textContent = '';
    for (const [k, v, c] of rows) {
      if (v == null) continue;
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v;
      if (c) dd.className = c;
      dl.append(dt, dd);
    }
  }

  const stakeUsdt = () => (prefs.eur && prefs.eur.rate > 0 ? STAKE / prefs.eur.rate : null);
  let mainKey = '';
  function render() {
    const box = $('at');
    if (!box) return;
    const s = Strategies.activeSpot(), d = data[prefs.symbol], price = livePrice();
    $('at-strat').textContent = s.name;
    $('at-lead').textContent = t('at.lead', { name: s.name, stake: App.num(STAKE, 0) });
    const main = $('at-main'), order = $('at-order');
    let mainTxt = '', mainCls = 'at-main', rows = [], ord = null;
    if (!d || d.status === 'loading') mainTxt = t('at.loading');
    else if (d.status === 'error') mainTxt = t('at.error');
    else if (d.run.open) {
      const o = d.run.open, fee = s.feePct / 100;
      const pnlPct = price != null ? ((price / o.entry) * (1 - fee) ** 2 - 1) * 100 : o.pnlPct;
      mainTxt = t('at.open', { entry: App.price(o.entry), d: App.date(o.entryTime) });
      mainCls += ' open';
      rows = [
        [t('at.target'), `${App.price(o.target)} (${App.pct(((o.target / o.entry) * (1 - fee) ** 2 - 1) * 100, 1)})`],
        [t('at.stop'), o.stop ? `${App.price(o.stop)} (−${App.num(s.stopPct, 1)} %)` : t('sp.noStop')],
        [t('at.now'), `${App.pct(pnlPct, 2)} · ${eurStr((STAKE * pnlPct) / 100)}`, cls(pnlPct)],
      ];
    } else {
      const p = d.prop, iv = s.interval;
      const dist = p.entry && price != null ? Math.max(0, (price / p.entry - 1) * 100) : p.distancePct;
      const v = { entry: App.price(p.entry), b: App.price(p.bottom), t: App.price(p.top), d: App.num(dist || 0, 1) + ' %', iv };
      mainTxt = p.kind === 'none' ? t('at.none', { why: lower(t('state.' + (p.state === 'wait' ? 'none' : p.state))) }) : t('at.' + p.kind, v);
      if (p.kind === 'buyNow') mainCls += ' go';
      if (p.kind !== 'none') rows = [
        [t('at.target'), p.target ? App.price(p.target) : null],
        [t('at.stop'), p.stop ? `${App.price(p.stop)} (−${App.num(s.stopPct, 1)} %)` : null],
        [t('sp.net'), p.netPct != null ? App.pct(p.netPct, 2) : null, p.netPct != null ? cls(p.netPct) : ''],
        [t('sp.chance'), p.prob != null ? Math.round(p.prob) + ' %' : null],
      ];
      if ((p.kind === 'buyNow' || p.kind === 'limit') && p.entry) ord = stakeUsdt() ? ['buy', p.entry, stakeUsdt()] : null;
    }
    main.textContent = mainTxt;
    main.className = mainCls;
    kv($('at-kv'), rows);
    // ordre limite (5 000 € convertis en USDT) : reconstruit seulement s'il change
    const ok = JSON.stringify([I18n.getLang(), prefs.symbol, ord && Market.limitOrder(prefs.symbol, 'buy', ord[1], ord[2])]);
    if (ok !== mainKey) {
      mainKey = ok;
      order.textContent = '';
      order.hidden = !ord;
      if (ord && window.ChartView) order.appendChild(ChartView.orderLine('buy', ord[1], ord[2]));
    }
    // dernier trade vendu
    const tr = d && d.status === 'ok' ? d.run.trades[d.run.trades.length - 1] : null;
    $('at-last').textContent = !d || d.status !== 'ok' ? '' : tr
      ? t('at.last', { entry: App.price(tr.entry), d1: App.date(tr.entryTime), exit: App.price(tr.exit), d2: App.date(tr.exitTime), pnl: eurStr((STAKE * tr.netPct) / 100), out: tr.outcome === 'target' ? 'Take profit' : 'Stop loss', n: d.run.trades.length })
      : t('at.noLast');
    App.emit('appTrade');
  }

  // lignes du graphique : trade de l'app en cours (vert)
  function lines(c) {
    const d = data[prefs.symbol];
    if (!d || d.status !== 'ok' || !d.run.open) return [];
    const o = d.run.open;
    return [{ price: o.entry, color: c.app || c.up, title: t('at.lineBuy'), style: 0 }, { price: o.target, color: c.app || c.up, title: t('at.lineSell'), style: 2 }];
  }
  window.AppTradeView = { lines, data: () => data[prefs.symbol] };

  App.on('start', () => {
    $('at-journal').addEventListener('click', () => App.showTab('journal'));
    setTimeout(load, 1500);
    setInterval(() => { if (!document.hidden) load(); }, 60e3);
  });
  App.on('symbol', () => { mainKey = ''; render(); load(); });
  App.on('spotStrategy', () => { mainKey = ''; load(); });
  App.on('analysis', render);
  I18n.onChange(() => { mainKey = ''; render(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
