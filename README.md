# Zones — BTC · ETH

App pour iPhone (et ordinateur) qui analyse les cours **en direct** de Bitcoin et d'Ethereum
avec les **prix OKX** (données publiques, BTC-USDT et ETH-USDT), pour acheter en **spot** au bon endroit :
**acheter les creux, revendre quand ça remonte**.

Une seule page d'analyse, quatre onglets (en bas) :

- **Chart** : graphique live, verdict, **zones d'achat** classées, **Ma position**, supports et résistances, alertes.
- **Strategy** : vos strategies Spot et leur **backtest** sur l'historique OKX.
- **Guide** : comment lire l'app, comment les zones sont choisies, et un lexique.
- **Paramètres** : langue, thème de l'app, couleur d'accent, couleurs des bougies.

En bas de chaque page, une petite légende explique ce qui s'y trouve (S, R, 3×, rectangles gris, lignes, rebonds).
Interface en **français** ou en **anglais**. En français, les termes de trading restent en anglais.
Aucun compte, aucune clé : il suffit d'Internet. L'app ne passe aucun ordre : vous achetez et vendez vous-même sur OKX.

## Installer sur iPhone

1. Ouvrez l'adresse de l'app dans **Safari** : `https://teucciu.github.io/Trade/`
2. Touchez **Partager** (carré avec une flèche) → **Sur l'écran d'accueil** → **Ajouter**.
3. L'icône **Zones** apparaît : l'app s'ouvre en plein écran, comme une app normale.

Les mises à jour arrivent toutes seules : il suffit de rouvrir l'app avec du réseau.

## Onglet Chart

Pas de stop loss par défaut : l'app ne conseille jamais de revendre à perte.

