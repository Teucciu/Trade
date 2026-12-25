const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('zlib');
const Desk = require('../desk.js');
const H = 3600, DAY = 86400, T0 = 1700006400; // minuit UTC

// marché plat puis poussée régulière sur les 48 dernières heures ; range : agitation de la semaine par rapport à l'année
function market(o) {
  const h1 = [], daily = [], n = 760;
  for (let i = 0; i < n; i++) {
    const late = i - (n - 48), p = 100 * Math.exp((o.push || 0) * Math.max(0, late + 1) / 48);
    h1.push({ time: T0 + i * H, open: p, high: p * 1.003, low: p / 1.003, close: p, volume: i >= n - 72 ? 100 * (o.volume || 1) : 100 });
  }
  const end = Math.floor((T0 + n * H) / DAY);
  for (let d = end - 500; d <= end; d++) { const r = d >= end - 8 ? o.range : 0.02 + 0.01 * Math.abs(Math.sin(d)); daily.push({ time: d * DAY, open: 100, high: 100 * (1 + r), low: 100, close: 100, volume: 1 }); }
  return { h1, daily, now: T0 + n * H + 60 };
}

test('sens : les trois conditions réunies, et chacune seule ne suffit pas', () => {
  const w = o => { const m = market(o); return Desk.wake(m.h1, m.daily, m.now); };
  const up = w({ push: 0.06, volume: 1.4, range: 0.01 });
  assert.deepEqual([up.calm, up.push, up.volume, up.on], [true, true, true, true]);
  assert.deepEqual([w({ push: 0.06, volume: 1.4, range: 0.08 })].map(x => [x.calm, x.on])[0], [false, false]);
  assert.deepEqual([w({ push: 0, volume: 1.4, range: 0.01 })].map(x => [x.push, x.on])[0], [false, false]);
  assert.deepEqual([w({ push: 0.06, volume: 0.7, range: 0.01 })].map(x => [x.volume, x.on])[0], [false, false]);
  assert.equal(w({ push: -0.06, volume: 1.4, range: 0.01 }).on, false, 'une chute n\'est pas un signal');
});

test('sens : la bougie en cours ne compte pas, historique trop court → null', () => {
  const m = market({ push: 0.06, volume: 1.4, range: 0.01 }), a = Desk.wake(m.h1, m.daily, m.now);
  const open = { time: T0 + 760 * H, open: 100, high: 200, low: 50, close: 60, volume: 9e9 };
  assert.deepEqual(Desk.wake(m.h1.concat(open), m.daily, m.now), a);
  assert.equal(Desk.wake(m.h1.slice(-100), m.daily, m.now), null);
  assert.equal(Desk.wake(m.h1, m.daily.slice(-100), m.now), null);
});

test('volumes : comparés à la même heure des 30 derniers jours', () => {
  const m = market({ range: 0.01 });
  assert.deepEqual(Desk.scan(m.h1, m.now), { hour: 1, day: 1, odd: false });
  m.h1[759].volume = 500;
  const s = Desk.scan(m.h1, m.now);
  assert.equal(s.hour, 5); assert.ok(s.odd); assert.ok(Math.abs(s.day - 28 / 24) < 1e-9);
  assert.equal(Desk.scan(m.h1.slice(-300), m.now), null);
});

test('sceptique : objections selon le verdict', () => {
  const base = { now: 60, need: 84, stuck: 20, held: false, away: null };
  assert.deepEqual(Desk.doubts(Object.assign({}, base, { kind: 'order' })), ['chance', 'stuck']);
  assert.deepEqual(Desk.doubts(Object.assign({}, base, { kind: 'fall' })), ['fall', 'chance', 'stuck']);
  assert.deepEqual(Desk.doubts(Object.assign({}, base, { kind: 'wait', away: 'ETHUSDT' })), ['held', 'chance', 'zone', 'stuck']);
  assert.deepEqual(Desk.doubts(Object.assign({}, base, { kind: 'buy', now: 86, stuck: 4 })), []);
});

