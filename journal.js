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
        amount: t.amount, pnlPct: r.pnlPct, pnlUsdt: r.pnlUsdt, pnlEur: r.pnlUsdt * (t.eurRate > 0 ? t.eurRate : 1), eurKnown: t.eurRate > 0,
      };
    });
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

  const api = { tradeResult, dayKey, fromBacktest, fromMine, daily, monthTotals, monthGrid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Journal = api;
})(typeof window !== 'undefined' ? window : globalThis);
