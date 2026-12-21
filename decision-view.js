/*
 * Carte « Décision » (haut de l'accueil) : ce qu'il faut faire maintenant avec les paliers, en une phrase.
 *  - action : vendre un palier (objectif atteint), acheter (prix atteint), placer l'ordre, attendre (score trop bas), tout est acheté ;
 *  - jauge du score, échelle des paliers autour du prix, ordre limite à copier, bouton « J'ai acheté / vendu » ;
 *  - une ligne pour le trade de l'app (Rebond 15m).
 * Logique pure : Decision.action (testée) ; données : LadderView.state() (ladder-view.js).
 */
(function (root) {
  'use strict';

  /**
   * x : { price, slots, zone, score, gate, live, struct, structGate } → { kind, n, price, dist, held, sellNext, why }
   * structGate : option « prudente » (structure 4h haussière exigée pour lancer un cycle) ; struct : { dir } ou null.
   * kind : loading | sell | buy | order | wait | hold
   */
  function action(x) {
    if (!x || x.price == null || !x.slots || !x.slots.length) return { kind: 'loading' };
    const held = x.slots.filter(s => s.kind === 'held');
    const ready = held.filter(s => x.price >= s.sell).sort((a, b) => a.sell - b.sell)[0];
    if (ready) return { kind: 'sell', n: ready.n, price: ready.sell, held: held.length };
    const sellNext = held.slice().sort((a, b) => a.sell - b.sell)[0] || null;
    const next = sellNext ? { n: sellNext.n, price: sellNext.sell, dist: (sellNext.sell / x.price - 1) * 100 } : null;
    const buy = x.slots.find(s => s.kind === 'buy');
    if (!buy) return { kind: 'hold', held: held.length, sellNext: next };
    const dist = Math.max(0, (x.price / buy.buy - 1) * 100);
    if (buy.start) {
      if (!x.score) return { kind: 'loading' };
      if (x.gate > 0 && x.score.prob < x.gate) return { kind: 'wait', why: 'score', n: buy.n, price: buy.buy, dist, score: x.score.prob, gate: x.gate, held: held.length, sellNext: next };
      if (x.structGate && !x.struct) return { kind: 'loading' };
      if (x.structGate && x.struct.dir !== 1) return { kind: 'wait', why: 'struct', n: buy.n, price: buy.buy, dist, score: x.score.prob, gate: x.gate, held: held.length, sellNext: next };
    }
    return { kind: x.price <= buy.buy ? 'buy' : 'order', n: buy.n, price: buy.buy, dist, start: !!buy.start, held: held.length, sellNext: next };
  }

  /** Échelle : positions (0 → 1) des niveaux entre le plus bas et le plus haut, prix compris. */
  function scale(levels, price) {
    const all = levels.concat(price != null ? [price] : []).filter(v => v > 0);
    if (!all.length) return null;
    const lo = Math.min(...all) * 0.997, hi = Math.max(...all) * 1.003;
    return v => (v - lo) / (hi - lo || 1);
  }

  const api = { action, scale };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.Decision = api;

  // ---------------- vue ----------------
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  let key = '';

  function ring(p, col, gate) {
    const r = 26, c = 2 * Math.PI * r, v = p == null ? 0 : Math.max(0, Math.min(100, p));
    return `<svg viewBox="0 0 64 64" class="dc-ring" aria-hidden="true"><circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--line)" stroke-width="7"/>` +
      `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/>` +
      `<text x="32" y="37" text-anchor="middle" font-size="17" font-weight="700" fill="${col}">${p == null ? '…' : Ladder.scoreShown(p, gate)}</text></svg>`;
  }

  // échelle horizontale : achats prévus (cercles verts), paliers achetés (bleu) et leur revente (trait vert), prix (trait)
  function ladderSvg(x, c) {
    const lv = [];
    for (const s of x.slots) { if (s.kind === 'buy') lv.push(s.buy); else lv.push(s.entry, s.sell); }
    const f = scale(lv, x.price);
    if (!f) return '';
    const W = 320, X = v => (12 + f(v) * (W - 24)).toFixed(1);
    let out = `<svg viewBox="0 2 ${W} 42" class="dc-ladder" role="img" aria-label="${t('dc.ladderAria')}">`;
    out += `<line x1="12" x2="${W - 12}" y1="22" y2="22" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`;
    for (const s of x.slots) {
      if (s.kind === 'buy') {
        out += `<circle cx="${X(s.buy)}" cy="22" r="6" fill="${c.bg}" stroke="${c.app}" stroke-width="2.5"/>`;
        out += `<text x="${X(s.buy)}" y="42" text-anchor="middle" font-size="10" fill="${c.app}">P${s.n}</text>`;
      } else {
        out += `<line x1="${X(s.entry)}" x2="${X(s.sell)}" y1="22" y2="22" stroke="${c.mine}" stroke-width="3" opacity="0.45"/>`;
        out += `<circle cx="${X(s.entry)}" cy="22" r="6" fill="${c.mine}"/>`;
        out += `<line x1="${X(s.sell)}" x2="${X(s.sell)}" y1="15" y2="29" stroke="${c.up}" stroke-width="2.5"/>`;
        out += `<text x="${X(s.entry)}" y="42" text-anchor="middle" font-size="10" fill="${c.mine}">P${s.n}</text>`;
      }
    }
    if (x.price != null) {
      out += `<line x1="${X(x.price)}" x2="${X(x.price)}" y1="9" y2="31" stroke="${c.ink}" stroke-width="2"/>`;
      out += `<path d="M${X(x.price)} 9 l-4 -6 h8 z" fill="${c.ink}"/>`;
    }
    return out + '</svg>';
  }

  function render() {
    const box = $('dc');
    if (!box || !window.LadderView) return;
    const x = LadderView.state(), a = action(x), c = App.colors().chart;
    const p = x && x.score ? x.score.prob : null;
    const col = p == null ? c.line : Ladder.scoreColor(p, c.score);
    // texte et boutons : reconstruits seulement s'ils changent (pas sous le doigt à chaque tick)
    const k = JSON.stringify([I18n.getLang(), prefs.symbol, a.kind, a.n, a.price && App.price(a.price), p == null ? null : Ladder.scoreShown(p, x && x.gate), a.gate, !!(x && x.live), x && x.trancheUsdt && x.trancheUsdt.toFixed(1), a.held, a.sellNext && App.price(a.sellNext.price), a.why, x && x.struct && x.struct.dir, x && x.structGate]);
    if (k !== key) {
      key = k;
      box.className = 'dc dc-' + a.kind;
      $('dc-ring').innerHTML = ring(p, col, x && x.gate);
      const v = { n: a.n, p: App.price(a.price || 0), s: p == null ? '' : Ladder.scoreShown(p, x && x.gate), g: a.gate, sym: App.symbolName().replace('/USDT', '') };
      const why = a.kind === 'wait' && a.why === 'struct';
      $('dc-title').textContent = t(why ? 'dc.waitStruct' : 'dc.' + a.kind, v);
      let sub = '';
      if (a.kind === 'wait') sub = t(why ? 'dc.waitStructSub' : 'dc.waitSub', v);
      else if (a.kind === 'order' || a.kind === 'buy') sub = t(!a.start ? 'dc.subNext' : p == null ? 'dc.subStartNoScore' : x.gate > 0 || p >= 75 ? 'dc.subStart' : 'dc.subStartLow', v);
      else if (a.kind === 'sell') sub = t('dc.sellSub', v);
      else if (a.kind === 'hold') sub = a.sellNext ? t('dc.holdSub', { n: a.sellNext.n, p: App.price(a.sellNext.price) }) : '';
      if (x && x.live && a.start && (a.kind === 'wait' || a.kind === 'order' || a.kind === 'buy')) sub += ' ' + t('dc.liveNote');
      $('dc-sub').textContent = sub;
      // ordre à copier + bouton
      const ord = $('dc-order');
      ord.textContent = '';
      if (window.ChartView && (a.kind === 'buy' || a.kind === 'order') && x.trancheUsdt) ord.appendChild(ChartView.orderLine('buy', a.price, x.trancheUsdt));
      if (window.ChartView && a.kind === 'sell') { const s = x.slots.find(z => z.n === a.n); if (s && s.tranche) ord.appendChild(ChartView.orderLine('sell', a.price, s.tranche.qty)); }
      ord.hidden = !ord.children.length;
      const btn = $('dc-act');
      btn.hidden = !['buy', 'order', 'sell'].includes(a.kind);
      btn.textContent = t(a.kind === 'sell' ? 'dc.sold' : 'dc.bought', { n: a.n });
      btn.dataset.mode = a.kind === 'sell' ? 'sell' : 'buy';
      btn.dataset.n = String(a.n || '');
    }
    // valeurs qui suivent le prix
    $('dc-dist').textContent = a.dist != null && a.kind !== 'buy' && a.kind !== 'sell'
      ? (a.dist < 0.05 ? t('dc.inZone', { n: a.n }) : t('dc.dist', { d: App.num(a.dist, 1) }))
      : a.kind === 'hold' && a.sellNext ? t('dc.distUp', { d: App.num(Math.max(0, a.sellNext.dist), 1) }) : '';
    // structure 4h (indicateur LGS) : information ; bloquante seulement avec l'option « prudente »
    const sEl = $('dc-struct'), sd = x && x.struct ? x.struct.dir : 0;
    sEl.hidden = !sd;
    if (sd) { sEl.textContent = t(sd === 1 ? 'dc.structUp' : 'dc.structDown') + (x.structGate ? ' · ' + t('dc.structGate') : ''); sEl.className = 'dc-struct ' + (sd === 1 ? 'up' : 'down'); }
    $('dc-ladder').innerHTML = x ? ladderSvg(x, c) : '';
    renderApp();
  }

  // une ligne : le trade de l'app (strategy Spot active)
  function renderApp() {
    const el = $('dc-app');
    const main = $('at-main');
    el.textContent = main && main.textContent ? t('dc.app', { txt: main.textContent }) : '';
    el.hidden = !el.textContent;
  }

  App.on('start', () => {
    $('dc-act').addEventListener('click', e => { const b = e.currentTarget; LadderView.openForm(b.dataset.mode, +b.dataset.n); });
    $('dc-ring').addEventListener('click', () => { const f = $('ld').closest('details'); if (f) f.open = true; $('ld-score').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $('dc-app').addEventListener('click', () => $('at').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    // volets repliables : ouverture gardée
    if (!prefs.folds || typeof prefs.folds !== 'object') prefs.folds = {};
    for (const d of document.querySelectorAll('details.fold')) {
      if (d.id in prefs.folds) d.open = !!prefs.folds[d.id];
      d.addEventListener('toggle', () => { prefs.folds[d.id] = d.open; App.save(); });
    }
  });
  for (const ev of ['ladderState', 'analysis', 'theme', 'symbol']) App.on(ev, () => { if (ev !== 'analysis') key = ''; render(); });
  App.on('appTrade', renderApp);
  I18n.onChange(() => { key = ''; render(); });
})(typeof window !== 'undefined' ? window : globalThis);
