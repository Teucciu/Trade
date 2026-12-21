/*
 * Notifications quand l'app est fermée (GitHub Actions, toutes les 10 min) :
 *  - très bonne zone d'achat : score d'entrée ≥ 80 %, au moins 2 confirmations sur 4 (phase.js) et prix dans la zone du 1er palier ou à moins de 1 % ;
 *  - trade intéressant : la strategy « Rebond 15m (stop 3 %) » dit « Acheter maintenant ».
 * Envoi par Web Push à l'iPhone (app installée sur l'écran d'accueil). Le code d'abonnement est créé dans l'app
 * (Réglages → Notifications) et rangé dans le secret GitHub PUSH_CONFIG. Sans ce secret : calcul seulement (essai à blanc).
 * L'état (alertes déjà envoyées) est gardé entre deux passages dans .alerts-state.json (cache GitHub).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Market = require('../okx.js');
const Alerts = require('../alerts.js');
const Phase = require('../phase.js');
const SpotBacktest = require('../spot-backtest.js');

const SYMS = ['BTCUSDT', 'ETHUSDT'];
const APP_URL = 'https://teucciu.github.io/Trade/';
const STATE = process.env.ALERTS_STATE || path.join(process.cwd(), '.alerts-state.json');

// OKX d'abord (mêmes prix que l'app) ; si OKX refuse ce serveur, les bougies publiques de Binance (presque identiques)
async function candles(sym, interval, limit) {
  try { return await Market.fetchCandles(sym, interval, limit); } catch (e) {
    const res = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${interval}&limit=${Math.min(1000, limit)}`);
    if (!res.ok) throw new Error(`bougies ${sym} ${interval} : OKX et Binance indisponibles (${res.status})`);
    return (await res.json()).map(r => ({ time: Math.floor(r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] }));
  }
}

const fmt = (x, lang) => x.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (x, lang) => (x > 0 ? '+' : '') + x.toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR', { maximumFractionDigits: 1 }) + ' %';

/** Texte de la notification (français par défaut). */
function message(sym, sig, lang) {
  const coin = sym.replace(/USDT$/, ''), en = lang === 'en', P = x => fmt(x, lang);
  if (sig.type === 'zone') {
    const sc = Math.round(sig.score);
    return {
      title: en ? `${coin}: great buy zone (${sc} %)` : `${coin} : très bonne zone d'achat (${sc} %)`,
      body: sig.inZone
        ? (en ? `Price ${P(sig.price)} is below the 1st step buy (${P(sig.level)}). Score ${sc} %: great time to start a cycle. Open the app for details.`
          : `Prix ${P(sig.price)}, sous l'achat du 1er palier (${P(sig.level)}). Score ${sc} % : très bon moment pour lancer un cycle. Ouvrez l'app pour le détail.`)
        : (en ? `Price ${P(sig.price)}, ${pct(sig.distPct, lang)} above the 1st step (limit buy at ${P(sig.level)}). Score ${sc} %: great time to start a cycle.`
          : `Prix ${P(sig.price)}, à ${pct(sig.distPct, lang)} du 1er palier (achat limite à ${P(sig.level)}). Score ${sc} % : très bon moment pour lancer un cycle.`),
    };
  }
  const prob = sig.prob != null ? Math.round(sig.prob) : null;
  return {
    title: en ? `${coin}: interesting trade (15m bounce)` : `${coin} : trade intéressant (Rebond 15m)`,
    body: en ? `Buy at ${P(sig.level)}, target ${P(sig.target)} (${pct(sig.netPct, lang)} net)${prob != null ? `, ${prob} % chance` : ''}.`
      : `Achat conseillé à ${P(sig.level)}, objectif ${P(sig.target)} (${pct(sig.netPct, lang)} net)${prob != null ? `, chance ${prob} %` : ''}.`,
  };
}

async function main() {
  let cfg = null;
  if (process.env.PUSH_CONFIG) {
    try { cfg = JSON.parse(process.env.PUSH_CONFIG); } catch (e) { console.log('PUSH_CONFIG illisible : recopiez le code depuis l\'app (Réglages → Notifications).'); process.exitCode = 1; }
  }
  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch (e) { /* premier passage */ }
  const now = Math.floor(Date.now() / 1000), lang = cfg && cfg.lang;
  const data = {};
  for (const sym of SYMS) {
    const [h1, d1, m15] = [await candles(sym, '1h', 300), await candles(sym, '1d', Phase.DAILY), await candles(sym, '15m', 1000)];
    data[sym] = { h1, daily: d1.slice(0, -1), m15, price: m15[m15.length - 1].close };
  }
  const out = [];
  for (const sym of SYMS) {
    const d = data[sym];
    const sigs = [
      Alerts.zoneSignal({ h1: d.h1, daily: d.daily, btcDaily: sym === 'BTCUSDT' ? null : data.BTCUSDT.daily, price: d.price }, { gainPct: 2, stepPct: 2 }, cfg && cfg.th, cfg && cfg.conf != null ? cfg.conf : 2),
      Alerts.spotSignal(d.m15.slice(0, -1), d.price, SpotBacktest.PRESETS[0]),
    ].filter(Boolean);
    console.log(`${sym} ${d.price} : ${sigs.length ? sigs.map(s => s.type + (s.score ? ' ' + Math.round(s.score) + ' %' : '')).join(', ') : 'rien à signaler'}`);
    for (const sig of sigs) if (Alerts.shouldSend(state, sym, sig, now)) out.push(Object.assign(message(sym, sig, lang), { tag: sym + '-' + sig.type }));
  }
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
  // essai à blanc : rien n'a été envoyé, on ne retient pas les alertes (sinon la 1re vraie alerte attendrait jusqu'à 6 h)
  fs.writeFileSync(STATE, JSON.stringify(cfg && cfg.sub ? state : {}));
}

if (require.main === module) main().catch(e => { console.error(e.message || e); process.exitCode = 1; });
module.exports = { message, candles };
