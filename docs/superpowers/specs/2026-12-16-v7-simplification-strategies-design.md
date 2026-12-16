# v7 — App simplifiée et strategies 15m (design court)

**Demande :** simplifier au maximum (menus, accès), améliorer la précision, backtester avec 5 000 € sur 1 mois
et pousser le profit au maximum en spot. Référence de l'utilisateur : +505 € en décembre avec 5 000 €.
Mise de l'utilisateur : 5 000 € par achat (le champ budget reste en USDT : ne pas le changer).

## Approches étudiées
1. **Optimiser les zones existantes** (grille de 1 728 réglages × 3 timeframes, 4 mois réels BTC/ETH) — retenue :
   les meilleurs réglages sont tous en 15m, 500 bougies, 3 touches, niveaux larges.
2. **Signaux (creux, RSI, EMA)** — rejetée : +10,9 % sur le mois choisi, −6,2 % sur les mois de contrôle (sur-ajustement).
3. **A : gain 3 %, sans stop** — rejetée : très peu de trades, pas de stop.

## Décisions (approuvées : « Oui »)
- Strategies fournies : **B** « Rebond 15m (stop 3 %) » (par défaut, active) : 15m, 500, 3 touches, large, gain 2 %,
  stop 3 %, achète en tendance baissière, attend une bougie de rebond. **C** « Rebond 15m — prudent (stop 1 %) » :
  idem mais stop 1 %, pas d'achat en baisse, ordre limite direct.
- Migration unique (version 7) : les 2 anciennes strategies fournies, si non modifiées, sont remplacées par B et C ;
  B devient active (timeframe 15m) ; les strategies de l'utilisateur sont gardées.
- Backtest : mise 5 000 €, tuile « Profit (mise 5 000 €) » en €, courbe en €. Période 1 mois disponible (par défaut pour B, C).
- Navigation : 3 onglets **Marché · Strategy · Réglages** ; le Guide s'ouvre par **?** (2e appui : retour).
- Marché : une ligne [Strategy ›] [Alertes] [Affichage ▾] (menu : EMA, Volume, Long terme) ; bandeau ; graphique ;
  carte **Maintenant** (analyse + ordre + position) ; **Zones d'achat** en lignes repliables (zone, distance, chance).
- Retirés du Marché : listes S/R et long terme (restent sur le graphique), compteur de stagnation, légende (→ Guide).
- Cartes de strategy : [Utiliser] [Backtest] + menu **⋯** (Modifier, Dupliquer, Copier, Supprimer).
- Guide en sections repliables, « Lire le graphique » ouvert, nouvelle section « Les strategies fournies ».

## Limites dites à l'utilisateur
2 à 5 trades par mois ; gains surtout sur les mois agités ; mois calmes proches de zéro ou négatifs.
