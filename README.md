# Zones — BTC · ETH

App pour iPhone (et ordinateur) qui analyse les cours **en direct** de Bitcoin et d'Ethereum
avec les **prix OKX** (données publiques, BTC-USDT et ETH-USDT), pour acheter en **spot** au bon endroit :
**acheter les creux, revendre quand ça remonte**.

Quatre onglets (en bas) et un bouton **?** :

- **Marché** : graphique live, bandeau, carte **Maintenant** (quoi faire, ordre OKX à copier, votre position) et **zones d'achat**.
- **Strategy** : vos strategies Spot et leur **backtest** (mise de 5 000 €, profit en €).
- **Journal** : calendrier du **P&L jour par jour**, pour les conseils de l'app et pour vos propres trades.
- **Réglages** : langue, thème de l'app, couleur d'accent, couleurs des bougies.
- **?** (en haut à droite) : le **Guide** — lire le graphique, les strategies fournies, comment les zones sont choisies, un lexique.

Interface en **français** ou en **anglais**. En français, les termes de trading restent en anglais.
Aucun compte, aucune clé : il suffit d'Internet. L'app ne passe aucun ordre : vous achetez et vendez vous-même sur OKX.

## Installer sur iPhone

1. Ouvrez l'adresse de l'app dans **Safari** : `https://teucciu.github.io/Trade/`
2. Touchez **Partager** (carré avec une flèche) → **Sur l'écran d'accueil** → **Ajouter**.
3. L'icône **Zones** apparaît : l'app s'ouvre en plein écran, comme une app normale.

Les mises à jour arrivent toutes seules : il suffit de rouvrir l'app avec du réseau.

## Onglet Marché

Pas de stop loss par défaut : l'app ne conseille jamais de revendre à perte.

