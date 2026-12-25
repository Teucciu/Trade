/*
 * Notifications quand l'app est fermée (GitHub Actions, toutes les 10 min) :
 *  - une zone de rebond apparaît ou se déplace (rebound.js : 81 % sur BTC et 83 % sur ETH en ALL IN, rien pendant une chute ; 80 % en 3 paliers) : ordre à poser ou à ajuster ;
 *  - le prix atteint la zone : achat possible maintenant.
 * Envoi par Web Push à l'iPhone (app installée sur l'écran d'accueil). Le code d'abonnement est créé dans l'app
 * (Réglages → Notifications) et rangé dans le secret GitHub PUSH_CONFIG. Sans ce secret : calcul seulement (essai à blanc).
 * L'état (alertes déjà envoyées) est gardé entre deux passages dans .alerts-state.json (cache GitHub).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Market = require('../okx.js');
const Alerts = require('../alerts.js');
const Ladder = require('../ladder.js');
const Rebound = require('../rebound.js');
const Pair = require('../pair.js');

const SYMS = ['BTCUSDT', 'ETHUSDT'];
const APP_URL = 'https://teucciu.github.io/Trade/';
const STATE = process.env.ALERTS_STATE || path.join(process.cwd(), '.alerts-state.json');

// OKX d'abord (mêmes prix que l'app) ; si OKX refuse ce serveur, les bougies publiques de Binance (presque identiques)
async function candles(id, interval, limit) {
  try { return await Market.fetchCandles(id, interval, limit); } catch (e) {
    const res = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${id.replace('-', '')}&interval=${interval}&limit=${Math.min(1000, limit)}`);
    if (!res.ok) throw new Error(`bougies ${id} ${interval} : OKX et Binance indisponibles (${res.status})`);
    return (await res.json()).map(r => ({ time: Math.floor(r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] }));
  }
}

const fmt = (x, lang) => x.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (x, lang) => x.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR', { maximumFractionDigits: 1 }) + (lang === 'en' ? '%' : ' %');

/** Texte de la notification (français par défaut). */
function message(sym, sig, lang) {
  const coin = sym.replace(/USDT$/, ''), en = lang === 'en', P = x => fmt(x, lang), ch = Math.round(sig.chance) + (en ? '%' : ' %');
  const buy = Math.min(sig.level, sig.price), sell = P(Ladder.sellPrice(Ladder.normalize({}), buy));
  if (sig.type === 'hit') {
    return {
      title: en ? `${coin} is in the bounce zone` : `${coin} est dans la zone de rebond`,
      body: en ? `Price ${P(sig.price)}, ${ch} chance of a +2% net bounce within 3 days. Buy up to ${P(sig.level)}, sell at ${sell}.`
        : `Prix ${P(sig.price)}, ${ch} de chance de reprendre +2 % net en 3 jours. Achat jusqu'à ${P(sig.level)}, vente à ${sell}.`,
    };
  }
  return {
    title: en ? `${coin}: bounce zone at ${P(sig.level)}` : `${coin} : zone de rebond à ${P(sig.level)}`,
    body: en ? `${pct(sig.dist * 100 / (100 + sig.dist), lang)} below the price. Place or move your buy order there (${ch} chance), then sell at ${sell}.`
      : `${pct(sig.dist * 100 / (100 + sig.dist), lang)} sous le prix. Posez ou déplacez votre ordre d'achat à ce prix (${ch} de chance), puis vendez à ${sell}.`,
  };
}

async function main() {
  let cfg = null;
  if (process.env.PUSH_CONFIG) {
    try { cfg = JSON.parse(process.env.PUSH_CONFIG); } catch (e) { console.log('PUSH_CONFIG illisible : recopiez le code depuis l\'app (Réglages → Notifications).'); process.exitCode = 1; }
  }
  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch (e) { /* premier passage */ }
  const now = Math.floor(Date.now() / 1000), lang = cfg && cfg.lang, all = !cfg || cfg.allIn !== false; // codes d'avant la v50 : sans le mode, donc ALL IN
  const out = [];
  const data = {};
  await Promise.all(SYMS.map(async sym => {
    const m = Market.model(sym), [h1, d1, usdc] = await Promise.all([candles(m, '1h', Rebound.WARM + 40), candles(m, '1d', Rebound.DAILY), candles(Market.instId(sym), '1h', 3)]);
    const k = Pair.ratio(h1, usdc) || 1; // calcul sur USDT, prix annoncés en USDC, comme dans l'app
    data[sym] = { h1: Pair.scale(h1, k), daily: Pair.scale(d1.slice(0, -1), k), price: usdc[usdc.length - 1].close };
  }));
  SYMS.forEach(sym => {
    const h1 = data[sym].h1, sig = Alerts.signal({ h1, daily: data[sym].daily, price: data[sym].price, btc: sym === 'BTCUSDT' ? null : data.BTCUSDT }, all);
    console.log(`${sym} ${data[sym].price} : ${sig ? `${sig.type} ${fmt(sig.level)} (${Math.round(sig.chance)} %)` : 'pas de zone'}`);
    if (Alerts.shouldSend(state, sym, sig, now)) out.push(Object.assign(message(sym, sig, lang), { tag: sym }));
  });
  if (cfg && cfg.sub && out.length) {
    const webpush = require('web-push');
    webpush.setVapidDetails(APP_URL, cfg.pub, cfg.priv);
    for (const m of out) {
      try {
        await webpush.sendNotification(cfg.sub, JSON.stringify(Object.assign(m, { url: APP_URL })), { TTL: 3600, urgency: 'high' });
        console.log('envoyé :', m.title);
      } catch (e) {
        console.log('envoi refusé', e.statusCode || '', e.statusCode === 404 || e.statusCode === 410 ? ': abonnement expiré, réactivez les notifications dans l\'app et recopiez le code.' : e.body || e.message);
        process.exitCode = 1;
      }
    }
  } else for (const m of out) console.log(cfg ? '' : '(essai à blanc, pas de secret PUSH_CONFIG)', m.title, '—', m.body);
  // essai à blanc : rien n'a été envoyé, on ne retient pas les alertes (sinon la 1re vraie alerte attendrait jusqu'à 8 h)
  fs.writeFileSync(STATE, JSON.stringify(cfg && cfg.sub ? state : {}));
}

if (require.main === module) main().catch(e => { console.error(e.message || e); process.exitCode = 1; });
module.exports = { message, candles };
