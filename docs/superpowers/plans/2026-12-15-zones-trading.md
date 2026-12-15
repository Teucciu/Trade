# Détecteur de zones BTC/ETH — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Page web locale qui affiche BTC/ETH en direct et dessine les zones d'achat (demande) et de vente (offre).

**Architecture:** `zones.js` = logique pure (détection, score, invalidation, distance), testée sous Node. `binance.js` = historique REST + flux WebSocket avec repli. `index.html` + `app.js` = interface (Lightweight Charts + calque canvas pour les rectangles, panneau latéral, alertes).

**Tech Stack:** HTML/JS sans build, Lightweight Charts 4.2.3 (unpkg), `node:test` pour les tests, Playwright (préinstallé) pour la vérification visuelle avec données simulées.

**Spec:** `docs/superpowers/specs/2026-12-15-zones-trading-design.md`

## Global Constraints
- Rien à installer pour l'utilisateur : ouvrir `index.html` (file://) doit fonctionner → scripts classiques, pas de modules ES.
- Symboles : BTCUSDT, ETHUSDT. Unités : 5m, 15m, 1h, 4h, 1d. 500 bougies d'historique.
- REST : `https://api.binance.com` puis repli `https://data-api.binance.vision`. WS : `wss://stream.binance.com:9443/ws/<sym>@kline_<tf>` puis repli `wss://data-stream.binance.vision/ws/...`.
- Interface en français. Avertissement « aide à l'analyse, pas un conseil financier ».

## Review Focus
- Historique trop court (< 15 bougies) → aucune zone, pas d'erreur.
- Bougie en cours (non clôturée) → ne crée ni n'invalide de zone (seulement les clôturées).
- Coupure WebSocket → reconnexion automatique et message d'état visible.
- Changement d'actif/unité pendant un flux → l'ancien flux est fermé, pas de bougies mélangées.
- Prix qui reste dans une zone → une seule alerte par entrée, pas une par tick.

---

### Task 1: Logique de détection (`zones.js`)

**Files:** Create `zones.js`, `tests/zones.test.js`, `package.json` (script `test`: `node --test tests/`)

**Interfaces — Produces** (global `Zones` dans le navigateur, `module.exports` sous Node):
- `atr(candles, period=14) -> number[]` (moyenne simple du true range ; NaN avant `period`)
- `detectZones(candles, opts) -> Zone[]` zones encore actives, triées par score décroissant.
  `candles`: `{time, open, high, low, close}[]` clôturées. `opts`: `{impulse=1.8, maxBase=5, baseMax=1.0}`.
  `Zone`: `{type:'demand'|'supply', top, bottom, startIndex, startTime, departIndex, tests, score}`.
- `nearestZones(zones, price) -> (Zone & {distancePct})[]` triées par distance (0 si prix dedans).
- `zoneAt(zones, price) -> Zone|null`.

Règles :
- Départ en `i` : amplitude `high-low >= impulse*ATR[i]` et corps ≥ 50 % de l'amplitude.
- Base : bougies contiguës juste avant `i` dont l'amplitude ≤ `baseMax*ATR`, 1 à `maxBase` ; sinon pas de zone.
- Demande (départ haussier, clôture > haut des corps de base) : top = max des corps de base, bottom = min des plus bas. Offre : miroir (bottom = min des corps, top = max des plus hauts).
- Après `i` : une clôture sous `bottom` (demande) / au-dessus de `top` (offre) supprime la zone ; chaque nouvelle entrée de mèche dans la zone ⇒ `tests++`.
- Score 0–100 : `min(50, round(amplitudeDépart/ATR / 4 * 50))` + (tests 0 → 30, 1 → 15, sinon 0) + (base ≤2 → 20, ≤4 → 10, sinon 5).
- Zones de même type qui se chevauchent : garder la meilleure note.

- [ ] Tests (échouent d'abord) : `aucune zone si < 15 bougies` ; `base + départ haussier → zone demande avec top/bottom attendus` ; `miroir baissier → offre` ; `clôture sous la zone → supprimée` ; `mèche dans la zone → tests=1 et score réduit de 15` ; `nearestZones distance 0 si dedans, % sinon` ; `chevauchement → une seule zone`.
- [ ] Implémenter, `npm test` vert, commit.

### Task 2: Données Binance (`binance.js`)

**Interfaces — Produces** (global `Binance`): `fetchCandles(symbol, interval, limit=500) -> Promise<Candle[]>` (repli d'hôte, `time` en secondes) ; `subscribe(symbol, interval, onCandle(candle, isClosed), onStatus(text)) -> unsubscribe()` (reconnexion avec délai croissant, repli d'hôte après échec).
- [ ] Test Node : `parseKline` (tableau REST → Candle) et `parseWsKline` (message WS → {candle, isClosed}). Implémenter, vert, commit.

### Task 3: Interface (`index.html`, `app.js`, `style.css`)

**Consumes:** `Zones.*`, `Binance.*`.
- Barre du haut : BTC / ETH, unités, réglage « sensibilité » (impulse 1.4 / 1.8 / 2.4), case son, état de connexion, prix en direct.
- Graphique bougies (heures locales) ; calque canvas `pointer-events:none` redessiné à chaque frame : rectangles verts (demande) / rouges (offre) du `startIndex` au bord droit, étiquette « Achat 82 » / « Vente 64 ». Opacité selon le score.
- Panneau : 6 zones les plus proches (type, bornes, distance %, note, nb de tests).
- Alerte à l'entrée dans une zone : bip WebAudio + bandeau + notification navigateur si autorisée ; une fois par entrée.
- Détection relancée sur les bougies clôturées à chaque clôture ; le prix en direct sert aux alertes et à la distance.
- Choix mémorisés dans localStorage (try/catch).
- [ ] Vérification Playwright avec Binance simulé (routes REST interceptées, WebSocket simulé) : zones visibles, panneau rempli, aucune erreur console. Capture d'écran. Commit.

### Task 4: README français (ouvrir l'appli, lire les zones, limites) + push.
