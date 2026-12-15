# v3 — Mode Spot (supports / résistances / range), Strategy Spot, Paramètres et thèmes — design

## Intention
Trader BTC/ETH en spot à court terme : acheter les creux, revendre quand ça remonte, racheter au creux suivant.
L'utilisateur ne vend qu'en gain : pas de stop loss par défaut, il accepte de garder une position longtemps.

## Décisions de l'utilisateur
- Mode Spot à côté du mode actuel (Long & Short). Achat seulement.
- Durée de détention variable (minutes à jours) ; vend seulement en gain.
- Onglet Strategy propre au Spot ; première strategy : « Range — acheter les creux, vendre les hauts ».
- Analyse en direct : supports, résistances, zones de stagnation (consolidations), point d'entrée conseillé.
- Look moderne, minimaliste, pro. Onglet Paramètres : thème de l'app, couleur d'accent, couleurs des bougies.

## Objectifs
- `levels.js` (pur) : pivots confirmés (k bougies de chaque côté), regroupés en niveaux (tolérance × ATR),
  nombre de touches ; consolidations (fenêtres dont l'amplitude ≤ m × ATR, fusionnées) ; tendance (pente EMA50 / ATR) ;
  `advise()` : entrée = haut du support le plus proche sous le prix, objectif = bas de la résistance au-dessus,
  gain net de frais ; états : buy, wait, tooNarrow, downtrend, none ; avec position : hold / sell, prix de revente minimum.
- `spot-backtest.js` (pur) : achat limite au support, revente à l'objectif fixé à l'achat, stop optionnel,
  une position à la fois, allocation % du capital, frais à l'achat et à la vente, aucune information future
  (pivots utilisés seulement après confirmation). Statistiques : trades, gain moyen net, rendement, buy & hold,
  max drawdown (valeur de marché), pire baisse pendant un trade, durée moyenne/max, temps investi, position ouverte à la fin.
- Chart Spot : bandes support/résistance, boîtes de consolidation, lignes Entrée / Objectif ; carte Analyse ; Ma position ;
  alertes (entrée en zone d'achat, objectif atteint).
- Strategy : liste par mode ; une strategy Spot peut être « active » (utilisée par l'analyse, règle le timeframe).
- Paramètres : langue, thème (Graphite, Noir, Clair), accent, couleurs des bougies (préréglages + personnalisées), réinitialiser.

## Non-objectifs
- Pas d'ordres réels. Pas de synchronisation entre appareils.
