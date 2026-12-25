/*
 * Bouton « Prédiction » : la suite du graphique sur 6 heures, après la dernière bougie (calcul : forecast.js).
 * Bande foncée : le prix y finit 5 fois sur 10 ; bande claire : 8 fois sur 10 ; trait : le chemin le plus probable.
 * Refaite à chaque bougie de 5 minutes, et posée sur le prix en direct. Le dessin est appelé par chart-view.js.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs, now = () => Date.now() / 1000;
  const FINE = ['15m', '1h'], OLD = 900, GROW = 700; // en 4 h et 1 jour, 6 heures tiennent en une bougie ; au-delà de 15 min, la prévision est retirée ; durée du tracé (ms)
  let m5 = {}, res = null, asked = -1, busy = false, wait = 0, born = 0, text = '';

  const on = () => !!prefs.forecast;
  const ready = () => (on() && res && res.sym === prefs.symbol && now() - res.time < OLD ? res : null);
  const shown = iv => (FINE.includes(iv) ? ready() : null);

  // ---------- données ----------
  function make() {
    const sym = prefs.symbol, h1 = Feed.get(sym).raw, a = m5[sym], b = m5[App.SYMBOLS.find(s => s !== sym)], old = ready();
    if (!a || !b || !h1) return;
    const end = Math.min(a[a.length - 1].time, b[b.length - 1].time), cut = l => l.filter(k => k.time <= end); // les deux cryptos à la même minute
    const r = Forecast.make({ m5: cut(a), o5: cut(b), h1 }, sym === 'ETHUSDT', now());
    res = r && Object.assign(r, { sym });
    if (!old && ready()) born = performance.now();
    render(true);
  }
  /** Bougies 5 min des deux cryptos : une demande chacune, à chaque nouvelle bougie. */
  async function load() {
    const bar = Math.floor((now() - 3) / Forecast.STEP);
    if (!on() || document.hidden || busy || bar === asked || now() < wait) return;
    busy = true;
    try {
      const l = await Promise.all(App.SYMBOLS.map(s => Market.fetchCandles(Market.model(s), '5m', 300)));
      App.SYMBOLS.forEach((s, i) => { m5[s] = l[i]; });
      asked = bar; make();
    } catch (e) { wait = now() + 10; } // coupure : nouvel essai dans 10 s
    busy = false;
  }

  // ---------- l'app se relit ----------
  const LAST = 80; // prévisions relues : une toutes les 6 heures, soit 20 jours (sur 10 jours, le hasard fait bouger le chiffre de 6 points)
  let checks = {}, checkedAt = 0, checking = false;
  /** Combien des dernières prévisions étaient justes. Bougies gardées sur l'appareil (past.js) : seules les nouvelles sont demandées. */
  async function verify() {
    const h = Math.floor(now() / 3600);
    if (checking || h === checkedAt || !ready() || document.hidden || now() < wait) return;
    checking = true;
    try {
      const past = (s, iv, days) => Past.history(Market.model(s), iv, (now() - days * 86400) * 1000), days = (LAST * Forecast.HOURS) / 24, m = {}, hours = {}, out = {};
      for (const s of App.SYMBOLS) { m[s] = await past(s, '5m', days + 1.3); hours[s] = await past(s, '1h', days + 31); }
      for (const s of App.SYMBOLS) out[s] = Forecast.check({ m5: m[s], o5: m[App.SYMBOLS.find(x => x !== s)], h1: hours[s] }, s === 'ETHUSDT', now(), LAST);
      checks = out; checkedAt = h; render();
    } catch (e) { wait = now() + 10; } // coupure : nouvel essai plus tard
    checking = false;
  }

  // ---------- bouton et phrase ----------
  /** Chance que l'ordre du moment soit touché dans les 6 heures : votre vente si vous avez une position, sinon votre achat, sinon la zone. */
  function hit(price) {
    const s = window.HomeView && HomeView.state(), l = s && s.live ? HomeView.lines() : [], sell = l.find(x => x.kind === 'sell' && x.price > price), buy = l.find(x => x.kind === 'buy' && x.main) || l.find(x => x.kind === 'buy');
    const x = sell || (buy && buy.price < price ? buy : null);
    if (!x) return '';
    const c = Direct.reach(s.live, x.price, Forecast.HOURS);
    return ' ' + t(sell ? 'fc.sell' : s.order && s.order.price === x.price ? 'fc.buy' : 'fc.zone', { p: App.price(x.price), c: c < 1 ? t('fc.lt') : Math.floor(c) });
  }
  function render(redraw) {
    const el = $('forecast'), r = ready(), iv = prefs.interval, p = ChartView.price();
    $('predict').setAttribute('aria-checked', String(on()));
    el.hidden = !on() || ChartView.past();
    if (redraw) ChartView.refresh();
    if (el.hidden) return;
    let s = t('fc.wait'), more = '';
    if (r && p) {
      const e = Forecast.at(r, p, Forecast.HOURS), up = Math.round(r.steps[Forecast.HOURS - 1].up);
      s = t('fc.range', { h: Forecast.HOURS, a: App.price(e.lo80), b: App.price(e.hi80) });
      const c = checks[prefs.symbol];
      more = t('fc.odds', { up, down: 100 - up }) + hit(p) + (c && c.n >= LAST / 2 ? ' ' + t('fc.check', c) : '') + (FINE.includes(iv) ? '' : ' ' + t('fc.fine'));
    }
    if (text === s + more) return;
    text = s + more;
    el.innerHTML = '<b></b> <span></span>'; el.firstChild.textContent = s; el.lastChild.textContent = more;
  }
  function toggle() {
    prefs.forecast = !prefs.forecast; App.save();
    text = '';
    if (on()) { born = performance.now(); if (!ready()) make(); load(); }
    ChartView.forecast();
    render();
  }

  // ---------- dessin ----------
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Part du tracé déjà dessinée (0 à 1) : il s'avance vers la droite quand on allume le bouton. */
  const grow = () => (calm() ? 1 : Math.min(1, (performance.now() - born) / GROW));
  /** m : repères du graphique (ChartView.map) ; c : couleurs ; price : prix en direct. */
  function draw(ctx, m, c, price, r) {
    const g = 1 - (1 - grow()) ** 3, x0 = m.x(m.rows.length - 1), hour = (m.x(1) - m.x(0)) * (3600 / m.sec), end = Forecast.HOURS * g, pts = [];
    for (let q = 0; q < end; q += 0.1) pts.push(q);
    pts.push(end);
    const at = pts.map(q => Object.assign({ x: x0 + q * hour }, Forecast.at(r, price, q))), path = (key, back) => {
      ctx.beginPath(); at.forEach((v, i) => (i ? ctx.lineTo(v.x, m.y(v[key])) : ctx.moveTo(v.x, m.y(v[key]))));
      if (back) { for (let i = at.length - 1; i >= 0; i--) ctx.lineTo(at[i].x, m.y(at[i][back])); ctx.closePath(); }
    };
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = ctx.strokeStyle = c.accent;
    ctx.globalAlpha = 0.16; path('hi80', 'lo80'); ctx.fill();
    ctx.globalAlpha = 0.22; path('hi50', 'lo50'); ctx.fill();
    ctx.globalAlpha = 0.7; ctx.lineWidth = 1; path('hi80'); ctx.stroke(); path('lo80'); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = ctx.fillStyle = c.ink; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); path('mid'); ctx.stroke(); ctx.setLineDash([]);
    const z = at[at.length - 1]; ctx.beginPath(); ctx.arc(z.x, m.y(z.mid), 3.5, 0, 7); ctx.fill();
    if (g === 1) for (const [k, side] of [['hi80', -1], ['lo80', 1]]) { // les deux bouts, en clair
      const y = Math.max(9, Math.min(m.h - 9, m.y(z[k]) + side * 11));
      ctx.textAlign = 'right'; ctx.lineWidth = 4; ctx.strokeStyle = c.bg; ctx.strokeText(App.price(z[k]), z.x, y); ctx.fillText(App.price(z[k]), z.x, y);
    }
    ctx.restore();
  }

  window.ForecastView = { shown, draw, moving: () => on() && grow() < 1, key: () => (ready() ? res.sym + res.time : '') };

  App.on('start', () => {
    $('predict').addEventListener('click', toggle);
    render(); load();
    setInterval(() => { load(); render(); verify(); }, 3000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  });
  App.on('feed', sym => { if (on() && sym === prefs.symbol) make(); });
  App.on('symbol', () => { text = ''; if (on()) make(); render(true); });
  App.on('price', () => render());
  App.on('home', () => render()); // zone ou ordre changé
  App.on('chart', () => render()); // trades affichés ou masqués
  I18n.onChange(() => { text = ''; render(); });
})();
