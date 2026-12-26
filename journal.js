/*
 * Journal (order book) : P&L par jour, pour les conseils de l'app (backtest de la strategy active, mise fixe en €)
 * et pour vos propres trades (enregistrés avec « J'ai vendu »). Logique pure (navigateur : `Journal` ; Node : module.exports).
 * Un trade compte le jour de sa vente (heure locale).
 */
(function (root) {
  'use strict';

  /** Trade spot : frais pris sur les coins achetés, puis sur les USDT de la vente (comme OKX). */
  function tradeResult(t) {
    const fee = (t.feePct == null ? 0.1 : t.feePct) / 100;
    const qty = (t.amount * (1 - fee)) / t.entry;
    const pnlUsdt = qty * t.exit * (1 - fee) - t.amount;
    return { qty, pnlUsdt, pnlPct: (pnlUsdt / t.amount) * 100 };
  }

  const pad = n => String(n).padStart(2, '0');
  const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  /** Jour local (AAAA-MM-JJ) d'un horodatage en secondes. */
  function dayKey(ts) {
    const d = new Date(ts * 1000);
    return keyOf(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /** Trades d'un backtest → lignes du journal, avec une mise fixe (en €) par trade. */
  function fromBacktest(trades, stakeEur, sym) {
    return trades.map(t => ({
      source: 'app', sym, entryTime: t.entryTime, exitTime: t.exitTime, entry: t.entry, exit: t.exit,
      pnlPct: t.netPct, pnlEur: (stakeEur * t.netPct) / 100, outcome: t.outcome,
    }));
  }

  /** Vos trades enregistrés → lignes du journal (€ au taux USDT → EUR du jour de la vente). */
  function fromMine(list) {
    return list.map(t => {
      const r = tradeResult(t);
      return {
        source: 'me', id: t.id, sym: t.sym, entryTime: t.buyTime, exitTime: t.sellTime, entry: t.entry, exit: t.exit,
        amount: t.amount, quote: t.quote || 'USDC', pnlPct: r.pnlPct, pnlUsdt: r.pnlUsdt, pnlEur: r.pnlUsdt * (t.eurRate > 0 ? t.eurRate : 1), eurKnown: t.eurRate > 0,
        chance: t.chance, hit: t.hit, fx: t.fx,
      };
    });
  }

  // ---------- chance annoncée à l'achat, et ce qui est arrivé ----------
  const WAIT = 72 * 3600; // la chance porte sur +2 % net en 3 jours
  const buyTime = x => x.buyTime || x.time || 0;
  /** L'heure d'achat est connue (un ajout à la main ne donne que la date de vente). */
  const timed = x => buyTime(x) > 0 && (x.chance != null || x.sellTime == null || x.sellTime > buyTime(x));

  /**
   * +2 % net atteint dans les 3 jours ? x : achat (détenu ou vendu) ; candles : bougies 1h en USDT ; x.fx : prix payé en € pour 1 USDT.
   * L'heure de l'achat ne compte pas (son plus haut a pu venir avant).
   * → nombre d'heures (au plus), 0 si raté, undefined si on ne sait pas encore.
   */
  function outcome(x, candles, gainPct) {
    const t = buyTime(x), k = (1 + (gainPct || 2) / 100) / (1 - (x.feePct == null ? 0.1 : x.feePct) / 100) ** 2;
    const hours = s => Math.max(1, Math.ceil(s / 3600));
    let hit = x.exit >= x.entry * k && x.sellTime - t <= WAIT ? hours(x.sellTime - t) : Infinity;
    if (candles.length && candles[0].time <= t) {
      const c = candles.find(q => q.time > t && q.time < t + WAIT && q.high >= (x.entry / (x.fx || 1)) * k);
      if (c) hit = Math.min(hit, hours(c.time + 3600 - t));
      else if (hit === Infinity && candles[candles.length - 1].time >= t + WAIT) return 0;
    }
    return hit === Infinity ? undefined : hit;
  }

  /**
   * Annoncé contre arrivé. Seuls les achats de plus de 3 jours comptent : les réussites arrivent plus vite que les échecs.
   * → { n, wins, said, got, waiting, calc, bands: [{ min, max, n, wins, said, got }] } (said, got en %).
   */
  function compare(list, now) {
    const all = list.filter(x => timed(x) && x.chance != null), old = all.filter(x => buyTime(x) + WAIT <= now && x.hit != null);
    const sum = l => { const wins = l.filter(x => x.hit > 0).length; return { n: l.length, wins, said: l.reduce((a, x) => a + x.chance, 0) / l.length, got: (100 * wins) / l.length }; };
    const bands = [[80, 101], [70, 80], [0, 70]].map(([min, max]) => Object.assign({ min, max }, sum(old.filter(x => x.chance >= min && x.chance < max)))).filter(b => b.n);
    return Object.assign(sum(old), { waiting: all.length - old.length, calc: old.filter(x => x.calc).length, bands });
  }

  /** { 'AAAA-MM-JJ': { app, me, appN, meN, appWins, meWins, trades } } */
  function daily(rows) {
    const out = {};
    for (const r of rows) {
      if (r.exitTime == null) continue;
      const k = dayKey(r.exitTime);
      const d = out[k] || (out[k] = { app: 0, me: 0, appN: 0, meN: 0, appWins: 0, meWins: 0, trades: [] });
      d[r.source] += r.pnlEur;
      d[r.source + 'N']++;
      if (r.pnlEur > 0) d[r.source + 'Wins']++;
      d.trades.push(r);
    }
    for (const d of Object.values(out)) d.trades.sort((x, y) => x.exitTime - y.exitTime);
    return out;
  }

  /** Totaux d'un mois (month : 0 = janvier). */
  function monthTotals(days, year, month) {
    const pre = `${year}-${pad(month + 1)}-`;
    const t = { app: 0, me: 0, appN: 0, meN: 0, appWins: 0, meWins: 0, appDays: 0, meDays: 0 };
    for (const [k, d] of Object.entries(days)) {
      if (!k.startsWith(pre)) continue;
      t.app += d.app; t.me += d.me; t.appN += d.appN; t.meN += d.meN; t.appWins += d.appWins; t.meWins += d.meWins;
      if (d.appN) t.appDays++;
      if (d.meN) t.meDays++;
    }
    return t;
  }

  /** Semaines du mois, du lundi au dimanche : [[{ key, day, inMonth }, …7], …]. */
  function monthGrid(year, month) {
    const first = new Date(year, month, 1);
    const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
    const weeks = [];
    for (let d = new Date(start); ; ) {
      const w = [];
      for (let i = 0; i < 7; i++) {
        w.push({ key: keyOf(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === month });
        d.setDate(d.getDate() + 1);
      }
      weeks.push(w);
      if (d.getMonth() !== month) break;
    }
    return weeks;
  }

  // ---------- revoir un trade sur le graphique ----------
  const BARS = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, REACH = 3000, BEFORE = 60;
  /** Nombre de bougies à charger pour remonter jusqu'à `from`, avec un peu d'avance. */
  const candlesTo = (interval, from, now) => Math.ceil((now - from) / BARS[interval]) + BEFORE;
  const reachable = (interval, from, now) => candlesTo(interval, from, now) <= REACH;
  /** Durée des bougies pour revoir un trade : la plus fine qui le garde lisible (100 bougies au plus) et remonte jusqu'à lui. */
  const candleFor = (from, to, now) => Object.keys(BARS).find(k => (to - from) / BARS[k] <= 100 && reachable(k, from, now)) || '1d';

  // ---------- import de trades (copier-coller) ----------
  const SYMS = { BTC: 'BTCUSDT', ETH: 'ETHUSDT' };
  const FILLER = new Set(['achat', 'vente', 'montant', 'buy', 'sell', 'amount', 'prix', 'price', '→', '->', '=>', '@', 'à', 'at', 'le', 'on']);
  const num = v => (/^\d+([.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : NaN);
  /** « jj/mm/aaaa » + « hh:mm[:ss] » (heure locale) → secondes, ou NaN. */
  function stamp(d, h) {
    const md = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(d || ''), mh = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(h || '');
    if (!md || !mh) return NaN;
    const [D, M, Y, hh, mi, ss] = [md[1], md[2], md[3], mh[1], mh[2], mh[3] || 0].map(Number);
    const x = new Date(Y, M - 1, D, hh, mi, ss);
    return x.getDate() === D && x.getMonth() === M - 1 && hh < 24 && mi < 60 && ss < 60 ? x.getTime() / 1000 : NaN;
  }
  /**
   * Une ligne par trade : « ETH 03/12/2026 15:52 1446 03/12/2026 19:52 1460,29 2000 EUR » (achat, vente, montant, devise
   * [taux → €]) ; « ouvert » à la place de la vente = position encore ouverte. Les mots achat/vente/montant/→ sont facultatifs.
   * → { trades, open, errors: [{ line, text }] }
   */
  function parseImport(text) {
    const out = { trades: [], open: [], errors: [] };
    String(text || '').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      const k = line.split(/\s+/).filter(w => !FILLER.has(w.toLowerCase()));
      const sym = SYMS[(k[0] || '').toUpperCase().replace(/[/-].*$/, '')];
      const buyTime = stamp(k[1], k[2]), entry = num(k[3] || '');
      const isOpen = /^(ouvert|open)$/i.test(k[4] || '');
      const rest = isOpen ? k.slice(5) : k.slice(7);
      const sellTime = isOpen ? null : stamp(k[4], k[5]), exit = isOpen ? null : num(k[6] || '');
      const amount = num(rest[0] || ''), quote = (rest[1] || '').toUpperCase(), rate = rest[2] == null ? null : num(rest[2]);
      const ok = sym && buyTime > 0 && entry > 0 && amount > 0 && /^(EUR|USDT|USDC)$/.test(quote) && rest.length <= 3 && (rate == null || rate > 0)
        && (isOpen || (sellTime >= buyTime && exit > 0));
      if (!ok) { out.errors.push({ line: i + 1, text: line }); return; }
      if (isOpen) { out.open.push({ sym, entry, amount, time: buyTime, quote }); return; }
      out.trades.push({ id: `imp-${sym}-${buyTime}-${sellTime}`, sym, entry, exit, amount, buyTime, sellTime, feePct: 0.1,
        eurRate: quote === 'EUR' ? 1 : rate, quote });
    });
    return out;
  }
  /** Même jour, ou moins de `tol` secondes d'écart de part et d'autre de minuit. */
  const sameDay = (a, b, tol) => dayKey(a) === dayKey(b) || Math.abs(a - b) < tol;

  /** Ajoute les trades importés absents du journal (même id, ou même vente saisie à la main : même actif, même jour, prix à 0,3 % près). */
  function mergeImport(list, trades) {
    const res = list.slice();
    let added = 0, skipped = 0;
    for (const t of trades) {
      const dup = res.some(x => x.id === t.id
        || (x.sym === t.sym && sameDay(x.sellTime, t.sellTime, 3600) && Math.abs(x.exit / t.exit - 1) < 0.003 && Math.abs(x.entry / t.entry - 1) < 0.003));
      if (dup) skipped++; else { res.push(t); added++; }
    }
    return { list: res, added, skipped };
  }

  /**
   * Achats suivis à l'accueil que des trades importés viennent de vendre : même actif, acheté le même jour (ou à moins
   * de 12 h : exécuté la nuit, noté le matin), prix à 0,3 % près.
   * held : { BTCUSDT: [...], ETHUSDT: [...] }. Un trade ferme un seul achat, le plus proche en heure. → [{ trade, step }]
   */
  function closedBy(held, trades) {
    const used = new Set(), out = [];
    for (const t of trades) {
      const step = ((held || {})[t.sym] || []).filter(x => !used.has(x.id) && x.time && sameDay(x.time, t.buyTime, 43200) && Math.abs(x.entry / t.entry - 1) < 0.003)
        .sort((a, b) => Math.abs(a.time - t.buyTime) - Math.abs(b.time - t.buyTime))[0];
      if (step) { used.add(step.id); out.push({ trade: t, step }); }
    }
    return out;
  }

  const api = { candlesTo, reachable, candleFor, WAIT, buyTime, timed, outcome, compare, tradeResult, dayKey, fromBacktest, fromMine, daily, sameDay, monthTotals, monthGrid, parseImport, mergeImport, closedBy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Journal = api;
})(typeof window !== 'undefined' ? window : globalThis);
