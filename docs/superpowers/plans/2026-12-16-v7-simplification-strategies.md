# v7 — Plan d'implémentation

**Spec :** docs/superpowers/specs/2026-12-16-v7-simplification-strategies-design.md

1. `spot-backtest.js` : `PRESETS` (B, C), `PRESET_EN`, `migrateSpotList(list, version, en) → {list, version, removed}`,
   capital par défaut 5 000. Tests : presets, capital, migration (remplace, garde, une seule fois, preset modifié gardé).
2. `strategy-view.js` : presets/defaults depuis `PRESETS`, migration dans `loadKind` (clé `zones-spot-strategies-v`,
   active = B, interval 15m), `CAPITAL = 5000` passé au backtest, tuile profit €, courbe €, menu ⋯ sur les cartes,
   message de position ouverte selon le stop.
3. `index.html` / `app.js` / `style.css` : 3 onglets + bouton `#help`, ligne de contrôles + `#views-menu`,
   carte `#sp-now`, zones en `<details>`, Guide en `<details>`, légendes déplacées, `#lt-note`.
4. `chart-view.js` : suppression de `renderLevels`/`renderLT`, `renderLTNote`, menu Affichage, zones repliables
   (état ouvert conservé entre reconstructions).
5. `i18n.js` FR/EN, README, `sw.js` → zones-v8.
6. Vérification : `npm test`, e2e iPhone local puis en ligne (migration, 3 onglets, ?, menus, Maintenant, zones,
   position, ⋯, backtest €, Guide, anglais, zones-v8, aucune erreur).