**Carte Décision** (en haut, juste sous le prix) : ce qu'il faut faire maintenant avec vos paliers, en une phrase
(*Attendre · score 79 %*, *Placer l'achat du palier 1 à …*, *Acheter le palier 1 : prix atteint*, *Vendre le palier 2 à …*, *Tous les paliers sont achetés*).
L'anneau montre le score du moment (touchez-le pour le détail), l'échelle montre P1, P2, P3 et le prix actuel ; l'ordre limite est prêt à copier,
avec le bouton **J'ai acheté / J'ai vendu** et **Analyser au prix actuel**. Dessous, une ligne résume le trade de l'app. Le panneau Paliers complet et
l'analyse spot détaillée sont dans des volets repliés (l'app se souvient s'ils sont ouverts).

| Élément | Rôle |
|---|---|
| **BTC / ETH**, **5m … 1D** | Actif et timeframe (le timeframe suit la strategy active : 15m par défaut). |
| **Strategy ›** · **Alertes** · **Affichage ▾** | Une seule ligne de réglages : la strategy active (touchez pour en changer), les alertes, et le menu **Affichage** (Zones S/R, EMA, Volume, Long terme, Profil). |
| **Bandeau** (au-dessus du graphique) | Le verdict en une ligne : *Zone d'achat*, *Attendre X pour acheter*, *Dans la zone — attendre une bougie de rebond*, *Tendance baissière — ne pas acheter*, *Tenir — objectif X*, *Objectif atteint — vendre*… |
| **Graphique** | Les 3 supports (vert, **S**) et les 3 résistances (rouge, **R**) les plus proches ; **3×** = nombre de touches ; zones de stagnation en gris pointillé ; lignes **Entry**, **Take profit**, **Stop** (si choisi) et **Mon achat**. |
| **Maintenant** | Une seule carte : tendance, support, Entry, Take profit, stop, gain net, **chance de gain**, puis l'**ordre à passer sur OKX** (prix et quantité avec **Copier**). Avec une position : P&L **en €**, valeur, gain à l'objectif, seuil de rentabilité, **Vente limite** à l'objectif, boutons **Modifier** / **J'ai vendu**. |
| **Zones d'achat** | Jusqu'à 3 supports sous le prix, une ligne chacun : zone, distance, **chance de gain**. Touchez une zone pour voir **Rebonds 4/5**, rebond moyen, touches, plan Entry → Take profit, gain net et l'**Achat limite** pour votre budget. |
| **Chance de gain** | Avec un stop : **stop ÷ (gain + stop)** (viser +2 % avec un stop à −3 % → 60 %). Sans stop : chance d'atteindre l'objectif dans les 300 prochaines bougies, d'après la volatilité. Formule vérifiée à 2 points près sur 11 000 cas réels (voir `docs/memoire.md`). |
| **Tendance de fond** | Sous le verdict : prix comparé à celui d'il y a 50 jours, en vert (haussière) ou rouge (baissière). Sur 4 ans, rester hors du marché quand elle est baissière a évité l'essentiel des krachs. |
| **Budget par achat (USDT)** | Donne l'**Achat limite** exact (prix au pas OKX, quantité = budget / prix). |
| **Graphique simple** (par défaut) | Seulement les bougies, vos paliers (P1 en trait épais avec « Achat P1 · score », P2 et P3 en pointillés), vos trades (bleu) et ceux de l'app (vert). Tout le reste s'active dans **Affichage**. |
| **Phase du marché** | Stage 1 à 4 (50 jours et 30 semaines), range 20 jours et **4 confirmations** : amplitude, momentum, Stage, acheteurs. Il en faut 2 sur 4, en plus du score ≥ 80 %, pour lancer un cycle. Menu Affichage → « Stages » pour les voir sur le graphique. |
| **Structure 4h** (menu Affichage, et panneau Phase du marché) | Structure haute / basse 4h de l'indicateur LGS (cassures par le corps des bougies 4h terminées) : ▲ haussière ou ▼ baissière. |
| **Zones S/R** (menu Affichage) | Supports / résistances, zones de stagnation, lignes Entry / Take profit / Stop de l'analyse spot et son bandeau. |
| **EMA · Volume** (menu Affichage) | Moyennes mobiles EMA 10, 20, 50, 200 sur le graphique ; volume en direct sous les bougies. |
| **Long terme** (menu Affichage) | Supports et résistances de **3 ans de bougies 1D**, touchés **au moins 4 fois** : en ambre (**LT · 9×**) sur le graphique, les 3 plus proches de chaque côté ; hors de l'écran, une étiquette en haut / en bas. Une zone d'achat posée dessus est marquée **confirmé long terme**. |
| **Alertes** | Bip + notification quand on passe en **zone d'achat**, ou quand l'**objectif est atteint** si vous avez une position. ⚠️ L'app doit être **ouverte à l'écran** : iOS met les apps web en pause en arrière-plan. |

Testé sur 11 000 arrivées (13 mois, BTC et ETH) : un support ne tient pas plus souvent qu'un niveau tiré au hasard, et après frais l'espérance d'un achat sur support est légèrement négative. Le support sert à placer l'ordre à un prix précis ; le résultat dépend du rapport objectif / stop et des frais. Détails et sources : [`docs/memoire.md`](docs/memoire.md).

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

## Paliers (onglet Marché)

Votre capital (par défaut **5 500 € en 3 paliers**, soit 1 833 € chacun) est coupé en parts :

- Le 1er palier achète à **−2 % sous le plus haut des 24 h**.
- Le 2e palier achète 2 % plus bas, et le 3e encore 2 % plus bas.
- Chaque palier est revendu seul, dès qu'il fait **+2 % net de frais**.
- **Filtre de score ≥ 80 %** (par défaut) : un nouveau cycle ne démarre que si le score du moment atteint 80 %. Testé sans connaître la suite (modèle réappris chaque semestre sur le passé seulement), sur 478 périodes de 6 mois depuis juillet 2024 : **+499 €** en moyenne par période contre −1 € sans filtre, 33 % de périodes perdantes au lieu de 46 %, capital entièrement bloqué 56 % du temps au lieu de 79 % (voir `docs/memoire.md`, §15).
- Option : le **palier le plus haut** peut viser plus (ex. +5 %, « hors cycle ») ; hors échantillon ce n'est pas mieux, d'où +2 % par défaut.

Le panneau donne l'ordre limite OKX de chaque palier (prix et quantité, avec **Copier**). Il affiche aussi les lignes P1, P2 et P3 sur le graphique.

- **J'ai acheté ce palier** : le palier passe en suivi, avec son P&L en €.
- **J'ai vendu** : la vente va dans le Journal et la place se libère.

Les réglages (capital, 2 à 5 paliers, écart, gain, gain du palier le plus haut) sont dans **Réglages des paliers**.

Testé sur 4 ans de BTC et ETH : environ 6 fois plus de reventes qu'avec une seule position. Limite : dans un krach, tous les paliers finissent achetés et attendent la remontée (voir `docs/memoire.md`, §7).

**Moment d'entrée.** Le panneau affiche aussi un score : la chance que **tout le cycle** soit revendu en gain en moins de 7 jours, y compris quand il faut acheter les paliers 2 et 3 plus bas. Il tient compte de quatre choses :
- l'agitation sur 24 h ;
- la hausse sur 200 jours ;
- la volatilité sur 30 jours, car un marché endormi précède souvent un crash ;
- BTC sur 50 jours.

Il donne aussi le **risque de crash**, c'est-à-dire la part des cycles restés bloqués plus de 30 jours.

Testé sans regarder la suite, de juillet 2024 à décembre 2026 :

| Score annoncé | Cycle revendu en 7 jours | Risque de crash |
|---|---|---|
| 80-100 % | 80 % | 8 % |
| 70-80 % | 68 % | 19 % |
| < 70 % | 49 % | 28 % |

Conseil : lancer le 1er palier à 80 % ou plus (c'est le réglage par défaut, voir `docs/memoire.md`, §9 et §15).

**Profil de volume.** Le bouton **Profil** (menu Affichage) range le volume par prix. Il affiche l'histogramme de la veille et les lignes POC, VAH, VAL, ainsi que le POC des 7 jours.

Le panneau Paliers signale ce qu'il y a entre l'achat et la revente :

| Entre l'achat et la revente | +2 % atteint en (médiane) |
|---|---|
| Un POC | 54 h au lieu de 35 h |
| Une zone creuse | 28 h au lieu de 48 h |

Mesuré sur 1 751 cycles (voir `docs/memoire.md`, §10).

## Onglet Strategy

**Paliers** : cinq strategies backtestables, **score ≥ 80 % + 2 confirmations (recommandé)** (voir `docs/memoire.md`, §18), score ≥ 80 %, **score ≥ 80 % + structure 4h (prudent)**, classique tout à +2 %, P1 à +5 % hors cycle. La prudente ne lance un cycle que si la structure 4h est haussière : moins de capital bloqué et moins de périodes perdantes, mais moins de ventes et un gain médian plus bas (voir `docs/memoire.md`, §17). Le backtest note le score
sans connaître la suite (modèle réappris chaque semestre sur le passé). Sous le résultat, **Tester sur toutes les périodes de 6 mois** rejoue la strategy
sur chaque période de 6 mois depuis juillet 2024 (une par semaine) et la compare au classique : moyenne, médiane, périodes gagnantes, pire période, graphique.

Deux strategies sont fournies, choisies parmi **1 728 réglages** testés sur 4 mois réels de BTC et ETH
(13 août → 15 décembre 2026, bougies 5m, 15m et 1h, mise de 5 000 €) :

| Réglage | **Rebond 15m (stop 3 %)** — par défaut | **Rebond 15m — prudent (stop 1 %)** |
|---|---|---|
| Timeframe, historique analysé | 15m, 500 bougies | 15m, 500 bougies |
| Touches minimum, largeur des niveaux | 3, Large | 3, Large |
| Gain net minimum par trade | 2 % (frais déduits) | 2 % |
| En tendance baissière | Acheter quand même | Ne pas acheter |
| Avant d'acheter | Attendre une bougie de rebond | Acheter dans la zone (ordre limite) |
| Stop loss | 3 % | 1 % |
| Part du capital, frais | 100 %, 0,1 % par ordre | 100 %, 0,1 % |

Résultats avec 5 000 € (périodes de 30 jours, la plus récente à droite) :

| Strategy | Actif | 3 mois avant | 2 mois avant | 1 mois avant | 30 derniers jours | 1er → 15 décembre |
|---|---|---|---|---|---|---|
| Rebond 15m (stop 3 %) | BTC | 0 € | −160 € | −199 € | **+602 €** | +646 € |
| | ETH | +445 € | −40 € | −54 € | **+413 €** | +526 € |
| Prudent (stop 1 %) | BTC | +103 € | −60 € | −60 € | **+563 €** | +462 € |
| | ETH | −14 € | +121 € | +61 € | **+266 €** | +394 € |

Sur les 30 derniers jours, le marché a perdu environ 32 %. Les anciennes strategies (1h) perdaient jusqu'à −1 128 €
ou ne faisaient presque aucun trade. ⚠️ 2 à 5 trades par mois : ces chiffres sont fragiles, les gains viennent
surtout des mois agités, et un bon passé ne garantit rien. Les strategies à signaux (creux, RSI, EMA) gagnaient
plus sur un mois choisi mais perdaient sur les autres : elles n'ont pas été retenues.

À la mise à jour, les deux anciennes strategies fournies (si vous ne les aviez pas modifiées) sont remplacées par
les nouvelles, et **Rebond 15m (stop 3 %)** devient l'active. Vos propres strategies sont gardées.

Chaque carte montre **Utiliser** et **Backtest** ; **⋯** ouvre Modifier, Dupliquer, Copier, Supprimer.

Backtest Spot (mise de **5 000 €**, profit affiché en €) : achat limite au support (ou à l'ouverture après une bougie de rebond), revente à l'objectif fixé à l'achat, une position à la fois,
uniquement avec les bougies passées. Résultats : rendement comparé au **Buy & hold**, gain moyen net, max drawdown
(en valeur de marché), **pire baisse pendant une position**, durée moyenne et maximale, temps investi,
et la position encore ouverte à la fin.

Le bouton **Copier** copie la strategy et ses résultats en texte : vous pouvez me l'envoyer pour l'analyser ou l'améliorer.

Le mode **Long/Short** (zones Demand / Supply avec stop loss et take profit) est retiré de l'écran pour l'instant :
il reviendra si vous passez aux **futures**. Son moteur (`zones.js`, `backtest.js`) est conservé et testé.

## Onglet Journal

Un calendrier du mois (‹ › pour changer de mois, jusqu'à 12 mois en arrière ; **Tout / BTC / ETH**) :

- **Conseils de l'app** (carré bleu) : la strategy active rejouée sur le mois avec les bougies OKX, **5 000 € par trade**,
  frais déduits. C'est ce que vous auriez gagné ou perdu en suivant chaque conseil au prix conseillé.
- **Vous** (rond) : vos trades réels. Après une vente sur OKX, touchez **J'ai vendu** dans la carte Maintenant :
  le prix de vente (prérempli au prix actuel) et le montant sont enregistrés, en € au taux USDT → EUR du jour.
  **Mes trades** permet d'ajouter un trade oublié ou d'en supprimer un.

Chaque jour affiche le P&L en € de la journée (un trade compte le jour de sa vente) ; touchez un jour pour voir ses
trades. En haut : le total du mois, le nombre de trades, la part de gagnants et le nombre de jours de trading.

## Réglages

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
