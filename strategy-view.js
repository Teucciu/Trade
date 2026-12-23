/*
 * Stratégie : la règle en 3 étapes, ses résultats sur 6,5 ans (proof.js, calculés hors de l'app), un test à la demande sur
 * les prix OKX, puis chaque mot expliqué simplement.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const PERIODS = { 6: 182, 12: 365, 30: 912 };
  const WORDS = ['zone', 'chance', 'miss', 'stuck', 'live', 'palier', 'stage', 'mom', 'agit', 'flow', 'sweep'];
  const GONE = ['struct', 'sr', 'profile', 'ema', 'long', 'volume', 'updown', 'masters', 'famous', 'small', 'allin', 'trail', 'fut', 'coins', 'strats'];
  let period = '6', result = null, busy = false;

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

  function renderProof() {
    const box = $('proof'), p = Proof.syms[App.prefs.symbol], w = Proof.windows, k = Ladder.normalize({ totalEur: App.prefs.capital }).totalEur / Proof.capital, coin = App.coin();
    box.textContent = '';
    box.append(el('p', '', t('pf.intro', { c: coin, e: App.eur(p.profit * k), k: App.eur(Proof.capital * k, false) })));
    const years = Proof.months.map((m, i) => [i, m]).filter(([i, m]) => i > 8 && m.endsWith('-01') && +m.slice(0, 4) % 2).map(([i, m]) => [i, m.slice(0, 4)]);
    const g = el('div'); g.innerHTML = lineChart(p.equity.map(v => v * k), [[0, '2020'], ...years, [p.equity.length - 1, '2026']].filter((x, i, a) => !i || x[1] !== a[i - 1][1]), t('pf.aria', { c: coin }));
    box.append(g.firstChild);
    box.append(dl([
      [t('pf.sells'), App.num(p.sells, 0)], [t('pf.median'), App.duration(p.median * 3600)], [t('pf.d30'), App.num(p.in720, 0) + ' %'], [t('pf.long'), App.duration(p.longest * 3600)],
      [t('pf.full'), p.full + ' %'], [t('pf.worst'), App.eur(p.worst * k), 'down'],
    ]));
    box.append(el('h3', '', t('pf.cmp')));
    const tb = el('table', 'cmp'); tb.innerHTML = `<thead><tr><th></th><th>${t('pf.mean')}</th><th>${t('pf.lose')}</th><th>${t('pf.bad')}</th></tr></thead>`;
    const body = el('tbody');
    for (const q of ['zone', 'limit', 'classic', 'hold']) { const r = el('tr', q === 'zone' ? 'me' : ''); r.append(el('th', '', t('pf.' + q)), el('td', '', App.eur(w[q].mean * k)), el('td', '', w[q].lose + ' %'), el('td', '', App.eur(w[q].bad * k))); body.append(r); }
    tb.append(body); box.append(tb, el('p', 'fine', t('pf.note')));
  }

  async function test() {
    if (busy) return;
    const days = PERIODS[period], bar = $('bt-bar'), to = Date.now();
    busy = true; result = null; $('bt-run').disabled = true; $('bt-out').textContent = ''; bar.hidden = false; bar.value = 0;
    try {
      const from = to - days * 864e5, warm = (Rebound.WARM + 2) * 3600e3;
      const get = async (s, k) => ({
        h1: (await Market.fetchHistory(Market.model(s), '1h', from - warm, x => { bar.value = ((k + x) / 2) * 0.9; }, 60000)).candles,
        daily: (await Market.fetchHistory(Market.model(s), '1d', from - Rebound.DAILY * 864e5, null, 60000)).candles.filter(q => (q.time + 86400) * 1000 <= to),
      });
      const btc = await get('BTCUSDT', 0), eth = await get('ETHUSDT', 1); // ETH est noté avec le Bitcoin sous les yeux
      const r = Rebound.account([{ sym: 'BTCUSDT', h1: btc.h1, lv: Rebound.levels(btc.h1, btc.daily, null) }, { sym: 'ETHUSDT', h1: eth.h1, lv: Rebound.levels(eth.h1, eth.daily, btc) }], App.cfg(), from / 1000);
      result = { stats: r.stats, held: r.held.length, equity: r.equity };
    } catch (e) { result = { error: true }; }
    busy = false; $('bt-run').disabled = false; bar.hidden = true;
    renderTest();
  }
  function renderTest() {
    const box = $('bt-out');
    box.textContent = '';
    if (!result) return;
    if (result.error || !result.stats) { box.append(el('p', 'error', t('bt.error'))); return; }
    const s = result.stats, eq = result.equity, step = Math.max(1, Math.floor(eq.length / 160)), v = eq.filter((x, i) => i % step === 0 || i === eq.length - 1), c = App.cfg();
    box.append(el('p', 'big ' + (s.profitEur >= 0 ? 'up' : 'down'), App.eur(s.profitEur)));
    box.append(el('p', '', t('bt.sum', { k: App.eur(c.totalEur, false), n: App.num(s.sells, 0), r: App.eur(s.realizedEur), l: App.eur(s.latentEur), o: result.held })));
    box.append(dl(s.by.map(x => [t('bt.by', { c: App.coin(x.sym), n: App.num(x.sells, 0), h: App.pct(x.holdPct, 0) }), App.eur(x.profitEur), x.profitEur >= 0 ? 'up' : 'down'])));
    const g = el('div'); g.innerHTML = lineChart(v.map(x => x.value - c.totalEur), [[0, App.date(v[0].time, false)], [v.length - 1, App.date(v[v.length - 1].time, false)]], t('bt.aria'));
    box.append(g.firstChild);
    box.append(dl([[t('pf.median'), s.sells ? App.duration(s.medianHours * 3600) : '—'], [t('pf.full'), App.num(s.fullPct, 0) + ' %'], [t('pf.worst'), App.eur(s.worstLatentEur), 'down'], [t('bt.zone'), App.num(s.zonePct, 0) + ' %']]));
  }

  function renderWords() {
    const fill = (id, keys, pre) => {
      const box = $(id); box.textContent = '';
      for (const k of keys) { const d = el('details'); d.append(el('summary', '', t(pre + k)), el('p', '', t(pre + k + '.t'))); box.append(d); }
    };
    fill('words', WORDS, 'w.'); fill('gone', GONE, 'x.');
  }

  function render() {
    if ($('view-strategy').hidden) return;
    const c = App.cfg();
    $('st-how2').textContent = t('how.2', { a: App.eur(Ladder.trancheEur(c), false), k: App.eur(c.totalEur, false) });
    $('st-how3').textContent = t('how.3', { e: App.eur(Ladder.trancheEur(c) * c.gainPct / 100) });
    $('st-how4').textContent = t('how.4');
    App.setSeg($('bt-period'), period);
    $('bt-run').textContent = t('bt.run');
    renderProof(); renderTest(); renderWords();
  }
  App.on('start', () => {
    $('bt-period').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; period = b.dataset.v; App.setSeg($('bt-period'), period); });
    $('bt-run').addEventListener('click', test);
  });
  for (const ev of ['tab', 'theme', 'capital']) App.on(ev, render);
  App.on('symbol', render);
  I18n.onChange(render);
})();
