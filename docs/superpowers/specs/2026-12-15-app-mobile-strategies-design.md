# v2 — App installable (iPhone), FR/EN, onglet Strategy + backtest — design

## Intention
Utiliser l'outil de zones sur iPhone comme une vraie app (Safari → « Sur l'écran d'accueil »),
en français ou en anglais, et tester des stratégies basées sur les zones avant de les trader.

## Décisions de l'utilisateur
- Hébergement : dépôt rendu public + GitHub Pages (branche main, racine).
- Langues : FR et EN ; en FR, les termes de trading restent en anglais
  (Demand zone, Supply zone, Timeframe, Score, Entry, Stop loss, Take profit, Win rate,
  Drawdown, Profit factor, Backtest, Long, Short, Equity).
- Choix BTC / ETH global, visible en permanence.
- Onglet Strategy : créer / modifier / dupliquer / supprimer des stratégies et les backtester.

## Objectifs
- PWA : manifest, icônes (dont apple-touch-icon 180), service worker (coquille hors ligne,
  jamais de cache des données Binance), plein écran, zones sûres de l'iPhone.
- Onglet Chart : l'existant (live, zones, liste, alertes), adapté au téléphone.
- Strategy (champs) : nom, timeframe, direction (Long / Short / Both), détection
  (Strict / Normal / Wide), score minimum, tests max avant entrée (0 / 1 / 2),
  marge du stop loss (% au-delà de la zone), take profit (multiple de R),
  risque par trade (% du capital), frais (% par côté, 0,1 par défaut),
  période (1, 3, 6, 12 mois). L'actif = sélection globale BTC/ETH.
- Backtest sans regard vers le futur : une zone n'est utilisable qu'après la clôture de sa
  bougie de départ ; le score utilise les tests connus à ce moment.
  Entrée au toucher du bord proche (ou à l'ouverture si gap dans la zone) ; SL au-delà du
  bord lointain + marge ; TP = entrée ± R × risque. Une position à la fois. Si SL et TP
  sont dans la même bougie → SL (prudent) ; sur la bougie d'entrée, SL d'abord, TP seulement si la
  clôture l'a dépassé ; TP jamais exécuté mieux que prévu. Position plafonnée à 100 % du capital (spot).
- Résultats : trades, win rate, total R, R moyen, profit factor, max drawdown, rendement %,
  courbe d'equity, liste des trades. Bouton « Copy » (stratégie + résultats en texte).
- Historique paginé (1000 bougies/requête), plafonné à 40 000 bougies, avec progression.

## Non-objectifs
- Pas d'ordres réels, pas de compte, pas de serveur.

## Approches (hébergement)
1. GitHub Pages public (retenue) — gratuit, mise à jour automatique.
2. GitHub Pro — privé, payant. 3. Netlify — privé, déploiement manuel.
