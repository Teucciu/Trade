# v6 Implementation Plan

**Spec:** docs/superpowers/specs/2026-12-15-v6-confirmation-chance-ordres-design.md

### Task 1 : moteur (TDD) — levels.js, spot-backtest.js
- `isRebound(candles, j, level, mode) -> bool` ; `winStats(candles, level, target, s, end) -> {cases, wins, prob}` ;
  `orderPlan(side, budgetOrQty, price, symbol) -> {price, qty, ok}` ; advise : état `confirm`, `buy` sur rebond, `win` ;
  buyZones[].win ; backtest : `s.confirm`.
- Tests : rebond / pas de rebond / volume ; winStats gain, cassure, récent ignoré, mode confirmation ; arrondis OKX ;
  advise confirm ; backtest confirm achète à l'ouverture après la bougie de rebond.

### Task 2 : comparaison sur l'historique → défaut.

### Task 3 : interface — toggles EMA / Volume / Long terme, budget + ordres + copier, chance de gain, option de strategy,
i18n, légende, Guide, README, sw zones-v7 ; e2e iPhone.
