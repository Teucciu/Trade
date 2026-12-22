/*
 * « Analyser le marché » : une feuille qui lit le marché en 5 points (Stage, momentum, agitation, acheteurs, repli),
 * dit pour chacun s'il aide ou freine un rebond rapide, puis donne le verdict et compare BTC et ETH.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const REF = { vol24: 0.705, vold: 2.54, volr: 0.906, rsi: 50.5, flow: 0.02 }; // valeurs médianes BTC / ETH depuis 2023
  const stageColor = (s, c) => ({ 1: c.accent, 2: c.up, 3: c.warn, 4: c.down }[s] || c.text);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  /** Effet de chaque point sur la note, par rapport à un marché ordinaire (> 0 : aide le rebond). */
  function effects(rb) {
    const f = rb.f, w = rb.w, ln = Math.log;
    return {
      mom: (w[7] * (f.rsi - REF.rsi)) / 50,
      agit: w[3] * ln(f.vol24 / REF.vol24) + w[4] * ln(f.vold / REF.vold) + w[6] * ln(Math.min(6, Math.max(0.2, f.volr)) / REF.volr),
      flow: w[8] * (f.flow - REF.flow),
    };
  }
  const side = x => (x > 0.08 ? 'good' : x < -0.08 ? 'bad' : 'flat');

  // le cycle en 4 Stages : base, hausse, sommet, baisse ; un point plein (50 jours), un point vide (30 semaines)
  const SEG = { 1: ['M6 74 C 24 80 34 70 48 74 S 70 78 82 72', 46, 73.6], 2: ['M82 72 C 104 62 122 34 158 22', 120, 44.5], 3: ['M158 22 C 172 16 184 26 198 19 S 224 18 236 26', 197, 19.4], 4: ['M236 26 C 254 38 274 66 314 74', 272, 57.5] };
  function curve(p, c) {
    let s = `<svg viewBox="0 0 320 104" class="cycle" role="img" aria-label="${t('an.curveAria', { s: p.stage, l: p.stageL || '?' })}">`;
    for (const k of [1, 2, 3, 4]) {
      const on = k === p.stage;
      s += `<path d="${SEG[k][0]}" fill="none" stroke="${on ? stageColor(k, c) : c.line}" stroke-width="${on ? 4.5 : 3}" stroke-linecap="round"/><text x="${(k - 1) * 77 + 44}" y="100" text-anchor="middle" font-size="11.5" font-weight="${on ? 700 : 500}" fill="${on ? c.ink : c.text}">${k} ${t('stage.' + k)}</text>`;
    }
    if (p.stageL && p.stageL !== p.stage) s += `<circle cx="${SEG[p.stageL][1]}" cy="${SEG[p.stageL][2]}" r="5.5" fill="${c.surface}" stroke="${c.ink}" stroke-width="2"/>`;
    s += `<circle cx="${SEG[p.stage][1]}" cy="${SEG[p.stage][2]}" r="7" fill="${stageColor(p.stage, c)}" stroke="${c.surface}" stroke-width="2.5"/>`;
    return s + '</svg>';
  }
  /** Jauge : pos en % de la largeur ; mid : repère « ordinaire ». */
  const gauge = (pos, mid) => `<div class="gauge"><i class="mid" style="left:${mid}%"></i><i class="dot" style="left:${Math.min(98, Math.max(2, pos))}%"></i></div>`;

  function points(d, price) {
    const p = d.phase, rb = d.rb, f = rb.f, e = effects(rb), dip = Math.max(0, (1 - price / f.hi24) * 100), out = [];
    if (p) {
      const both = !p.stageL || p.stageL === p.stage;
      out.push({ id: 'stage', name: t('an.stage'), value: t('an.stageV', { s: p.stage, n: t('stage.' + p.stage) }), side: null, html: curve(p, App.colors().chart), text: t('an.stage' + p.stage, { d: p.days }) + ' ' + (both ? t('an.stageSame') : t('an.stageL', { s: p.stageL, n: t('stage.' + p.stageL).toLowerCase() })) });
    }
    out.push({ id: 'mom', name: t('an.mom'), value: 'RSI ' + App.num(f.rsi, 0), side: side(e.mom), html: gauge(f.rsi, 50), text: t(f.rsi < 35 ? 'an.mom1' : f.rsi < 50 ? 'an.mom2' : f.rsi < 65 ? 'an.mom3' : 'an.mom4') });
    out.push({ id: 'agit', name: t('an.agit'), value: t('an.agitV', { v: App.num(f.vol24, 2) }), side: side(e.agit), html: gauge(Math.sqrt(f.vol24 / 2.2) * 100, Math.sqrt(REF.vol24 / 2.2) * 100), text: t(side(e.agit) === 'good' ? 'an.agit1' : side(e.agit) === 'bad' ? 'an.agit3' : 'an.agit2') });
    const w = p && p.sweep;
    out.push({ id: 'flow', name: t('an.flow'), value: App.pct(f.flow * 100), side: side(e.flow), html: gauge(50 + f.flow * 250, 50), text: t(f.flow > 0.02 ? 'an.flow1' : f.flow < -0.02 ? 'an.flow3' : 'an.flow2') + (w ? ' ' + t(w.side === 'low' ? 'an.sweepLow' : 'an.sweepHigh', { p: App.price(w.level), h: w.ago }) : '') });
    out.push({ id: 'dip', name: t('an.dip'), value: App.pct(-dip), side: dip >= 4 ? 'good' : dip < 1.5 ? 'bad' : 'flat', html: gauge(Math.sqrt(dip / 12) * 100, Math.sqrt(1.4 / 12) * 100), text: t(dip >= 4 ? 'an.dip1' : dip >= 1.5 ? 'an.dip2' : 'an.dip3') });
    return out;
  }

  let run = 0;
  async function open() {
    const my = ++run, sym = App.prefs.symbol, box = $('an-body'), other = App.SYMBOLS.find(s => s !== sym);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
    $('an-title').textContent = t('an.title', { c: App.coin() });
    $('an-time').textContent = t('an.reading');
    box.textContent = '';
    if (!$('analysis').open) $('analysis').showModal();
    $('analysis').scrollTop = 0;
    ChartView.sweep();
    const d = await Feed.load(sym);
    if (my !== run) return;
    const s = HomeView.state();
    if (!d.rb || !s.price) { $('an-time').textContent = ''; box.append(el('p', 'error', t('v.error') + '. ' + t('v.errorSub'))); return; }
    const ul = el('ul', 'points');
    box.append(ul);
    for (const x of points(d, s.price)) {
      await wait(300);
      if (my !== run) return;
      const li = el('li', 'in'); li.dataset.id = x.id;
      const head = el('div', 'pt');
      head.append(el('h3', '', x.name), el('b', '', x.value));
      li.append(head);
      if (x.html) { const g = el('div'); g.innerHTML = x.html; li.append(g.firstChild); }
      li.append(el('p', '', x.text));
      if (x.side) li.append(el('span', 'tag ' + x.side, t('an.' + x.side)));
      ul.append(li);
    }
    await wait(400);
    if (my !== run) return;
    conclusion(box, s, other, () => my === run);
    $('an-time').textContent = t('an.time', { d: App.date(Date.now() / 1000) });
  }

  function conclusion(box, s, other, still) {
    const v = s.verdict, sec = el('section', 'result in ' + v.kind);
    sec.append(el('h3', '', t('an.now')));
    const c = Math.floor(s.rb.now), meter = el('div', 'meter');
    meter.innerHTML = `<i style="width:${c}%"></i><u style="left:${Rebound.MIN}%"></u>`;
    sec.append(el('p', 'big', c + ' %'), meter, el('p', '', t('an.nowSub', { m: Rebound.MIN })));
    sec.append(el('p', 'say', v.kind === 'buy' ? t('v.buy') : v.kind === 'order' ? t('an.order', { p: App.price(v.price), c: Math.floor(v.chance), d: App.pct((v.price / s.price - 1) * 100) }) : t('v.wait') + '. ' + t('v.waitSub', { c: Math.floor(s.rb.best.chance) })));
    const go = el('button', 'primary', t(v.kind === 'wait' ? 'an.close' : 'an.see')); go.type = 'button';
    go.addEventListener('click', () => { $('analysis').close(); if (v.kind !== 'wait') $('order').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    sec.append(go);
    box.append(sec);
    // l'autre actif : sa ligne s'ajoute dès que ses prix sont là
    Feed.load(other).then(o => {
      if (!o.rb || !still()) return;
      const p = o.h1[o.h1.length - 1].close, z = Rebound.verdict(Object.assign({}, o.rb, { now: Rebound.chance(o.rb.f, Math.min(p, o.rb.f.open), o.rb.w) }), p);
      const b = el('button', 'line'); b.type = 'button'; b.id = 'an-other';
      b.textContent = t(z.kind === 'buy' ? 'an.otherBuy' : z.kind === 'order' ? 'an.otherOrder' : 'an.otherWait', { c: App.coin(other), p: App.price(z.price || p), d: App.pct(((z.price || p) / p - 1) * 100) });
      b.addEventListener('click', () => { App.setSymbol(other); waitPrice().then(open); });
      sec.append(b);
    });
  }
  // après un changement d'actif : attendre le premier prix (10 s au plus)
  async function waitPrice() { for (let i = 0; i < 100 && !ChartView.price(); i++) await new Promise(r => setTimeout(r, 100)); }

  window.AnalysisView = { open, points, effects };
  App.on('start', () => {
    $('analyse').addEventListener('click', open);
    $('analysis').addEventListener('close', () => { run++; });
  });
  I18n.onChange(() => { if ($('analysis') && $('analysis').open) $('analysis').close(); });
})();
