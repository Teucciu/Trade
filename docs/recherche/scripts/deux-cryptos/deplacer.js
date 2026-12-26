// ordre à refaire en ALL IN : l'app envoie-t-elle vers la crypto la plus proche de sa zone ? node deplacer.js <adresse> [dossier des captures]
const { chromium, devices } = require('playwright');
const URL0 = process.argv[2], OUT = process.argv[3], P = 'zones-trading-prefs';
let ok = 0, ko = 0;
const check = (n, c, info) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || info == null ? '' : ' → ' + JSON.stringify(info))); c ? ok++ : ko++; };
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' }, args: ['--ignore-certificate-errors'] });
  const c = await b.newContext({ ...devices['iPhone 13'], locale: 'fr-FR', ignoreHTTPSErrors: true, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL0); await p.waitForFunction(() => HomeView.state().verdict && Feed.get('ETHUSDT').rb && Feed.get('BTCUSDT').rb && App.rate(), null, { timeout: 60000 });
  // zones imposées (% sous le prix), chance imposée pour l'ordre déjà posé
  const set = async (btc, eth, chance, o) => {
    if ((await p.evaluate(() => App.prefs.symbol)) !== (o.view || 'BTCUSDT')) await p.evaluate(s => App.setSymbol(s), o.view || 'BTCUSDT');
    await p.waitForFunction(() => ChartView.price() > 0 && HomeView.state().verdict, null, { timeout: 30000 });
    return p.evaluate(([btc, eth, chance, o]) => {
    window.real = window.real || Rebound.verdict; const d = { BTCUSDT: btc, ETHUSDT: eth }, of = x => (x > 5000 ? 'BTCUSDT' : 'ETHUSDT');
    Rebound.chance = () => chance;
    Rebound.verdict = (rb, price) => { const z = d[of(price)]; return z == null ? { kind: 'wait' } : z <= 0 ? { kind: 'buy', price, chance: 84, dist: 0 } : { kind: 'order', price: price * (1 - z / 100), chance: 84, dist: (1 / (1 - z / 100) - 1) * 100, near: false }; };
    for (const s of App.SYMBOLS) { const f = Feed.get(s), q = f.h1[f.h1.length - 1].close; f.rb.fall = null; f.rb.sure = d[s] == null ? null : { price: q * (1 - Math.max(d[s], 0) / 100), chance: 84 }; f.rb.best = f.rb.best || { chance: 60 }; }
    const now = Math.floor(Date.now() / 1000); App.prefs.allIn = o.allIn !== false; App.prefs.orders = {};
    if (o.at) App.prefs.orders[o.at] = Orders.place(Feed.get(o.at).h1.at(-1).close * (o.p || 0.8), now, 1e9);
    App.save(); HomeView.render();
    const x = s => { const e = document.querySelector(s); return e.hidden ? '' : e.textContent.replace(/\u00a0|\u202f/g, ' '); };
    return { title: x('#v-title'), sub: x('#v-sub'), near: x('#nearer'), order: x('#order'), wide: document.documentElement.scrollWidth > innerWidth + 1 };
    }, [btc, eth, chance, o]);
  };
  const shot = n => OUT && p.screenshot({ path: `${OUT}/${n}.png` }), pr = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), P);
  let q = await set(8, 3, 95, { at: 'BTCUSDT' }); await shot('dep-btc');
  check('ordre BTC trop bas, ETH plus proche : passer sur ETH', /^Passez votre ordre sur ETH/.test(q.title) && /ETH n'est qu'à 3,0 % de sa zone, plus près que BTC/.test(q.sub) && /Voir ETH/.test(q.near) && /annulé/.test(q.order) && !/Déplacé|Nouveau prix/.test(q.order) && !q.wide, q);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#order [data-act=cancel]')][0]; b.click(); });
  check('annulé : la page passe sur ETH', (await pr()).symbol === 'ETHUSDT' && (await pr()).orders.BTCUSDT.price === 0, (await pr()).orders);
  q = await set(8, 3, 95, { at: 'BTCUSDT', view: 'ETHUSDT' }); await shot('dep-eth');
  check('sur ETH : annuler BTC d’abord, puis poser', /^Attendez/.test(q.title) && /Annulez d'abord votre ordre sur BTC/.test(q.sub) && /Voir BTC/.test(q.near) && /Ordre à poser sur OKX, ETH/.test(q.order) && !q.wide, q);
  await p.click('#order [data-act=place]'); { const o = (await pr()).orders; check('ordre posé sur ETH, celui de BTC effacé', o.ETHUSDT.price > 0 && o.BTCUSDT.price === 0, o); }
  q = await set(3, 8, 95, { at: 'BTCUSDT' }); check('BTC plus proche : monter l’ordre BTC', /^Montez votre ordre/.test(q.title) && /Déplacé à/.test(q.order), q);
  q = await set(5, 4.8, 95, { at: 'BTCUSDT' }); check('presque à égalité : on reste', /^Montez votre ordre/.test(q.title), q);
  q = await set(8, 1, 82, { at: 'BTCUSDT' }); check('ordre encore bon : on le garde même si ETH est tout près', /^Gardez votre ordre/.test(q.title) && !q.near, q);
  q = await set(8, 1, 82, { at: 'BTCUSDT', view: 'ETHUSDT' }); check('sur ETH : l’ordre BTC encore bon reste', /^Votre ordre est sur BTC/.test(q.title) && !q.order, q);
  q = await set(null, 4, 60, { at: 'BTCUSDT' }); check('plus de zone sur BTC : passer sur ETH', /^Passez votre ordre sur ETH/.test(q.title), q);
  q = await set(4, null, 95, { at: 'BTCUSDT' }); check('pas de zone sur ETH : rester sur BTC', /^Montez votre ordre/.test(q.title), q);
  q = await set(null, null, 60, { at: 'BTCUSDT' }); check('aucune zone : annuler', /^Annulez votre ordre/.test(q.title), q);
  q = await set(6, 0, 95, { at: 'BTCUSDT' }); check('ETH dans sa zone maintenant', /^Passez votre ordre sur ETH/.test(q.title) && /dans sa zone maintenant/.test(q.sub), q);
  q = await set(0, 3, 95, { at: 'BTCUSDT' }); check('BTC dans sa zone : acheter', /^Bonne|achet/i.test(q.title), q);
  await p.evaluate(() => { document.querySelector('[data-lang=en]') ? 0 : 0; I18n.setLang('en'); }); q = await set(8, 3, 95, { at: 'BTCUSDT' }); check('anglais', /^Move your order to ETH/.test(q.title) && /ETH is only 3\.0% from its zone, closer than BTC/.test(q.sub), q); await p.evaluate(() => I18n.setLang('fr'));
  q = await set(8, 3, 95, { at: 'BTCUSDT', allIn: false }); check('3 paliers : chaque crypto garde son ordre', !/Passez votre ordre/.test(q.title), q);
  check('aucune erreur', !errs.length, errs); console.log(ok + ' bons, ' + ko + ' ratés'); await b.close(); process.exit(ko ? 1 : 0);
})();