test('actus : titre lu dans l\'adresse', () => {
  assert.deepEqual(Desk.title('https://www.site.com/news/bitcoin-price-falls-below-support/'), { title: 'Bitcoin price falls below support', site: 'site.com', url: 'https://www.site.com/news/bitcoin-price-falls-below-support/' });
  assert.equal(Desk.title('https://site.com/Bitcoin-Short-Liquidations-Reach-7-Million-1789694').title, 'Bitcoin Short Liquidations Reach 7 Million');
  assert.equal(Desk.title('https://site.com/btc-etfs-lose-7-88-million-as-us-markets-close').title, 'BTC ETFs lose 7.88 million as US markets close');
  assert.equal(Desk.title('https://site.com/a/12345'), null);
  assert.equal(Desk.title('javascript:alert-bitcoin-price-falls-now-1'), null);
  assert.equal(Desk.title('pas une adresse'), null);
});

test('actus : tri, doublons, faits divers écartés, 5 au plus', () => {
  const row = u => ['1', '2', '3', '1', 'x', u, '0'].join('\t'), at = (time, ...u) => ({ time, text: u.map(row).join('\n') });
  const list = Desk.articles([
    at(200, 'https://a.com/ethereum-price-rises-with-new-etf-demand', 'https://a.com/bitcoin-investor-found-dead-after-price-crash', 'https://a.com/how-to-cook-a-very-good-soup'),
    at(100, 'https://b.com/bitcoin-price-falls-as-options-expire-today', 'https://c.com/bitcoin-price-falls-as-options-expire-today', ...Array.from({ length: 9 }, (_, i) => `https://d.com/bitcoin-market-${['alpha', 'bravo', 'charlie', 'delta', 'oscar', 'foxtrot', 'hotel', 'india', 'juliet'][i]}-word${'abcdefghi'[i]}x-other${'abcdefghi'[i]}y-last${'abcdefghi'[i]}z`)),
  ], 'BTC');
  assert.equal(list.length, 5);
  assert.equal(list[0].site, 'b.com');
  assert.ok(!list.some(a => /dead|soup/i.test(a.title)) && !list.some(a => a.site === 'c.com'));
  assert.deepEqual(Desk.articles([], 'ETH'), []);
});

// petit zip fabriqué comme ceux de GDELT : un fichier compressé, tailles dans le répertoire central
function zip(text) {
  const raw = Buffer.from(text), body = zlib.deflateRawSync(raw), name = Buffer.from('x.csv');
  const l = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22);
  l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt16LE(name.length, 26);
  c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + name.length, 12); e.writeUInt32LE(30 + name.length + body.length, 16);
  return Buffer.concat([l, name, body, c, name, e]);
}

test('actus : lecture complète, un fichier manquant n\'arrête rien, tout manquant → erreur', async () => {
  const last = '1 a http://data.gdeltproject.org/gdeltv2/20261225031500.export.CSV.zip\n1 b http://data.gdeltproject.org/gdeltv2/20261225031500.mentions.CSV.zip';
  const f = Desk.files(last);
  assert.equal(f.length, 24);
  assert.ok(f[0].url.endsWith('/20261225031500.mentions.CSV.zip') && f[23].url.endsWith('/20261224213000.mentions.CSV.zip'));
  assert.deepEqual(Desk.files('rien'), []);
  const body = zip(['1', '2', '3', '1', 'x', 'https://a.com/bitcoin-price-rises-after-the-holiday'].join('\t'));
  let n = 0;
  const get = async url => {
    if (url.endsWith('.txt')) return { text: async () => last };
    if (n++ % 2) throw new Error('réseau');
    return { ok: true, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.length) };
  };
  const list = await Desk.news(get, 'BTC');
  assert.equal(list.length, 1); assert.equal(list[0].title, 'Bitcoin price rises after the holiday');
  assert.equal(list[0].time, Date.UTC(2026, 11, 25, 3, 15) / 1000);
  await assert.rejects(Desk.news(async url => { if (url.endsWith('.txt')) return { text: async () => last }; throw new Error('réseau'); }, 'BTC'));
});
