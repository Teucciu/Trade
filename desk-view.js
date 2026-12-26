/*
 * « L'équipe », sous le verdict : une ligne fermée par défaut (décision et résumé), cinq rôles à l'intérieur.
 * Les actus et l'ambiance ne sont lues que si la carte est ouverte.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const press = {}; // par crypto : { time, list, busy, error }
  let mood = null, key = '', out = null;

  const FRESH = 30 * 60e3, now = () => Date.now() / 1000;
  const get = url => { const c = new AbortController(), id = setTimeout(() => c.abort(), 20000); return fetch(url, { signal: c.signal }).finally(() => clearTimeout(id)); };

  async function readPress() {
    const coin = App.coin(), p = (press[coin] = press[coin] || {});
    if (p.busy || (p.time && Date.now() - p.time < FRESH)) return;
    p.busy = true; p.error = false; render();
    try { p.list = await Desk.news(get, coin); p.time = Date.now(); } catch (e) { p.error = true; }
    p.busy = false; render();
  }
  async function readMood() {
    if (mood && Date.now() - mood.read < 2 * FRESH) return;
    try { const d = (await (await get('https://api.alternative.me/fng/?limit=1')).json()).data[0], v = +d.value; if (v >= 0 && v <= 100) mood = { value: v, read: Date.now() }; } catch (e) { /* ligne sans ambiance */ }
    render();
  }
  const moodText = v => t(v <= 24 ? 'dk.mood1' : v <= 44 ? 'dk.mood2' : v <= 55 ? 'dk.mood3' : v <= 75 ? 'dk.mood4' : 'dk.mood5', { v });
  const times = x => '×' + App.num(x, 1);

  /** Tout ce que la carte affiche, sous forme de textes : elle n'est redessinée que si l'un d'eux change. */
  function model(s) {
    const d = Feed.get(App.prefs.symbol), v = s.verdict, c = App.cfg(), held = !!s.mine.length;
    const w = Desk.wake(d.h1, d.daily, now()), k = Desk.scan(d.h1, now()), stuck = Math.round(Rebound.stuck(s.rb.now)), need = App.need();
    const sold = held && s.slots.some(x => x.kind === 'held' && !x.free && s.price >= x.sell), o = s.order, kind = held ? (sold ? 'sell' : 'hold') : s.away ? 'pass' : o && o.state === 'hit' ? 'check' : v.kind === 'buy' ? 'buy' : v.kind === 'order' ? 'wait' : 'pass';
    const say = { buy: t('dk.buy'), wait: t('dk.wait'), pass: t('dk.pass'), hold: t('dk.hold'), sell: t('dk.sell'), check: t('dk.check') }[kind];
    const ds = held ? [] : Desk.doubts({ kind: v.kind, now: s.rb.now, need, stuck, held, away: s.away });
    const why = { held: () => t('dk.noHeld', { c: App.coin(s.away || App.prefs.symbol) }), fall: () => t('dk.noFall', { p: App.price(v.low), u: App.date(v.until) }), chance: () => t('dk.noChance', { c: Math.floor(s.rb.now), m: need }), zone: () => t('dk.noZone'), stuck: () => t('dk.noStuck', { b: stuck }) };
    const next = s.slots.find(x => x.next && !x.wait), mine = s.slots.filter(x => x.kind === 'held').sort((a, b) => a.sell - b.sell)[0], order = held ? mine && { b: mine.entry, s: mine.sell } : o && (o.state === 'keep' || o.state === 'hit') ? { b: o.price, s: Ladder.sellPrice(c, o.price) } : next && !s.better && { b: next.buy, s: next.sell };
    const p = press[App.coin()] || {}, no = held ? t('dk.noneHeld') : ds.length ? t(ds.length > 1 ? 'dk.noN' : 'dk.no1', { n: ds.length }) : t('dk.none');
    const scan = k ? times(k.hour) + ' ' + t(k.odd ? 'dk.volOdd' : k.hour >= 2 ? 'dk.volHigh' : k.hour < 0.5 ? 'dk.volLow' : 'dk.volOk') : '—', way = w ? t(w.on ? 'dk.up' : 'dk.coin') : '—';
    const rows = [
      { id: 'scan', name: t('dk.scan'), value: scan, on: !!k && k.odd, text: [k && t('dk.scanV', { h: times(k.hour), d: times(k.day) }), t(k && k.odd ? 'dk.scanOdd' : 'dk.scanOk')] },
      { id: 'news', name: t('dk.news'), value: mood ? moodText(mood.value) : t('dk.newsOpen'), list: p.list, text: [p.busy ? t('dk.newsBusy') : p.error ? t('dk.newsError') : p.list && !p.list.length ? t('dk.newsNone') : null, t('dk.newsNote')] },
      { id: 'way', name: t('dk.way'), value: way, on: !!w && w.on, checks: w && [[w.calm, t('dk.calm')], [w.push, t('dk.push')], [w.volume, t('dk.volume')]], text: [t('dk.wayV', { a: Desk.WAKE.up, b: Desk.WAKE.usual }), t('dk.wayNo')] },
      { id: 'order', name: t('dk.order'), value: order ? t(held ? 'dk.sellAt' : 'dk.buyAt', { p: App.price(held ? order.s : order.b) }) : t('dk.noOrder'), text: [order ? t(held ? 'dk.orderHeld' : 'dk.orderV', { b: App.price(order.b), s: App.price(order.s) }) : t('dk.orderNone'), t('dk.orderNote')] },
      { id: 'doubt', name: t('dk.doubt'), value: no, on: ds.length > 0, items: ds.map(x => why[x]()), text: [held ? t('dk.doubtHeld') : ds.length ? null : t('dk.doubtNone', { b: stuck })] },
    ];
    return { kind, say, sub: t('dk.sub', { v: scan, w: way, n: no }), rows };
  }

  function article(a) {
    const li = el('li'), l = el('a', '', a.title); l.href = a.url; l.target = '_blank'; l.rel = 'noopener noreferrer';
    li.append(l, el('span', 'fine', a.site + ', ' + t('dk.ago', { n: Math.max(1, Math.round((now() - a.time) / 3600)) })));
    return li;
  }

  function render() {
    const box = $('desk'), s = HomeView.state();
    if (!s.verdict || !s.price || !s.rb || !Feed.get(App.prefs.symbol).daily) { box.hidden = true; key = ''; return; }
    const m = model(s), k = App.prefs.symbol + JSON.stringify(m);
    if (k === key) return;
    key = k; box.hidden = false;
    if (!out) { out = el('details'); out.append(el('summary'), el('div', 'points')); out.addEventListener('toggle', opened); box.append(out); }
    const [head, list] = out.children, was = new Set([...list.querySelectorAll('details[open]')].map(x => x.dataset.id));
    const top = el('span', 'duo'); top.append(el('b', '', t('dk.title')), el('b', 'say ' + m.kind, m.say));
    head.replaceChildren(top, el('span', 'fine', m.sub));
    list.replaceChildren(...m.rows.map(r => {
      const li = el('details'), h = el('summary'); li.dataset.id = r.id; li.open = was.has(r.id);
      h.append(el('span', 'k', r.name), el('b', r.on ? 'on' : '', r.value)); li.append(h);
      if (r.checks) { const u = el('ul', 'checks'); for (const [ok, txt] of r.checks) { const i = el('li', ok ? 'ok' : '', txt); i.prepend(el('span', '', (ok ? '✓' : '✗') + ' ')); u.append(i); } li.append(u); }
      if (r.items && r.items.length) { const u = el('ul', 'checks'); for (const x of r.items) u.append(el('li', '', x)); li.append(u); }
      if (r.list && r.list.length) { const u = el('ul', 'press'); r.list.forEach(a => u.append(article(a))); li.append(u); }
      for (const x of r.text) if (x) li.append(el('p', '', x));
      if (r.id === 'news') h.addEventListener('click', () => { if (!li.open) setTimeout(readPress); }); // après l'ouverture ; clic et non « toggle » : redessiner une ligne ouverte déclenche « toggle », la lecture tournerait en boucle
      return li;
    }));
  }
  function opened() { if (out.open) readMood(); }

  App.on('home', render);
  App.on('feed', render);
  App.on('symbol', () => { key = ''; const n = out && out.open && out.querySelector('details[data-id="news"]'); render(); if (n && n.open) readPress(); });
  I18n.onChange(render);
})();
