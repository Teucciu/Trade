/*
 * Stratégie, en quatre volets : la règle, ses résultats sur 6,5 ans (proof.js, calculés hors de l'app), un test à la demande sur
 * les prix OKX (une longue période ou un mois au choix), et le lexique. Tout suit le mode : 3 paliers ou ALL IN.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const PERIODS = { 6: 182, 12: 365, 30: 912 };
  const WORDS = ['zone', 'fall', 'chance', 'miss', 'stuck', 'live', 'palier', 'stage', 'mom', 'agit', 'flow', 'sweep'];
  const GONE = ['struct', 'sr', 'profile', 'ema', 'long', 'volume', 'updown', 'masters', 'red', 'again', 'stop', 'famous', 'small', 'allin', 'trail', 'fut', 'coins', 'strats'];
  let part = 'rule', period = '6', month = '', result = null, busy = false;
  const pad = n => String(n).padStart(2, '0'), name = v => { const [y, m] = v.split('-'); return new Date(+y, m - 1, 1).toLocaleDateString(I18n.locale(), { month: 'long', year: 'numeric' }); };

  /** Courbe : points = [{ x (0-1), y }], une ligne, zéro en repère. */
  function lineChart(vals, labels, aria) {
    const c = App.colors().chart, W = 340, H = 150, lo = Math.min(0, ...vals), hi = Math.max(1, ...vals), span = hi - lo;
    const X = i => (i / Math.max(1, vals.length - 1)) * W, Y = v => 8 + (1 - (v - lo) / span) * (H - 30);
    const path = vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
    const marks = labels.map(([i, s], n) => `<text x="${X(i)}" y="${H - 2}" font-size="11" fill="${c.text}" text-anchor="${n === 0 ? 'start' : n === labels.length - 1 ? 'end' : 'middle'}">${s}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="equity" role="img" aria-label="${aria}"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="${c.line}" stroke-width="1"/><path d="${path}L${W} ${Y(0)}L0 ${Y(0)}Z" fill="${c.up}" opacity=".12"/><path d="${path}" fill="none" stroke="${c.up}" stroke-width="2" stroke-linejoin="round"/>${marks}</svg>`;
  }

  function dl(rows) {
    const d = el('dl', 'facts');
    for (const [k, v, cls] of rows) { const r = el('div'); r.append(el('dt', '', k), el('dd', cls || '', v)); d.append(r); }
    return d;
  }

  /** Mode ALL IN : BTC et ETH ensemble, une position à la fois (allin.js). */
  function renderAll() {
    const box = $('proof'), k = App.cfg().totalEur / AllIn.capital, w = AllIn.windows;
    box.textContent = '';
    box.append(el('p', '', t('pf.introA', { e: App.eur(AllIn.profit * k), k: App.eur(AllIn.capital * k, false) })));
    const years = AllIn.months.map((m, i) => [i, m]).filter(([i, m]) => i > 8 && m.endsWith('-01') && +m.slice(0, 4) % 2).map(([i, m]) => [i, m.slice(0, 4)]);
    const g = el('div'); g.innerHTML = lineChart(AllIn.equity.map(v => v * k), [[0, '2020'], ...years, [AllIn.equity.length - 1, '2026']], t('pf.aria', { c: 'BTC + ETH' }));
    box.append(g.firstChild, dl([
      [t('pf.sells'), App.num(AllIn.sells, 0)], [t('pf.median'), App.duration(AllIn.median * 3600)], [t('pf.d30'), AllIn.in720 + App.per()], [t('pf.long'), App.duration(AllIn.longest * 3600)],
      [t('pf.fullA'), AllIn.full + App.per()], [t('pf.worst'), App.eur(AllIn.worst * k), 'down'],
    ]), el('h2', '', t('pf.monthT')), el('p', '', t('pf.month')), el('p', '', t('pf.again')), el('h2', '', t('pf.cmp')), compare(w, ['rule', 'old', 'steps', 'hold'], k), el('p', 'fine', t('pf.noteA', { n: w.n })));
  }
  function compare(w, keys, k) {
    const tb = el('table', 'cmp'); tb.innerHTML = `<thead><tr><th></th><th>${t('pf.mean')}</th><th>${t('pf.lose')}</th><th>${t('pf.bad')}</th></tr></thead>`;
    const body = el('tbody');
    for (const q of keys) { const r = el('tr', q === keys[0] ? 'me' : ''); r.append(el('th', '', t('pf.' + q)), el('td', '', App.eur(w[q].mean * k)), el('td', '', w[q].lose + App.per()), el('td', '', App.eur(w[q].bad * k))); body.append(r); }
    tb.append(body);
    return tb;
  }

  function renderProof() {
    if (App.cfg().allIn) return renderAll();
    const box = $('proof'), p = Proof.syms[App.prefs.symbol], w = Proof.windows, k = Ladder.normalize({ totalEur: App.prefs.capital }).totalEur / Proof.capital, coin = App.coin();
    box.textContent = '';
    box.append(el('p', '', t('pf.intro', { c: coin, e: App.eur(p.profit * k), k: App.eur(Proof.capital * k, false) })));
    const years = Proof.months.map((m, i) => [i, m]).filter(([i, m]) => i > 8 && m.endsWith('-01') && +m.slice(0, 4) % 2).map(([i, m]) => [i, m.slice(0, 4)]);
    const g = el('div'); g.innerHTML = lineChart(p.equity.map(v => v * k), [[0, '2020'], ...years, [p.equity.length - 1, '2026']].filter((x, i, a) => !i || x[1] !== a[i - 1][1]), t('pf.aria', { c: coin }));
    box.append(g.firstChild);
    box.append(dl([
      [t('pf.sells'), App.num(p.sells, 0)], [t('pf.median'), App.duration(p.median * 3600)], [t('pf.d30'), App.num(p.in720, 0) + App.per()], [t('pf.long'), App.duration(p.longest * 3600)],
      [t('pf.full'), p.full + App.per()], [t('pf.worst'), App.eur(p.worst * k), 'down'],
    ]));
    box.append(el('h2', '', t('pf.cmp')), compare(w, ['zone', 'limit', 'classic', 'hold'], k), el('p', 'fine', t('pf.note')));
  }

  const mkLast = d => (d.usdc.length ? d.usdc : d.h1).filter(Boolean).slice(-1).map(q => q.close)[0];
  async function test() {
    if (busy) return;
    const bar = $('bt-bar'), one = period === 'm' ? month : null, c = App.cfg(), [y, m] = (one || '0-1').split('-').map(Number);
    const from = one ? +new Date(y, m - 1, 1) : Date.now() - PERIODS[period] * 864e5, to = one ? Math.min(Date.now(), +new Date(y, m, 1)) : Date.now();
    busy = true; result = null; $('bt-run').disabled = true; $('bt-out').textContent = ''; bar.hidden = false; bar.value = 0;
    try {
      const warm = (Rebound.WARM + 2) * 3600e3, rows = (s, iv, a, tick) => Past.history(s, iv, a, tick, 60000, to);
      const get = async (s, k) => ({
        h1: (await rows(Market.model(s), '1h', from - warm, x => { bar.value = ((k + x) / 2) * 0.9; })).filter(q => q.time * 1000 < to),
        daily: (await rows(Market.model(s), '1d', from - Rebound.DAILY * 864e5)).filter(q => (q.time + 86400) * 1000 <= to),
        usdc: one ? await rows(s, '1h', from) : [], // un mois : les prix USDC, ceux de votre graphique (avant août 2025, USDT)
      });
      const btc = await get('BTCUSDT', 0), eth = await get('ETHUSDT', 1); // ETH est noté avec le Bitcoin sous les yeux
      const mk = async (sym, d, b) => { const u = Pair.align(d.h1, d.usdc, Pair.ratio(d.h1, d.usdc) || 1); return { sym, h1: u.h, lv: Pair.levels(await Feed.zones(d.h1, d.daily, b, c), u.k) }; };
      const r = Rebound.account([await mk('BTCUSDT', btc, null), await mk('ETHUSDT', eth, btc)], c, from / 1000);
      const mine = one ? Journal.monthTotals(Journal.daily(Journal.fromMine(App.prefs.journal)), y, m - 1) : null;
      result = { stats: r.stats, open: r.held, trades: r.trades, equity: r.equity, c, one, mine, last: { BTCUSDT: mkLast(btc), ETHUSDT: mkLast(eth) } };
    } catch (e) { result = { error: true }; }
    busy = false; $('bt-run').disabled = false; bar.hidden = true;
    renderTest();
  }
  /** Les achats du mois testé, vendus ou encore en cours à la fin. */
  function list(c) {
    const ul = el('ul', 'bt-list'), part = Ladder.buyEur(c);
    for (const x of result.trades.concat(result.open).sort((a, b) => (a.entryTime || a.time) - (b.entryTime || b.time))) {
      const li = el('li'), a = el('div'), sold = x.exit > 0, gain = sold ? x.pnlEur : Ladder.pnl(c, { entry: x.entry, amountUsdt: part, qty: (part * (1 - c.feePct / 100)) / x.entry }, result.last[x.sym]).usdt;
      a.append(el('b', '', `${App.coin(x.sym)} ${App.exact(x.entry, x.sym)} → ${sold ? App.exact(x.exit, x.sym) : t('bt.open')}`), el('span', '', App.date(sold ? x.entryTime : x.time) + (sold ? ' → ' + App.date(x.exitTime) : '')));
      li.append(a, el('b', gain >= 0 ? 'up' : 'down', App.eur(gain))); ul.append(li);
    }
    return ul.children.length ? ul : el('p', '', t('bt.none'));
  }
  function months() {
    const s = $('bt-month'), now = new Date(), first = new Date(Rebound.MODELS[0].from * 1000), keep = month || `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    s.textContent = '';
    for (let y = now.getFullYear(), m = now.getMonth(); y > first.getUTCFullYear() || (y === first.getUTCFullYear() && m >= first.getUTCMonth()); m ? m-- : (y--, m = 11)) { const o = el('option', '', name(`${y}-${pad(m + 1)}`)); o.value = `${y}-${pad(m + 1)}`; s.append(o); }
    s.value = month = keep;
  }
  function renderTest() {
    const box = $('bt-out');
    box.textContent = '';
    if (!result) return;
    if (result.error || !result.stats) { box.append(el('p', 'error', t('bt.error'))); return; }
    const s = result.stats, eq = result.equity, step = Math.max(1, Math.floor(eq.length / 160)), v = eq.filter((x, i) => i % step === 0 || i === eq.length - 1), c = result.c;
    if (result.one) box.append(el('h3', '', name(result.one)));
    box.append(el('p', 'big ' + (s.profitEur >= 0 ? 'up' : 'down'), App.eur(s.profitEur)));
    box.append(el('p', '', t(c.allIn ? 'bt.sumA' : 'bt.sum', { k: App.eur(c.totalEur, false), n: App.num(s.sells, 0), r: App.eur(s.realizedEur), l: App.eur(s.latentEur), o: result.open.length })));
    if (c.allIn && result.trades.length > 1) { // capital remis en jeu à chaque vente
      const grow = result.trades.reduce((a, x) => a * (1 + x.netPct / 100), 1), p = el('p', '', t('bt.again', { e: App.eur(c.totalEur * grow * (1 + s.latentEur / c.totalEur) - c.totalEur) })); p.id = 'bt-again'; box.append(p);
    }
    if (result.mine && result.mine.meN) { const p = el('p', '', t('bt.mine', { n: result.mine.meN, e: App.eur(result.mine.me) })); p.id = 'bt-mine'; box.append(p); }
    if (result.one) box.append(list(c));
    box.append(dl(s.by.map(x => [t('bt.by', { c: App.coin(x.sym), n: App.num(x.sells, 0), h: App.pct(x.holdPct, 0) }), App.eur(x.profitEur), x.profitEur >= 0 ? 'up' : 'down'])));
    const g = el('div'); g.innerHTML = lineChart(v.map(x => x.value - c.totalEur), [[0, App.date(v[0].time, false)], [v.length - 1, App.date(v[v.length - 1].time, false)]], t('bt.aria'));
    box.append(g.firstChild);
    box.append(dl([[t('pf.median'), s.sells ? App.duration(s.medianHours * 3600) : '—'], [t(c.allIn ? 'pf.fullA' : 'pf.full'), App.num(s.fullPct, 0) + App.per()], [t('pf.worst'), App.eur(s.worstLatentEur), 'down'], [t('bt.zone'), App.num(s.zonePct, 0) + App.per()]]));
  }

  function renderWords() {
    const fill = (id, keys, pre) => {
      const box = $(id); box.textContent = '';
      for (const k of keys) { const d = el('details'); d.append(el('summary', '', t(pre + k)), el('p', '', t(pre + k + '.t'))); box.append(d); }
    };
    fill('words', WORDS, 'w.'); fill('gone', GONE, 'x.');
  }

  /** Un volet à la fois, pour ne pas tout faire défiler. */
  function show(p) {
    part = p; App.setSeg($('st-parts'), part);
    document.querySelectorAll('#view-strategy .part').forEach(x => { x.hidden = x.dataset.part !== part; });
  }

  function render() {
    if ($('view-strategy').hidden) return;
    show(part);
    const c = App.cfg();
    const a = !!c.allIn, k = App.eur(c.totalEur, false), e = App.eur(Ladder.buyEur(c) * c.gainPct / 100), say = (id, s) => { $(id).textContent = s; };
    say('st-lead', t(a ? 'how.leadA' : 'how.lead'));
    say('st-how1', a ? t('how.1A', { b: Rebound.SURE.BTC, e: Rebound.SURE.ETH }) : t('how.1'));
    say('st-how2', a ? t('how.2A', { h: Rebound.FALL.calm }) : t('how.2', { a: App.eur(Ladder.trancheEur(c), false), k }));
    say('st-how3', a ? t('how.3A', { k }) : t('how.3', { e }));
    say('st-how4', a ? t('how.4A', { e, d: App.duration(AllIn.longest * 3600) }) : t('how.4'));
    const near = x => [x - Orders.KEEP, x + Orders.KEEP], [lo, hi] = near(Rebound.SURE.BTC), [lo2, hi2] = near(Rebound.SURE.ETH);
    say('st-order', t(a ? 'how.orderA' : 'how.order', { a: lo, b: hi, c: lo2, d: hi2 }));
    App.setSeg($('bt-period'), period); $('bt-pick').hidden = period !== 'm'; months();
    $('bt-run').textContent = t('bt.run');
    renderProof(); renderTest(); renderWords();
  }
  App.on('start', () => {
    $('st-parts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show(b.dataset.v); window.scrollTo(0, 0); } });
    $('bt-period').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; period = b.dataset.v; App.setSeg($('bt-period'), period); $('bt-pick').hidden = period !== 'm'; });
    $('bt-month').addEventListener('change', e => { month = e.target.value; });
    $('bt-run').addEventListener('click', test);
  });
  for (const ev of ['tab', 'theme', 'capital']) App.on(ev, render);
  App.on('symbol', render);
  I18n.onChange(render);
})();
