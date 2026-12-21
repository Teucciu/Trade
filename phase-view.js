/*
 * « Phase du marché » (accueil) : cycle en 4 Stages, range 20 jours, 4 confirmations expliquées, balayages.
 * Calculs : phase.js (LadderView.phase()) ; dessin et textes ici. Sert aussi les 4 tuiles de la carte Décision.
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const stageColor = (s, c) => ({ 1: c.accent, 2: c.up, 3: c.warn, 4: c.down }[s] || c.text);

  /** Valeur courte de chaque confirmation (tuiles et liste). */
  function value(p, k) {
    if (k === 'ampl') return '×' + App.num(p.ampl, 1);
    if (k === 'mom') return 'RSI ' + App.num(p.rsi, 0);
    if (k === 'stage') return t('ph.st' + p.stage);
    return (p.flow > 0 ? '+' : p.flow < 0 ? '−' : '') + App.num(Math.abs(p.flow) * 100, 1) + ' %';
  }

  /** 4 tuiles (carte Décision). */
  function tiles(p) {
    return Phase.KEYS.map(k => `<span class="ph-tile ${p ? (p.ok[k] ? 'ok' : 'no') : ''}" data-k="${k}"><i>${t('ph.' + k)}</i><b>${p ? value(p, k) : '…'}</b></span>`).join('');
  }

  // courbe du cycle : base → hausse → sommet → baisse ; la partie en cours est en couleur, avec un repère par durée (50 j, 30 semaines)
  const SEG = {
    1: { d: 'M10 78 C 26 84 34 72 48 78 S 70 82 80 76', x: 45, y: 77.5 },
    2: { d: 'M80 76 C 100 66 108 60 120 50 S 142 30 156 25', x: 121, y: 49.5 },
    3: { d: 'M156 25 C 170 18 180 30 194 22 S 220 18 232 27', x: 194, y: 22.5 },
    4: { d: 'M232 27 C 246 34 256 50 268 58 S 292 76 310 80', x: 268, y: 58 },
  };
  // libellé du repère : du côté où la courbe ne passe pas
  const TAG = { 1: [0, -16, 'middle'], 2: [-12, -6, 'end'], 3: [0, 24, 'middle'], 4: [-10, 16, 'end'] };
  const tag = (k, txt, col, w) => `<text x="${SEG[k].x + TAG[k][0]}" y="${SEG[k].y + TAG[k][1]}" text-anchor="${TAG[k][2]}" font-size="11" font-weight="${w}" fill="${col}">${txt}</text>`;
  function curve(p, c) {
    let s = `<svg viewBox="0 0 320 112" class="ph-curve" role="img" aria-label="${t('ph.curveAria', { s: p.stage, l: p.stageL || '?' })}">`;
    for (const k of [1, 2, 3, 4]) {
      const on = k === p.stage;
      if (on) s += `<rect x="${(k - 1) * 76 + 8}" y="2" width="76" height="108" rx="10" fill="${stageColor(k, c)}" opacity="0.1"/>`;
      s += `<path d="${SEG[k].d}" fill="none" stroke="${on ? stageColor(k, c) : c.line}" stroke-width="${on ? 4 : 3}" stroke-linecap="round"/>`;
      s += `<text x="${(k - 1) * 76 + 46}" y="104" text-anchor="middle" font-size="11" font-weight="${on ? 700 : 500}" fill="${on ? stageColor(k, c) : c.text}">${k} · ${t('ph.n' + k)}</text>`;
    }
    if (p.stageL && p.stageL !== p.stage) { const g = SEG[p.stageL]; s += `<circle cx="${g.x}" cy="${g.y}" r="5" fill="${c.bg}" stroke="${stageColor(p.stageL, c)}" stroke-width="2.5"/>${tag(p.stageL, t('ph.dotL'), c.text, 500)}`; }
    const g = SEG[p.stage], both = p.stageL === p.stage;
    s += `<circle cx="${g.x}" cy="${g.y}" r="10" fill="${stageColor(p.stage, c)}" opacity="0.25"/><circle cx="${g.x}" cy="${g.y}" r="6" fill="${stageColor(p.stage, c)}"/>`;
    s += tag(p.stage, t(both ? 'ph.dotBoth' : 'ph.dotM'), c.ink, 700);
    return s + '</svg>';
  }

  let key = '';
  function render() {
    const box = $('ph');
    if (!box || !window.LadderView) return;
    const x = LadderView.state(), p = x && x.phase, c = App.colors().chart;
    renderChange(x);
    const need = x ? x.confMin : 0, price = x && x.price;
    // le range et la position du prix suivent le direct ; le reste ne change qu'avec les données
    if (p && price) {
      const lo = Math.min(p.lo, price), hi = Math.max(p.hi, price), mk = $('ph-mk');
      if (mk) mk.style.left = Math.min(100, Math.max(0, ((price - lo) / (hi - lo || 1)) * 100)) + '%';
    }
    const sd = x && x.struct && x.struct.dir;
    const k = JSON.stringify([I18n.getLang(), App.prefs.symbol, App.colors().chart, p && [p.stage, p.stageL, p.days, p.points, p.ampl, p.rsi, p.flow, p.hi, p.lo, p.sweep && [p.sweep.time, p.sweep.ago]], need, sd]);
    if (k === key) return;
    key = k;
    $('ph-pill').textContent = p ? t('ph.pill', { s: p.stage, n: t('ph.n' + p.stage) }) : '';
    $('ph-pill').style.cssText = p ? `color:${stageColor(p.stage, c)};background:${stageColor(p.stage, c)}22` : '';
    if (!p) { $('ph-body').innerHTML = `<p class="fine">${t('ph.loading')}</p>`; return; }
    const rows = Phase.KEYS.map(q => `<li class="${p.ok[q] ? 'ok' : 'no'}"><span class="ph-mark" aria-hidden="true"></span><div><b>${t('ph.' + q)} · ${value(p, q)}</b><p>${t('ph.' + q + (p.ok[q] ? '.ok' : '.no'), { a: App.num(p.ampl, 1), r: App.num(p.rsi, 0), d: p.days, s: p.stage })}</p></div></li>`).join('');
    const w = p.sweep;
    $('ph-body').innerHTML = curve(p, c) +
      `<p class="ph-say">${t('ph.say' + p.stage, { d: p.days })}${p.stageL && p.stageL !== p.stage ? ' ' + t('ph.bg', { s: p.stageL, n: t('ph.n' + p.stageL).toLowerCase() }) : ''}</p>` +
      (sd ? `<p class="dc-struct ${sd === 1 ? 'up' : 'down'}">${t(sd === 1 ? 'dc.structUp' : 'dc.structDown')}</p>` : '') +
      `<div class="ph-range"><div class="ph-range-head"><span>${t('ph.range')}</span><b>${App.num(p.range * 100, 1)} %</b></div><div class="ph-track"><i id="ph-mk"></i></div><div class="ph-range-ends"><span>${App.price(p.lo)}</span><span>${App.price(p.hi)}</span></div></div>` +
      `<p class="ph-count">${t(need ? 'ph.count' : 'ph.countInfo', { n: p.points, m: need })}</p><ul class="ph-list">${rows}</ul>` +
      `<div class="ph-sweep"><b>${t('ph.manip')}</b><p>${w ? t(w.side === 'low' ? 'ph.sweepLow' : 'ph.sweepHigh', { p: App.price(w.level), h: w.ago, w: t(w.span === 24 ? 'ph.w24' : 'ph.w7') }) : t('ph.sweepNone')}</p><p class="fine">${t('ph.sweepNote')}</p></div>`;
    if (price) render();
  }

  // variation sur 24 h, à côté du prix
  function renderChange(x) {
    const el = $('chg'), h1 = window.LadderView && LadderView.h1();
    const ref = h1 && h1.length > 24 ? h1[h1.length - 25].close : null, v = x && x.price && ref ? (x.price / ref - 1) * 100 : null;
    el.textContent = v == null ? '' : App.pct(v, 1) + ' · ' + t('ph.d24');
    el.className = 'chg' + (v > 0 ? ' up' : v < 0 ? ' down' : '');
  }

  window.PhaseView = { tiles, stageColor };
  for (const ev of ['ladderState', 'phase', 'struct', 'theme', 'symbol', 'ladderCfg']) App.on(ev, render);
  I18n.onChange(render);
})();
