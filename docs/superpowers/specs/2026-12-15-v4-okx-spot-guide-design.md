# v4 — Une seule page Spot, prix OKX, zones d'achat classées, montant, légendes et Guide — design

## Intention
L'utilisateur trade en spot sur OKX (pas de futures pour l'instant, peut-être plus tard). Il veut une seule page qui
montre en direct où acheter avec les meilleures chances de rebond, comprendre ce qu'il voit (les « R · 4× »),
et indiquer le montant qu'il a investi.

## Décisions de l'utilisateur
- Une seule page Spot : plus de bouton Spot / Long-Short (le Long/Short reviendra avec les futures).
- Prix OKX (là où il passe ses ordres).
- « Ma position » : prix d'achat + montant.
- Une explication en bas de chaque page, et un onglet qui explique tout.

## Objectifs
- `okx.js` remplace `binance.js`, même interface (`INTERVAL_MS`, `fetchCandles`, `fetchHistory`, `subscribe`) :
  REST `https://www.okx.com/api/v5/market/candles` et `history-candles` (300 bougies par requête, pagination `after`,
  ≤ 10 requêtes/s), WebSocket `wss://ws.okx.com:8443/ws/v5/business` puis repli `wss://ws.okx.com/ws/v5/business`,
  canal `candle<bar>`, ping toutes les 20 s. Barres : 5m, 15m, 1H, 4H, 1Dutc. Bougie clôturée : champ confirm = "1".
- Zones d'achat : jusqu'à 3 supports sous le prix, classés par solidité, chacun avec Entry (haut de la zone),
  Take profit, gain net, distance, touches, et l'historique de la zone : nombre d'arrivées par le haut,
  rebonds (le prix atteint le gain minimum net de frais avant une clôture sous la zone, dans les 100 bougies),
  rebond moyen (plus haut atteint avant cassure, en %). Solidité = (rebonds + 1) / (arrivées + 2).
- Graphique allégé : les 3 supports et 3 résistances les plus proches seulement.
- Ma position : prix d'achat + montant investi (USDT, facultatif). Avec montant : quantité, valeur actuelle nette de frais,
  P&L en USDT, gain en USDT à l'objectif.
- Légende en bas de chaque onglet ; onglet « Guide » (Chart · Strategy · Guide · Paramètres) : lecture de l'analyse,
  choix des zones d'achat, Ma position, strategies et backtest, lexique.
- Frais par défaut 0,1 % (OKX spot : 0,08 % ordre limite, 0,1 % au marché).

## Non-objectifs
- Pas de short / futures maintenant (moteur Long/Short conservé dans le dépôt, retiré de l'interface).
- Pas de connexion au compte OKX, aucun ordre passé.

## Approches
1. Retenue : OKX seul, en remplacement de Binance (prix identiques à ceux de ses ordres, une source à maintenir).
2. Écartée : Binance + OKX au choix (double maintenance pour quelques dollars d'écart).
3. Écartée : garder Binance (prix légèrement différents de ceux où il passe ses ordres).

## Laissé au constructeur
Libellés exacts, mise en page des légendes, ordre des sections du Guide.
