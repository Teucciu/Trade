// Monte-Carlo : zones de l'app vs zones au hasard (même mécanique de paliers), 1h, BTC + ETH, 5 500 € par actif
const fs = require('fs'), D = '/tmp/claude-0/s/593371116599/scratchpad/';
const E = require('./cycles.json');
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const sig = z => 1 / (1 + Math.exp(-z));
// --- score walk-forward (modèle crash1, entraîné seulement sur le passé) ---
const lab = e => (e.closeH != null && e.closeH <= 168 ? 1 : e.avail >= 168 ? 0 : null);
const rows = E.filter(e => lab(e) != null && e.avail >= 720);
const up = (1.02 / 0.998001 - 1) * 100;
const lrv = v => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * v * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const X = f => [lrv(f.vol24), f.tr200 / 100, Math.log(f.vold), f.btc50 / 100];
function train(Xs, y, l2 = 0.02) { const n = Xs[0].length; let w = new Array(n + 1).fill(0); for (let it = 0; it < 3000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
const T0 = Date.UTC(2024, 6, 1) / 1000, HALF = 182.5 * 86400, W = [];
for (let t = T0; t < E.at(-1).t; t += HALF) { const trn = rows.filter(e => e.t < t - 30 * 86400); W.push({ t, w: train(trn.map(e => X(e.f)), trn.map(lab)) }); }
const wAt = t => W.filter(x => x.t <= t).at(-1).w;
const bd = JSON.parse(fs.readFileSync(D + 'data8/BTCUSDT1d.json'));
const dayIdx = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].time + 86400 <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
function score(h, d, k, price) {
  const di = dayIdx(d, h[k].time), cl = h.slice(k - 24, k);
  const vol24 = cl.reduce((a, c) => a + (c.high - c.low) / c.close, 0) / 24 * 100;
  const rets = []; for (let i = di - 29; i <= di; i++) rets.push(Math.log(d[i].close / d[i - 1].close));
  const m = rets.reduce((a, x) => a + x, 0) / 30, vold = Math.sqrt(rets.reduce((a, x) => a + (x - m) ** 2, 0) / 29) * 100;
  const bdi = dayIdx(bd, h[k].time), f = { vol24, vold, tr200: (price / d[di - 199].close - 1) * 100, btc50: (bd[bdi].close / bd[bdi - 49].close - 1) * 100 };
  const w = wAt(h[k].time), x = X(f); return 100 * sig(w[0] + x.reduce((a, v, i) => a + v * w[i + 1], 0));
}
// --- simulation ---
const FEE = 0.001, TR = 5500 / 3, tgt = e => e * 1.02 / (1 - FEE) ** 2;
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// policy(k, ctx) → prix limite du 1er palier pour cette heure (ou null) ; step(k) → écart entre paliers
function sim(h, d, k0, k1, pol) {
  let held = [], sells = 0, realized = 0, worst = 0, cycles = 0, fullH = 0, cyc = null, closed7 = 0, stuck30 = 0, done = 0;
  const st = {};
  for (let k = k0; k < k1; k++) {
    const c = h[k];
    held = held.filter(t => { if (t.j < k && c.high >= tgt(t.e)) { sells++; realized += TR * (1 - FEE) / t.e * tgt(t.e) * (1 - FEE) - TR; return false; } return true; });
    if (!held.length && cyc) { done++; if (k - cyc <= 168) closed7++; if (k - cyc > 720) stuck30++; cyc = null; }
    if (!held.length) {
      const lvl = pol.level(h, d, k, st);
      if (lvl != null && c.low <= lvl) { const p = Math.min(c.open, lvl); if (!pol.gate || pol.gate(h, d, k, p)) { held.push({ e: p, j: k }); cycles++; cyc = k; st.pending = null; } }
    }
    const stp = pol.step ? pol.step(st) : 0.02;
    while (held.length && held.length < 3) { const l = Math.min(...held.map(t => t.e)) * (1 - stp); if (c.low > l) break; held.push({ e: Math.min(c.open, l), j: k }); }
    if (held.length === 3) fullH++;
    const lat = held.reduce((a, t) => a + TR * (1 - FEE) / t.e * c.close * (1 - FEE) - TR, 0);
    worst = Math.min(worst, realized + lat - realized > 0 ? 0 : lat);
  }
  if (cyc && k1 - cyc > 720) stuck30++;
  const last = h[k1 - 1].close, latent = held.reduce((a, t) => a + TR * (1 - FEE) / t.e * last * (1 - FEE) - TR, 0);
  return { sells, realized, latent, total: realized + latent, worst, cycles, fullPct: 100 * fullH / (k1 - k0), closed7: done ? 100 * closed7 / done : 0, stuck: cycles ? 100 * stuck30 / cycles : 0, months: (k1 - k0) / 24 / 30.4 };
}
// politiques
const high24 = (h, k) => { let m = 0; for (let i = k - 24; i < k; i++) m = Math.max(m, h[i].high); return m; };
const APP = { level: (h, d, k) => high24(h, k) * 0.98 };
const APPG = th => ({ level: APP.level, gate: (h, d, k, p) => score(h, d, k, p) >= th });
// au hasard 1 : niveau tiré entre −0,5 % et −6 % sous le prix, gardé 24 h, puis retiré
const RLEVEL = { level: (h, d, k, st) => { if (!st.pending || k - st.pending.k >= 24) st.pending = { k, p: h[k - 1].close * (1 - (0.005 + rnd() * 0.055)) }; return st.pending.p; } };
// au hasard 2 : achat au marché à une heure tirée au sort (probabilité q par heure quand on n'a rien)
const RTIME = q => ({ level: (h, d, k) => (rnd() < q ? Infinity : null) });
// au hasard 3 : tout au hasard (niveau du 1er palier ET écart entre paliers 1 à 4 %)
const RALL = { level: (h, d, k, st) => { if (!st.pending || k - st.pending.k >= 24) st.pending = { k, p: h[k - 1].close * (1 - (0.005 + rnd() * 0.055)), step: 0.01 + rnd() * 0.03 }; return st.pending.p; }, step: st => (st.pending ? st.pending.step : st.lastStep) || 0.02 };
// au hasard 4 : niveau tiré entre −1 % et −3 % sous le prix (même distance que les zones de l'app), gardé 24 h
const RNEAR = { level: (h, d, k, st) => { if (!st.pending || k - st.pending.k >= 24) st.pending = { k, p: h[k - 1].close * (1 - (0.01 + rnd() * 0.02)) }; return st.pending.p; } };
module.exports = { sim, APP, APPG, RLEVEL, RTIME, RALL, setSeed: s => { seed = s; }, rnd };
if (require.main === module) {
  const N = +(process.env.N || 200);
  const per = (process.env.P || 'test').split(',');
  const PER = { test: [T0, 2e10], full: [Date.UTC(2023, 6, 1) / 1000, 2e10], a2324: [Date.UTC(2023, 6, 1) / 1000, Date.UTC(2025, 0, 1) / 1000], a2526: [Date.UTC(2025, 0, 1) / 1000, 2e10] };
  const f0 = x => Math.round(x).toLocaleString('fr-FR');
  for (const pn of per) {
    const [ta, tb] = PER[pn]; const res = {};
    for (const sym of ['BTCUSDT', 'ETHUSDT']) {
      const h = JSON.parse(fs.readFileSync(D + 'data9/' + sym + '1h.json')), d = JSON.parse(fs.readFileSync(D + 'data8/' + sym + '1d.json'));
      const k0 = h.findIndex(c => c.time >= ta), k1 = tb > h.at(-1).time ? h.length : h.findIndex(c => c.time >= tb);
      const bh = 5500 * (h[k1 - 1].close / h[k0].close - 1);
      const app = sim(h, d, k0, k1, APP);
      const out = { bh, app };
      if (pn === 'test' || pn === 'a2526' || pn === 'full') { if (ta >= T0) out.appg = sim(h, d, k0, k1, APPG(80)); }
      // q calibré : autant de cycles que l'app
      const flat = (k1 - k0) * (1 - app.fullPct / 100); const q = app.cycles / ((k1 - k0) * 0.5);
      for (const [name, mk] of [['niveau au hasard', () => RLEVEL], ['moment au hasard', () => RTIME(q)], ['tout au hasard', () => RALL], ['hasard même distance', () => RNEAR]]) {
        const r = []; for (let s = 1; s <= N; s++) { seed = s * 7919 + (sym === 'ETHUSDT' ? 13 : 0); r.push(sim(h, d, k0, k1, mk())); }
        out[name] = r;
      }
      res[sym] = out;
    }
    fs.writeFileSync(`mc-${pn}.json`, JSON.stringify(res));
    console.log(`\n######## période ${pn} (${new Date(ta * 1000).toISOString().slice(0, 7)} → ${tb > 1e10 ? 'déc. 2026' : new Date(tb * 1000).toISOString().slice(0, 7)}) · ${N} tirages par famille`);
    for (const sym of ['BTCUSDT', 'ETHUSDT']) {
      const o = res[sym];
      console.log(`== ${sym.slice(0, 3)} · acheter et garder ${f0(o.bh)} €`);
      const L = (n, r) => console.log(`  ${n.padEnd(18)} total ${f0(r.total).padStart(7)} € (réalisé ${f0(r.realized)}, latent ${f0(r.latent)}) · ${r.sells} ventes ${(r.sells / r.months).toFixed(1)}/mois · cycles ${r.cycles} · fini ≤7 j ${r.closed7.toFixed(0)} % · bloqué >30 j ${r.stuck.toFixed(0)} % · 3 paliers en main ${r.fullPct.toFixed(0)} % du temps · pire latent ${f0(r.worst)} €`);
      L('zones de l\'app', o.app); if (o.appg) L('app + score ≥ 80', o.appg);
      for (const name of ['niveau au hasard', 'moment au hasard', 'tout au hasard', 'hasard même distance']) {
        const r = o[name], q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
        const tot = r.map(x => x.total), sl = r.map(x => x.sells / x.months), c7 = r.map(x => x.closed7), stk = r.map(x => x.stuck), wr = r.map(x => x.worst);
        const rank = v => (100 * tot.filter(x => x < v).length / tot.length).toFixed(0);
        console.log(`  ${name.padEnd(20)} total médian ${f0(q(tot, .5)).padStart(7)} € [10 % : ${f0(q(tot, .1))} · 90 % : ${f0(q(tot, .9))}] · ventes ${q(sl, .5).toFixed(1)}/mois · fini ≤7 j ${q(c7, .5).toFixed(0)} % · bloqué ${q(stk, .5).toFixed(0)} % · pire latent ${f0(q(wr, .5))} € · tirages > 0 : ${(100 * tot.filter(x => x > 0).length / tot.length).toFixed(0)} % → l'app bat ${rank(o.app.total)} % des tirages${o.appg ? `, app+score ${rank(o.appg.total)} %` : ''}`);
      }
    }
  }
}
