# v5 Implementation Plan — € et long terme

**Spec:** docs/superpowers/specs/2026-12-15-v5-euro-long-terme-design.md

### Task 1 : moteur (TDD)
- `Market.fetchTicker(instId) -> Promise<number>` (okx.js) : `/ticker?instId=`, `data[0].last`. Tests : valeur lue ; code ≠ '0' → erreur.
- `Levels.longTermLevels(daily, price, {lookback=1095, minTouches=4, tolerance='normal'}) -> level[]` avec `.side`, triés par prix.
  Tests : niveau touché ≥ 4 fois présent, < 4 absent ; côté s / r.
- `Levels.ltMatch(level, ltLevels) -> ltLevel|null` (chevauchement). Tests : chevauche / ne chevauche pas.

### Task 2 : interface
- chart-view : taux € (60 s, cache prefs.eur), affichage € + USDT ; toggle `prefs.longTerm`, chargement 1D en cache 1 h,
  dessin ambre, liste `#lt-levels`, mention « confirmé long terme » ; i18n FR/EN ; légende + Guide ; sw CACHE zones-v6.
- e2e iPhone : € ≈ USDT × taux OKX, toggle LT → liste + persistance ; aucune erreur.
