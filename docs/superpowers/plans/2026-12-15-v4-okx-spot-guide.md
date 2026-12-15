# v4 OKX + Spot seul + zones d'achat + Guide — plan

> For agentic workers: REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** une seule page Spot sur prix OKX, zones d'achat classées avec historique de rebond, montant dans Ma position, légendes et onglet Guide.
**Architecture:** modules UMD sans build ; `okx.js` expose `window.Market` (même interface que l'ancien `Binance`) ; logique pure testée sous Node.
**Spec:** docs/superpowers/specs/2026-12-15-v4-okx-spot-guide-design.md

## Global Constraints
- Réponses et textes FR (termes de trading en anglais) + EN, mêmes clés.
- Aucune information future dans les statistiques de rebond ni dans le backtest.
- Jamais de conseil de vente à perte.

## Review Focus
1. OKX renvoie les bougies du plus récent au plus ancien : ordre, doublons, bougie ouverte (confirm "0") exclue de l'historique.
2. Coupure WebSocket / pas de message de clôture : resynchronisation par REST.
3. Rebonds : touches récentes non résolues ignorées ; arrivée par le bas non comptée.
4. Montant vide, 0, virgule française, espaces.
5. Anciennes préférences (mode 'ls', positions sans montant) : pas d'erreur.

### Task 1: okx.js
- Create `okx.js`, `tests/okx.test.js` ; delete `binance.js`, `tests/binance.test.js` ; `Binance.` → `Market.` dans les vues.
- Tests : parseRow (temps en s, confirm), instId/bar, parseWs (message candle, ignore pong/event),
  fetchCandles (pages, ordre croissant, dernière ouverte), fetchHistory (pages `after`, closes seulement, plafond → truncated),
  subscribe (envoi de l'abonnement, ping, watchdog → reconnexion, onReconnect pas à la 1re connexion, hôte de repli).
- [ ] RED → GREEN → commit.

### Task 2: levels.js — bounceStats, buyZones, positionValue
- `bounceStats(candles, level, s, end)` → `{tests, bounces, avgBouncePct}` ; `advise()` ajoute `buyZones` (≤ 3) ;
  `positionValue({entry, amount}, price, feePct)` → `{qty, value, pnlUsdt, pnlPct}`.
- Tests : range → support à 100 avec rebonds ; tendance baissière → rebonds rares ; touche récente non comptée ;
  arrivée par le bas ignorée ; tri par solidité ; positionValue cohérent avec pnlPct ; montant absent → null.
- [ ] RED → GREEN → commit.

### Task 3: interface
- index.html / app.js / chart-view.js / strategy-view.js / style.css / i18n.js / sw.js (cache v5) / README :
  retirer le mode Long/Short ; panneau « Zones d'achat » ; graphique allégé ; montant dans Ma position ;
  légendes ; onglet Guide ; textes OKX.
- Vérif : npm test, e2e iPhone sur prix OKX en direct, captures relues.
- [ ] commit.

### Task 4: revue finale (sous-agent opus), corrections RED→GREEN, push branche + main, vérif site publié.
