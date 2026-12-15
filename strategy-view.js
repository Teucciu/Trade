/* Onglet Strategy : créer, modifier, dupliquer, supprimer, backtester des strategies. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const KEY = 'zones-trading-strategies';
  const TF = { '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1D' };
  const MONTHS = [1, 3, 6, 12];
  const WARMUP = 300; // bougies avant la période, pour que les zones existent dès le début

  // ---------- stockage ----------
  let list = null;
  function load() {
    try { list = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { list = null; }
    if (!Array.isArray(list)) list = [Object.assign({ id: uid() }, Backtest.DEFAULT_STRATEGY)];
    list = list.map(normalize);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* reste en mémoire */ } }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  const clamp = (x, lo, hi, def) => { x = Number(x); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def; };
  function normalize(s) {
    const d = Backtest.DEFAULT_STRATEGY;
    return {
      id: s.id || uid(),
      name: String(s.name || d.name).slice(0, 60),
      interval: TF[s.interval] ? s.interval : d.interval,
      direction: ['both', 'long', 'short'].includes(s.direction) ? s.direction : d.direction,
      sensitivity: ['strict', 'normal', 'wide'].includes(s.sensitivity) ? s.sensitivity : d.sensitivity,
      minScore: clamp(s.minScore, 0, 100, d.minScore),
      maxTests: [0, 1, 2].includes(+s.maxTests) ? +s.maxTests : d.maxTests,
      slBufferPct: clamp(s.slBufferPct, 0, 10, d.slBufferPct),
      rr: clamp(s.rr, 0.5, 10, d.rr),
      riskPct: clamp(s.riskPct, 0.1, 10, d.riskPct),
      feePct: clamp(s.feePct, 0, 1, d.feePct),
      months: MONTHS.includes(+s.months) ? +s.months : d.months,
    };
  }

  // ---------- vues ----------
  let mode = 'list';     // list | form | result
  let editing = null;    // id en cours de modification (null = nouvelle)
  let result = null;     // dernier backtest affiché
  let runToken = 0;

  function show(m) {
    mode = m;
    $('st-list-view').hidden = m !== 'list';
    $('st-form').hidden = m !== 'form';
    $('bt-view').hidden = m !== 'result';
    window.scrollTo(0, 0);
  }

  function summary(s) {
    const dir = t('dir.' + s.direction);
    const tests = s.maxTests === 0 ? t('st.firstTouch') : t('st.maxTests', { n: s.maxTests });
    return `${TF[s.interval]} · ${dir} · Score ≥ ${s.minScore} · ${tests} · SL +${App.num(s.slBufferPct, 2)} % · TP ${App.num(s.rr, 2)}R · ${t('st.months', { n: s.months })}`;
  }

  function renderList() {
    const ul = $('st-list');
    ul.textContent = '';
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'fine';
      li.textContent = t('st.empty');
      ul.appendChild(li);
      return;
    }
    for (const s of list) {
      const li = document.createElement('li');
      li.className = 'card';
      li.innerHTML = '<h3></h3><div class="sum"></div><div class="btns">' +
        '<button type="button" class="primary" data-act="run"></button>' +
        '<button type="button" data-act="edit"></button>' +
        '<button type="button" data-act="dup"></button>' +
        '<button type="button" data-act="copy"></button>' +
        '<button type="button" data-act="del"></button></div>';
      li.dataset.id = s.id;
      li.querySelector('h3').textContent = s.name;
      li.querySelector('.sum').textContent = summary(s);
      const lbl = { run: 'bt.run', edit: 'st.edit', dup: 'st.duplicate', copy: 'st.copy', del: 'st.delete' };
      li.querySelectorAll('button').forEach(b => { b.textContent = t(lbl[b.dataset.act]); });
      ul.appendChild(li);
    }
  }

  // ---------- formulaire ----------
  function fillMonths() {
    $('st-form').elements.months.querySelectorAll('option').forEach(o => { o.textContent = t('st.months', { n: o.value }); });
  }
  function openForm(s) {
    editing = s ? s.id : null;
    const f = $('st-form');
    const v = s || Object.assign({}, Backtest.DEFAULT_STRATEGY, { name: '' });
    $('st-form-title').dataset.i18n = s ? 'f.title.edit' : 'f.title.new';
    $('st-form-title').textContent = t($('st-form-title').dataset.i18n);
    for (const k of ['name', 'interval', 'direction', 'sensitivity', 'minScore', 'maxTests', 'slBufferPct', 'rr', 'riskPct', 'feePct', 'months'])
      f.elements[k].value = String(v[k]);
    $('st-form-error').hidden = true;
    show('form');
  }
  function submitForm(e) {
    e.preventDefault();
    const f = $('st-form');
    const name = f.elements.name.value.trim();
    if (!name) { $('st-form-error').textContent = t('f.nameRequired'); $('st-form-error').hidden = false; f.elements.name.focus(); return; }
    // un champ numérique vide ou mal saisi (ex. « 1,,5 » sur iPhone) est refusé, pas remplacé en silence
    for (const k of ['minScore', 'slBufferPct', 'rr', 'riskPct', 'feePct']) {
      const el = f.elements[k];
      const v = el.value.trim().replace(',', '.');
      if (v === '' || !Number.isFinite(Number(v)) || (el.validity && el.validity.badInput)) {
        $('st-form-error').textContent = t('f.invalid', { field: el.closest('label').querySelector('span').textContent });
        $('st-form-error').hidden = false; el.focus(); return;
      }
    }
    const raw = {};
    for (const k of ['interval', 'direction', 'sensitivity', 'minScore', 'maxTests', 'slBufferPct', 'rr', 'riskPct', 'feePct', 'months'])
      raw[k] = f.elements[k].value.trim().replace(',', '.');
    const s = normalize(Object.assign(raw, { name, id: editing || uid() }));
    const i = list.findIndex(x => x.id === s.id);
    if (i >= 0) list[i] = s; else list.unshift(s);
    save(); renderList(); show('list');
  }

  // ---------- copier ----------
  function strategyText(s, res) {
    const lines = [
      `Strategy : ${s.name}`,
      summary(s),
      `Risk ${App.num(s.riskPct, 1)} % · Fees ${App.num(s.feePct, 3)} % · Detection ${s.sensitivity}`,
    ];
    if (res) {
      const st = res.stats;
      lines.push('', `Backtest ${res.sym} ${TF[s.interval]} · ${App.date(res.from, false)} → ${App.date(res.to, false)} · ${res.n} candles`,
        `Trades ${st.trades} · Win rate ${App.num(st.winRate, 1)} % · Total ${fmtR(st.totalR)} · Return ${App.num(st.returnPct, 1)} %`,
        `Max drawdown ${App.num(st.maxDrawdownPct, 1)} % · Profit factor ${fmtPF(st.profitFactor)} · Avg ${fmtR(st.avgR)} · Fees ${App.num(st.feesR, 1)}R`);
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
  const fmtR = r => `${r > 0 ? '+' : ''}${App.num(r, 2)}R`;
  const fmtPF = pf => (pf === Infinity ? '∞' : App.num(pf, 2));

  async function run(s) {
    const token = ++runToken;
    const sym = App.prefs.symbol;
    result = null;
    show('result');
    $('bt-title').textContent = t('bt.title', { name: s.name });
    $('bt-sub').textContent = `${App.symbolName(sym)} · ${TF[s.interval]} · ${t('st.months', { n: s.months })}`;
    $('bt-out').hidden = true;
    $('bt-msg').hidden = true;
    const prog = $('bt-progress');
    prog.hidden = false;
    const setP = p => { prog.querySelector('i').style.width = Math.round(p * 100) + '%'; prog.querySelector('span').textContent = t('bt.loading', { p: Math.round(p * 100) }); };
    setP(0);

    const step = Binance.INTERVAL_MS[s.interval];
    const periodStart = Date.now() - s.months * 30.44 * 864e5;
    let hist;
    try {
      hist = await Binance.fetchHistory(sym, s.interval, periodStart - WARMUP * step, p => { if (token === runToken) setP(p); });
    } catch (e) {
      if (token !== runToken) return;
      prog.hidden = true;
      $('bt-msg').textContent = t('bt.error'); $('bt-msg').hidden = false;
      return;
    }
    if (token !== runToken) return;
    prog.querySelector('span').textContent = t('bt.computing');
    await new Promise(r => setTimeout(r, 30)); // laisse l'écran se mettre à jour

    const candles = hist.candles;
    if (candles.length < 50) {
      prog.hidden = true;
      $('bt-msg').textContent = t('bt.error'); $('bt-msg').hidden = false;
      return;
    }
    let startIndex = candles.findIndex(k => k.time * 1000 >= periodStart);
    if (startIndex < 0) startIndex = candles.length;
    startIndex = Math.max(startIndex, Math.min(WARMUP, candles.length));
    const res = Backtest.runBacktest(candles, s, { startIndex });
    if (token !== runToken) return;
    result = Object.assign(res, {
      strategy: s, sym: App.symbolName(sym), truncated: hist.truncated,
      from: candles[Math.min(startIndex, candles.length - 1)].time, to: candles[candles.length - 1].time,
      n: candles.length - startIndex, days: Math.round(((candles.length - startIndex) * step) / 864e5),
    });
    prog.hidden = true;
    renderResult();
  }

  function renderResult() {
    if (!result) return;
    const s = result.strategy, st = result.stats;
    $('bt-title').textContent = t('bt.title', { name: s.name });
    $('bt-sub').textContent = t('bt.sub', { sym: result.sym, tf: TF[s.interval], from: App.date(result.from, false), to: App.date(result.to, false), n: result.n.toLocaleString(I18n.locale()) });

    const msgs = [];
    if (result.truncated) msgs.push(t('bt.truncated', { days: result.days }));
    if (!st.trades) msgs.push(t('bt.noTrades'));
    if (st.openAtEnd) msgs.push(t('bt.openAtEnd'));
    if (st.cappedTrades) msgs.push(t('bt.capped', { n: st.cappedTrades }));
    $('bt-msg').textContent = msgs.join(' ');
    $('bt-msg').hidden = !msgs.length;

    const sign = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');
    const tiles = [
      ['s.trades', String(st.trades), ''],
      ['s.winRate', App.num(st.winRate, 1) + ' %', ''],
      ['s.totalR', fmtR(st.totalR), sign(st.totalR)],
      ['s.return', (st.returnPct > 0 ? '+' : '') + App.num(st.returnPct, 1) + ' %', sign(st.returnPct)],
      ['s.drawdown', App.num(st.maxDrawdownPct, 1) + ' %', st.maxDrawdownPct > 0 ? 'neg' : ''],
      ['s.profitFactor', fmtPF(st.profitFactor), st.trades ? (st.profitFactor >= 1 ? 'pos' : 'neg') : ''],
      ['s.avgR', fmtR(st.avgR), sign(st.avgR)],
      ['s.fees', App.num(st.feesR, 1) + 'R', st.feesR > 0 ? 'neg' : ''],
      ['s.streak', String(st.maxLosingStreak), ''],
    ];
    const box = $('bt-stats');
    box.textContent = '';
    for (const [k, v, cls] of tiles) {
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
      px.textContent = `${tr.side === 'long' ? 'Long' : 'Short'} · ${App.price(tr.entryPrice)} → ${App.price(tr.exitPrice)}`;
      r.textContent = fmtR(tr.r); r.classList.add(sign(tr.r) || 'x');
      d1.textContent = `${App.date(tr.entryTime, false)} → ${App.date(tr.exitTime)}`;
      d2.textContent = `${tr.outcome === 'tp' ? 'Take profit' : 'Stop loss'} · Score ${tr.score}`;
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
    const vals = pts.map(p => p.value);
    const lo = Math.min(...vals, 10000), hi = Math.max(...vals, 10000);
    const x = i => pad + (i / (pts.length - 1)) * (W - 2 * pad);
    const y = v => H - pad - ((v - lo) / (hi - lo || 1)) * (H - 2 * pad);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
    const end = vals[vals.length - 1];
    const col = end >= 10000 ? '#1fbf75' : '#f0525c';
    const y0 = y(10000).toFixed(1);
    svg.innerHTML =
      `<line x1="${pad}" x2="${W - pad}" y1="${y0}" y2="${y0}" stroke="#3a404c" stroke-dasharray="4 4"/>` +
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>` +
      `<text x="${W - pad}" y="18" fill="${col}" font-size="13" font-weight="600" text-anchor="end">${App.num(end, 0)} USDT</text>`;
  }

  // ---------- événements ----------
  App.on('start', () => {
    load();
    fillMonths();
    renderList();
    show('list');

    $('st-new').addEventListener('click', () => openForm(null));
    $('st-cancel').addEventListener('click', () => show('list'));
    $('st-form').addEventListener('submit', submitForm);
    $('st-form').elements.name.addEventListener('input', () => { $('st-form-error').hidden = true; });
    $('bt-back').addEventListener('click', () => { runToken++; show('list'); });
    $('bt-copy').addEventListener('click', e => { if (result) copy(strategyText(result.strategy, result), e.currentTarget); });

    $('st-list').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const s = list.find(x => x.id === b.closest('.card').dataset.id);
      if (!s) return;
      const act = b.dataset.act;
      if (act === 'run') run(s);
      else if (act === 'edit') openForm(s);
      else if (act === 'dup') {
        const c = Object.assign({}, s, { id: uid(), name: `${s.name} ${t('st.copySuffix')}`.slice(0, 60) });
        list.splice(list.indexOf(s) + 1, 0, c); save(); renderList();
      } else if (act === 'copy') copy(strategyText(s), b);
      else if (act === 'del') {
        if (window.confirm(t('st.confirmDelete', { name: s.name }))) { list = list.filter(x => x !== s); save(); renderList(); }
      }
    });

    const ro = new ResizeObserver(drawEquity);
    ro.observe($('bt-equity'));
  });

  App.on('tab', tab => { if (tab === 'strategy') drawEquity(); });

  I18n.onChange(() => {
    if (!list) return;
    fillMonths();
    renderList();
    if (mode === 'result') renderResult();
  });
})();
