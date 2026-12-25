/*
 * « Analyser le marché » : encadre les 6 dernières heures sur le graphique avec la chance de rebond, et affiche sous le
 * graphique le verdict puis 5 points (tendance, momentum, agitation, acheteurs, repli) avec ce que chacun ajoute ou retire.
 * Entre les deux : jusqu'où le prix peut aller en 24 h, et qui achète ou vend en ce moment.
 * L'analyse reste à jour tant qu'elle est ouverte.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  // variables du modèle rangées par point
  const GROUPS = {
    stage: ['btc50', 'tr50', 'tr200', 'pos60', 'roc336', 'roc168'],
    mom: ['rsid', 'rsi1h', 'rsi4h', 'macdD', 'macdDd', 'roc4', 'roc12', 'roc24', 'roc72', 'acc7', 'btc72', 'rel72', 'eff7'],
    agit: ['vol24', 'vold', 'volr24', 'volr7', 'volratio', 'vspike6', 'rng6', 'rng7', 'rng20', 'rng60', 'tight20', 's72', 'fv', 'fr'],
    flow: ['clv7', 'ibs24', 'pos7', 'pos20', 'bb20', 'bb72', 'bb168'],
    dip: ['hi24p', 'hi6', 'lo6', 'lo72', 'lo168', 'lo720', 'dd30', 'vwap24', 'pdh', 'pwl', 'low_age'],
  };
  const REF = Model.ref;
  const stageColor = (s, c) => ({ 1: c.accent, 2: c.up, 3: c.warn, 4: c.down }[s] || c.text);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // le cycle en 4 Stages : base, hausse, sommet, baisse ; un point plein (50 jours), un point vide (30 semaines)
  const SEG = { 1: ['M6 74 C 24 80 34 70 48 74 S 70 78 82 72', 46, 73.6], 2: ['M82 72 C 104 62 122 34 158 22', 120, 44.5], 3: ['M158 22 C 172 16 184 26 198 19 S 224 18 236 26', 197, 19.4], 4: ['M236 26 C 254 38 274 66 314 74', 272, 57.5] };
  function curve(p, c) {
    let s = `<svg viewBox="0 0 320 104" class="cycle" role="img" aria-label="${t('an.curveAria', { s: p.stage, l: p.stageL || '?' })}">`;
    for (const k of [1, 2, 3, 4]) {
      const on = k === p.stage;
      s += `<path d="${SEG[k][0]}" fill="none" stroke="${on ? stageColor(k, c) : c.line}" stroke-width="${on ? 4.5 : 3}" stroke-linecap="round"/><text x="${(k - 1) * 77 + 44}" y="100" text-anchor="middle" font-size="11.5" font-weight="${on ? 700 : 500}" fill="${on ? c.ink : c.text}">${k} ${t('stage.' + k)}</text>`;
    }
    if (p.stageL && p.stageL !== p.stage) s += `<circle cx="${SEG[p.stageL][1]}" cy="${SEG[p.stageL][2]}" r="5.5" fill="${c.bg}" stroke="${c.ink}" stroke-width="2"/>`;
    s += `<circle cx="${SEG[p.stage][1]}" cy="${SEG[p.stage][2]}" r="7" fill="${stageColor(p.stage, c)}" stroke="${c.bg}" stroke-width="2.5"/>`;
    return s + '</svg>';
  }
  /** Jauge : pos en % de la largeur ; mid : repère « ordinaire ». */
  const gauge = (pos, mid) => `<div class="gauge"><i class="mid" style="left:${mid}%"></i><i class="dot" style="left:${Math.min(98, Math.max(2, pos))}%"></i></div>`;

  /** Les 5 points : { id, name, value, pts (points de chance ajoutés ou retirés), html, text }. */
  function points(d, price) {
    const p = d.phase, f = d.rb.f, dip = Math.max(0, (1 - price / f.hi24) * 100), out = [];
    const pts = k => Math.round(Rebound.effect(f, GROUPS[k], price));
    const agit = pts('agit');
    if (p) {
      const both = !p.stageL || p.stageL === p.stage;
      out.push({ id: 'stage', name: t('an.stage'), value: t('an.stageV', { s: p.stage, n: t('stage.' + p.stage).toLowerCase() }), pts: pts('stage'), html: curve(p, App.colors().chart), text: t('an.stage' + p.stage, { d: p.days }) + ' ' + (both ? t('an.stageSame') : t('an.stageL', { s: p.stageL, n: t('stage.' + p.stageL).toLowerCase() })) });
    }
    out.push({ id: 'mom', name: t('an.mom'), value: 'RSI ' + App.num(f.rsi, 0), pts: pts('mom'), html: gauge(f.rsi, 50), text: t(f.rsi < 35 ? 'an.mom1' : f.rsi < 50 ? 'an.mom2' : f.rsi < 65 ? 'an.mom3' : 'an.mom4') });
    out.push({ id: 'agit', name: t('an.agit'), value: t('an.agitV', { v: App.num(f.vol24, 2) }), pts: agit, html: gauge(Math.sqrt(f.vol24 / 2.2) * 100, Math.sqrt(REF.vol24 / 2.2) * 100), text: t(agit > 1 ? 'an.agit1' : agit < -1 ? 'an.agit3' : 'an.agit2') + (Math.abs(f.soon) > 0.15 ? ' ' + t(f.soon > 0 ? 'an.soon1' : 'an.soon3') : '') });
    const w = p && p.sweep;
    out.push({ id: 'flow', name: t('an.flow'), value: App.pct(f.flow * 100), pts: pts('flow'), html: gauge(50 + f.flow * 250, 50), text: t(f.flow > 0.02 ? 'an.flow1' : f.flow < -0.02 ? 'an.flow3' : 'an.flow2') + (w ? ' ' + t(w.side === 'low' ? 'an.sweepLow' : 'an.sweepHigh', { p: App.price(w.level), h: w.ago }) : '') });
    out.push({ id: 'dip', name: t('an.dip'), value: App.pct(-dip), pts: pts('dip'), html: gauge(Math.sqrt(dip / 12) * 100, Math.sqrt(1.4 / 12) * 100), text: t(dip >= 4 ? 'an.dip1' : dip >= 1.5 ? 'an.dip2' : 'an.dip3') });
    return out;
  }

  let open = false, run = 0, ready = false, box = null, trades = [], stopTrades = null, timer = null;
  const WINDOW = 15; // minutes d'échanges regardées

  function listen(sym) {
    quiet();
    trades = [];
    stopTrades = Market.subscribeTrades(Market.model(sym), k => { const old = Date.now() - WINDOW * 60e3; trades = trades.concat(k).filter(x => x.time > old); });
    timer = setInterval(renderLive, 2000);
  }
  function quiet() { if (stopTrades) stopTrades(); stopTrades = null; clearInterval(timer); }

  /** Jusqu'où en 24 h (3 chances sur 4, 1 sur 2, 1 sur 4), puis les échanges des dernières minutes. */
  function renderLive() {
    const s = HomeView.state(), host = $('an-live');
    if (!open || !host || !s.live) return;
    const tb = el('table', 'cmp reach'), head = el('tr'), body = el('tbody');
    head.append(el('th', '', ''), ...['an.c75', 'an.c50', 'an.c25'].map(k => el('th', '', t(k))));
    const th = el('thead'); th.append(head);
    for (const side of [1, -1]) {
      const tr = el('tr', side > 0 ? 'up' : 'down'); tr.append(el('th', '', t(side > 0 ? 'an.high' : 'an.low')));
      for (const c of [75, 50, 25]) { const p = Direct.far(s.live, c, 24, side); tr.append(el('td', '', p ? App.price(p) : '—')); }
      body.append(tr);
    }
    tb.append(th, body);
    const f = Direct.flow(trades, s.live, Date.now(), WINDOW), out = [el('h3', '', t('an.reach')), tb];
    if (f) {
      const b = Math.round(f.buy), m = el('div', 'meter two'); m.innerHTML = `<i style="width:${b}%"></i>`;
      out.push(el('h3', '', t('an.live', { m: f.minutes })), m, el('p', '', t('an.liveV', { b, s: 100 - b }) + (f.volume == null ? '' : ' ' + t(f.volume > 1.5 ? 'an.vol1' : f.volume < 0.6 ? 'an.vol3' : 'an.vol2', { x: App.num(f.volume, 1) }))));
    } else out.push(el('p', '', t('an.liveNone')));
    host.replaceChildren(...out);
  }

  async function start() {
    const my = ++run, sym = App.prefs.symbol, sec = $('analysis');
    open = true; ready = false; quiet();
    sec.hidden = false;
    $('an-title').textContent = t('an.title', { c: App.coin() });
    $('an-body').textContent = '';
    $('an-body').append(el('p', 'fine', t('an.reading')));
    ChartView.box(true);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('.chart-wrap').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    const d = await Feed.refresh(sym, true); // la bougie en cours, relue à chaque appui
    for (let i = 0; i < 100 && !ChartView.price(); i++) await new Promise(r => setTimeout(r, 100)); // 10 s au plus
    if (my !== run) return;
    if (!d.rb || !ChartView.price()) { $('an-body').textContent = ''; $('an-body').append(el('p', 'error', t('v.error') + '. ' + t('v.errorSub'))); return; }
    ready = true;
    ChartView.sweep();
    listen(sym);
    render();
    $('an-body').classList.remove('in'); void $('an-body').offsetWidth; $('an-body').classList.add('in');
    const other = App.SYMBOLS.find(s => s !== sym);
    Feed.refresh(other, true).then(() => { if (my === run) render(); });
  }

  /** La bougie de l'heure en cours : son mouvement, son volume, et ce qu'elle change à la chance. */
  function candle(d, price, c) {
    const n = d.h1.length - 1, k = d.h1[n], move = (price / k.open - 1) * 100, was = d.start ? Math.floor(Rebound.chance(d.start.f, k.open)) : c;
    const usual = d.h1.slice(n - 24, n).reduce((a, x) => a + (x.volume || 0), 0) / 24, part = Math.min(1, Math.max(1 / 12, (Date.now() / 1000 - k.time) / 3600));
    const p = el('p', '', t('an.candle', { p: App.pct(move), v: App.num(usual > 0 ? k.volume / part / usual : 1, 1) }) + ' ' + t(was === c ? 'an.candleSame' : 'an.candleFrom', { a: was, b: c }) + (move >= 1 ? ' ' + t('an.candleUp') : ''));
    p.id = 'an-candle';
    return p;
  }

  function render() {
    if (!open || !ready) return;
    const s = HomeView.state(), d = Feed.get(App.prefs.symbol), body = $('an-body');
    if (!s.rb || !s.price || !s.verdict) return;
    const was = new Set([...body.querySelectorAll('details[open]')].map(x => x.dataset.id));
    const v = s.verdict, c = Math.floor(s.rb.now), res = el('div', 'result ' + v.kind);
    box = Rebound.box(d.h1, s.price);
    const top = el('div', 'now'); top.append(el('p', 'big', c + ' %'), el('p', '', t('an.now', { p: App.price(s.price) })));
    const need = Rebound.need(App.cfg()), meter = el('div', 'meter'); meter.innerHTML = `<i style="width:${c}%"></i><u style="left:${need}%"></u>`;
    res.append(top, meter);
    res.append(el('p', 'say', v.kind === 'buy' ? t('v.buy') : v.kind === 'order' ? t('an.order', { m: need, p: App.price(v.price), c: Math.floor(v.chance), d: App.pct((v.price / s.price - 1) * 100) }) : v.kind === 'fall' ? t('v.fall') + '. ' + t('v.fallSub', { p: App.price(v.low), d: App.date(v.time), u: App.date(v.until) }) : t('v.wait') + '. ' + t('v.waitSub', { c: Math.floor(s.rb.best.chance), m: need })));
    res.append(candle(d, s.price, c));
    res.append(el('p', '', t('an.box', { h: Rebound.BOX, a: App.price(box.low), b: App.price(box.high), c: Math.floor(HomeView.chanceAt(box.low)) })));
    const list = el('div', 'points');
    for (const x of points(d, s.price)) {
      const li = el('details'), head = el('summary'); li.dataset.id = x.id; li.open = was.has(x.id);
      head.append(el('span', 'k', x.name), el('b', '', x.value), el('span', 'pts ' + (x.pts > 0 ? 'up' : x.pts < 0 ? 'down' : ''), (x.pts > 0 ? '+' : x.pts < 0 ? '−' : '') + Math.abs(x.pts)));
      const g = el('div'); g.innerHTML = x.html;
      li.append(head, g.firstChild, el('p', '', x.text));
      list.append(li);
    }
    body.textContent = '';
    const liveBox = el('div', 'live24'); liveBox.id = 'an-live';
    body.append(res, liveBox, el('p', 'fine ptshead', t('an.pts')), list);
    renderLive();
    // l'autre crypto
    const other = App.SYMBOLS.find(q => q !== App.prefs.symbol), o = Feed.get(other);
    if (o.rb && o.h1) {
      const p = o.h1[o.h1.length - 1].close, z = Rebound.verdict(Object.assign({}, o.rb, { now: Rebound.chance(o.rb.f, p) }), p, App.prefs.allIn), b = el('button', 'line wide');
      b.type = 'button'; b.id = 'an-other';
      b.textContent = t(z.kind === 'buy' ? 'an.otherBuy' : z.kind === 'order' ? 'an.otherOrder' : z.kind === 'fall' ? 'an.otherFall' : 'an.otherWait', { c: App.coin(other), p: App.price(z.price || p), d: App.pct(((z.price || p) / p - 1) * 100) });
      b.addEventListener('click', () => App.setSymbol(other)); // l'analyse suit la crypto affichée
      body.append(b);
    }
  }
  function close() { run++; open = ready = false; quiet(); $('analysis').hidden = true; ChartView.box(false); }

  window.AnalysisView = { open: start, close, points, GROUPS };
  App.on('start', () => { $('analyse').addEventListener('click', start); $('an-close').addEventListener('click', close); });
  App.on('symbol', () => { if (open) start(); });
  App.on('home', render);
  App.on('theme', render);
  I18n.onChange(() => { if (open) { $('an-title').textContent = t('an.title', { c: App.coin() }); render(); } });
})();
