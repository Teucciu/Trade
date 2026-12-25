/*
 * L'équipe : cinq rôles qui regardent le même marché (volumes, actus, sens, ordre, sceptique).
 * Rien ici ne change l'achat ni la vente : la décision reste celle de rebound.js. Mesures : docs/memoire.md §52.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Desk = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const H = 3600, DAY = 86400;
  // « réveil » : marché calme + poussée sur 24 h et 48 h + volume en hausse. up : fois sur 100 où +2 % net vient avant −2 % ; usual : d'habitude (BTC et ETH, 2018-2026)
  const WAKE = { calm: 0.4, push: 0.8, up: 58, usual: 48 };
  const ODD = 4; // volume × l'ordinaire à partir duquel il est anormal

  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const median = a => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  /** Nombre de bougies 1 h terminées à la date now (secondes). */
  const closed = (h1, now) => { let n = h1.length; while (n && h1[n - 1].time + H > now) n--; return n; };

  /** Le sens du marché, sur les bougies terminées. → { calm, push, volume, on } ou null si l'historique est trop court. */
  function wake(h1, daily, now) {
    const n = closed(h1, now), a = h1.slice(Math.max(0, n - 168), n), t = n && h1[n - 1].time + H, d = daily.filter(k => k.time + DAY <= t);
    if (a.length < 168 || d.length < 207) return null;
    const s0 = Math.sqrt(mean(a.map(k => Math.log(k.high / k.low) ** 2)) / (4 * Math.LN2)), last = a[167].close;
    const push = w => Math.log(last / a[167 - w].close) / (s0 * Math.sqrt(w));
    const vol = Math.log(mean(a.slice(-72).map(k => k.volume)) / mean(a.map(k => k.volume)));
    // agitation des 7 derniers jours, classée parmi celles de l'année
    const r = d.map(k => Math.log(k.high / k.low) ** 2), week = [];
    for (let i = Math.max(6, d.length - 365); i < d.length; i++) week.push(mean(r.slice(i - 6, i + 1)));
    const w = week[week.length - 1], rank = (week.filter(x => x < w).length + (week.filter(x => x === w).length + 1) / 2) / week.length;
    const out = { rank, push24: push(24), push48: push(48), vol, calm: rank <= WAKE.calm, volume: vol > 0 };
    out.push = out.push24 >= WAKE.push && out.push48 >= WAKE.push;
    out.on = out.calm && out.push && out.volume;
    return out;
  }

  /** Volume de la dernière heure terminée et des 24 dernières, par rapport aux mêmes heures des 30 derniers jours. */
  function scan(h1, now) {
    const n = closed(h1, now), usual = i => median(Array.from({ length: 30 }, (_, k) => h1[i - 24 * (k + 1)].volume));
    if (n < 24 * 31) return null;
    let v = 0, u = 0;
    for (let i = n - 24; i < n; i++) { v += h1[i].volume; u += usual(i); }
    const hour = h1[n - 1].volume / usual(n - 1);
    return isFinite(hour) && u > 0 ? { hour, day: v / u, odd: hour >= ODD } : null;
  }

  /** Ce que le sceptique reproche à un achat. s : { kind (verdict), now (chance au prix actuel), need, stuck, held, away } → liste de clés. */
  function doubts(s) {
    const out = [];
    if (s.held || s.away) out.push('held');
    if (s.kind === 'fall') out.push('fall');
    if (s.kind !== 'buy' && s.now < s.need) out.push('chance');
    if (s.kind === 'wait') out.push('zone');
    if (s.stuck >= 10) out.push('stuck');
    return out;
  }

  // ---------- actus : GDELT, un fichier zip toutes les 15 minutes, avec l'adresse des articles parus dans le monde ----------
  const NEWS = 'https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/', FILES = 24; // 6 heures
  const stamp = ms => new Date(ms).toISOString().replace(/\D/g, '').slice(0, 14);
  const readStamp = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12)) / 1000;
  /** Adresses des fichiers des 6 dernières heures, à partir de lastupdate.txt. */
  function files(last) {
    const m = /(\d{14})\.mentions/.exec(last) || /(\d{14})\.export/.exec(last);
    return m ? Array.from({ length: FILES }, (_, i) => { const s = stamp((readStamp(m[1]) - i * 900) * 1000); return { time: readStamp(s), url: NEWS + s + '.mentions.CSV.zip' }; }) : [];
  }
  /** Le premier fichier d'un zip, en texte. */
  async function unzip(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    const c = v.getUint32(e + 16, true), size = v.getUint32(c + 20, true), at = v.getUint32(c + 42, true), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    return new Response(new Blob([b.subarray(from, from + size)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  const COIN = { BTC: /\b(bitcoins?|btc)\b/, ETH: /\b(ethereum|ether|eth)\b/ }, OFF = /\b(wife|death|dead|killing|killed|murder|atms?|casino|presale|scam|nonprofits?|arrested|jailed)\b/;
  const MARKET = /\b(prices?|rall(y|ies)|surges?|soars?|jumps?|climbs?|rises?|gains?|record|high|falls?|drops?|plunges?|slumps?|crash|sinks?|slides?|tumbles?|low|etfs?|funds?|options?|liquidations?|fed|rates?|inflation|sec|ban|hack|whales?|buys?|sells?|trades?|trading|markets?|forecast|outlook|rebounds?|support|resistance|million|billion|bullish|bearish)\b/g;
  /** Le titre est lu dans l'adresse de l'article : « /bitcoin-trades-on-christmas-day/ » → « Bitcoin trades on christmas day ». */
  function title(url) {
    let u;
    try { u = new URL(url); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const part = u.pathname.split('/').reduce((a, x) => ((x.match(/[-_]/g) || []).length > (a.match(/[-_]/g) || []).length ? x : a), '').replace(/\.\w{2,5}$/, '');
    const words = part.split(/[-_]+/).filter(w => /^[a-z0-9.]+$/i.test(w));
    while (words.length && /^(\d{5,}|[0-9a-f]{8,}|[a-z]*\d+[a-z]+\d\w*)$/i.test(words[words.length - 1])) words.pop();
    const s = words.join(' ').replace(/\b(btc|eth|etfs?|us|uk|fed|sec|xrp|ai|usdt|usdc)\b/gi, w => (/^etfs$/i.test(w) ? 'ETFs' : /^fed$/i.test(w) ? 'Fed' : w.toUpperCase()))
      .replace(/\b(bitcoins?|ethereum)\b/gi, w => w[0].toUpperCase() + w.slice(1)).replace(/\b(\d{1,3}) (\d{1,2})(?= (million|billion|percent)\b)/gi, '$1.$2');
    return words.length >= 5 ? { title: s[0].toUpperCase() + s.slice(1), site: u.hostname.replace(/^www\./, ''), url: u.href } : null;
  }
  /** Les articles utiles pour comprendre un mouvement : la crypto dans le titre, et un mot de marché. rows : [{ time, text }] → 5 au plus. */
  function articles(rows, coin) {
    const seen = [], out = []; // seen : mots des titres gardés ; un titre qui en reprend 6 sur 10 est le même article repris ailleurs
    for (const r of rows) for (const line of r.text.split('\n')) {
      const url = line.split('\t')[5];
      if (!url || !/bitcoin|btc|ether/i.test(url)) continue;
      const a = title(url), low = a && a.title.toLowerCase(), words = low && low.split(' ').filter(w => w.length > 3);
      if (!a || OFF.test(low) || seen.some(q => words.filter(w => q.has(w)).length >= 0.6 * Math.min(words.length, q.size))) continue;
      const n = (low.match(MARKET) || []).length, mine = COIN[coin].test(low);
      if (!n || !(mine || COIN.BTC.test(low) || COIN.ETH.test(low))) continue;
      seen.push(new Set(words)); out.push(Object.assign(a, { time: r.time, score: Math.min(n, 3) + (mine ? 3 : 0) }));
    }
    return out.sort((a, b) => b.score - a.score || b.time - a.time).slice(0, 5);
  }
  /** Lit les actus. get(url) → réponse fetch. */
  async function news(get, coin) {
    const list = files(await (await get(NEWS + 'lastupdate.txt')).text()), rows = [];
    let k = 0;
    const work = async () => { while (k < list.length) { const f = list[k++]; try { const r = await get(f.url); if (r.ok) rows.push({ time: f.time, text: await unzip(await r.arrayBuffer()) }); } catch (e) { /* un fichier manque : les autres suffisent */ } } };
    await Promise.all([work(), work(), work(), work(), work(), work()]);
    if (!rows.length) throw new Error('news');
    return articles(rows.sort((a, b) => b.time - a.time), coin);
  }

  return { WAKE, ODD, wake, scan, doubts, files, unzip, title, articles, news };
});
