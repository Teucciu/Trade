# Zones — BTC · ETH

App pour iPhone (et ordinateur) qui analyse les cours **en direct** de Bitcoin et d'Ethereum
(données publiques Binance) :

Deux modes (en haut de l'écran) :

- **Spot** (achat seulement) : **supports**, **résistances** et **zones de stagnation** détectés en direct,
  un **point d'entrée conseillé**, un objectif de revente, et **Ma position** pour savoir quand revendre en gain.
- **Long/Short** : **Demand zones** (achat) et **Supply zones** (vente) détectées automatiquement.

Trois onglets (en bas) :

- **Chart** : graphique live avec l'analyse du mode choisi et des alertes.
- **Strategy** : vos strategies (une liste par mode) et leur **backtest** sur l'historique réel.
- **Paramètres** : langue, thème de l'app, couleur d'accent, couleurs des bougies.

Interface en **français** ou en **anglais**. En français, les termes de trading restent en anglais.
Aucun compte, aucune clé : il suffit d'Internet.

## Installer sur iPhone

1. Ouvrez l'adresse de l'app dans **Safari** : `https://teucciu.github.io/Trade/`
2. Touchez **Partager** (carré avec une flèche) → **Sur l'écran d'accueil** → **Ajouter**.
3. L'icône **Zones** apparaît : l'app s'ouvre en plein écran, comme une app normale.

Les mises à jour arrivent toutes seules : il suffit de rouvrir l'app avec du réseau.

## Mode Spot

L'idée : **acheter les creux, revendre quand ça remonte, racheter au creux suivant**.
Pas de stop loss par défaut : l'app ne conseille jamais de revendre à perte.

| Élément | Rôle |
|---|---|
| **Bandeau** (au-dessus du graphique) | Le verdict en une ligne : *Zone d'achat*, *Attendre X pour acheter*, *Tendance baissière — ne pas acheter*, *Tenir — objectif X*, *Objectif atteint — vendre*… |
| **Graphique** | Supports (vert) et résistances (rouge), plus marqués quand ils ont été touchés souvent ; zones de stagnation en gris pointillé ; lignes **Entry**, **Take profit**, **Stop** (si choisi) et **Mon achat**. |
| **Analyse** | Tendance (Uptrend / Downtrend / Range), support le plus proche, Entry conseillée, Take profit, gain net après frais, distance à l'Entry. |
| **Ma position** | Touchez **J'ai acheté**, indiquez votre prix : l'app affiche le P&L, le **seuil de rentabilité** (frais compris), la **vente minimum** (gain visé) et l'objectif. **J'ai vendu** efface la position. Une position par actif, enregistrée sur l'appareil. |
| **Alertes** | Bip + notification quand on passe en **zone d'achat**, ou quand l'**objectif est atteint** si vous avez une position. |

Comment l'analyse est faite :

1. **Pivots** : un plus haut (ou plus bas) qui dépasse les 3 bougies de chaque côté, pris en compte seulement une fois confirmé.
2. Les pivots proches (moins de 0,4 × ATR en largeur *Normale*) forment un **niveau** ; il compte s'il a été **touché au moins 2 fois**.
3. Sous le prix : **support** ; au-dessus : **résistance**.
4. **Entry** = haut du support le plus proche ; **Take profit** = bas de la résistance suivante (jamais sous le gain minimum, frais déduits).
5. **Tendance** : EMA 50 / EMA 200 et pente de l'EMA 50. En *Downtrend*, la strategy par défaut conseille de ne pas acheter.
6. **Stagnation** : au moins 12 bougies serrées dans une fourchette de 1,5 × ATR.
7. Si l'écart Entry → Take profit rapporte moins que le gain minimum après frais : pas d'entrée.

La **strategy Spot active** (onglet Strategy, bouton **Utiliser**) règle l'analyse : timeframe, historique analysé,
touches minimum, largeur des niveaux, gain minimum, filtre de tendance, stop loss optionnel.

## Mode Long/Short — onglet Chart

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

### Strategies Spot

| Réglage | Strategy par défaut « Range — acheter les creux » |
|---|---|
| Timeframe, historique analysé | 1h, 300 bougies |
| Touches minimum, largeur des niveaux | 2, Normale |
| Gain net minimum par trade | 1 % (frais déduits) |
| En tendance baissière | Ne pas acheter |
| Stop loss | 0 = aucun |
| Part du capital par achat, frais | 100 %, 0,1 % par ordre |

Une 2e strategy est fournie : **« Range 1h — prudent (stop 3 %) »** (3 touches minimum, gain minimum 3 %, stop loss 3 %).
C'est le réglage le plus solide d'un comparatif sur l'historique réel (BTC et ETH, 12 mois, timeframes 5m à 1D,
deux périodes séparées). Sur cette année de baisse, aucun réglage n'a vraiment gagné d'argent, mais celui-ci a limité
la perte à environ −3 % quand le marché perdait −18 % à −44 %. Sans stop loss, les positions restaient bloquées
jusqu'à 4 ou 5 mois, avec −35 % à −50 %.

Backtest Spot : achat limite au support, revente à l'objectif fixé à l'achat, une position à la fois,
uniquement avec les bougies passées. Résultats : rendement comparé au **Buy & hold**, gain moyen net, max drawdown
(en valeur de marché), **pire baisse pendant une position**, durée moyenne et maximale, temps investi,
et la position encore ouverte à la fin.

### Strategies Long/Short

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

## Paramètres

- **Langue** : Français / English.
- **Thème** : Graphite (par défaut), Noir, Ardoise, Clair.
- **Couleur d'accent** : 6 couleurs ou une couleur personnalisée.
- **Couleurs des bougies** : Classique, TradingView, Bleu / Orange, Monochrome, ou vos propres couleurs de hausse et de baisse.
- **Réinitialiser l'apparence** revient aux réglages d'origine.

Les strategies, positions et réglages sont enregistrés **sur l'appareil** (pas de compte) : celles de l'iPhone et de l'ordinateur sont séparées.

## Limites

- Outil d'**aide à l'analyse**, pas un conseil financier ni un robot : il ne passe aucun ordre.
- Un bon backtest ne garantit pas les résultats futurs.
- Si Binance n'est pas accessible depuis votre pays, l'app utilise le serveur de données publiques de Binance (`binance.vision`).

## Pour les développeurs

- `zones.js` zones L/S · `levels.js` supports, résistances, stagnations, tendance, conseil Spot
- `backtest.js` / `spot-backtest.js` simulations · `binance.js` données · `i18n.js` traductions · `theme.js` thèmes
- `app.js` coquille · `chart-view.js` / `strategy-view.js` / `settings-view.js` onglets · `sw.js` hors ligne · `vendor/` Lightweight Charts 4.2.3 (Apache 2.0)
- Tests : `npm test` (Node 18+). Pour tester en local : `python3 -m http.server` puis `http://localhost:8000`.
