# Zones — BTC · ETH

App pour iPhone (et ordinateur) qui analyse les cours **en direct** de Bitcoin et d'Ethereum
(données publiques Binance) :

- **Chart** : graphique live avec les **Demand zones** (achat, en vert) et **Supply zones** (vente, en rouge)
  détectées automatiquement, la liste des zones les plus proches et des alertes quand le prix entre dans une zone.
- **Strategy** : créez vos strategies basées sur les zones et lancez un **backtest** sur l'historique réel.

Interface en **français** ou en **anglais** (bouton FR / EN). En français, les termes de trading restent en anglais.
Aucun compte, aucune clé : il suffit d'Internet.

## Installer sur iPhone

1. Ouvrez l'adresse de l'app dans **Safari** : `https://teucciu.github.io/trade/`
   (disponible une fois le dépôt public et GitHub Pages activé, voir plus bas).
2. Touchez **Partager** (carré avec une flèche) → **Sur l'écran d'accueil** → **Ajouter**.
3. L'icône **Zones** apparaît : l'app s'ouvre en plein écran, comme une app normale.

Les mises à jour arrivent toutes seules : il suffit de rouvrir l'app avec du réseau.

### Activer GitHub Pages (une seule fois)

1. github.com/teucciu/trade → **Settings** → **General** → tout en bas **Change visibility** → **Public**.
2. **Settings** → **Pages** → *Source* : **Deploy from a branch** → *Branch* : **main** / **(root)** → **Save**.
3. Après 1 à 2 minutes, l'app est en ligne à `https://teucciu.github.io/trade/`.

## Onglet Chart

| Élément | Rôle |
|---|---|
| **BTC / ETH** (en haut) | Actif affiché, aussi utilisé par les backtests. |
| **5m … 1D** | Timeframe. Les zones en 4h / 1D sont plus solides qu'en 5m. |
| **Détection** | *Strict* = seulement les départs très violents. *Wide* = plus de zones. |
| **Alertes** | Bip + bandeau (+ notification si autorisée) quand le prix **entre** dans une zone. ⚠️ L'app doit être **ouverte à l'écran** : iOS met les apps web en pause en arrière-plan. Notifications sur iPhone : app installée, iOS 16.4 ou plus. |
| **Liste** | Les 6 zones les plus proches : distance en %, **score /100**, zone *fresh* ou déjà testée. |

### Comment une zone est trouvée

1. **Base** : 1 à 5 petites bougies d'hésitation (amplitude ≤ ATR 14).
2. **Départ** : juste après, une grosse bougie franche (amplitude ≥ 1,8 × ATR en *Normal*, corps ≥ 50 %).
3. Départ haussier → **Demand zone** (du plus bas de la base au haut des corps).
   Départ baissier → **Supply zone** (du bas des corps au plus haut de la base).
4. La zone **disparaît** dès qu'une bougie **clôture** de l'autre côté.
5. **Score /100** = violence du départ (50) + zone jamais retestée (30, ou 15 si testée une fois) + base courte (20).

## Onglet Strategy

Une strategy décrit **quand entrer et sortir** sur une zone :

| Réglage | Exemple |
|---|---|
| Timeframe, Direction | 1h, Long & Short |
| Détection, Score minimum | Normal, score ≥ 70 |
| Zone déjà testée ? | 1er toucher seulement (zone *fresh*) |
| **Entry** | ordre limite au bord le plus proche de la zone |
| **Stop loss** | au-delà de la zone + marge (ex. 0,2 %) |
| **Take profit** | multiple du risque (ex. 2R) |
| Risque par trade, frais | 1 % du capital, 0,1 % par ordre |
| Période du backtest | 1, 3, 6 ou 12 mois |

**Backtest** : l'app télécharge l'historique Binance et rejoue chaque bougie. Résultats :
trades, win rate, total R, rendement, max drawdown, profit factor, R moyen, frais, pertes d'affilée,
courbe d'equity et liste des trades. Le bouton **Copier** copie la strategy et ses résultats en texte :
vous pouvez me l'envoyer pour l'analyser ou l'améliorer.

Règles de simulation (prudentes) :
- une zone n'est utilisée qu'après la clôture de sa bougie de départ, et son score ne compte que les tests déjà connus ;
- si le stop loss et le take profit sont dans la même bougie, c'est le stop loss qui compte ;
- le take profit n'est jamais exécuté à un meilleur prix que prévu ; les frais sont déduits à l'entrée et à la sortie ;
- un trade à la fois ; un trade encore ouvert à la fin n'est pas compté ;
- la position est plafonnée à 100 % du capital (spot, sans levier) : si le stop est trop proche pour risquer le % choisi, le trade est plus petit et l'app le signale.

Les strategies sont enregistrées **sur l'appareil** (pas de compte) : celles de l'iPhone et de l'ordinateur sont séparées.

## Limites

- Outil d'**aide à l'analyse**, pas un conseil financier ni un robot : il ne passe aucun ordre.
- Un bon backtest ne garantit pas les résultats futurs.
- Si Binance n'est pas accessible depuis votre pays, l'app utilise le serveur de données publiques de Binance (`binance.vision`).

## Pour les développeurs

- `zones.js` détection · `backtest.js` simulation · `binance.js` données · `i18n.js` traductions
- `app.js` coquille · `chart-view.js` / `strategy-view.js` onglets · `sw.js` hors ligne · `vendor/` Lightweight Charts 4.2.3 (Apache 2.0)
- Tests : `npm test` (Node 18+). Pour tester en local : `python3 -m http.server` puis `http://localhost:8000`.
