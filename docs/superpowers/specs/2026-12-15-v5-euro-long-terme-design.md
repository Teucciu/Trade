# v5 : P&L en euros + supports / résistances long terme

Approuvé par l'utilisateur le 15/12 (« Oui c bon »).

## Pourquoi
- L'utilisateur pense en euros : son P&L en USDT doit être converti automatiquement.
- Il veut voir les niveaux qui comptent sur plusieurs années, ceux qui reviennent « vraiment souvent », sans surcharger le graphique.

## 1. P&L en €
- Taux USDT → EUR : ticker OKX `USDT-EUR` (dernier prix), rafraîchi toutes les 60 s quand l'app est visible.
- Dernier taux connu gardé sur l'appareil ; sans taux : affichage USDT seul (comme v4).
- Ma position : Investi, Valeur actuelle, P&L, À l'objectif en € (principal) avec l'USDT en petit ; pastille P&L en €.
- Le montant se saisit toujours en USDT. Conversion au taux actuel (pas au taux du jour d'achat).
- € dans les deux langues.

## 2. Long terme
- Bouton « Long terme » (toggle) dans la barre d'outils, à côté d'Alertes, mémorisé.
- ON : bougies 1D d'OKX sur 3 ans (1095 bougies), mêmes pivots et regroupement que le court terme,
  gardés seulement si touchés au moins 4 fois.
- Dessinés sur le graphique quel que soit le timeframe, style distinct (couleur ambre, trait épais, étiquette « LT · 7× »),
  sous les niveaux court terme.
- Liste « Niveaux long terme » : 3 au-dessus et 3 en dessous du prix (fourchette, touches, distance).
- Zone d'achat qui chevauche un niveau long terme : mention « confirmé long terme ».
- Données 1D mises en cache par actif pendant 1 h.
- Légende et Guide mis à jour.

## Hors champ
- Saisie du montant en €. Réglages LT dans les strategies (plus tard si demandé).
