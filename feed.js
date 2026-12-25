/*
 * Données communes à tous les écrans, par actif : bougies 1h et jour (OKX, USDT ramenées en USDC : pair.js), zone de rebond, phase du marché,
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
  const get = sym => (data[sym] = data[sym] || { h1: null, daily: null, raw: null, rawDaily: null, usdc: [], k: 1, rb: null, phase: null, error: false });
  const nowSec = () => Date.now() / 1000;

  function merge(old, fresh) {
    const by = new Map((old || []).map(k => [k.time, k]));
    for (const k of fresh) by.set(k.time, k);
    return [...by.values()].sort((a, b) => a.time - b.time);
  }
  /** d.raw, d.rawDaily : bougies USDT lues par le calcul ; d.h1, d.daily : les mêmes en prix USDC, pour tous les écrans. */
  function convert(d, usdc) {
    if (usdc) { d.usdc = merge(d.usdc, usdc).slice(-HOURS); d.k = Pair.ratio(d.raw, d.usdc) || d.k; }
    d.h1 = Pair.scale(d.raw, d.k); d.daily = Pair.scale(d.rawDaily, d.k);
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
      const rows = await Promise.all(all.flatMap(s => [Market.fetchCandles(Market.model(s), '1h', 3), Market.fetchCandles(s, '1h', 3)]));
      all.forEach((s, i) => { const x = get(s); x.raw = merge(x.raw, rows[2 * i]).slice(-HOURS); convert(x, rows[2 * i + 1]); });
      const p = d.usdc[d.usdc.length - 1].close;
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
        const day = Math.floor(nowSec() / 86400), old = [d.rawDaily, d.raw];
        if (!d.rawDaily || d.day !== day) {
          const k = await Past.recent(Market.model(sym), '1d', Rebound.DAILY);
          d.rawDaily = k.filter(x => x.time + 86400 <= nowSec());
          if (Math.floor(d.rawDaily[d.rawDaily.length - 1].time / 86400) === day - 1) d.day = day;
        }
        if (!fresh(d)) {
          const gap = d.h1 ? Math.ceil((nowSec() - d.h1[d.h1.length - 1].time) / H) + 2 : HOURS;
          const ask = d.h1 ? Market.fetchCandles : Past.recent; // à l'ouverture : bougies gardées sur l'appareil, complétées
          const [raw, usdc] = await Promise.all([ask(Market.model(sym), '1h', Math.min(HOURS, Math.max(3, gap))), ask(sym, '1h', d.h1 ? Math.min(HOURS, Math.max(3, gap)) : 60)]);
          d.raw = merge(d.raw, raw).slice(-HOURS);
          convert(d, usdc);
        } else if (old[0] !== d.rawDaily) convert(d);
        if (!d.rb || old[0] !== d.rawDaily || old[1] !== d.raw) { d.start = null; note(sym); d.phase = Phase.now(d.h1, d.daily); }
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

  // bougies 1h depuis SIM_FROM (USDT pour le calcul, USDC pour les achats et les ventes), une seule demande à la fois par crypto
  function history(sym) {
    const s = (sims[sym] = sims[sym] || {});
    if (!s.hist && !s.asking) s.asking = Promise.all([Past.history(Market.model(sym), '1h', (SIM_FROM - (Rebound.WARM + 2) * H) * 1000, null, 60000), Past.history(sym, '1h', SIM_FROM * 1000, null, 60000)]).then(r => { s.hist = r[0]; s.usdc = r[1]; }).finally(() => { s.asking = null; });
    return Promise.resolve(s.asking).then(() => { s.usdc = merge(s.usdc, get(sym).usdc); return (s.hist = merge(s.hist, get(sym).raw || [])); });
  }

  const mode = () => Math.floor(nowSec() / H) + (App.cfg().allIn ? ' all' : ''); // une simulation par heure et par mode
  /**
   * Rebound.rule par morceaux, avec une pause entre chacun : même résultat, sans figer l'écran (2 s d'un seul bloc sinon).
   * want(i) : les seules heures voulues ; tick(out, heures) : après chaque morceau.
   */
  async function zones(h, daily, btc, c, want, tick) {
    const list = [];
    for (let i = Math.min(Rebound.WARM, h.length); i < h.length; i++) if (!want || want(i)) list.push(i);
    const size = Math.max(150, Math.ceil(list.length / 40)), out = Rebound.rule(h, daily, btc, c, () => false);
    for (let a = 0; a < list.length; a += size) {
      const mine = new Set(list.slice(a, a + size)), part = Rebound.rule(h, daily, btc, c, i => mine.has(i));
      for (const i of mine) { out[i] = part[i]; if (out.next) out.next[i] = part.next[i]; }
      if (tick) tick(out, mine);
      await new Promise(ok => setTimeout(ok, 0));
    }
    return out;
  }
  const ENGINE = '7633795142c7'; // empreinte du calcul des zones, écrite par scripts/version.js : s'il change, tout est refait
  /** Zones depuis SIM_FROM. Une zone passée ne change plus : elle est gardée sur l'appareil, au fur et à mesure, et seules les heures nouvelles sont calculées. */
  async function kept(sym, h, daily, btc, c) {
    const key = 'zones ' + sym + (c.allIn ? ' all' : ''), old = await Past.memo.get(key, ENGINE), at = new Map();
    if (old) old.time.forEach((x, i) => at.set(x, [old.out[i], old.next[i]]));
    const last = h.length - 2, known = new Set(at.keys()); // les 2 dernières heures sont relues la fois suivante
    let wrote = Date.now(), more = false;
    const save = () => { if (more) Past.memo.set(key, ENGINE, { time: Float64Array.from(at.keys()), out: Float64Array.from(at.values(), x => x[0]), next: Float64Array.from(at.values(), x => x[1]) }); more = false; wrote = Date.now(); };
    const out = await zones(h, daily, btc, c, i => !known.has(h[i].time), (o, hours) => {
      for (const i of hours) if (i < last) { at.set(h[i].time, [o[i], o.next ? o.next[i] : NaN]); more = true; }
      if (Date.now() - wrote > 1000) save(); // l'app est souvent refermée avant la fin
    });
    save();
    for (let i = 0; i < h.length; i++) { const x = known.has(h[i].time) && at.get(h[i].time); if (x) { out[i] = x[0]; if (out.next) out.next[i] = x[1]; } }
    return out;
  }
  /** Heures terminées depuis SIM_FROM en prix USDC, et zones du mode choisi. */
  async function market(sym, c) {
    const d = await load(sym);
    if (!d.h1 || !d.daily) throw new Error('feed');
    await history(sym);
    const btc = sym === BTC ? null : { h1: await history(BTC), daily: get(BTC).rawDaily };
    const h = sims[sym].hist.filter(k => k.time + H <= nowSec()), u = Pair.align(h, sims[sym].usdc, d.k);
    return { sym, h1: u.h, lv: Pair.levels(await kept(sym, h, d.rawDaily, btc, c), u.k) };
  }
  let both = null; // ALL IN : une seule position pour les deux cryptos, donc un seul calcul
  function allIn(key, c) {
    if (both && both.key === key) return both.run;
    const run = (async () => { const mk = []; for (const s of App.SYMBOLS) mk.push(await market(s, c)); return Rebound.account(mk, c, SIM_FROM); })();
    both = { key, run };
    run.catch(() => { if (both && both.run === run) both = null; });
    return run;
  }

  /** La strategy rejouée sur les prix OKX depuis SIM_FROM. → { trades, held, stats } */
  function sim(sym) {
    if (!ready) { wanted.add(sym); return Promise.resolve(null); }
    const s = (sims[sym] = sims[sym] || {});
    if (s.busy) return s.busy;
    if (s.res && s.hour === mode()) return Promise.resolve(s.res);
    const key = mode(), c = App.cfg();
    s.busy = (async () => {
      await null;
      try {
        let r;
        if (c.allIn) { r = await allIn(key, c); const mine = a => a.filter(x => x.sym === sym); r = { trades: mine(r.trades), held: mine(r.held), stats: r.stats }; }
        else { const m = await market(sym, c); r = Rebound.backtest(m.h1, m.lv, c, { startIndex: Math.max(Rebound.WARM, m.h1.findIndex(k => k.time >= SIM_FROM)) }); }
        s.res = { trades: r.trades, held: r.held, stats: r.stats };
        s.hour = key; s.error = false;
      } catch (e) { s.error = true; setTimeout(() => sim(sym), 20000); } // OKX limite les requêtes : on réessaie
      s.busy = null;
      if (!s.error && !!c.allIn !== !!App.cfg().allIn) { s.res = null; return sim(sym); } // mode changé pendant le calcul
      App.emit('sim', sym);
      return s.res || null;
    })();
    return s.busy;
  }

  /** Bougies 1h depuis SIM_FROM, et variables de l'heure de chaque achat : at(heure) → f (voir Rebound.each). */
  async function past(sym, times) {
    const d = await load(sym);
    if (!d.h1 || !d.daily) throw new Error('feed');
    const h = await history(sym), btc = sym === BTC ? null : { h1: await history(BTC), daily: get(BTC).rawDaily }, u = Pair.align(h, sims[sym].usdc, d.k);
    const hour = t => Math.floor(t / H) * H, want = new Set(times.map(hour)), notes = new Map();
    if (want.size) Rebound.each(h, d.rawDaily, btc, (i, f) => { if (f) notes.set(f.time, Pair.priced(f, u.k[i])); }, i => want.has(h[i].time)); // ces heures seulement : tout noter figeait l'écran 4 s
    return { h: u.h, at: t => notes.get(hour(t)) };
  }

  window.Feed = { get, past, zones, load, refresh, follow, sim, simState: sym => sims[sym] || {}, merge, SIM_FROM };

  App.on('start', () => {
    // l'essentiel d'abord (zone des deux actifs), l'historique de la simulation ensuite
    load(App.prefs.symbol).then(() => load(App.SYMBOLS.find(s => s !== App.prefs.symbol))).then(() => { ready = true; wanted.add(App.prefs.symbol); wanted.forEach(sim); });
    setInterval(tick, 10000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  });
  App.on('symbol', sym => load(sym));
  App.on('capital', () => { for (const s of Object.values(sims)) { s.hour = null; s.res = null; } });
})();
