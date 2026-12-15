# v2 App mobile + Strategy — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** PWA installable FR/EN avec onglets Chart et Strategy (backtest).
**Architecture:** modules classiques (`window.X` / `module.exports`) : `zones.js` (+ `zoneHistory`),
`backtest.js` (pur), `i18n.js`, `binance.js` (+ `fetchHistory`), vues `chart-view.js`, `strategy-view.js`, coquille `app.js`.
**Tech Stack:** HTML/JS sans build, Lightweight Charts 4.2.3 embarqué (`vendor/`), node:test, Playwright.
**Spec:** `docs/superpowers/specs/2026-12-15-app-mobile-strategies-design.md`

## Global Constraints
- Termes de trading en anglais dans les deux langues. Données Binance jamais mises en cache par le service worker.
- Fonctionne sur Safari iOS (pas d'API non supportée sans repli).

## Review Focus
- Backtest : aucune information future (zone utilisée avant sa bougie de départ, score avec tests futurs).
- SL et TP dans la même bougie → SL. Gap au-delà du SL à l'ouverture → pas de trade.
- Pagination : pas de doublon ni de trou entre pages ; arrêt au plafond.
- Changement de langue : tous les textes visibles traduits, y compris ceux générés (liste, bannière, résultats).
- Stratégies enregistrées : survivent au rechargement ; localStorage indisponible → l'app marche quand même.

### Task 1: `zoneHistory` + refactor `detectZones` (tests existants inchangés + nouveaux)
### Task 2: `backtest.js` — `runBacktest(candles, strategy, {startIndex}) -> {trades, stats, equity}`
### Task 3: `binance.js` — `fetchHistory(symbol, interval, fromMs, onProgress, maxCandles=40000)`
### Task 4: `i18n.js` — `t(key, vars)`, `setLang`, `apply(root)` ; test : mêmes clés FR/EN
### Task 5: Interface — coquille, onglets, Chart, Strategy (formulaire, liste, résultats), PWA (manifest, sw, icônes)
### Task 6: Vérification — tests, Playwright iPhone (FR/EN, backtest), test en direct contre Binance réel ; README
