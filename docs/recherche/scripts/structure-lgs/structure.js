// Portage fidèle de « LGS Market Structure V4 » (Pine v6), partie 4.
// Entrée : bougies {open, high, low, close}. Sortie par bougie (connue à sa clôture) :
// hi, lo (Structure High / Low), dir (1 haussier, -1 baissier, 0 rien), ev ('bosUp','chochUp','bosDown','chochDown' ou '').
function structure(c) {
  const n = c.length;
  const out = { hi: new Float64Array(n).fill(NaN), lo: new Float64Array(n).fill(NaN), dir: new Int8Array(n), ev: new Array(n).fill(''), exp: new Int8Array(n) };
  let SH = NaN, SL = NaN, dir = 0, expanding = false, lastBreak = -1;
  let cycH = NaN, cycL = NaN, pbH = NaN, pbL = NaN, sellLow = NaN, buyHigh = NaN, sellBar = NaN, buyBar = NaN;
  const nz = (v, d) => (Number.isNaN(v) ? d : v);
  for (let i = 0; i < n; i++) {
    const { open, high, low, close } = c[i];
    const bodyHigh = Math.max(open, close), bodyLow = Math.min(open, close);
    const localHigh = i >= 2 && c[i - 1].high >= c[i - 2].high && c[i - 1].high > high;
    const localLow = i >= 2 && c[i - 1].low <= c[i - 2].low && c[i - 1].low < low;
    let ev = '';
    if (i > 0) {
      if (bodyLow < c[i - 1].low) { sellLow = low; sellBar = i; } else if (!Number.isNaN(sellLow)) sellLow = Math.min(sellLow, low);
      if (bodyHigh > c[i - 1].high) { buyHigh = high; buyBar = i; } else if (!Number.isNaN(buyHigh)) buyHigh = Math.max(buyHigh, high);
    }
    if (Number.isNaN(SH) || Number.isNaN(SL)) { SH = high; SL = low; cycH = high; cycL = low; }
    else {
      cycH = Math.max(nz(cycH, high), high); cycL = Math.min(nz(cycL, low), low);
      if (!expanding && dir === 1) pbL = Math.min(nz(pbL, low), low);
      else if (!expanding && dir === -1) pbH = Math.max(nz(pbH, high), high);
      const breakUp = bodyHigh > SH && (dir !== 1 || !expanding);
      const breakDown = bodyLow < SL && (dir !== -1 || !expanding);
      if (breakUp && (!breakDown || close >= open)) {
        const newSell = !Number.isNaN(sellBar) && sellBar > lastBreak;
        if (newSell) SL = Math.min(sellLow, low);
        else if (dir === 1 && !Number.isNaN(pbL)) SL = pbL;
        else if (dir !== 1) SL = cycL;
        ev = dir === 1 ? 'bosUp' : 'chochUp';
        SH = high; dir = 1; expanding = true; lastBreak = i; cycH = high; cycL = low; pbH = NaN; pbL = NaN;
      } else if (breakDown) {
        const newBuy = !Number.isNaN(buyBar) && buyBar > lastBreak;
        if (newBuy) SH = Math.max(buyHigh, high);
        else if (dir === -1 && !Number.isNaN(pbH)) SH = pbH;
        else if (dir !== -1) SH = cycH;
        ev = dir === -1 ? 'bosDown' : 'chochDown';
        SL = low; dir = -1; expanding = true; lastBreak = i; cycH = high; cycL = low; pbH = NaN; pbL = NaN;
      } else if (expanding) {
        if (dir === 1) { if (localHigh && c[i - 1].high === SH) { expanding = false; pbL = low; } else SH = Math.max(SH, high); }
        else if (dir === -1) { if (localLow && c[i - 1].low === SL) { expanding = false; pbH = high; } else SL = Math.min(SL, low); }
      }
    }
    out.hi[i] = SH; out.lo[i] = SL; out.dir[i] = dir; out.ev[i] = ev; out.exp[i] = expanding ? 1 : 0;
  }
  return out;
}
// regroupement en bougies plus longues (4h, 1D…) ; idx = index de la dernière bougie 1h incluse
function resample(c, hours) {
  const out = [];
  for (let i = 0; i < c.length; i++) {
    const b = Math.floor(c[i].time / (hours * 3600));
    const last = out[out.length - 1];
    if (!last || last.b !== b) out.push({ b, time: b * hours * 3600, open: c[i].open, high: c[i].high, low: c[i].low, close: c[i].close, idx: i });
    else { last.high = Math.max(last.high, c[i].high); last.low = Math.min(last.low, c[i].low); last.close = c[i].close; last.idx = i; }
  }
  return out;
}
// état de la structure du timeframe `hours`, connu à la clôture de chaque bougie 1h (seulement des bougies longues terminées)
function onHourly(c, hours) {
  const n = c.length;
  if (hours === 1) { const s = structure(c); return Object.assign(s, { evIdx: s.ev.map((e, i) => (e ? i : -1)).filter(i => i >= 0) }); }
  const R = resample(c, hours), s = structure(R);
  const o = { hi: new Float64Array(n).fill(NaN), lo: new Float64Array(n).fill(NaN), dir: new Int8Array(n), ev: new Array(n).fill(''), exp: new Int8Array(n) };
  let k = -1;
  for (let i = 0; i < n; i++) {
    // dernière bougie longue terminée à la clôture de i : celle dont idx <= i et qui est complète (bougie suivante commencée ou fin du bloc)
    // bougie longue k+1 terminée à la clôture de la bougie 1h i ?
    while (k + 1 < R.length && R[k + 1].time + hours * 3600 <= c[i].time + 3600) k++;
    if (k >= 0) { o.hi[i] = s.hi[k]; o.lo[i] = s.lo[k]; o.dir[i] = s.dir[k]; o.exp[i] = s.exp[k]; if (R[k].idx === i) o.ev[i] = s.ev[k]; }
  }
  return o;
}
module.exports = { structure, resample, onHourly };
