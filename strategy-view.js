/*
 * Onglet Strategy : strategies Spot. Créer, modifier, dupliquer, supprimer, backtester.
 * Une strategy est « active » : elle règle l'analyse du Chart (window.Strategies.activeSpot()).
 * (Le moteur Long/Short, backtest.js, reste dans le dépôt pour un futur mode Futures.)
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
  const sign = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');

  // ---------- strategies Spot ----------
  const SPOT = {
    key: 'zones-spot-strategies',
    form: 'sp-form', formTitle: 'sp-form-title', formError: 'sp-form-error',
    // strategies fournies (v7) : voir SpotBacktest.PRESETS ; une nouvelle strategy part de la première
    presets: () => SpotBacktest.PRESETS.map((p, i) => Object.assign({}, p, I18n.getLang() === 'en' ? { name: SpotBacktest.PRESET_EN[i] } : {})),
    defaults: () => SPOT.presets()[0],
    fields: ['interval', 'lookback', 'minTouches', 'tolerance', 'minProfitPct', 'avoidDowntrend', 'confirm', 'stopPct', 'allocationPct', 'feePct', 'months'],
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
        confirm: pick(s.confirm, ['none', 'candle', 'volume'], d.confirm),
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
      if (s.confirm === 'candle') parts.push(t('ss.confirm'));
      if (s.confirm === 'volume') parts.push(t('ss.confirmVol'));
      parts.push(t('st.months', { n: s.months }));
      return parts.join(' · ');
    },
    detail: s => `Lookback ${s.lookback} · Min touches ${s.minTouches} · Width ${s.tolerance} · Allocation ${App.num(s.allocationPct, 0)} % · Fees ${App.num(s.feePct, 3)} %`,
    run: (candles, s, o) => SpotBacktest.runSpotBacktest(candles, s, o),
    statsText: (st, step) => [
      `Stake ${App.num(CAPITAL, 0)} € · Profit ${eur(st.returnPct)} · Trades ${st.trades} · Avg net ${App.pct(st.avgNetPct, 2)} · Return ${App.pct(st.returnPct, 1)} · Buy & hold ${App.pct(st.buyHoldPct, 1)}`,
      `Max drawdown ${App.num(st.maxDrawdownPct, 1)} % · Worst drop in a trade ${App.num(st.worstMaePct, 1)} % · Max hold ${App.duration(st.maxBars * step / 1000)} · Time invested ${App.num(st.timeInMarketPct, 0)} %`,
    ],
    messages(st, step, s) {
      const o = st.openAtEnd;
      return o ? [t(s && s.stopPct > 0 ? 'bt.openSpotStop' : 'bt.openSpot', { pnl: App.num(o.unrealizedPct, 1), dur: App.duration(o.bars * step / 1000), price: App.price(o.entry) })] : [];
    },
    tiles(st, step, s) {
      const tiles = [
        ['s.profit', eur(st.returnPct), sign(st.returnPct)],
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
      if (s.stopPct > 0) tiles.splice(2, 0, ['s.winRate', App.num(st.winRate, 1) + ' %', '']);
      return tiles;
    },
    trade: (tr, step) => [
      `${App.price(tr.entry)} → ${App.price(tr.exit)}`,
      App.pct(tr.netPct, 2), sign(tr.netPct),
      `${App.date(tr.entryTime, false)} → ${App.date(tr.exitTime)}`,
      `${tr.outcome === 'target' ? 'Take profit' : 'Stop loss'} · ${App.duration(tr.bars * step / 1000)}`,
    ],
  };
  // ---------- strategies Paliers (ladder.js) ----------
  const eurTxt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + App.num(Math.abs(v), 0) + ' €';
  const ladderCapital = () => Ladder.normalize(prefs.ladder && prefs.ladder.cfg).totalEur;
  const LPRESETS = [
    { key: 'conf', parts: 3, stepPct: 2, gainPct: 2, topGainPct: 2, scoreMin: 80, conf: 2, months: 6 },
    { key: 'score', parts: 3, stepPct: 2, gainPct: 2, topGainPct: 2, scoreMin: 80, months: 6 },
    { key: 'struct', parts: 3, stepPct: 2, gainPct: 2, topGainPct: 2, scoreMin: 80, struct: 1, months: 6 },
    { key: 'classic', parts: 3, stepPct: 2, gainPct: 2, topGainPct: 2, scoreMin: 0, months: 6 },
    { key: 'top', parts: 3, stepPct: 2, gainPct: 2, topGainPct: 5, scoreMin: 0, months: 6 },
  ];
  const LADDER = {
    key: 'zones-ladder-strategies', label: 'Steps',
    form: 'lsf-form', formTitle: 'lsf-form-title', formError: 'lsf-form-error',
    presets: () => LPRESETS.map(p => Object.assign({}, p, { name: t('ls.preset.' + p.key) })),
    defaults: () => LADDER.presets()[0],
    fields: ['parts', 'stepPct', 'gainPct', 'topGainPct', 'scoreMin', 'conf', 'struct', 'months'],
    numeric: ['stepPct', 'gainPct', 'topGainPct'],
    normalize(s) {
      const c = Ladder.normalize({ parts: s.parts, stepPct: s.stepPct, gainPct: s.gainPct, topGainPct: s.topGainPct == null ? s.gainPct : s.topGainPct });
      return {
        id: s.id || uid(), name: String(s.name || t('ls.preset.classic')).slice(0, 60),
        parts: c.parts, stepPct: c.stepPct, gainPct: c.gainPct, topGainPct: c.topGainPct,
        scoreMin: [0, 70, 75, 80, 85].includes(+s.scoreMin) ? +s.scoreMin : 0,
        conf: [0, 2, 3].includes(+s.conf) ? +s.conf : 0,
        struct: +s.struct === 1 ? 1 : 0,
        months: MONTHS.includes(+s.months) ? +s.months : 6,
      };
    },
    summary(s) {
      const n1 = x => App.num(x, Number.isInteger(x) ? 0 : 1);
      const parts = [t('ls.sum', { n: s.parts, s: n1(s.stepPct), g: n1(s.gainPct) })];
      if (s.topGainPct > s.gainPct) parts.push(t('ls.sumTop', { t: n1(s.topGainPct) }));
      if (s.scoreMin) parts.push(t('ls.sumScore', { m: s.scoreMin }));
      if (s.conf) parts.push(t('ls.sumConf', { n: s.conf }));
      if (s.struct) parts.push(t('ls.sumStruct'));
      parts.push(t('st.months', { n: s.months }));
      return parts.join(' · ');
    },
    detail: s => `Steps ${s.parts} · Step ${s.stepPct} % · Gain ${s.gainPct} % · Top step ${s.topGainPct} % · Score ≥ ${s.scoreMin} % · Confirmations ≥ ${s.conf} · 4h structure ${s.struct ? 'up only' : 'any'}`,
    statsText: st => [
      `Result ${eurTxt(st.profitEur)} · Realized ${eurTxt(st.realizedEur)} · Still held ${eurTxt(st.latentEur)} · Sells ${st.sells} · Buy & hold ${App.pct(st.buyHoldPct, 1)}`,
      `Worst unrealized ${eurTxt(st.worstLatentEur)} · All steps bought ${App.num(st.fullPct, 0)} % of the time · Max hold ${App.duration(st.maxBars * 3600)}`,
    ],
    messages(st, step, s) {
      const out = [];
      if (st.openAtEnd) out.push(t('ls.open', { n: st.openAtEnd.n, eur: eurTxt(st.openAtEnd.latentEur) }));
      if (s.scoreMin) out.push(t('ls.wf', { eur: st.baseEur != null ? eurTxt(st.baseEur) : '—' }));
      if (s.conf) out.push(t('ls.conf'));
      if (s.struct) out.push(t('ls.struct'));
      return out;
    },
    tiles(st, step, s, res) {
      const tiles = [
        [['ls.profit', { c: App.num(res.capital, 0) }], eurTxt(st.profitEur), sign(st.profitEur)],
        ['ls.realized', eurTxt(st.realizedEur), sign(st.realizedEur)],
        ['ls.latent', st.openAtEnd ? eurTxt(st.latentEur) : '—', sign(st.latentEur)],
        ['ls.sells', String(st.sells), ''],
        ['s.buyHold', App.pct(st.buyHoldPct, 1), sign(st.buyHoldPct)],
        ['ls.worst', eurTxt(st.worstLatentEur), st.worstLatentEur < 0 ? 'neg' : ''],
        ['ls.full', App.num(st.fullPct, 0) + ' %', ''],
        ['s.avgHold', st.sells ? App.duration(st.avgBars * 3600) : '—', ''],
        ['s.maxHold', st.maxBars ? App.duration(st.maxBars * 3600) : '—', ''],
        ['s.drawdown', App.num(st.maxDrawdownPct, 1) + ' %', st.maxDrawdownPct > 0 ? 'neg' : ''],
      ];
      if (s.scoreMin || s.struct || s.conf) tiles.push(['ls.skipped', String(st.skipped), '']);
      return tiles;
    },
    trade: tr => [
      `${t('ls.trade', { n: tr.n })} · ${App.price(tr.entry)} → ${App.price(tr.exit)}`,
      `${eurTxt(tr.pnlEur)} · ${App.pct(tr.netPct, 2)}`, sign(tr.netPct),
      `${App.date(tr.entryTime, false)} → ${App.date(tr.exitTime)}`,
      `Take profit · ${App.duration(tr.bars * 3600)}`,
    ],
  };
  SPOT.label = 'Spot';
  const KINDS = { spot: SPOT, ladder: LADDER };
  const LIST_EL = { ladder: 'st-ladder', spot: 'st-list' };
  // strategy Paliers « active » : celle dont les réglages sont ceux du panneau Paliers
  function ladderIsActive(s) {
    const c = Ladder.normalize(prefs.ladder && prefs.ladder.cfg), m = (prefs.ladder && prefs.ladder.scoreMin) || 0;
    return c.parts === s.parts && c.stepPct === s.stepPct && c.gainPct === s.gainPct && c.topGainPct === s.topGainPct && m === s.scoreMin && !!(prefs.ladder && prefs.ladder.struct4h) === !!s.struct && ((prefs.ladder && prefs.ladder.confMin) || 0) === s.conf;
  }
  function useLadder(s) {
    if (!prefs.ladder || typeof prefs.ladder !== 'object') prefs.ladder = {};
    const c = Ladder.normalize(prefs.ladder.cfg);
    prefs.ladder.cfg = Ladder.normalize(Object.assign({}, c, { parts: s.parts, stepPct: s.stepPct, gainPct: s.gainPct, topGainPct: s.topGainPct }));
    prefs.ladder.scoreMin = s.scoreMin;
    prefs.ladder.struct4h = !!s.struct;
    prefs.ladder.confMin = s.conf;
    App.save();
    App.emit('ladderCfg');
  }
  // mise de départ des backtests (en €, comme vos achats)
  const CAPITAL = 5000;
  function eur(returnPct) {
    const v = CAPITAL * returnPct / 100;
    return (v > 0 ? '+' : v < 0 ? '−' : '') + App.num(Math.abs(v), 0) + ' €';
  }

  // ---------- stockage ----------
  const lists = {};
  function loadKind(kind) {
    const K = KINDS[kind];
    let l;
    try { l = JSON.parse(localStorage.getItem(K.key) || 'null'); } catch (e) { l = null; }
    const vKey = K.key + '-v';
    let version = 0;
    try { version = +localStorage.getItem(vKey) || 0; } catch (e) { /* rien */ }
    if (!Array.isArray(l)) { l = []; version = 0; }
    if (kind === 'ladder') {
      // v1 : strategies Paliers fournies ; v2 : + « score ≥ 80 % + structure 4h » (prudente), en 2e position ;
      // v3 : + « score ≥ 80 % + 2 confirmations » (recommandée), en tête ; l'ancienne recommandée perd cette mention
      if (version < 3) {
        const P = LADDER.presets(), preset = k => P.find(p => p.key === k);
        if (version < 1) l = P.concat(l);
        else {
          if (version < 2) l.splice(Math.min(1, l.length), 0, preset('struct'));
          for (const x of l) if (x && /^(Paliers|Steps) · score ≥ 80 % \((recommandé|recommended)\)$/.test(x.name)) x.name = preset('score').name;
          l.unshift(preset('conf'));
        }
        try { localStorage.setItem(K.key, JSON.stringify(l.map(K.normalize))); localStorage.setItem(vKey, '3'); } catch (e) { /* reste en mémoire */ }
      }
      lists[kind] = l.filter(x => x && typeof x === 'object').map(K.normalize);
      return;
    }
    // v7 : les anciennes strategies fournies (jamais modifiées) laissent la place aux nouvelles, qui deviennent l'active
    const m = SpotBacktest.migrateSpotList(l.filter(x => x && typeof x === 'object'), version, I18n.getLang() === 'en');
    if (m.version !== version) {
      l = m.list;
      prefs.spotActive = l[0].id; prefs.interval = l[0].interval; App.save(); // lu ensuite par le Chart
      try { localStorage.setItem(K.key, JSON.stringify(l)); localStorage.setItem(vKey, String(m.version)); } catch (e) { /* reste en mémoire */ }
    }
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
  const kind = () => 'spot';
  let view = 'list';     // list | form | result
  let editing = null;    // {kind, id} en cours de modification (id null = nouvelle)
  let result = null;     // dernier backtest affiché
  let runToken = 0;

  function show(v, formKind) {
    view = v;
    $('st-list-view').hidden = v !== 'list';
    $('sp-form').hidden = !(v === 'form' && formKind === 'spot');
    $('lsf-form').hidden = !(v === 'form' && formKind === 'ladder');
    $('bt-view').hidden = v !== 'result';
    window.scrollTo(0, 0);
  }

  function renderList() { for (const k of ['ladder', 'spot']) renderKind(k); }
  function renderKind(k) {
    const K = KINDS[k], list = lists[k];
    const ul = $(LIST_EL[k]);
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
      const isActive = k === 'ladder' ? ladderIsActive(s) : act && act.id === s.id;
      const li = document.createElement('li');
      li.className = 'card' + (isActive ? ' active' : '');
      li.innerHTML = '<h3><span class="nm"></span></h3><div class="sum"></div><div class="btns"></div>';
      li.dataset.id = s.id; li.dataset.kind = k;
      li.querySelector('.nm').textContent = s.name;
      if (isActive) { const p = document.createElement('span'); p.className = 'pill'; p.textContent = t('st.active'); li.querySelector('h3').appendChild(p); }
      li.querySelector('.sum').textContent = K.summary(s);
      // l'essentiel en vue (Utiliser, Backtest) ; le reste dans le menu « ⋯ »
      const acts = [];
      if (!isActive) acts.push(['use', 'st.use', 'primary']);
      acts.push(['run', 'bt.run', isActive ? 'primary' : '']);
      const btns = li.querySelector('.btns');
      const add = (box, a, label, cls) => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.act = a; b.textContent = t(label);
        if (cls) b.className = cls;
        box.appendChild(b);
        return b;
      };
      for (const [a, label, cls] of acts) add(btns, a, label, cls);
      const more = add(btns, 'more', 'st.more', 'more-btn');
      more.setAttribute('aria-expanded', 'false');
      more.setAttribute('aria-label', t('st.moreLabel'));
      const menu = document.createElement('div');
      menu.className = 'btns menu'; menu.hidden = true;
      for (const [a, label, cls] of [['edit', 'st.edit', ''], ['dup', 'st.duplicate', ''], ['copy', 'st.copy', ''], ['del', 'st.delete', 'danger']]) add(menu, a, label, cls);
      li.appendChild(menu);
      ul.appendChild(li);
    }
  }

  // ---------- formulaires ----------
  function fillOptions() {
    for (const id of ['sp-form', 'lsf-form'])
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
    window.scrollTo(0, 0);
  }

  // ---------- copier ----------
  function strategyText(k, s, res) {
    const K = KINDS[k];
    const lines = [`Strategy (${K.label}) : ${s.name}`, K.summary(s), K.detail(s)];
    if (res) {
      lines.push('', `Backtest ${res.sym} ${TF[s.interval] || '1h'} · ${App.date(res.from, false)} → ${App.date(res.to, false)} · ${res.n} candles`,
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
  async function runLadder(s) {
    const token = ++runToken, sym = prefs.symbol;
    result = null;
    show('result');
    $('bt-title').textContent = t('bt.title', { name: s.name });
    $('bt-sub').textContent = `${App.symbolName(sym)} · 1h · ${t('st.months', { n: s.months })}`;
    $('bt-out').hidden = true; $('bt-msg').hidden = true;
    const prog = $('bt-progress');
    prog.hidden = false;
    const setP = p => { prog.querySelector('i').style.width = Math.round(p * 100) + '%'; prog.querySelector('span').textContent = t('bt.loading', { p: Math.round(p * 100) }); };
    setP(0);
    const periodStart = Date.now() - s.months * 30.44 * 864e5;
    const capital = ladderCapital();
    const c = Ladder.normalize({ totalEur: capital, parts: s.parts, stepPct: s.stepPct, gainPct: s.gainPct, topGainPct: s.topGainPct, feePct: 0.1 });
    let h1, daily = null, btcDaily = null;
    try {
      h1 = await Market.fetchHistory(sym, '1h', periodStart - (s.struct || s.conf ? 30 * 864e5 : 30 * 3600e3), p => { if (token === runToken) setP(p * (s.scoreMin || s.conf ? 0.85 : 1)); });
      if (s.scoreMin || s.conf) {
        daily = (await Market.fetchHistory(sym, '1d', periodStart - (s.conf ? Phase.DAILY : 230) * 864e5)).candles;
        if (sym !== 'BTCUSDT') btcDaily = (await Market.fetchHistory('BTCUSDT', '1d', periodStart - 230 * 864e5)).candles;
      }
    } catch (e) {
      if (token === runToken) { prog.hidden = true; $('bt-msg').textContent = t('bt.error'); $('bt-msg').hidden = false; }
      return;
    }
    if (token !== runToken) return;
    prog.querySelector('span').textContent = t('bt.computing');
    await new Promise(r => setTimeout(r, 30));
    const candles = h1.candles;
    let startIndex = candles.findIndex(x => x.time * 1000 >= periodStart);
    if (startIndex < 25) startIndex = 25;
    // score noté sans connaître la suite (modèles walk-forward) ; même période sans filtre pour comparer
    const startOk = startFilter(candles, s, daily);
    const res = Ladder.backtest(candles, c, { startIndex, scoreMin: s.scoreMin, daily, btcDaily, walkForward: true, startOk: startOk && (i => startOk(i)) });
    if (res.stats && (s.scoreMin || s.struct || s.conf)) res.stats.baseEur = Ladder.backtest(candles, c, { startIndex }).stats.profitEur;
    if (token !== runToken) return;
    if (!res.stats) { prog.hidden = true; $('bt-msg').textContent = t('bt.error'); $('bt-msg').hidden = false; return; }
    result = Object.assign(res, {
      kind: 'ladder', strategy: s, sym: App.symbolName(sym), truncated: h1.truncated, step: 3600e3, capital,
      from: candles[startIndex].time, to: candles[candles.length - 1].time, n: candles.length - startIndex,
      days: Math.round((candles.length - startIndex) / 24),
    });
    prog.hidden = true;
    renderResult();
  }

  // ---------- robustesse : toutes les périodes de 6 mois depuis juillet 2024 (départ chaque semaine) ----------
  const ROB_FROM = Date.UTC(2024, 6, 1), ROB_WIN = Math.round(182.6 * 24), ROB_STEP = 7 * 24;
  const robCache = {};
  /** Filtres de départ d'un cycle en plus du score (connus avant la bougie i) : structure 4h haussière, confirmations. null si aucun. */
  function startFilter(h1, s, daily) {
    const dir = s.struct ? Structure.dirOnHourly(h1, 4) : null, pts = s.conf ? Phase.points(h1, daily) : null;
    return dir || pts ? i => (!dir || dir[i - 1] === 1) && (!pts || pts[i] < 0 || pts[i] >= s.conf) : null;
  }
  /** Fenêtres glissantes : pour chacune, la strategy et le classique (même capital, sans filtre ni P1 plus haut). */
  function robustWindows(h1, c, s, daily, btcDaily) {
    const cl = Ladder.normalize(Object.assign({}, c, { topGainPct: c.gainPct }));
    const k0 = h1.findIndex(x => x.time * 1000 >= ROB_FROM), out = [];
    const startOk = startFilter(h1, s, daily); // calculé sur tout l'historique (pas de démarrage à froid)
    if (k0 < 0) return out;
    for (let k = Math.max(k0, 30); k + ROB_WIN <= h1.length; k += ROB_STEP) {
      const part = h1.slice(k - 30, k + ROB_WIN);
      const off = k - 30;
      const a = Ladder.backtest(part, c, { startIndex: 30, scoreMin: s.scoreMin, daily, btcDaily, walkForward: true, startOk: startOk && (i => startOk(off + i)) }).stats;
      const b = Ladder.backtest(part, cl, { startIndex: 30 }).stats;
      out.push({ time: h1[k].time, eur: a.profitEur, base: b.profitEur, worst: a.worstLatentEur });
    }
    return out;
  }
  async function runRobust() {
    const r = result;
    if (!r || r.kind !== 'ladder') return;
    const token = runToken, s = r.strategy, sym = prefs.symbol;
    const prog = $('bt-rob-progress'), box = $('bt-rob-out');
    $('bt-rob-go').hidden = true; box.hidden = true; prog.hidden = false;
    const setP = p => { prog.querySelector('i').style.width = Math.round(p * 100) + '%'; prog.querySelector('span').textContent = t('bt.loading', { p: Math.round(p * 100) }); };
    setP(0);
    try {
      const from = ROB_FROM - 30 * 864e5; // 30 jours de chauffe (structure 4h)
      const key = sym;
      if (!robCache[key] || Date.now() - robCache[key].at > 3600e3) {
        const h1 = (await Market.fetchHistory(sym, '1h', from, p => { if (token === runToken) setP(p * 0.8); })).candles;
        const daily = (await Market.fetchHistory(sym, '1d', ROB_FROM - (Phase.DAILY + 30) * 864e5)).candles;
        const btcDaily = sym === 'BTCUSDT' ? daily : (await Market.fetchHistory('BTCUSDT', '1d', ROB_FROM - 240 * 864e5)).candles;
        robCache[key] = { h1, daily, btcDaily, at: Date.now() };
      }
      if (token !== runToken) return;
      prog.querySelector('span').textContent = t('bt.computing');
      await new Promise(res => setTimeout(res, 30));
      const d = robCache[key];
      const c = Ladder.normalize({ totalEur: r.capital, parts: s.parts, stepPct: s.stepPct, gainPct: s.gainPct, topGainPct: s.topGainPct, feePct: 0.1 });
      const ws = robustWindows(d.h1, c, s, d.daily, d.btcDaily);
      if (token !== runToken) return;
      prog.hidden = true;
      renderRobust(ws, s);
    } catch (e) {
      if (token !== runToken) return;
      prog.hidden = true; $('bt-rob-go').hidden = false;
      box.hidden = false; box.textContent = t('bt.error');
    }
  }
  function renderRobust(ws, s) {
    const box = $('bt-rob-out');
    box.hidden = false; box.textContent = '';
    if (!ws.length) { box.textContent = t('bt.error'); return; }
    const vals = ws.map(w => w.eur).sort((a, b) => a - b), med = vals[vals.length >> 1];
    const pos = ws.filter(w => w.eur > 0).length, beat = ws.filter(w => w.eur > w.base + 0.5).length, same = ws.filter(w => Math.abs(w.eur - w.base) <= 0.5).length;
    const diff = ws.reduce((a, w) => a + w.eur - w.base, 0) / ws.length, baseMean = ws.reduce((a, w) => a + w.base, 0) / ws.length, mean = ws.reduce((a, w) => a + w.eur, 0) / ws.length;
    const differs = same < ws.length;
    const tiles = [
      [t('rob.n'), String(ws.length), ''],
      [t('rob.mean'), eurTxt(mean), sign(mean)],
      [t('rob.pos'), Math.round((100 * pos) / ws.length) + ' %', ''],
      [t('rob.med'), eurTxt(med), sign(med)],
      [t('rob.worst'), eurTxt(vals[0]), sign(vals[0])],
    ];
    if (differs) tiles.push([t('rob.base'), eurTxt(baseMean), sign(baseMean)], [t('rob.beat'), Math.round((100 * beat) / ws.length) + ' %', ''], [t('rob.diff'), eurTxt(diff), sign(diff)]);
    const st = document.createElement('div'); st.className = 'stats';
    for (const [k, v, cls] of tiles) { const d = document.createElement('div'); d.className = 'stat'; d.innerHTML = '<b></b><span></span>'; d.querySelector('b').textContent = v; if (cls) d.querySelector('b').className = cls; d.querySelector('span').textContent = k; st.appendChild(d); }
    box.appendChild(st);
    // barres : résultat de chaque période ; trait : classique
    const c = App.colors().chart, W = 600, H = 170, pad = 8, n = ws.length;
    const lo = Math.min(0, ...ws.map(w => Math.min(w.eur, w.base))), hi = Math.max(0, ...ws.map(w => Math.max(w.eur, w.base)));
    const y = v => H - pad - ((v - lo) / (hi - lo || 1)) * (H - 2 * pad), bw = (W - 2 * pad) / n;
    let svg = `<line x1="${pad}" x2="${W - pad}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="${c.line}"/>`;
    ws.forEach((w, i) => {
      const x = pad + i * bw, y0 = y(0), y1 = y(w.eur);
      svg += `<rect x="${(x + bw * 0.12).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${(bw * 0.76).toFixed(1)}" height="${Math.max(1, Math.abs(y1 - y0)).toFixed(1)}" fill="${w.eur >= 0 ? c.up : c.down}" opacity="0.85"/>`;
      if (differs) svg += `<line x1="${x.toFixed(1)}" x2="${(x + bw).toFixed(1)}" y1="${y(w.base).toFixed(1)}" y2="${y(w.base).toFixed(1)}" stroke="${c.ink}" stroke-width="2" opacity="0.7"/>`;
    });
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.setAttribute('class', 'equity rob-bars'); el.setAttribute('preserveAspectRatio', 'none');
    el.innerHTML = svg;
    box.appendChild(el);
    const ax = document.createElement('p'); ax.className = 'fine rob-axis';
    ax.textContent = `${App.date(ws[0].time, false)} → ${App.date(ws[n - 1].time, false)}`;
    box.appendChild(ax);
    const lg = document.createElement('p'); lg.className = 'fine';
    lg.textContent = t(differs ? 'rob.legend' : 'rob.legendSame') + ' ' + (s.scoreMin ? t('rob.wf') : '') + (s.conf ? ' ' + t('rob.conf') : '') + (s.struct ? ' ' + t('rob.struct') : '');
    box.appendChild(lg);
  }

  async function run(k, s) {
    if (k === 'ladder') return runLadder(s);
    const K = KINDS[k];
    const token = ++runToken;
    const sym = prefs.symbol;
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

    const step = Market.INTERVAL_MS[s.interval];
    const warmup = Math.max(WARMUP, s.lookback || 0);
    const periodStart = Date.now() - s.months * 30.44 * 864e5;
    const fail = () => { prog.hidden = true; $('bt-msg').textContent = t('bt.error'); $('bt-msg').hidden = false; };
    let hist;
    try {
      hist = await Market.fetchHistory(sym, s.interval, periodStart - warmup * step, p => { if (token === runToken) setP(p); });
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
    const res = K.run(candles, s, { startIndex, capital: CAPITAL });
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
    $('bt-sub').textContent = t('bt.sub', { sym: result.sym, tf: TF[s.interval] || '1h', from: App.date(result.from, false), to: App.date(result.to, false), n: result.n.toLocaleString(I18n.locale()) });

    const msgs = [];
    if (result.truncated) msgs.push(t('bt.truncated', { days: result.days }));
    if (!st.trades && !(st.openAtEnd)) msgs.push(t(result.kind === 'ladder' ? 'ls.noTrades' : 'bt.noTrades'));
    msgs.push(...K.messages(st, step, s));
    $('bt-msg').textContent = msgs.join(' ');
    $('bt-msg').hidden = !msgs.length;

    const box = $('bt-stats');
    box.textContent = '';
    for (const [k, v, cls] of K.tiles(st, step, s, result)) {
      const d = document.createElement('div');
      d.className = 'stat';
      d.innerHTML = '<b></b><span></span>';
      d.querySelector('b').textContent = v;
      if (cls) d.querySelector('b').className = cls;
      d.querySelector('span').textContent = Array.isArray(k) ? t(k[0], k[1]) : t(k);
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
    const rob = $('bt-rob');
    if (rob.dataset.for !== String(runToken)) { rob.dataset.for = String(runToken); $('bt-rob-out').hidden = true; $('bt-rob-out').textContent = ''; $('bt-rob-go').hidden = false; $('bt-rob-progress').hidden = true; }
    rob.hidden = result.kind !== 'ladder';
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
    const base = result.capital || CAPITAL;
    const lo = Math.min(...vals, base), hi = Math.max(...vals, base);
    const x = i => pad + (i / (pts.length - 1)) * (W - 2 * pad);
    const y = v => H - pad - ((v - lo) / (hi - lo || 1)) * (H - 2 * pad);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
    const end = vals[vals.length - 1];
    const col = end >= base ? c.up : c.down;
    const y0 = y(base).toFixed(1);
    svg.innerHTML =
      `<line x1="${pad}" x2="${W - pad}" y1="${y0}" y2="${y0}" stroke="${c.line}" stroke-dasharray="4 4"/>` +
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>` +
      `<text x="${W - pad}" y="18" fill="${col}" font-size="13" font-weight="600" text-anchor="end">${App.num(end, 0)} €</text>`;
  }

  // ---------- événements ----------
  App.on('start', () => {
    loadKind('spot');
    loadKind('ladder');
    activeSpot();
    fillOptions();
    renderList();
    show('list');

    $('st-new').addEventListener('click', () => openForm(kind(), null));
    for (const k of ['spot', 'ladder']) {
      const K = KINDS[k];
      $(K.form).addEventListener('submit', e => submitForm(k, e));
      $(K.form).addEventListener('input', () => { $(K.formError).hidden = true; });
    }
    $('sp-cancel').addEventListener('click', () => show('list'));
    $('lsf-cancel').addEventListener('click', () => show('list'));
    $('bt-back').addEventListener('click', () => { runToken++; show('list'); });
    $('bt-copy').addEventListener('click', e => { if (result) copy(strategyText(result.kind, result.strategy, result), e.currentTarget); });
    $('bt-rob-go').addEventListener('click', runRobust);

    const onList = e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const k = b.closest('.card').dataset.kind || 'spot', list = lists[k];
      const s = list.find(x => x.id === b.closest('.card').dataset.id);
      if (!s) return;
      const act = b.dataset.act;
      if (act === 'more') {
        const menu = b.closest('.card').querySelector('.menu');
        menu.hidden = !menu.hidden;
        b.setAttribute('aria-expanded', String(!menu.hidden));
      } else if (act === 'run') run(k, s);
      else if (act === 'use') {
        if (k === 'ladder') useLadder(s);
        else { prefs.spotActive = s.id; App.save(); applyActive(); }
        renderList();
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
    };
    $('st-list').addEventListener('click', onList);
    $('st-ladder').addEventListener('click', onList);
    // réglages changés dans le panneau Paliers : l'« Active » suit
    App.on('ladderCfg', () => renderList());

    new ResizeObserver(drawEquity).observe($('bt-equity'));
  });

  App.on('tab', tab => { if (tab === 'strategy') drawEquity(); });
  App.on('theme', () => drawEquity());

  I18n.onChange(() => {
    if (!lists.spot || !lists.ladder) return;
    fillOptions();
    renderList();
    if (view === 'result') renderResult();
  });
})();
