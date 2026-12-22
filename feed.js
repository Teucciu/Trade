/*
 * Données communes à tous les écrans, par actif : bougies 1h et jour (OKX), zone de rebond, phase du marché,
 * et la strategy rejouée depuis juillet 2026 (« l'app »).
 * Événement : 'feed' (actif) à chaque mise à jour ; 'sim' (actif) quand la strategy rejouée est prête.
 */
(function () {
  'use strict';
  const H = 3600, HOURS = Rebound.WARM + 26;
  const SIM_FROM = Date.UTC(2026, 6, 1) / 1000; // début fixe : l'historique affiché ne change pas d'un mois à l'autre
  const data = {}, sims = {}, BTC = 'BTCUSDT';
  let ready = false;
  const wanted = new Set(); // simulations demandées avant que les prix soient là
  const get = sym => (data[sym] = data[sym] || { h1: null, daily: null, rb: null, phase: null, error: false });
  const nowSec = () => Date.now() / 1000;

  function merge(old, fresh) {
    const by = new Map((old || []).map(k => [k.time, k]));
    for (const k of fresh) by.set(k.time, k);
    return [...by.values()].sort((a, b) => a.time - b.time);
  }
  const fresh = d => !!d.h1 && Math.floor(d.h1[d.h1.length - 1].time / H) === Math.floor(nowSec() / H);

  const STEP = 0.25, OLD = 300; // la note est refaite si le prix a bougé de 0,25 %, ou au bout de 5 min
  /** La note du moment : bougie en cours comptée, au prix en direct. d.start : la note au début de l'heure, pour comparer. */
  function note(sym, price) {
    const d = get(sym), b = sym === BTC ? null : get(BTC), last = d.h1[d.h1.length - 1];
    if (!d.start || d.start.f.time !== last.time) d.start = Rebound.now(d.h1, d.daily, null, b);
    d.rb = Rebound.now(Rebound.live(d.h1, price), d.daily, price, b && { h1: Rebound.live(b.h1), daily: b.daily });
    d.noted = nowSec();
  }
  const moved = (d, p) => p > 0 && Math.abs(p / d.rb.f.open - 1) * 100 >= STEP;

  /** Prix en direct de la crypto affichée : refait la note s'il s'est assez éloigné. true si elle a changé. */
  function follow(sym, price) {
    const d = get(sym);
    if (!d.rb || !fresh(d) || !moved(d, price) || (sym !== BTC && !fresh(get(BTC)))) return false;
    note(sym, price);
    return true;
  }

  /** Relit la bougie en cours chez OKX. force : note refaite même si le prix a peu bougé (bouton Analyser). */
  async function refresh(sym, force) {
    await load(sym);
    const d = get(sym), all = sym === BTC ? [BTC] : [BTC, sym];
    if (!d.rb) return d;
    d.read = nowSec();
    try {
      const rows = await Promise.all(all.map(s => Market.fetchCandles(s, '1h', 2)));
      all.forEach((s, i) => { const x = get(s); x.h1 = merge(x.h1, rows[i]).slice(-HOURS); });
      const p = d.h1[d.h1.length - 1].close;
      if (force || moved(d, p) || nowSec() - d.noted > OLD) { note(sym, p); App.emit('feed', sym); }
    } catch (e) { /* la dernière note reste, on réessaie au prochain passage */ }
    return d;
  }

  function load(sym) {
    const d = get(sym);
    if (d.busy) return d.busy;
    d.busy = (async () => {
      await null; // toujours après l'affectation de d.busy (sinon load et sim s'appellent en boucle)
      try {
        const btc = sym === BTC ? null : await load(BTC); // les autres cryptos sont notées avec le Bitcoin sous les yeux
        if (btc && (!btc.h1 || !btc.daily)) throw new Error('btc');
        const day = Math.floor(nowSec() / 86400), old = [d.daily, d.h1];
        if (!d.daily || d.day !== day) {
          const k = await Market.fetchCandles(sym, '1d', Rebound.DAILY);
          d.daily = k.filter(x => x.time + 86400 <= nowSec());
          if (Math.floor(d.daily[d.daily.length - 1].time / 86400) === day - 1) d.day = day;
        }
        if (!fresh(d)) {
          const gap = d.h1 ? Math.ceil((nowSec() - d.h1[d.h1.length - 1].time) / H) + 2 : HOURS;
          d.h1 = merge(d.h1, await Market.fetchCandles(sym, '1h', Math.min(HOURS, Math.max(3, gap)))).slice(-HOURS);
        }
        if (!d.rb || old[0] !== d.daily || old[1] !== d.h1) { d.start = null; note(sym); d.phase = Phase.now(d.h1, d.daily); }
        d.error = false;
      } catch (e) { d.error = true; }
      d.busy = null;
      App.emit('feed', sym);
      return d;
    })();
    return d.busy;
  }

  // une nouvelle heure = une nouvelle note : on recharge dès que l'heure change (et au retour dans l'app)
  function tick() {
    for (const sym of App.SYMBOLS) {
      const d = get(sym);
      if ((sym === App.prefs.symbol || d.h1) && (!fresh(d) || d.day !== Math.floor(nowSec() / 86400) || d.error)) load(sym);
    }
    const d = get(App.prefs.symbol);
    if (!document.hidden && d.rb && fresh(d) && nowSec() - (d.read || 0) > 20) refresh(App.prefs.symbol);
  }

  // bougies 1h depuis SIM_FROM, une seule demande à la fois par crypto
  function history(sym) {
    const s = (sims[sym] = sims[sym] || {});
    if (!s.hist && !s.asking) s.asking = Market.fetchHistory(sym, '1h', (SIM_FROM - (Rebound.WARM + 2) * H) * 1000, null, 60000).then(r => { s.hist = r.candles; }).finally(() => { s.asking = null; });
    return Promise.resolve(s.asking).then(() => (s.hist = merge(s.hist, get(sym).h1 || [])));
  }

  /** La strategy rejouée sur les prix OKX depuis SIM_FROM. → { trades, held, stats } */
  function sim(sym) {
    if (!ready) { wanted.add(sym); return Promise.resolve(null); }
    const s = (sims[sym] = sims[sym] || {});
    if (s.busy) return s.busy;
    if (s.res && s.hour === Math.floor(nowSec() / H)) return Promise.resolve(s.res);
    s.busy = (async () => {
      await null;
      try {
        const d = await load(sym);
        if (!d.h1 || !d.daily) throw new Error('feed');
        await history(sym);
        const btc = sym === BTC ? null : { h1: await history(BTC), daily: get(BTC).daily };
        const h = s.hist.filter(k => k.time + H <= nowSec()); // heures terminées seulement
        const r = Rebound.backtest(h, Rebound.levels(h, d.daily, btc), App.cfg(), { startIndex: Math.max(Rebound.WARM, h.findIndex(k => k.time >= SIM_FROM)) });
        s.res = { trades: r.trades, held: r.held, stats: r.stats };
        s.hour = Math.floor(nowSec() / H); s.error = false;
      } catch (e) { s.error = true; setTimeout(() => sim(sym), 20000); } // OKX limite les requêtes : on réessaie
      s.busy = null;
      App.emit('sim', sym);
      return s.res || null;
    })();
    return s.busy;
  }

  /** Bougies 1h depuis SIM_FROM, et variables de l'heure de chaque achat : at(heure) → f (voir Rebound.each). */
  async function past(sym, times) {
    const d = await load(sym);
    if (!d.h1 || !d.daily) throw new Error('feed');
    const h = await history(sym), btc = sym === BTC ? null : { h1: await history(BTC), daily: get(BTC).daily };
    const hour = t => Math.floor(t / H) * H, want = new Set(times.map(hour)), notes = new Map(), from = h.findIndex(k => want.has(k.time));
    if (from >= 0) Rebound.each(h, d.daily, btc, (i, f) => { if (f && want.has(f.time)) notes.set(f.time, f); }, from);
    return { h, at: t => notes.get(hour(t)) };
  }

  window.Feed = { get, past, load, refresh, follow, sim, simState: sym => sims[sym] || {}, merge, SIM_FROM };

  App.on('start', () => {
    // l'essentiel d'abord (zone des deux actifs), l'historique de la simulation ensuite
    load(App.prefs.symbol).then(() => load(App.SYMBOLS.find(s => s !== App.prefs.symbol))).then(() => { ready = true; wanted.add(App.prefs.symbol); wanted.forEach(sim); });
    setInterval(tick, 10000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  });
  App.on('symbol', sym => load(sym));
  App.on('capital', () => { for (const s of Object.values(sims)) { s.hour = null; s.res = null; } });
})();
