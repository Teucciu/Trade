# v6 : confirmation de rebond, chance de gain, ordres à recopier, EMA, volume

Approuvé par l'utilisateur le 15/12 (« Oui »).

## Confirmation de rebond (option de strategy `confirm`)
- `none` (actuel) : achat limite au haut de la zone.
- `candle` : attendre une bougie qui descend dans la zone (plus bas ≤ haut de zone) et clôture au-dessus ; achat à l'ouverture suivante.
- `volume` : idem, et volume de cette bougie ≥ moyenne des 20 précédentes.
- Comparaison sur 12 mois BTC / ETH ; seule la meilleure devient le défaut (chiffres montrés à l'utilisateur).
- Conseil en direct : prix dans la zone sans rebond → état `confirm` (« attendre une bougie de rebond ») ;
  dernière bougie clôturée = rebond → `buy` au prix actuel.

## Chance de gain
- Par zone : sur les arrivées passées dans la zone (fenêtre analysée), part de celles où le prix a atteint
  l'objectif (prix actuel de la zone) avant cassure (clôture sous la zone) ou stop, dans 300 bougies.
- En mode confirmation : seulement les arrivées suivies d'une bougie de rebond (entrée à l'ouverture suivante).
- Affiché : (gains + 1) / (cas + 2), avec le nombre de cas ; moins de 3 cas → « historique insuffisant ».
- Bandeau : chance de la zone conseillée.

## Ordres à recopier (OKX)
- Champ « Mon budget par achat (USDT) » mémorisé.
- Achat limite par zone : prix arrondi au pas OKX (BTC 0,1 ; ETH 0,01) vers le bas, quantité = budget / prix arrondie
  vers le bas (BTC 5 décimales, ETH 4) ; sous le minimum OKX (BTC 0,00001 ; ETH 0,0001) → « budget trop petit ».
- Vente limite avec position : prix objectif arrondi vers le haut, quantité détenue = montant × (1 − frais) / prix d'achat.
- Boutons Copier (prix, quantité).

## Affichage
- Ligne de boutons sous les timeframes : EMA · Volume · Long terme (mémorisés).
- EMA 10 / 20 / 50 / 200 : 4 courbes de couleurs distinctes + légende.
- Volume : histogramme en bas du graphique, vert / rouge, en direct.
