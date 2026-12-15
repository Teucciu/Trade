# Zones d'achat et de vente — BTC · ETH

Application qui analyse les cours **en direct** de Bitcoin et d'Ethereum (données publiques Binance)
et dessine automatiquement sur le graphique :

- 🟩 les **zones d'achat** (demande) : le prix a hésité puis est reparti violemment à la hausse ;
- 🟥 les **zones de vente** (offre) : le prix a hésité puis a chuté violemment.

Aucune installation, aucun compte, aucune clé : il suffit d'un navigateur et d'Internet.

## Lancer l'application

1. Sur GitHub, bouton vert **Code** → **Download ZIP**, puis décompresse le dossier.
   (Ou `git clone` si tu utilises git.)
2. Double-clique sur **`index.html`** : il s'ouvre dans ton navigateur (Chrome, Edge, Firefox, Safari).
3. C'est tout. Le point vert « En direct » indique que les cours arrivent en temps réel.

## Utilisation

| Élément | Rôle |
|---|---|
| **BTC / ETH** | Choix de l'actif (paire contre USDT). |
| **5 min … 1 j** | Unité de temps des bougies. Les zones en 4 h / 1 j sont plus solides que celles en 5 min. |
| **Détection** | *Stricte* = seulement les départs très violents (moins de zones, plus fiables). *Large* = plus de zones. |
| **Alertes** | Active un bip + une notification quand le prix **entre** dans une zone (une seule alerte par entrée). Laisse l'onglet ouvert. |
| **Panneau de droite** | Les 6 zones les plus proches du prix, avec la distance en %, la note /100 et le nombre de tests. |

### Comment une zone est trouvée

1. **Base** : 1 à 5 petites bougies d'hésitation (amplitude ≤ ATR 14).
2. **Départ** : juste après, une grosse bougie franche (amplitude ≥ 1,8 × ATR en mode Normal, corps ≥ 50 %).
3. Départ haussier → zone d'achat : du plus bas de la base jusqu'au haut des corps.
   Départ baissier → zone de vente : du bas des corps jusqu'au plus haut de la base.
4. La zone **disparaît** dès qu'une bougie **clôture** de l'autre côté.
5. **Note /100** = violence du départ (50 pts) + zone jamais retestée (30 pts, 15 si testée une fois) + base courte (20 pts).

Seules les bougies clôturées servent à la détection : la bougie en cours ne crée ni ne supprime de zone.

## Limites

- Outil d'**aide à l'analyse**, pas un conseil financier ni un robot de trading : il ne passe aucun ordre.
- Une zone n'est pas une garantie de rebond : combine-la avec ta propre analyse (tendance, gestion du risque, stop).
- Binance n'est pas accessible depuis certains pays ; l'appli essaie aussi le serveur de données publiques de Binance (`binance.vision`).

## Pour les développeurs

- `zones.js` : détection (logique pure) · `binance.js` : données · `app.js` / `index.html` / `style.css` : interface.
- Tests : `npm test` (Node 18+).
