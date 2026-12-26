/*
 * Bougies terminées gardées sur l'appareil (IndexedDB) : à l'ouverture, seules les heures manquantes sont demandées à OKX.
 * memo : petite mémoire pour un calcul long à refaire (les zones des heures passées, feed.js). Mémoire vide, illisible ou en désaccord avec OKX : tout est relu, comme avant.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./okx.js'));
  else root.Past = factory(root.Market);
})(typeof self !== 'undefined' ? self : this, function (Market) {
  'use strict';
  const F = ['time', 'open', 'high', 'low', 'close', 'volume'];
  const pack = list => { const a = new Float64Array(list.length * 6); list.forEach((k, i) => F.forEach((f, j) => { a[i * 6 + j] = k[f]; })); return a; };
  const unpack = a => Array.from({ length: a.length / 6 }, (_, i) => Object.fromEntries(F.map((f, j) => [f, a[i * 6 + j]])));
  const same = (a, b) => !!a && !!b && a.time === b.time && a.open === b.open && a.close === b.close;

  /** db : { get(clé), set(clé, valeur) } ; api : fetchCandles et fetchHistory (okx.js) ; clock : heure en ms. */
  function create(db, api, clock) {
    clock = clock || Date.now;
    const queue = {};
    const lock = (key, job) => (queue[key] = (queue[key] || Promise.resolve()).catch(() => {}).then(job)); // une lecture à la fois par série
    async function read(key) {
      try { const x = await db.get(key); return x && x.v === 1 && x.from > 0 && x.rows.length && x.rows.length % 6 === 0 ? { from: x.from, list: unpack(x.rows) } : null; } catch (e) { return null; }
    }
    const write = (key, from, list) => { if (list.length) Promise.resolve().then(() => db.set(key, { v: 1, from, rows: pack(list) })).catch(() => {}); };
    const end = k => k[k.length - 1];

    /** Comme Market.fetchHistory, sans relire ce qui est déjà là. → bougies terminées de `from` à `to` (ms ; to absent : maintenant). */
    const history = (symbol, interval, from, tick, max, to) => lock(symbol + interval, async () => {
      const key = symbol + interval, step = Market.INTERVAL_MS[interval], now = clock(), stop = to ? Math.min(to, now) : now, get = async (a, b, f) => (await api.fetchHistory(symbol, interval, a, f || null, max, b || now)).candles;
      const cut = list => list.filter(k => k.time * 1000 >= from && k.time * 1000 + step <= stop), done = x => { if (tick) tick(1); return x; };
      const c = await read(key);
      if (c ? stop <= c.from : stop < now - 2 * step) return done(cut(await get(from, stop, tick))); // période ancienne : lue une fois, pas gardée
      let list = c && c.list, lo = c && c.from, fresh = false;
      if (c && now >= (end(list).time * 1000) + 2 * step) {
        const more = await get(end(list).time * 1000);
        if (same(more[0], end(list))) { list = list.concat(more.slice(1)); fresh = more.length > 1; } else list = null;
      }
      if (!list) { list = await get(from, null, tick); lo = from; fresh = true; }
      else if (from < lo) { list = (await get(from, lo, tick)).filter(k => k.time * 1000 < lo).concat(list); lo = from; fresh = true; }
      if (fresh) write(key, lo, list);
      return done(cut(list));
    });

    /** Comme Market.fetchCandles (la dernière bougie est en cours). */
    const recent = (symbol, interval, limit) => lock(symbol + interval, async () => {
      const key = symbol + interval, step = Market.INTERVAL_MS[interval], now = clock(), closed = l => l.filter(k => k.time * 1000 + step <= now - 60000), c = await read(key);
      const gap = c ? Math.ceil((now - end(c.list).time * 1000) / step) + 2 : Infinity;
      if (c && c.from <= (Math.floor(now / step) - limit + 1) * step && gap < limit / 2) {
        const last = end(c.list), more = await api.fetchCandles(symbol, interval, Math.max(3, gap));
        if (same(more.find(k => k.time === last.time), last)) {
          const list = c.list.concat(more.filter(k => k.time > last.time)), kept = closed(list);
          if (kept.length > c.list.length) write(key, c.from, kept);
          return list.slice(-limit);
        }
      }
      const list = await api.fetchCandles(symbol, interval, limit);
      const joined = c && c.from < list[0].time * 1000 && same(list.find(k => k.time === end(c.list).time), end(c.list)); // la mémoire va plus loin en arrière : on la prolonge
      write(key, joined ? c.from : list[0].time * 1000, joined ? c.list.concat(closed(list).filter(k => k.time > end(c.list).time)) : closed(list));
      return list;
    });
    /** Résultat gardé sous un nom, tant que `v` (ce qui l'a calculé) ne change pas ; null sinon. */
    const memo = {
      get: async (key, v) => { try { const x = await db.get(key); return x && x.v === v ? x : null; } catch (e) { return null; } },
      set: (key, v, x) => Promise.resolve().then(() => db.set(key, Object.assign({}, x, { v }))).catch(() => {}),
    };
    return { history, recent, memo };
  }

  /** IndexedDB, avec un délai : sur iPhone, l'ouverture reste parfois sans réponse. */
  function idb() {
    let open = null;
    const wait = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('idb')), 1500))]);
    const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const store = async mode => {
      open = open || wait(new Promise((ok, no) => { const r = indexedDB.open('zones', 1); r.onupgradeneeded = () => r.result.createObjectStore('past'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
      return (await open).transaction('past', mode).objectStore('past');
    };
    return { get: async k => wait(ask((await store('readonly')).get(k))), set: async (k, v) => ask((await store('readwrite')).put(v, k)) };
  }

  /** Cookies bloqués dans Safari : le seul fait de nommer `indexedDB` peut échouer. */
  function allowed() { try { return !!indexedDB; } catch (e) { return false; } }

  return Object.assign({ create }, !allowed() ? create({ get: async () => null, set: async () => {} }, Market) : create(idb(), Market));
});
