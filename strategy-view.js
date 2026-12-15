/*
 * Onglet Strategy : une liste par mode (Spot / Long-Short). Créer, modifier, dupliquer, supprimer, backtester.
 * En Spot, une strategy est « active » : elle règle l'analyse du Chart (window.Strategies.activeSpot()).
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const TF = { '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1D' };
  const MONTHS = [1, 3, 6, 12];
  const WARMUP = 300; // bougies avant la période : zones / niveaux déjà connus au début
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clamp = (x, lo, hi, def) => { x = Number(x); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def; };
  const pick = (v, allowed, def) => (allowed.includes(v) ? v : def);
  const fmtR = r => `${r > 0 ? '+' : ''}${App.num(r, 2)}R`;
  const fmtPF = pf => (pf === Infinity ? '∞' : App.num(pf, 2));
  const sign = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');

  // ---------- les deux sortes de strategies ----------
  const LS = {
    key: 'zones-trading-strategies',
    form: 'st-form', formTitle: 'st-form-title', formError: 'st-form-error',
    defaults: () => Object.assign({}, Backtest.DEFAULT_STRATEGY),
    fields: ['interval', 'direction', 'sensitivity', 'minScore', 'maxTests', 'slBufferPct', 'rr', 'riskPct', 'feePct', 'months'],
    numeric: ['minScore', 'slBufferPct', 'rr', 'riskPct', 'feePct'],
    normalize(s) {
      const d = Backtest.DEFAULT_STRATEGY;
      return {
        id: s.id || uid(),
        name: String(s.name || d.name).slice(0, 60),
        interval: TF[s.interval] ? s.interval : d.interval,
        direction: pick(s.direction, ['both', 'long', 'short'], d.direction),
        sensitivity: pick(s.sensitivity, ['strict', 'normal', 'wide'], d.sensitivity),
        minScore: clamp(s.minScore, 0, 100, d.minScore),
        maxTests: [0, 1, 2].includes(+s.maxTests) ? +s.maxTests : d.maxTests,
        slBufferPct: clamp(s.slBufferPct, 0, 10, d.slBufferPct),
        rr: clamp(s.rr, 0.5, 10, d.rr),
        riskPct: clamp(s.riskPct, 0.1, 10, d.riskPct),
        feePct: clamp(s.feePct, 0, 1, d.feePct),
        months: MONTHS.includes(+s.months) ? +s.months : d.months,
      };
    },
    summary(s) {
      const tests = s.maxTests === 0 ? t('st.firstTouch') : t('st.maxTests', { n: s.maxTests });
      return `${TF[s.interval]} · ${t('dir.' + s.direction)} · Score ≥ ${s.minScore} · ${tests} · SL +${App.num(s.slBufferPct, 2)} % · TP ${App.num(s.rr, 2)}R · ${t('st.months', { n: s.months })}`;
    },
    detail: s => `Risk ${App.num(s.riskPct, 1)} % · Fees ${App.num(s.feePct, 3)} % · Detection ${s.sensitivity}`,
    run: (candles, s, o) => Backtest.runBacktest(candles, s, o),
    statsText: st => [
      `Trades ${st.trades} · Win rate ${App.num(st.winRate, 1)} % · Total ${fmtR(st.totalR)} · Return ${App.num(st.returnPct, 1)} %`,
      `Max drawdown ${App.num(st.maxDrawdownPct, 1)} % · Profit factor ${fmtPF(st.profitFactor)} · Avg ${fmtR(st.avgR)} · Fees ${App.num(st.feesR, 1)}R`,
    ],
    messages(st) {
      const m = [];
      if (st.openAtEnd) m.push(t('bt.openAtEnd'));
      if (st.cappedTrades) m.push(t('bt.capped', { n: st.cappedTrades }));
      return m;
    },
    tiles: st => [
      ['s.trades', String(st.trades), ''],
      ['s.winRate', App.num(st.winRate, 1) + ' %', ''],
      ['s.totalR', fmtR(st.totalR), sign(st.totalR)],
      ['s.return', App.pct(st.returnPct, 1), sign(st.returnPct)],
      ['s.drawdown', App.num(st.maxDrawdownPct, 1) + ' %', st.maxDrawdownPct > 0 ? 'neg' : ''],
      ['s.profitFactor', fmtPF(st.profitFactor), st.trades ? (st.profitFactor >= 1 ? 'pos' : 'neg') : ''],
      ['s.avgR', fmtR(st.avgR), sign(st.avgR)],
      ['s.fees', App.num(st.feesR, 1) + 'R', st.feesR > 0 ? 'neg' : ''],
      ['s.streak', String(st.maxLosingStreak), ''],
    ],
    trade: tr => [
      `${tr.side === 'long' ? 'Long' : 'Short'} · ${App.price(tr.entryPrice)} → ${App.price(tr.exitPrice)}`,
      fmtR(tr.r), sign(tr.r),
      `${App.date(tr.entryTime, false)} → ${App.date(tr.exitTime)}`,
      `${tr.outcome === 'tp' ? 'Take profit' : 'Stop loss'} · Score ${tr.score}`,
    ],
  };

  const SPOT = {
    key: 'zones-spot-strategies',
    form: 'sp-form', formTitle: 'sp-form-title', formError: 'sp-form-error',
    defaults: () => Object.assign({}, SpotBacktest.DEFAULT_SPOT,
      { name: I18n.getLang() === 'en' ? 'Range — buy the dips' : SpotBacktest.DEFAULT_SPOT.name }),
    // 2e strategy fournie : la plus solide du comparatif sur données réelles (BTC et ETH, 12 mois, 15m à 1D)
    presets: () => [SPOT.defaults(), Object.assign({}, SpotBacktest.DEFAULT_SPOT, {
      name: I18n.getLang() === 'en' ? 'Range 1h — careful (3% stop)' : 'Range 1h — prudent (stop 3 %)',
      minTouches: 3, minProfitPct: 3, stopPct: 3, months: 12,
    })],
    fields: ['interval', 'lookback', 'minTouches', 'tolerance', 'minProfitPct', 'avoidDowntrend', 'stopPct', 'allocationPct', 'feePct', 'months'],
    numeric: ['minProfitPct', 'stopPct', 'allocationPct', 'feePct'],
    normalize(s) {
      const d = SpotBacktest.DEFAULT_SPOT;
      return {
        id: s.id || uid(),
        name: String(s.name || d.name).slice(0, 60),
        interval: TF[s.interval] ? s.interval : d.interval,
        lookback: [150, 300, 500].includes(+s.lookback) ? +s.lookback : d.lookback,
        minTouches: [2, 3, 4].includes(+s.minTouches) ? +s.minTouches : d.minTouches,
        tolerance: pick(s.tolerance, ['tight', 'normal', 'wide'], d.tolerance),
        minProfitPct: clamp(s.minProfitPct, 0.1, 20, d.minProfitPct),
        avoidDowntrend: s.avoidDowntrend == null ? d.avoidDowntrend : s.avoidDowntrend === true || s.avoidDowntrend === 'true',
        stopPct: clamp(s.stopPct, 0, 50, d.stopPct),
        allocationPct: clamp(s.allocationPct, 1, 100, d.allocationPct),
        feePct: clamp(s.feePct, 0, 1, d.feePct),
        months: MONTHS.includes(+s.months) ? +s.months : d.months,
      };
    },
    summary(s) {
      const parts = [TF[s.interval], t('ss.minProfit', { p: App.num(s.minProfitPct, 1) }),
        s.stopPct > 0 ? t('ss.stop', { p: App.num(s.stopPct, 1) }) : t('ss.noStop')];
      if (s.avoidDowntrend) parts.push(t('ss.avoid'));
      parts.push(t('st.months', { n: s.months }));
      return parts.join(' · ');
    },
    detail: s => `Lookback ${s.lookback} · Min touches ${s.minTouches} · Width ${s.tolerance} · Allocation ${App.num(s.allocationPct, 0)} % · Fees ${App.num(s.feePct, 3)} %`,
    run: (candles, s, o) => SpotBacktest.runSpotBacktest(candles, s, o),
    statsText: (st, step) => [
      `Trades ${st.trades} · Avg net ${App.pct(st.avgNetPct, 2)} · Return ${App.pct(st.returnPct, 1)} · Buy & hold ${App.pct(st.buyHoldPct, 1)}`,
      `Max drawdown ${App.num(st.maxDrawdownPct, 1)} % · Worst drop in a trade ${App.num(st.worstMaePct, 1)} % · Max hold ${App.duration(st.maxBars * step / 1000)} · Time invested ${App.num(st.timeInMarketPct, 0)} %`,
    ],
    messages(st, step) {
      const o = st.openAtEnd;
      return o ? [t('bt.openSpot', { pnl: App.num(o.unrealizedPct, 1), dur: App.duration(o.bars * step / 1000), price: App.price(o.entry) })] : [];
    },
    tiles(st, step, s) {
      const tiles = [
        ['s.trades', String(st.trades), ''],
        ['s.return', App.pct(st.returnPct, 1), sign(st.returnPct)],
        ['s.buyHold', App.pct(st.buyHoldPct, 1), sign(st.buyHoldPct)],
        ['s.avgNet', st.trades ? App.pct(st.avgNetPct, 2) : '—', sign(st.avgNetPct)],
        ['s.drawdown', App.num(st.maxDrawdownPct, 1) + ' %', st.maxDrawdownPct > 0 ? 'neg' : ''],
        ['s.worstMae', App.num(st.worstMaePct, 1) + ' %', st.worstMaePct !== 0 ? 'neg' : ''],
        ['s.avgHold', st.trades ? App.duration(st.avgBars * step / 1000) : '—', ''],
        ['s.maxHold', st.maxBars ? App.duration(st.maxBars * step / 1000) : '—', ''],
        ['s.inMarket', App.num(st.timeInMarketPct, 0) + ' %', ''],
      ];
      if (s.stopPct > 0) tiles.splice(1, 0, ['s.winRate', App.num(st.winRate, 1) + ' %', '']);
      return tiles;
    },
    trade: (tr, step) => [
      `${App.price(tr.entry)} → ${App.price(tr.exit)}`,
      App.pct(tr.netPct, 2), sign(tr.netPct),
      `${App.date(tr.entryTime, false)} → ${App.date(tr.exitTime)}`,
      `${tr.outcome === 'target' ? 'Take profit' : 'Stop loss'} · ${App.duration(tr.bars * step / 1000)}`,
    ],
  };
  const KINDS = { ls: LS, spot: SPOT };

  // ---------- stockage ----------
  const lists = {};
  function loadKind(kind) {
    const K = KINDS[kind];
    let l;
    try { l = JSON.parse(localStorage.getItem(K.key) || 'null'); } catch (e) { l = null; }
    if (!Array.isArray(l)) l = (K.presets ? K.presets() : [K.defaults()]).map(x => Object.assign({ id: uid() }, x));
    lists[kind] = l.filter(x => x && typeof x === 'object').map(K.normalize);
  }
  function save(kind) { try { localStorage.setItem(KINDS[kind].key, JSON.stringify(lists[kind])); } catch (e) { /* reste en mémoire */ } }

  function activeSpot() {
    if (!lists.spot) loadKind('spot');
    const found = lists.spot.find(x => x.id === prefs.spotActive);
    if (found) return found;
    // aucune active (premier lancement, active supprimée) : la première de la liste le devient, explicitement,
    // pour qu'une strategy créée ensuite (ajoutée en tête) ne prenne pas sa place en silence
    if (lists.spot.length) { prefs.spotActive = lists.spot[0].id; App.save(); return lists.spot[0]; }
    return SPOT.normalize(SPOT.defaults());
  }
  window.Strategies = { activeSpot };
  // la strategy Spot active règle le timeframe du Chart et l'analyse
  function applyActive() {
    prefs.interval = activeSpot().interval; App.save();
    App.emit('spotStrategy');
  }

  // ---------- vues ----------
  const kind = () => (prefs.mode === 'ls' ? 'ls' : 'spot');
  let view = 'list';     // list | form | result
  let editing = null;    // {kind, id} en cours de modification (id null = nouvelle)
  let result = null;     // dernier backtest affiché
  let runToken = 0;

  function show(v, formKind) {
    view = v;
    $('st-list-view').hidden = v !== 'list';
    $('st-form').hidden = !(v === 'form' && formKind === 'ls');
    $('sp-form').hidden = !(v === 'form' && formKind === 'spot');
    $('bt-view').hidden = v !== 'result';
    window.scrollTo(0, 0);
  }

  function renderList() {
    const k = kind(), K = KINDS[k], list = lists[k];
    $('st-hint').textContent = t(k === 'spot' ? 'st.hint.spot' : 'st.hint.ls');
    const ul = $('st-list');
    ul.textContent = '';
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'fine';
      li.textContent = t('st.empty');
      ul.appendChild(li);
      return;
    }
    const act = k === 'spot' ? activeSpot() : null;
    for (const s of list) {
      const isActive = act && act.id === s.id;
      const li = document.createElement('li');
      li.className = 'card' + (isActive ? ' active' : '');
      li.innerHTML = '<h3><span class="nm"></span></h3><div class="sum"></div><div class="btns"></div>';
      li.dataset.id = s.id;
      li.querySelector('.nm').textContent = s.name;
      if (isActive) { const p = document.createElement('span'); p.className = 'pill'; p.textContent = t('st.active'); li.querySelector('h3').appendChild(p); }
      li.querySelector('.sum').textContent = K.summary(s);
      const acts = [['run', 'bt.run', 'primary']];
      if (k === 'spot' && !isActive) acts.push(['use', 'st.use', '']);
      acts.push(['edit', 'st.edit', ''], ['dup', 'st.duplicate', ''], ['copy', 'st.copy', ''], ['del', 'st.delete', '']);
      const btns = li.querySelector('.btns');
      for (const [a, label, cls] of acts) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.act = a; b.textContent = t(label);
        if (cls) b.className = cls;
        btns.appendChild(b);
      }
      ul.appendChild(li);
    }
  }

  // ---------- formulaires ----------
  function fillOptions() {
    for (const id of ['st-form', 'sp-form'])
      $(id).elements.months.querySelectorAll('option').forEach(o => { o.textContent = t('st.months', { n: o.value }); });
    $('sp-form').elements.lookback.querySelectorAll('option').forEach(o => { o.textContent = t('fs.candles', { n: o.value }); });
  }
  function openForm(k, s) {
    const K = KINDS[k];
    editing = { kind: k, id: s ? s.id : null };
    const f = $(K.form);
    const v = s || Object.assign(K.defaults(), { name: '' });
    const title = $(K.formTitle);
    title.dataset.i18n = s ? 'f.title.edit' : 'f.title.new';
    title.textContent = t(title.dataset.i18n);
    f.elements.name.value = v.name;
    for (const key of K.fields) f.elements[key].value = String(v[key]);
    $(K.formError).hidden = true;
    show('form', k);
  }
  function submitForm(k, e) {
    e.preventDefault();
    const K = KINDS[k], f = $(K.form), err = $(K.formError);
    const fail = (msg, el) => { err.textContent = msg; err.hidden = false; el.focus(); };
    const name = f.elements.name.value.trim();
    if (!name) return fail(t('f.nameRequired'), f.elements.name);
    // un champ numérique vide ou mal saisi (ex. « 1,,5 » sur iPhone) est refusé, pas remplacé en silence
    for (const key of K.numeric) {
      const el = f.elements[key];
      const v = el.value.trim().replace(',', '.');
      if (v === '' || !Number.isFinite(Number(v)) || (el.validity && el.validity.badInput))
        return fail(t('f.invalid', { field: el.closest('label').querySelector('span').textContent }), el);
    }
    const raw = { name, id: (editing && editing.id) || uid() };
    for (const key of K.fields) raw[key] = f.elements[key].value.trim().replace(',', '.');
    const s = K.normalize(raw);
    const list = lists[k];
    const i = list.findIndex(x => x.id === s.id);
    if (i >= 0) list[i] = s; else list.unshift(s);
    save(k);
    if (k === 'spot' && activeSpot().id === s.id) applyActive();
    renderList(); show('list');
  }

  // ---------- copier ----------
  function strategyText(k, s, res) {
    const K = KINDS[k];
    const lines = [`Strategy (${k === 'spot' ? 'Spot' : 'Long/Short'}) : ${s.name}`, K.summary(s), K.detail(s)];
    if (res) {
      lines.push('', `Backtest ${res.sym} ${TF[s.interval]} · ${App.date(res.from, false)} → ${App.date(res.to, false)} · ${res.n} candles`,
        ...K.statsText(res.stats, res.step));
    }
    const json = Object.assign({}, s); delete json.id;
    lines.push('', JSON.stringify(json));
    return lines.join('\n');
  }
  async function copy(text, btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
    }
    if (ok && btn) { const old = btn.textContent; btn.textContent = t('st.copied'); setTimeout(() => { btn.textContent = old; }, 1500); }
  }

  // ---------- backtest ----------
  async function run(k, s) {
    const K = KINDS[k];
    const token = ++runToken;
    const sym = prefs.symbol;
    result = null;
    show('result');
    $('bt-rules-ls').hidden = k !== 'ls';
    $('bt-rules-spot').hidden = k !== 'spot';
    $('bt-title').textContent = t('bt.title', { name: s.name });
    $('bt-sub').textContent = `${App.symbolName(sym)} · ${TF[s.interval]} · ${t('st.months', { n: s.months })}`;
    $('bt-out').hidden = true;
    $('bt-msg').hidden = true;
    const prog = $('bt-progress');
    prog.hidden = false;
    const setP = p => { prog.querySelector('i').style.width = Math.round(p * 100) + '%'; prog.querySelector('span').textContent = t('bt.loading', { p: Math.round(p * 100) }); };
    setP(0);

    const step = Binance.INTERVAL_MS[s.interval];
    const warmup = Math.max(WARMUP, s.lookback || 0);
    const periodStart = Date.now() - s.months * 30.44 * 864e5;
    const fail = () => { prog.hidden = true; $('bt-msg').textContent = t('bt.error'); $('bt-msg').hidden = false; };
    let hist;
    try {
      hist = await Binance.fetchHistory(sym, s.interval, periodStart - warmup * step, p => { if (token === runToken) setP(p); });
    } catch (e) {
      if (token === runToken) fail();
      return;
    }
    if (token !== runToken) return;
    prog.querySelector('span').textContent = t('bt.computing');
    await new Promise(r => setTimeout(r, 30)); // laisse l'écran se mettre à jour

    const candles = hist.candles;
    if (candles.length < 50) { fail(); return; }
    let startIndex = candles.findIndex(c => c.time * 1000 >= periodStart);
    if (startIndex < 0) startIndex = candles.length;
    startIndex = Math.max(startIndex, Math.min(warmup, candles.length));
    const res = K.run(candles, s, { startIndex });
    if (token !== runToken) return;
    result = Object.assign(res, {
      kind: k, strategy: s, sym: App.symbolName(sym), truncated: hist.truncated, step,
      from: candles[Math.min(startIndex, candles.length - 1)].time, to: candles[candles.length - 1].time,
      n: candles.length - startIndex, days: Math.round(((candles.length - startIndex) * step) / 864e5),
    });
    prog.hidden = true;
    renderResult();
  }

  function renderResult() {
    if (!result) return;
    const K = KINDS[result.kind], s = result.strategy, st = result.stats, step = result.step;
    $('bt-title').textContent = t('bt.title', { name: s.name });
    $('bt-sub').textContent = t('bt.sub', { sym: result.sym, tf: TF[s.interval], from: App.date(result.from, false), to: App.date(result.to, false), n: result.n.toLocaleString(I18n.locale()) });

    const msgs = [];
    if (result.truncated) msgs.push(t('bt.truncated', { days: result.days }));
    if (!st.trades) msgs.push(t('bt.noTrades'));
    msgs.push(...K.messages(st, step));
    $('bt-msg').textContent = msgs.join(' ');
    $('bt-msg').hidden = !msgs.length;

    const box = $('bt-stats');
    box.textContent = '';
    for (const [k, v, cls] of K.tiles(st, step, s)) {
      const d = document.createElement('div');
      d.className = 'stat';
      d.innerHTML = '<b></b><span></span>';
      d.querySelector('b').textContent = v;
      if (cls) d.querySelector('b').className = cls;
      d.querySelector('span').textContent = t(k);
      box.appendChild(d);
    }

    const ol = $('bt-trades');
    ol.textContent = '';
    const shown = result.trades.slice().reverse().slice(0, 150);
    for (const tr of shown) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="px"></span><span class="r"></span><span class="d"></span><span class="d" style="text-align:right"></span>';
      const [px, r, d1, d2] = li.children;
      const [a, b, cls, c, d] = K.trade(tr, step);
      px.textContent = a; r.textContent = b; r.classList.add(cls || 'x'); d1.textContent = c; d2.textContent = d;
      ol.appendChild(li);
    }
    if (result.trades.length > shown.length) {
      const li = document.createElement('li');
      li.className = 'more';
      li.textContent = t('tr.more', { n: result.trades.length - shown.length });
      ol.appendChild(li);
    }
    $('bt-out').hidden = false;
    drawEquity();
  }

  function drawEquity() {
    const svg = $('bt-equity');
    if (!result || $('bt-out').hidden) return;
    const W = svg.clientWidth || 600, H = svg.clientHeight || 180, pad = 10;
    const pts = result.equity;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (pts.length < 2) { svg.innerHTML = ''; return; }
    const c = App.colors().chart;
    const vals = pts.map(p => p.value);
    const lo = Math.min(...vals, 10000), hi = Math.max(...vals, 10000);
    const x = i => pad + (i / (pts.length - 1)) * (W - 2 * pad);
    const y = v => H - pad - ((v - lo) / (hi - lo || 1)) * (H - 2 * pad);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
    const end = vals[vals.length - 1];
    const col = end >= 10000 ? c.up : c.down;
    const y0 = y(10000).toFixed(1);
    svg.innerHTML =
      `<line x1="${pad}" x2="${W - pad}" y1="${y0}" y2="${y0}" stroke="${c.line}" stroke-dasharray="4 4"/>` +
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>` +
      `<text x="${W - pad}" y="18" fill="${col}" font-size="13" font-weight="600" text-anchor="end">${App.num(end, 0)} USDT</text>`;
  }

  // ---------- événements ----------
  App.on('start', () => {
    loadKind('ls'); loadKind('spot');
    activeSpot();
    fillOptions();
    renderList();
    show('list');

    $('st-new').addEventListener('click', () => openForm(kind(), null));
    for (const k of ['ls', 'spot']) {
      const K = KINDS[k];
      $(K.form).addEventListener('submit', e => submitForm(k, e));
      $(K.form).addEventListener('input', () => { $(K.formError).hidden = true; });
    }
    $('st-cancel').addEventListener('click', () => show('list'));
    $('sp-cancel').addEventListener('click', () => show('list'));
    $('bt-back').addEventListener('click', () => { runToken++; show('list'); });
    $('bt-copy').addEventListener('click', e => { if (result) copy(strategyText(result.kind, result.strategy, result), e.currentTarget); });

    $('st-list').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const k = kind(), list = lists[k];
      const s = list.find(x => x.id === b.closest('.card').dataset.id);
      if (!s) return;
      const act = b.dataset.act;
      if (act === 'run') run(k, s);
      else if (act === 'use') {
        prefs.spotActive = s.id; App.save();
        renderList();
        applyActive();
        App.showTab('chart');
      } else if (act === 'edit') openForm(k, s);
      else if (act === 'dup') {
        const c = Object.assign({}, s, { id: uid(), name: `${s.name} ${t('st.copySuffix')}`.slice(0, 60) });
        list.splice(list.indexOf(s) + 1, 0, c); save(k); renderList();
      } else if (act === 'copy') copy(strategyText(k, s), b);
      else if (act === 'del') {
        if (!window.confirm(t('st.confirmDelete', { name: s.name }))) return;
        const wasActive = k === 'spot' && activeSpot().id === s.id;
        lists[k] = list.filter(x => x !== s); save(k); renderList();
        if (wasActive) applyActive();
      }
    });

    new ResizeObserver(drawEquity).observe($('bt-equity'));
  });

  App.on('tab', tab => { if (tab === 'strategy') drawEquity(); });
  App.on('theme', () => drawEquity());
  App.on('mode', () => { if (!lists.ls) return; runToken++; renderList(); show('list'); });

  I18n.onChange(() => {
    if (!lists.ls) return;
    fillOptions();
    renderList();
    if (view === 'result') renderResult();
  });
})();