| Élément | Rôle |
|---|---|
| **BTC / ETH**, **5m … 1D** | Actif et timeframe (le timeframe suit la strategy active). |
| **Bandeau** (au-dessus du graphique) | Le verdict en une ligne : *Zone d'achat*, *Attendre X pour acheter*, *Tendance baissière — ne pas acheter*, *Tenir — objectif X*, *Objectif atteint — vendre*… |
| **Graphique** | Les 3 supports (vert, **S**) et les 3 résistances (rouge, **R**) les plus proches ; **3×** = nombre de touches ; zones de stagnation en gris pointillé ; lignes **Entry**, **Take profit**, **Stop** (si choisi) et **Mon achat**. |
| **Analyse** | Tendance (Uptrend / Downtrend / Range), support le plus proche, Entry conseillée, Take profit, gain net après frais. |
| **Zones d'achat** | Jusqu'à 3 supports sous le prix, du plus solide au moins solide. Pour chacun : **Rebonds 4/5** (sur 5 descentes dans la zone, 4 sont remontées d'au moins le gain minimum avant de casser la zone), rebond moyen, touches, distance, plan Entry → Take profit et gain net. |
| **Zones d'achat : chance de gain** | Pour chaque zone : sur les fois passées où le prix est descendu dedans, part de celles qui ont atteint l'**objectif** avant de casser la zone (ou le stop), ex. *Chance de gain : 67 % (6 cas)*. Calcul prudent (gains + 1) / (cas + 2) ; moins de 3 cas : « historique insuffisant ». |
| **Budget et ordre à passer** | Indiquez votre **budget par achat (USDT)** : chaque zone donne l'**Achat limite** (prix au pas OKX, quantité = budget / prix) avec des boutons **Copier**. Avec une position : la **Vente limite** à l'objectif avec la quantité détenue. |
| **EMA · Volume** (boutons) | Moyennes mobiles EMA 10, 20, 50, 200 sur le graphique ; volume en direct sous les bougies. |
| **Long terme** (bouton) | Ajoute les supports et résistances trouvés sur **3 ans de bougies 1D**, seulement ceux touchés **au moins 4 fois** : en ambre (**LT · 9×**), les 3 plus proches de chaque côté, sur tous les timeframes. Hors de l'écran, une étiquette en haut / en bas donne le plus proche et sa distance. Une zone d'achat posée sur un de ces niveaux est marquée **confirmé long terme**. |
| **Ma position** | Touchez **J'ai acheté**, indiquez votre prix et, si vous voulez, le **montant investi en USDT**. Les montants s'affichent **en €** (taux USDT → EUR d'OKX, mis à jour chaque minute), avec l'USDT en petit. L'app affiche le P&L en % et en €, la quantité achetée, la valeur actuelle, le gain à l'objectif, le **seuil de rentabilité** (frais compris), la **vente minimum** et l'objectif. **J'ai vendu** efface la position. Une position par actif, enregistrée sur l'appareil. |
| **Alertes** | Bip + notification quand on passe en **zone d'achat**, ou quand l'**objectif est atteint** si vous avez une position. ⚠️ L'app doit être **ouverte à l'écran** : iOS met les apps web en pause en arrière-plan. |

Un bon historique de rebonds augmente les chances, il ne garantit rien : une zone qui a tenu 4 fois peut casser la 5e.

Comment l'analyse est faite :

1. **Pivots** : un plus haut (ou plus bas) qui dépasse les 3 bougies de chaque côté, pris en compte seulement une fois confirmé.
2. Les pivots proches (moins de 0,4 × ATR en largeur *Normale*) forment un **niveau** ; il compte s'il a été **touché au moins 2 fois**.
3. **Support** ou **résistance** selon le côté d'où le prix arrive : un niveau sous le prix (ou atteint par le haut) est un support, au-dessus (ou atteint par le bas) une résistance.
4. **Entry** = haut du support le plus proche ; **Take profit** = bas de la résistance suivante (jamais sous le gain minimum, frais déduits).
5. **Tendance** : EMA 50 / EMA 200 et pente de l'EMA 50. En *Downtrend*, la strategy par défaut conseille de ne pas acheter.
6. **Stagnation** : au moins 12 bougies serrées dans une fourchette de 1,5 × ATR.
7. Si l'écart Entry → Take profit rapporte moins que le gain minimum après frais : pas d'entrée.

La **strategy Spot active** (onglet Strategy, bouton **Utiliser**) règle l'analyse : timeframe, historique analysé,
touches minimum, largeur des niveaux, gain minimum, filtre de tendance, stop loss optionnel.

## Onglet Strategy

| Réglage | Strategy par défaut « Range — acheter les creux » |
|---|---|
| Timeframe, historique analysé | 1h, 300 bougies |
| Touches minimum, largeur des niveaux | 2, Normale |
| Gain net minimum par trade | 1 % (frais déduits) |
| En tendance baissière | Ne pas acheter |
| Avant d'acheter | Acheter dans la zone (ordre limite) ; ou **attendre une bougie de rebond** (descente dans la zone, clôture au-dessus), avec ou sans volume au-dessus de la moyenne |
| Stop loss | 0 = aucun |
| Part du capital par achat, frais | 100 %, 0,1 % par ordre (OKX spot : 0,08 % en ordre limite, 0,1 % au marché) |

Une 2e strategy est fournie : **« Range 1h — prudent (stop 3 %) »** (3 touches minimum, gain minimum 3 %, stop loss 3 %, attend une bougie de rebond).
Sur 12 mois de BTC et ETH en 1h, attendre le rebond a un peu limité les pertes de cette strategy (−1,4 % au lieu de −2,1 % en moyenne,
pire période −6,3 % au lieu de −9,2 %) ; sans stop, ça ne changeait rien ; ajouter le volume donnait le même résultat avec moins de trades.
C'est le réglage le plus solide d'un comparatif sur l'historique réel (BTC et ETH, 12 mois, timeframes 5m à 1D,
deux périodes séparées). Sur cette année de baisse, aucun réglage n'a vraiment gagné d'argent, mais celui-ci a limité
la perte à environ −3 % quand le marché perdait −18 % à −44 %. Sans stop loss, les positions restaient bloquées
jusqu'à 4 ou 5 mois, avec −35 % à −50 %.

Backtest Spot : achat limite au support, revente à l'objectif fixé à l'achat, une position à la fois,
uniquement avec les bougies passées. Résultats : rendement comparé au **Buy & hold**, gain moyen net, max drawdown
(en valeur de marché), **pire baisse pendant une position**, durée moyenne et maximale, temps investi,
et la position encore ouverte à la fin.

Le bouton **Copier** copie la strategy et ses résultats en texte : vous pouvez me l'envoyer pour l'analyser ou l'améliorer.

Le mode **Long/Short** (zones Demand / Supply avec stop loss et take profit) est retiré de l'écran pour l'instant :
il reviendra si vous passez aux **futures**. Son moteur (`zones.js`, `backtest.js`) est conservé et testé.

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
- Les prix viennent de l'API publique OKX (`www.okx.com` pour l'historique, `ws.okx.com` pour le direct).

## Pour les développeurs

- `levels.js` supports, résistances, stagnations, tendance, zones d'achat (historique de rebond), conseil Spot
- `spot-backtest.js` simulation Spot · `okx.js` données OKX (REST + WebSocket)
- `zones.js` ATR et moteur Long/Short · `backtest.js` backtest Long/Short (conservés pour les futures) · `i18n.js` traductions · `theme.js` thèmes
- `app.js` coquille · `chart-view.js` / `strategy-view.js` / `settings-view.js` onglets · `sw.js` hors ligne · `vendor/` Lightweight Charts 4.2.3 (Apache 2.0)
- Tests : `npm test` (Node 18+). Pour tester en local : `python3 -m http.server` puis `http://localhost:8000`.
