# Mémoire de recherche : précision des zones d'achat (décembre 2026)

Ce document résume ce que j'ai appris, testé et appliqué dans l'app. Les résultats bruts sont dans `docs/recherche/`
et les scripts qui les produisent dans `docs/recherche/scripts/`.

## 1. La question

Les supports et résistances donnés par l'app permettent-ils de mieux acheter ? Est-ce que les filtres classiques
(chiffres ronds, volume profile, plusieurs unités de temps, RSI, tendance…) améliorent les chances ? Et la « Chance de
gain » affichée est-elle fiable ?

## 2. Sources lues (vérifiées)

| Source | Ce qu'elle montre |
|---|---|
| Osler 2000, FRBNY *Economic Policy Review*, « Support for Resistance » | Sur le change, les niveaux publiés par des banques arrêtent les tendances un peu plus souvent que le hasard. Des niveaux tirés au hasard « rebondissent » déjà 56 % du temps. Il faut donc toujours comparer à un témoin au hasard. |
| Osler 2003, *Journal of Finance*, « Currency Orders and Exchange Rate Dynamics » | Les ordres take-profit se regroupent sur les chiffres ronds et les stop-loss juste au-delà, ce qui crée des rebonds et des accélérations. |
| Chung & Bellotti 2021, arXiv 2101.07410 | Plus un niveau a rebondi, plus il rebondit ensuite, mais l'effet s'efface avec le temps (actions). |
| Urquhart 2017, *Economics Letters*, « Price clustering in Bitcoin » | Plus de 10 % des prix de Bitcoin finissent en .00 : les chiffres ronds attirent les ordres. |
| Brock, Lakonishok & LeBaron 1992, *Journal of Finance* | Des règles « cassure de range » semblaient rapporter. Les travaux suivants montrent que l'avantage disparaît après frais. |
| Tsinaslanidis 2024 | En crypto, les supports tiennent un peu plus que les résistances. |
| Resta et al. 2020, *Risks* | Les règles techniques intraday sur Bitcoin ne battent pas le buy & hold. |
| Liu, Tsyvinski & Goldstein 2021, *Review of Financial Studies*, « Risks and Returns of Cryptocurrency » | Momentum temporel en crypto, à l'échelle du jour et de la semaine : ce qui a monté continue en moyenne de monter. |
| De Nicola 2021, *Ledger*, « On the Intraday Behavior of Bitcoin » | Autocorrélation négative sur 1 à 4 h : de petits retours en arrière intraday, trop faibles pour payer les frais. |
| Volume profile, murs d'ordres (TradingView, Cointelegraph) | Aucune preuve rigoureuse trouvée. Les murs du carnet d'ordres peuvent être du spoofing (ordres retirés au dernier moment). |

## 3. Méthode

- **Données OKX :** 13 mois de bougies 15m (38 399 par actif), plus 1h, 4h et 4 ans de 1d, pour BTC et ETH, avec volume.
- **Événements :** 11 310 arrivées du prix sur un support trouvé par l'app (réglages de la strategy B : lookback 500,
  tolérance large, 2 touches minimum).
- **Témoin :** pour chaque arrivée, une arrivée sur un niveau tiré au hasard dans la même période.
- **Mesure :** pour chaque seuil (+a % avant −b %), quel événement arrive en premier, avec un horizon de 400 bougies.
- **Validation :** apprentissage avant le 18 juillet 2026, test après. Un filtre doit marcher sur les deux périodes,
  sur BTC et sur ETH.
- **Bug trouvé et corrigé en cours de route :** `JSON.stringify(Infinity)` écrit `null`, et `null < x` compte `null`
  comme 0. Les « jamais atteint » devenaient « atteint tout de suite », ce qui gonflait les gains. Tous les chiffres ci-dessous
  sont recalculés après correction. Le premier fichier de résultats, faux, a été supprimé.

## 4. Résultats

### 4.1 Les supports ne rebondissent pas plus que le hasard

Taux de gain (entraînement / test), extrait de `2026-12-16-an-2.txt` :

| | ±1,5 % | +2 % avant −3 % |
|---|---|---|
| Niveaux au hasard | 51,1 / 51,1 % | 57,0 / 53,3 % |
| Supports de l'app | 50,6 / 47,2 % | 57,0 / 52,2 % |

Aucun critère ne donne un avantage stable sur les deux périodes : nombre de touches, ancienneté, chiffre rond, volume
profile, niveau aussi visible en 1h ou 4h, long terme, RSI, tendance 15m ou 4h, chute avant l'arrivée, volume.

### 4.2 Après frais, acheter un support a une espérance légèrement négative

Espérance nette par trade (frais 0,2 % aller-retour) pour +2 % / −3 %, par trimestre : −0,50, −0,42, −0,18 et −0,70 %.
Les niveaux au hasard font pareil (`2026-12-16-filters-2.txt`). Les combinaisons de filtres (EMA, volume profile,
tendance) ne deviennent pas positives de façon stable.

### 4.3 Un modèle entraîné ne fait pas mieux

Régression logistique sur toutes les caractéristiques, testée hors échantillon :

| Objectif | AUC (0,5 = hasard) |
|---|---|
| +2 / −3 | 0,533 |
| ±1,5 | 0,502 |
| ±3 | 0,528 |

Les 15 % les mieux notés gagnent 59,7 % des fois contre 52,6 % en moyenne. C'est encore sous les ~64 % nécessaires
pour être rentable avec +2 / −3 après frais.

### 4.4 La « Chance de gain » de l'app était fausse, et voici la bonne formule

L'ancienne méthode comptait les rebonds passés dans la zone. Mais une zone existe justement parce que le prix y a rebondi.
L'historique est donc biaisé par construction.

- **Règles de l'app (clôture sous la zone = perdu) :** 84 % annoncé, 20 % réel. Le score de Brier est de 0,162 contre 0,124
  en prédisant toujours la moyenne (`calib-1`).
- **Règles des strategies (stop 3 %) :** quoi qu'elle annonce, de 22 % à 84 %, la réalité reste entre 46 et 52 % (`calib2-1`).

**Ce qui marche (`geo-1`) :** le taux réel de « +a % avant −b % » suit la règle du hasard **b / (a + b)**, à 2 points près,
sur 13 combinaisons, pour les supports comme pour les niveaux au hasard :

| Combinaison | Réel | Règle du hasard |
|---|---|---|
| +1 / −2 | 64,6 % | 66,7 % |
| +2 / −3 | 58,4 % | 60,0 % |
| +2 / −5 | 73,7 % | 71,4 % |
| +2 / −1 | 33,3 % | 33,3 % |

Sans stop, la chance d'atteindre +a % dans T bougies suit la formule de réflexion 2·(1 − Φ(a / (0,85 · ATR % · √T))).
Les écarts sont de 0 à 4 points (`geo2-1`).

**Conséquence :** une chance élevée ne vient que d'un petit objectif face à un grand stop. L'espérance, elle, reste à
peu près nulle avant frais, donc négative après.

### 4.5 Le seul signal qui tient : la tendance de fond (momentum journalier)

Sur 4 ans de bougies 1d (fin 2022 → déc. 2026), avec des frais de 0,1 % par ordre, on reste acheté seulement si le prix
dépasse celui d'il y a L jours (`mom-1`) :

| | Buy & hold | L = 14 j | L = 28 j | L = 50 j |
|---|---|---|---|---|
| BTC | +167 % | +336 % | +293 % | +206 % |
| ETH | +16 % | +82 % | +98 % | +208 % |

Les fenêtres courtes (3 et 7 jours) perdent face au buy & hold. Le gain vient surtout des krachs évités : en 2026, le buy & hold
fait −49 % sur BTC et −54 % sur ETH, alors que L = 50 j fait −1 % sur BTC et 0 % sur ETH. C'est cohérent avec
Liu-Tsyvinski. **Prudence :** la fenêtre a été choisie après avoir vu les résultats. 14, 28 et 50 jours battent tous le buy & hold
sur les deux actifs, mais le classement entre eux varie.

### 4.6 Les strategies de l'app sur 13 mois (5 000 € par mois, `bt8-1`)

| | BTC | ETH |
|---|---|---|
| B « Rebond 15m (stop 3 %) » | −30 € (18 trades) | −386 € (42 trades) |
| C « prudent (stop 1 %) » | +374 € | −344 € |
| Buy & hold | −2 892 € | −2 891 € |

Les bons mois de décembre (+646 € et +536 € pour B) sont exceptionnels. Ajouter le filtre de tendance de fond aux
strategies B et C n'aide pas : il retire justement les gains de décembre. Le filtre reste disponible dans le moteur
(`trendDays`, 0 par défaut).

## 5. Ce qui a été appliqué dans l'app

1. **Chance de gain honnête** (`Levels.chance`) :
   - avec stop : stop ÷ (gain + stop) ;
   - sans stop : la chance d'atteindre l'objectif dans 300 bougies, d'après la volatilité (ATR).

   L'affichage précise la base du calcul : « objectif avant le stop » ou « objectif en N jours max ». Le Guide l'explique.
2. **Tendance de fond** (`Levels.longTrend`) : le prix comparé à celui d'il y a 50 jours s'affiche sous le verdict, en vert ou en rouge.
3. **Moteur de backtest :** option `trendDays`, testée, désactivée par défaut.
4. **Guide :** les textes ne promettent plus qu'un « bon historique augmente les chances ». Ils disent ce qui a été mesuré.

## 6. Ce qu'il faut retenir pour trader

- Un support sert à **placer un ordre à un prix précis**. Il ne prédit pas le rebond.
- Le gain réel dépend du **rapport objectif / stop** et des **frais**, pas de la « solidité » de la zone.
- **Tendance de fond baissière :** les krachs arrivent là. Rester à l'écart ou réduire la mise est ce qui a le plus
  protégé le capital sur 4 ans.
- Aucun outil ne garantit de battre les professionnels. Les études sérieuses trouvent au mieux de petits avantages, qui
  disparaissent souvent après frais.

## Liens

- Osler 2000 : https://www.newyorkfed.org/medialibrary/media/research/epr/00v06n2/0007osle.html
- Osler 2003 : https://www.newyorkfed.org/medialibrary/media/research/staff_reports/sr125.html
- Chung & Bellotti 2021 : https://arxiv.org/abs/2101.07410v1
- Urquhart 2017 : https://eprints.soton.ac.uk/412873/
- Brock, Lakonishok & LeBaron 1992 : https://ideas.repec.org/a/bla/jfinan/v47y1992i5p1731-64.html
- Tsinaslanidis 2024 : https://econpapers.repec.org/RePEc:spr:prbchp:978-3-031-49105-4_62
- Resta et al. 2020 : https://ideas.repec.org/a/gam/jrisks/v8y2020i2p44-d354452.html
- Liu, Tsyvinski & Goldstein 2021 : https://www.nber.org/papers/w24877
- De Nicola 2021 : https://ledger.pitt.edu/ojs/ledger/article/view/213
- Volume profile (TradingView) : https://www.tradingview.com/wiki/Volume_Profile
- Murs d'ordres (Cointelegraph) : https://cointelegraph.com/news/what-are-buy-and-sell-walls-in-crypto-and-how-can-one-identify-them

## 7. Votre style : acheter une zone, revendre au rebond, attendre si ça baisse (sans stop)

Testé sur 4 ans de bougies 1h OKX (début 2023 → 16 déc. 2026), 5 000 € par trade. Les fichiers sont
`2026-12-16-style-sans-stop-4ans.txt` et `2026-12-16-sortie-position-bloquee.txt`.

**Ce qui limite la fréquence, ce n'est pas la précision des zones : c'est la position bloquée.**

- **Zones de l'app, sans stop, objectif +2 %.** Ventes par an :

  | | 2023 | 2024 | 2025 | 2026 |
  |---|---|---|---|---|
  | BTC | 15 | 19 | 6 | 0 |
  | ETH | 9 | 22 | 3 | 0 |

  Sur 2023-2024, cela fait +5 000 € réalisés sur BTC et +4 800 € sur ETH. Puis un achat fait juste avant la baisse de fin 2025
  reste bloqué plus de 14 mois. Il est à −3 000 € (BTC) et −3 500 € (ETH) aujourd'hui, et il n'y a plus aucune vente en 2026.
- **Sur les 13 derniers mois seulement** (15m), le même style fait environ 0,5 vente par mois en moyenne. Exemple : 2 trades sur BTC,
  puis un achat à 96 307 en janvier 2026, toujours ouvert à −54 %.
- **Le filtre de tendance de fond n'évite pas le blocage.** L'achat fautif a été fait quand la tendance était encore haussière.
- **Un stop pour libérer l'argent n'aide pas de façon stable :**
  - stop à 5-10 % avec un petit objectif : franchement perdant ;
  - stop à 15 % avec un objectif +3 % : 4 152 €, contre 5 052 € sans stop. Le blocage le plus long passe de 480 à 57 jours.
- **Découper la mise en paliers multiplie la fréquence.** Exemple : 3 tranches. On achète à −2 % sous le plus haut des
  24 dernières heures, puis à −2 % sous chaque achat précédent, et chaque tranche est revendue à +2 % net. Ventes par an :

  | | 2023 | 2024 | 2025 | Réalisé 2023-2025 |
  |---|---|---|---|---|
  | BTC | 89 | 109 | 40 | +7 900 € |
  | ETH | 63 | 73 | 23 | +5 300 € |

  C'est environ 6 fois plus de ventes qu'avec une seule position. En revanche, dans un krach, les 3 tranches finissent
  aussi bloquées (−3 150 € latents aujourd'hui sur BTC).

**À retenir :**
- La fréquence dépend du régime de marché : 1 à 9 ventes par mois en marché haussier ou en range, presque 0 en marché baissier.
- Les paliers sont le moyen le plus efficace d'augmenter le nombre de reventes.
- Aucune règle testée n'empêche d'être bloqué dans un krach sans accepter de vendre à perte.

**Appliqué (v11) :** le panneau « Paliers » de l'onglet Marché (`ladder.js`, `ladder-view.js`).
- Réglages par défaut : 5 500 € en 3 parts, −2 % entre paliers, revente à +2 % net.
- Chaque palier a son ordre limite OKX et sa ligne sur le graphique.
- Alerte quand le prix atteint un achat ou une revente, si les alertes sont activées.
- Chaque vente est enregistrée dans le Journal.

## 8. Perfectionner les paliers et noter le moment d'entrée (v12)

Données : 4 ans de bougies 1h OKX, BTC et ETH. Les fichiers sont `2026-12-16-paliers-*.txt` et `2026-12-16-moment-entree-*.txt`.

**Réglages des paliers** (choisis sur 2023-24, vérifiés sur 2025-26, 5 500 € par actif) :
- Les écarts de 1 à 5 %, les gains de 1 à 4 %, 2 à 5 paliers et une référence de 12, 24 ou 72 h donnent tous à peu près le même résultat.
- En 2023-24, on gagne de +6 200 à +9 600 €. En 2025-26, on perd de −3 000 à −4 600 €, à cause des paliers restés achetés pendant la baisse.
- Le marché compte beaucoup plus que les réglages. On garde donc 3 paliers, un écart de 2 %, un gain de 2 % et une référence de 24 h.
- Filtrer le 1er palier aide très peu :
  - un filtre « tendance 50 j > 0 » ne change rien ;
  - un score ≥ 75 % rapporte +1 500 € en 2023-24 et +240 € en 2025-26.

  Les pertes de 2025-26 viennent d'un 1er palier acheté quand tout allait bien, juste avant la chute.

**Moment d'entrée** : 3 916 achats de 1er palier (écart/gain de 1,5/1,5, 2/2 et 3/3 %). On mesure s'il a été revendu en moins de 7 jours.
- Le taux moyen est de 73 %, avec une durée médiane de 1,7 jour.
- **Agitation sur 24 h** (amplitude moyenne par heure) : le plus de prises. Elle entre dans le modèle par la formule de réflexion
  2·(1 − Φ(gain / (0,85 · agitation · √168))).
- **Hausse sur 200 jours** : plus le prix est déjà monté, plus la revente est lente (quintiles : 86 % → 66 % en 2023-24, 72 % → 57 % en 2025-26).
- **Sans effet stable** : tendance 7, 14 et 50 jours, chute sur 4 h ou 24 h, volume.
- **Validation** (entraînement 2023-24, test 2025-26) : AUC 0,58-0,60. C'est un signal faible mais réel. Le classement tient, mais
  le niveau était surestimé de 8 points en 2025-26, une période plus difficile.
- **Modèle final** (4 ans) : z = 0,3425 + 0,5505 · logit(réflexion) − 0,276 · hausse 200 j / 100.

  | Annoncé | Revendu en ≤ 7 j | Durée médiane | Bloqué > 30 j |
  |---|---|---|---|
  | < 60 % | 43 % | 7,3 j | 32 % |
  | 60-70 % | 66 % | 2,4 j | 17 % |
  | 70-80 % | 76 % | 1,4 j | 11 % |
  | 80-90 % | 82 % | 0,7 j | 8 % |

**Appliqué :**
- **Score « Moment d'entrée »** dans le panneau Paliers. Il affiche le %, une jauge rouge → orange → jaune → vert et un verdict.
  L'explication détaille quatre points :
  - l'agitation ;
  - la hausse sur 200 jours ;
  - la tendance de fond, avec une alerte quand elle est baissière ;
  - l'écart au plus haut des 30 jours.

  Le bloc rappelle aussi la définition du score et le résultat réel des cas notés pareil.
- **Zone du prochain palier surlignée sur le graphique.** Elle va de son prix d'achat jusqu'à un écart plus bas et prend la couleur du score.

## 9. Score du cycle complet (3 paliers) et risque de crash (v14)

Question posée : le % doit juger tout le cycle, y compris quand il faut acheter les paliers 2 et 3 plus bas pour lisser, et tenir
compte du risque de crash. Fichiers : `2026-12-16-cycle-*.txt` et `scripts/cycle-*.js`.

**Banc d'essai.** Données : 4 ans de bougies 1h OKX pour BTC et ETH.
- On prend 1 751 contacts de la zone du 1er palier (plus haut 24 h − 2 %), au plus un par jour et par actif, de mai 2023 à décembre 2026.
- À chaque contact, les variables sont mesurées avec le passé seulement.
- Le cycle réel est ensuite déroulé avec 3 × 1 833 €, un écart de −2 % et des reventes à +2 % net. Un palier revendu est racheté s'il retombe à son niveau.
- Le cycle est « fini » quand tous les paliers achetés sont revendus. Il est « bloqué » (crash) s'il ne l'est pas après 30 jours.

**Faits de base.**
- Cycle fini en ≤ 1 j : 38 %, ≤ 7 j : 73 %, ≤ 30 j : 88 %.
- **Le lissage marche** :
  - quand seuls les paliers 1 et 2 sont achetés, le cycle se finit toujours, à 92 % en ≤ 7 j et à 100 % en ≤ 30 j ;
  - le risque est concentré dans les cycles qui achètent le 3e palier : 32 % finis en ≤ 7 j, 66 % en ≤ 30 j.
- **Variable de crash utile : la volatilité sur 30 jours** (écart-type des variations quotidiennes). Un marché endormi (< 2,45 %/jour)
  donne 19 % de cycles bloqués sur 4 ans (28 % en 2025-26), contre 8 % sinon.
- BTC sur 50 jours aide un peu. Les autres variables testées n'ajoutent rien hors échantillon, et les mettre toutes fait baisser l'AUC :
  - chute sur 24 h et sur 72 h ;
  - tendance 7 et 50 jours ;
  - écart aux plus hauts 30 et 90 jours ;
  - EMA 200 ;
  - ratio de volatilité.

**Modèle (walk-forward : chaque semestre noté par un modèle entraîné seulement sur le passé, de juillet 2024 à décembre 2026).**

AUC « cycle fini en ≤ 7 j » : ancien 0,602 → avec la volatilité 30 j et BTC 50 j 0,610 (14 j : 0,622 → 0,633 ; 30 j : 0,658 → 0,667).

**Verdict hors échantillon** (1 285 moments, le modèle ne voit jamais la suite) :

| Score annoncé | Fini ≤ 7 j | Fini ≤ 30 j | 3 paliers achetés | Crash (bloqué > 30 j) | Résultat moyen à 30 j |
|---|---|---|---|---|---|
| 80-100 % (594) | 80 % | 92 % | 37 % (dont 79 % finis en ≤ 30 j) | 8 % | +36 € |
| 70-80 % (620) | 68 % | 81 % | 40 % (51 %) | 19 % | −99 € |
| < 70 % (71) | 49 % | 72 % | 46 % (39 %) | 28 % | −206 € |

- Les annonces 80-100 % tiennent chaque année : 83 % en 2024, 83 % en 2025, 74 % en 2026.
- Les crashs restent possibles et arrivent par grappes : ETH en déc. 2024-mars 2025 (−50 à −65 %), ETH en janv.-févr. et avr.-mai 2026, BTC en nov. 2025.

**Stratégie jouée en continu** (juillet 2024 → décembre 2026, 5 500 € par actif, 1er palier seulement si score ≥ seuil, modèles walk-forward) :
- Sans filtre : −1 302 € (réalisé +6 050 €, latent −7 350 €). Acheter et garder : −4 843 €.
- Score ≥ 80 : +843 €. Score ≥ 82 à 87 : +5 400 à +6 500 €, sans position bloquée à la fin.

Le résultat dépend des quelques cycles bloqués évités : il est fragile d'un seuil à l'autre, mais la direction est nette.
Il faut être exigeant sur le moment du 1er palier.

**Modèle final** (4 ans, 1 751 cycles) : z = 0,3114 + 0,2899 · logit(réflexion) − 0,2143 · hausse200/100 + 0,3531 · ln(vol 30 j) + 0,0593 · BTC50/100.

| Tranche | Fini ≤ 7 j | ≤ 30 j | 3 paliers | Crash | Médiane | Moyenne à 30 j |
|---|---|---|---|---|---|---|
| ≥ 80 % | 79 % | 94 % | 40 % | 6 % | 0,9 j | +72 € |
| 75-80 % | 82 % | 93 % | 33 % | 7 % | 1,0 j | +34 € |
| 70-75 % | 73 % | 86 % | 36 % | 14 % | 1,7 j | −40 € |
| < 70 % | 61 % | 80 % | 41 % | 20 % | 2,8 j | −66 € |

**Appliqué :**
- Le % de l'app est maintenant celui du cycle complet.
- Une ligne « Risque de crash » est ajoutée.
- L'explication ajoute la volatilité 30 jours, et BTC sur 50 jours pour ETH.
- Pendant un cycle, le verdict devient « cycle en cours : le palier n lisse votre prix moyen ».
- Conseil : lancer le 1er palier à 75 % ou plus.

## 10. Idées de deux vidéos (profil de volume, CVD), testées sur nos cycles (v15)

Ce que disent les vidéos :
- **Profil de volume** de la veille, de la semaine et du mois : le volume est rangé par prix.
  - Le prix ralentit et tourne dans les « zones pleines » et traverse vite les « zones creuses ».
  - Le POC (prix le plus échangé), la VAH et la VAL (bords des 70 % du volume) sont des niveaux que le prix revient tester.
  - Un gros volume sans mouvement de prix signale une absorption ; un mouvement avec un petit volume, un manque de liquidité.
- **CVD (delta cumulé)** = achats au marché − ventes au marché.
  - Il décrit qui pousse, mais ne prédit pas : la vidéo mesure 49 % de bonne direction la minute suivante.
  - Une absorption ne compte que sur un niveau surveillé.
  - Il faut regarder sur quel marché (comptant ou perpétuel) et avec quelle taille d'ordres.

**Test.** Sur les 1 751 cycles de paliers du §9, avec 4 ans de bougies 15 min Binance comptant, qui donnent le volume acheteur :
- On mesure 21 variables : profil veille, semaine et mois (densité jusqu'à la revente, volume sous P1, écart à la VAL et au POC,
  POC entre l'achat et la revente), delta sur 1 h, 4 h et 24 h, absorption, volume relatif, CVD sur 7 jours.
- Fichiers : `2026-12-16-video-*.txt`, `scripts/video-*.js`.

**Résultats :**
- **Rien n'améliore le score de façon fiable.** En walk-forward, l'AUC passe de 0,610 à 0,606-0,615 selon la variable ajoutée :
  c'est du bruit. Le delta court terme et l'absorption la font même baisser, comme la vidéo l'annonçait.
- **Deux effets réguliers sur la vitesse de revente**, de même sens en 2023-24 et en 2025-26 :

  | Cas | +2 % atteint (médiane) | Cycle fini en ≤ 7 j | Crash |
  |---|---|---|---|
  | POC de la veille ou des 7 jours entre l'achat et la revente | 54 h | 70 % | 15 % |
  | Aucun POC sur la route | 35 h | 77 % | 10 % |
  | Route « creuse » (densité de la veille < 0,3) | 28 h, ≤ 24 h dans 47 % des cas | 78 % | 8 % |
  | Route normale ou pleine | 48 h, ≤ 24 h dans 34 % des cas | 72 % | 14 % |

  Ces effets recoupent des variables déjà dans le score (agitation, position dans le range). C'est pour cela qu'ils n'améliorent pas l'AUC.

**Appliqué :**
- Bouton **Profil** dans Affichage : histogramme de la veille à droite, avec les lignes POC veille, VAH, VAL et POC 7 j.
- Une ligne d'explication « profil de volume » dans le panneau Paliers :
  - **POC sur la route** : revente plus lente ;
  - **zone creuse** : revente plus rapide.
- Le % du score ne change pas. Le CVD n'est pas ajouté, faute d'effet mesuré sur nos achats.

## 11. Nos zones contre des zones au hasard (Monte-Carlo)

Fichiers : `2026-12-16-zones-vs-hasard.txt` et `scripts/zones-vs-hasard.js`.

**Méthode.** Même mécanique partout : 5 500 € par actif, 3 paliers à −2 % l'un sous l'autre, chaque palier revendu à +2 % net,
bougies 1h OKX. Seul l'endroit du 1er palier change. On lance 500 tirages au hasard pour chaque famille et chaque période :
- **niveau au hasard** : de −0,5 à −6 % sous le prix, gardé 24 h ;
- **même distance** : de −1 à −3 % sous le prix, à peu près la distance de nos zones ;
- **moment au hasard** : achat au marché à une heure tirée au sort ;
- **tout au hasard** : niveau au hasard, et écart entre paliers de 1 à 4 %.

On compare au résultat de l'app : réalisé + latent à la fin.

| Période | Actif | Garder | Zones de l'app | Hasard même distance (médiane) | L'app bat |
|---|---|---|---|---|---|
| juil. 2023 → déc. 2024 | BTC | +11 389 € | **+5 083 €** (8,5 ventes/mois) | +3 730 € (6,4/mois) | 100 % des tirages |
| | ETH | +3 989 € | **+3 067 €** (5,9/mois) | +2 732 € (5,2/mois) | 86 % |
| janv. 2025 → déc. 2026 | BTC | −2 892 € | −1 859 € (1,9/mois) | −1 891 € | 59 % |
| | ETH | −3 202 € | −2 193 € (2,0/mois) | −2 353 € | 82 % |
| juil. 2023 → déc. 2026 | BTC | +2 578 € | **+3 641 €** | +2 349 € | 100 % |
| | ETH | −1 503 € | **+887 €** | +656 € | 72 % |

**Bilan :**
- **Nos zones valent mieux que le hasard, mais par la fréquence, pas par la précision.**
  - Acheter à −2 % sous le plus haut des 24 h donne 10 à 35 % de ventes en plus qu'un niveau au hasard à la même distance.
  - La part des cycles finis en 7 jours, elle, n'est pas meilleure : 77-83 % contre 80-86 % au hasard.
- **En marché baissier (2025-26), tout perd, et nos zones ne font pas mieux que le hasard** : aucun tirage n'est positif.
  Le filtre « score ≥ 80 » sauve ETH (−279 € au lieu de −2 193 €) mais pas BTC (−2 178 €).
- **Le vrai problème, c'est le blocage.** Les 3 paliers sont en main :
  - 70 % (BTC) et 85 % (ETH) du temps en 2023-24 ;
  - 89 % et 96 % du temps en 2025-26.

  Les plus longs blocages sont de 143 et 432 jours pour BTC, 191 et 478 jours pour ETH.
- Le résultat dépend donc surtout du marché et des longues périodes bloquées, pas de l'endroit exact des zones. La piste à creuser,
  c'est la gestion du capital bloqué, plus que la précision des zones. Rappel du §7 : un stop à 5-10 % fait perdre, un stop à 15 % avec
  un objectif +3 % tient à peu près.

## 12. Laisser un palier viser plus que +2 % ? (backtest, 742 essais)

Question : avec les 3 paliers, gagne-t-on plus en laissant un palier monter au-delà de +2 % ?
Test : 742 fenêtres de 6 mois (départ tous les 3 jours, juin 2023 → juin 2026, BTC et ETH, OKX 1h), 5 500 € en 3 parts, résultat = réalisé + latent en fin de fenêtre, comparé essai par essai à la base (tous les paliers à +2 %). Détail : `recherche/2026-12-16-paliers-plus-haut.txt`, script `recherche/scripts/paliers-plus-haut.js`.

- Monter l'objectif d'un palier en le laissant bloquer le cycle (P1, P2 ou P3 à +3/4/5/7/10 %) : résultat ≈ base (bat la base dans 32 à 60 % des essais, écarts moyens −49 à +96 €), moins de ventes. Pas fiable.
- Stop suiveur après +2 % (−1/−2/−3 %) : pire (bat la base dans 11 à 43 % des essais).
- Tous les paliers à +3 % ou +4 % : pire (−37 et −60 € en moyenne).
- **Correction (version stricte)** : la 1re version décidait « hors cycle » avec la clôture de la bougie en cours (information du futur). Refait en décidant sur la clôture précédente (`recherche/2026-12-16-paliers-plus-haut-strict.txt`, script `recherche/scripts/paliers-plus-haut-strict.js`) :
  - P1 +5 % hors cycle : bat la base dans 56 % des essais (et non 74 %), +50 € en moyenne et +15 € en médiane par 6 mois (et non +113 €) ; 70 % et +114 € en 2023-24, mais 39 % et −21 € en 2025-26. Toute la période BTC+ETH : 5 607 € contre 5 481 € pour la base.
  - P1 +4 % hors cycle : 56 %, +39 € ; +6 % : 58 %, +67 € ; +7 % : 57 %, +84 € ; +10 % : 51 %, +88 €. Tous perdent ou font jeu égal en 2025-26 (sauf +7 % : +5 €, +10 % : +51 €).
  - P1 à +7 % sans hors cycle (il bloque le cycle) : 60 %, +55 €, positif sur les deux périodes (2025-26 : 58 %, +45 €).
  - Verdict honnête : aucune variante ne bat nettement la base ; l'écart (≈ +50 € pour 6 mois, ≈ 1 % des 5 500 €) est dans le bruit. +2 % partout reste un bon choix ; P1 plus haut est une option, pas une amélioration prouvée.
- Le pire latent ne change pas (≈ −1 800 €) : le risque principal reste le capital bloqué quand le marché baisse longtemps.
- Variante « collante » (une fois libéré, le palier reste hors cycle même si le prix redescend sous +2 %) : moins bonne dans la 1re version. On garde la règle : hors cycle seulement tant que le prix est au-dessus de son +2 %.
- **Appliqué dans l'app (v16)** : réglage « Gain visé par le palier le plus haut », 5 % par défaut (même valeur que le gain des paliers = retour au classique). Le 1er achat d'un cycle est marqué `top` ; s'il est au-dessus de son +2 %, il s'affiche « Hors cycle » et un nouveau 1er achat est proposé sous le plus haut 24 h, dans la limite des parts restantes. Les paliers achetés avant la v16 gardent leur revente à +2 %.

## 13. Version 17 (16 déc. 2026)

- **Double touche sur le graphique** : une fiche décrit l'élément touché (zone du 1er palier avec score, lignes d'achat/vente des paliers, position, POC/VAH/VAL et POC 7 j si le profil de volume est affiché, supports/résistances, zones de stagnation, long terme). Choix du plus proche : une ligne à moins de 6 px gagne, puis la zone la plus fine.
- **Strategy** : section « Paliers » avec 3 strategies backtestables (score ≥ 80 %, classique tout à +2 %, P1 +5 % hors cycle), « Utiliser » applique les réglages des paliers. Les strategies spot (« Rebond 15m », dont celle du Journal) sont gardées.
  - Backtest « score ≥ 80 % » sur la période où le score a été appris : +4 267 € contre −1 302 € pour le classique (juil. 2024 → déc. 2026) ; c'est optimiste, le test honnête (walk-forward) donne +843 €. L'app l'affiche.
- **Journal, 9 décembre** : la strategy active « Rebond 15m (stop 3 %) », rejouée avec 5 000 € par trade, donne +872 € ce jour-là (BTC +531 €, ETH +341 €, achetés le 6 déc.), mais ce sont 2 positions ouvertes en même temps (10 000 €). Mois : +1 117 € sur 4 trades. Simulation, pas des ordres réels.
- **Couleurs** : trades de l'app en vert (couleur « hausse » du thème), trades de l'utilisateur en bleu électrique (#1f8fff, violet si le thème a déjà du bleu pour la hausse). Le thème choisi s'applique partout : zones, lignes, long terme, EMA, dégradé du score, légendes.
- **Notifications** : app ouverte, alerte quand le prix entre dans une très bonne zone (score ≥ 80 %). App fermée / écran verrouillé : Web Push (iOS 16.4+, app installée sur l'écran d'accueil). Les clés sont créées sur le téléphone ; le code d'abonnement va dans le secret GitHub `PUSH_CONFIG` ; une action GitHub vérifie toutes les 10 min (zone ≥ 80 % proche ou touchée, signal d'achat de la strategy « Rebond 15m »), avec délai entre deux alertes (zone 6 h, trade 3 h). Les « activités en direct » (Live Activities) d'iOS sont réservées aux apps natives : impossible pour une web app.

## 14. Version 18 (17 déc. 2026)

- **Paliers, bouton « Analyser au prix actuel »** : le palier 1 se place sur le prix en direct (repositionné dès que le prix bouge de 0,1 %), zone = prix → −2 %, score « si vous achetez le palier 1 maintenant ». Le score dépend du moment (agitation 24 h, hausse 200 j, volatilité 30 j, BTC 50 j), pas de l'endroit exact du palier. Actif seulement sans cycle en cours ; les alertes restent calculées sur le plan normal (plus haut 24 h −2 %). Réglage gardé (prefs.ladder.live).
- **Carte « Trade de l'app » en haut de l'accueil** : position en cours de la strategy Spot active (achat, vente visée, stop, P&L avec 5 000 €), sinon le prochain achat proposé (maintenant, zone à toucher puis rebond, ordre limite) ou la raison de ne pas acheter ; dernier trade vendu ; lignes vertes « App achat » / « App ↗ » sur le graphique. Même calcul que le Journal (apptrade.js : strategy rejouée depuis le début du mois), bougies complétées chaque minute.
- **Journal** : section « Trades de l'app » (en cours d'abord, puis les ventes) avec l'endroit où ils sont proposés et un bouton vers l'accueil ; le mois en cours est recalculé toutes les 5 min.

## 15. Version 19 (21 déc. 2026) : capital bloqué, score walk-forward, accueil simplifié

**Recherche** (détails et tableaux : `docs/recherche/2026-12-21-paliers-capital-bloque.txt`, scripts : `docs/recherche/scripts/blocage/`). Banc d'essai qui reproduit exactement `Ladder.backtest` (vérifié par `check.js`), 742 périodes de 6 mois (une tous les 3 jours, juin 2023 → déc. 2026, BTC et ETH, bougies 1h).

- Rien de structurel ne bat le classique de façon fiable : écarts fixes 1,5 à 4 %, écarts croissants, écarts adaptés à la volatilité (24 h ou 30 j), tailles de parts différentes, 2/4/5 parts, filtres de tendance, gain 1,5 à 3 %. Tout est dans le bruit ou moins bien.
- Les filtres de tendance n'agissent presque jamais : en marché baissier les 3 paliers sont déjà achetés, un filtre sur le démarrage d'un cycle n'a rien à bloquer.
- Sortie « panier » (tout revendre au prix moyen + g %) : ne se déclenche jamais, avec des écarts égaux de 2 % le palier le plus bas se revend toujours avant.
- P1 à +5 % « hors cycle » : moins bien hors échantillon (−25 € par 6 mois), et moins bien combiné au score (+235 € au lieu de +499 €). **Retour à +2 % par défaut.**
- **Concluant : filtre de score ≥ 80 % en walk-forward.** Le modèle est réentraîné chaque semestre uniquement sur les cycles passés (6 modèles, `Ladder.MODEL_WF`, à partir de juillet 2024). Hors échantillon, 478 périodes qui commencent à partir de juillet 2024 :

| Mesure | Classique | Score ≥ 80 % |
|---|---|---|
| Résultat moyen par période de 6 mois | −1 € | **+499 €** (médiane +550 €) |
| Bat le classique | — | 58 % des périodes (70 % en 2025-26) |
| Gain moyen vs classique BTC / ETH | — | +345 € / +655 € |
| Périodes négatives | 46 % | 33 % |
| Pire latent | −2 091 € | −1 620 € |
| Temps avec les 3 paliers achetés | 79 % | 56 % |

  - Seuils voisins stables : ≥ 78 % → +452 €, ≥ 82 % → +385 €. ≥ 75 % → +149 € seulement.
  - Vérifié avec le moteur de l'app (juil. 2024 → déc. 2026, BTC + ETH) : classique −1 302 €, score ≥ 80 % walk-forward +1 154 € (le modèle final, qui connaît la suite, donnait +4 267 € : trop optimiste).

**Appliqué dans l'app (v19)**
- Migration unique (`prefs.ladder.v19`) : gain du palier le plus haut 5 % → 2 % (si l'utilisateur avait le défaut), filtre de score 80 % activé s'il n'avait rien choisi. La strategy « Paliers · score ≥ 80 % (recommandé) » est en premier.
- Backtests de l'onglet Strategy honnêtes : `walkForward: true` (score noté avec le modèle du semestre, sans connaître la suite ; avant juillet 2024 pas de filtre). Le message rappelle le résultat de la même période sans filtre.
- **Test de robustesse** (bouton sous le résultat d'un backtest Paliers) : rejoue la strategy sur toutes les périodes de 6 mois depuis juillet 2024 (une par semaine) et la compare au classique : moyenne, médiane, périodes gagnantes, pire période, « bat le classique », graphique en barres (classique en traits). Exemple BTC au 21 déc. 2026 : 103 périodes, +495 € en moyenne (classique +104 €), 80 % gagnantes, bat le classique 55 %.
- **Accueil simplifié** : carte « Décision » juste sous le prix, une seule action claire (Attendre · score / Placer l'achat du palier n / Acheter / Vendre / Tous achetés), anneau du score (toucher = détail), échelle visuelle P1-P2-P3 avec le prix, ordre limite à copier, bouton « J'ai acheté / J'ai vendu », bouton « Analyser au prix actuel », ligne « Trade de l'app ». Le panneau Paliers complet et l'analyse spot sont dans des volets repliés (ouverture gardée : `prefs.folds`). Logique pure `Decision.action` testée (`tests/decision.test.js`).
- Limites : le score peut se tromper (≈ 1 cycle sur 5 à 80 %+ n'est pas revendu en 7 jours), les krachs bloquent toujours le capital, ce sont des simulations (frais 0,1 %, pas de glissement).

## 16. Version 20 (21 déc. 2026) : structures récurrentes, graphique simple

**Recherche** (`docs/recherche/2026-12-21-structures-recurrentes.txt`, scripts `docs/recherche/scripts/structures/`) : 9 ans de bougies 1h Binance (2017-2026), découverte 2017-2022, validation 2023-2026, BTC et ETH. Mesure : revente +2 % net en 7 jours (comme le score).
- 80 structures testées (heures, jours, début / fin de mois, week-end, bougies d'affilée, marteau, englobante, balayage du plus bas de la veille / 7 j, double creux, creux plus haut, cassures, RSI, EMA, nombres ronds, compression, pics de volume, marché agité / endormi). **Aucune n'est robuste** sur les 4 tests (BTC/ETH × découverte/validation).
- Seules tendances stables : après une chute, en marché agité, la revente +2 % arrive plus souvent ; marché endormi, moins souvent. Le score les contient déjà (agitation 24 h, volatilité 30 j).
- Ajoutées au filtre score ≥ 80 % des paliers (478 périodes de 6 mois depuis juil. 2024) : rien ne bat le score seul de façon fiable (P1 à −1 % : +79 € mais médiane −73 €, BTC moins bien ; marché agité : +55 € mais ne bat le score que 21 % du temps).
- « Jumeaux » (50 formes de prix les plus proches dans le passé) : AUC 0,53, quasiment le hasard.
- Conclusion : l'app ne change pas de règle.

**Graphique simple (v20)** : migration unique (`prefs.chartV20`) qui masque zones S/R, EMA, volume, profil et long terme ; nouveau bouton **Zones S/R** (`prefs.levels`) dans Affichage pour les supports / résistances, stagnations, lignes Entry / Take profit / Stop et le bandeau de l'analyse spot. Le palier à acheter n'est plus une grande bande P1 → P2 (2 % de haut) mais un trait épais au prix de l'ordre limite, couleur du score, avec l'étiquette « Achat P1 · 79 % ». La double touche suit ce qui est affiché.

## 17. Version 21 (21 déc. 2026) : indicateur « LGS Structure Premium V4 »

Indicateur TradingView donné par l'utilisateur (Pine v6, non recopié dans le dépôt). Seule la partie « Market Structure » apporte une règle à tester : Structure High / Low en escalier, cassure par le corps des bougies (continuation ou retournement). Portée à l'identique dans `structure.js` (tests : `tests/structure.test.js`). Résultats : `docs/recherche/2026-12-21-structure-lgs.txt`.
- Signaux seuls (retournements, cassures, état haussier / baissier, achat sur la Structure Low, retest de l'ancien sommet), en 1h, 4h et 1D, 9 ans BTC / ETH : **rien de robuste** pour la revente +2 % en 7 jours.
- Effet stable sur le **risque** : quand la structure 4h est haussière, un cycle commencé au P1 reste moins souvent bloqué plus de 30 jours (≈ −3 points sur les 4 tests BTC/ETH × 2017-22/2023-26) et la baisse avant revente est moins profonde.
- Paliers + score ≥ 80 % + structure 4h haussière (478 périodes de 6 mois depuis juillet 2024) : moyenne +565 € (+66 €) mais médiane +257 € (−147 €) ; périodes perdantes 14 % au lieu de 33 % ; pire latent −1 110 € au lieu de −1 620 € ; 3 paliers achetés 34 % du temps au lieu de 56 % ; moins de ventes ; moins bien en 2024 (haussier) et sur BTC. → **option prudente, pas le défaut**.
- App : strategy « Paliers · score ≥ 80 % + structure 4h (prudent) » (liste v2, `prefs.ladder.struct4h`), backtest et robustesse avec 30 jours de chauffe ; pastille « Structure 4h ▲/▼ » sur la carte Décision (bougies 4h OKX terminées, toutes les 10 min) ; avec l'option : « Attendre · structure 4h baissière » et alerte de zone seulement en structure haussière ; menu Affichage → « Structure 4h » (lignes en escalier, sans changer l'échelle du graphique).
- Correction : le score affiché n'est jamais arrondi jusqu'au seuil quand il ne l'atteint pas (79,6 % → « 79 % », `Ladder.scoreShown`) ; message « aucun cycle lancé » propre aux paliers.

## 18. Version 22 (21 déc. 2026) : phase du marché et 4 confirmations

**Recherche** (`docs/recherche/2026-12-21-stages-confirmations.txt`, scripts `docs/recherche/scripts/stages/` et `phase/`) : 9 ans de bougies 1h Binance BTC / ETH, puis vérification avec le moteur de l'app sur prix OKX.
- **Sans effet ou négatif** : manipulation (range asiatique balayé puis repris, spring de Wyckoff, balayage des plus bas 24 h / 7 j / 20 j), attente d'une bougie de confirmation, order blocks et FVG comme points d'entrée, Stage 1 seul, écarts ou gains adaptés au stage. Ajouter ces mesures au score (logistique ou LightGBM) n'améliore pas l'AUC (0,62).
- **Robuste** : éviter un range 20 jours serré (p = 0,00 contre des décalages au hasard). Favorables mais plus faibles seuls : RSI jour > 50, Stage 1 ou 2 sur la moyenne 50 jours, clôtures hautes pondérées par le volume sur 7 jours.
- **Règle retenue : score ≥ 80 % et au moins 2 confirmations sur 4** (amplitude, momentum, Stage, acheteurs) pour lancer un cycle. 17 variantes voisines toutes positives.

| Prix OKX, moteur de l'app, 208 périodes de 6 mois depuis juil. 2024 | Score ≥ 80 % | + 2 confirmations |
|---|---|---|
| Moyenne / médiane | +549 / +550 € | **+786 / +623 €** |
| Périodes perdantes | 30 % | **14 %** (BTC 2 %, ETH 26 %) |
| Pire période | −2 461 € | −1 753 € |
| 3 paliers achetés | 54 % du temps | 42 % |
| Ventes par période | 35 | 34 |

- 2020-2026 (Binance, score réentraîné en walk-forward) : +1 046 € au lieu de +882 €, perdantes 20 % au lieu de 26 %.
- **Limites** : environ 150 variantes essayées sur les mêmes données, le gain réel sera sans doute plus faible ; légèrement négatif en 2023-24 dans le test long (−89 €). Longues attentes : 118 j sur BTC, 234 j sur ETH ; aucun cycle BTC sur les 6 derniers mois (le score seul y perd 327 €) ; ETH +130 € sur 6 mois contre +404 € avec le score seul. Baisser le score à 75 % ou 70 % pour avoir plus de cycles est nettement moins bon.

**App**
- `phase.js` (logique pure, tests `tests/phase.test.js`, sans information future) ; `phase-view.js` : panneau « Phase du marché » (cycle Stage 1-4 avec repères 50 jours et 30 semaines, structure 4h, range 20 jours, 4 confirmations expliquées, dernier balayage à titre d'information).
- Réglage `prefs.ladder.confMin` (0, 2 ou 3) ; migration unique : 2 si le score était à 80 % sans structure 4h, sinon 0. Strategy « Paliers · score ≥ 80 % + 2 confirmations (recommandé) » en tête (liste v3).
- Carte Décision : 4 tuiles ✓/✗, état « Attendre · n/4 confirmations », prix sous chaque palier ; la pastille structure 4h n'y reste qu'avec l'option prudente. Variation 24 h à côté du prix. Barre d'outils sur une ligne (icônes alertes et affichage).
- Graphique : Affichage → « Stages » (bande colorée, haut et bas 20 jours, dernier balayage), masqué par défaut.
- Alertes (app ouverte et GitHub Actions) : même filtre de 2 confirmations ; le code d'activation contient `conf` (absent des anciens codes : 2).

## 19. Version 23 (22 déc. 2026) : une seule stratégie, la chance de rebond, app refaite

**Demande** : tout expliquer, une seule stratégie (la plus rentable), un localisateur de zones de rebond, un bouton d'analyse, retirer le superflu, un beau design. Prompt : `prompt-v23.md`.

- **Moteur** `rebound.js` : P(+2 % net en 72 h si le prix est touché dans les 24 h), 8 variables, modèles semestriels (dernier : toutes les données). Zone = prix le plus haut à ≥ 80 %.
- **Stratégie** : 3 paliers à 2 %, chacun vendu à +2 % net, **ou au marché au bout de 7 jours** (`Ladder.DEFAULTS.maxDays`). Chiffres : `recherche/2026-12-22-chance-de-rebond.txt`.
- La limite de 7 jours ne vaut que **avec** la zone. Sans elle, elle dégrade les résultats. Elle remplace la règle « jamais de vente à perte » des versions 1 à 22.
- Paliers repris d'avant la v23 (`old: true`) ou achats hors stratégie (`free: true`) : pas de limite de 7 jours.
- **Stage 1 à 4, structure, S/R, profil, EMA, chasse aux stops** : aucun gain mesuré sur les rebonds rapides. Le Stage et la manipulation restent affichés dans l'analyse, comme contexte, et ne changent pas la note.
- **Retiré** : zones.js, levels.js, spot-backtest.js, backtest.js, structure.js, volprofile.js, chartinfo.js, apptrade.js et leurs vues. Les anciens scripts de `recherche/scripts` en dépendent : les lancer au commit `13442b1`.
- **Design** : fond « abysse », une seule couleur vive (`--accent`) pour la zone et le bouton principal, police Archivo hébergée ici, profil de rebond dessiné à droite des bougies.
- **Reprise des réglages** : `migrate.js` (journal, taux, paliers, positions, couleurs de bougies) ; copie de l'ancien contenu dans `zones-prefs-v22`.
- **Notifications** : `alerts.js`, types `zone` (apparue, ou déplacée de plus de 2 %, au plus toutes les 8 h) et `hit` (atteinte, au plus toutes les 6 h). Même code d'abonnement qu'avant.
- **Piège** : dans `feed.js`, `load` et `sim` s'appellent par événements ; sans le `await null` au début, boucle infinie de requêtes OKX (`tests/feed.test.js`).

## 20. Version 24 (22 déc. 2026) : zones plus proches, analyse sous le graphique

**Demande** : zone de 40 000 beaucoup trop basse (rebond réel à 42 500 le 16/12), pas de fenêtre pour l'analyse, dessiner les 6 dernières heures avec leur chance, backtester au maximum, chercher des modèles sur internet.

- **Moteur** : `model.js` (généré) + `rebound.js`. Moyenne de 3 modèles, 56 variables, P(+2 % net en 72 h si touché dans les 6 h), **seuil 77 %**. Chiffres : `recherche/2026-12-22-zones-proches.txt`.
- **Résultat** : +1 335 € par période de 6 mois (v23 : +1 170 €), 8 % de périodes perdantes (13 %), zone BTC médiane à −6,8 % (−12 %).
- **ETH a besoin des bougies BTC** : `Rebound.now(h1, daily, price, btc)`, `levels(h1, daily, btc)` ; `feed.js` charge BTC d'abord.
- **Ne pas viser +0,5 % ou +1 %** : réussi plus souvent, mais perdant en moyenne. Les figures connues (RSI, Bollinger, double creux, balayage…) n'ont pas d'avantage.
- **Réentraîner** : `t12.py` écrit `v24.json` ; en tirer `model.js` (modèles depuis 2024) et `scripts/rebond/modeles-v24.js` (tous) avec `mkmodel.js`, puis `verif-v24.js` (écart Python / JS nul) et `preuve.js`.
- **Analyse** : `<section id="analysis">` sous le graphique ; `ChartView.box(true)` encadre les `Rebound.BOX` dernières heures et zoome sur la journée (4 h et 1 jour repassent en 1 h). Points de chance par thème : `Rebound.effect` (remplace un groupe de variables par sa valeur médiane).

## 21. Version 25 (22 déc. 2026) : suivi en direct

**Demande** : analyser en direct, prédire si ça monte ou descend et jusqu'où, voir le pourcentage évoluer sur sa position, tester flux d'ordres, volume, Fibonacci, Wyckoff, méthodes de traders et de mathématiciens, tout garder dans une app simple.

- **Moteur** : `direct.js` (coefficients écrits par `scripts/direct/mkdirect.js`). `state(h1, prix, eth)`, `reach` (toucher un prix en T h), `first` (lequel d'abord), `far` (prix à x % de chance), `track` (palier : chance de vendre avant l'échéance, risque de repasser par l'achat), `flow` (échanges récents). Chiffres : `recherche/2026-12-22-suivi-en-direct.txt`.
- **Où** : Marché, sous le verdict et sur chaque palier (`#steps .live`), étiquette « Vente, x % » du graphique, barres vertes au-dessus du prix (chance d'y monter en 24 h) ; Analyse, bloc `#an-live`.
- **La direction ne se prévoit pas** (AUC ≈ 0,50) : ne jamais afficher « monte / descend d'abord » comme un signal. `first` n'utilise que l'agitation, exprès.
- **Flux d'ordres** : `Market.subscribeTrades` (OKX, seulement pendant l'analyse), affiché pour information ; il ne change aucune chance.
- **Zone et stratégie inchangées** : aucune famille de variables, aucun stop suiveur, aucune vente anticipée n'a fait mieux.
- **Piège de mesure** : comparer un achat à la moyenne de son mois fait fuiter le futur.

## 22. Version 26 (22 déc. 2026) : tout d'un coup ou 3 paliers, un seul capital

**Demande** : acheter avec tout le capital dans la zone et laisser monter à +3 … +10 % ; le test BTC affichait trop peu.

- **Résultat** : pas de gain en plus démontré, deux fois plus de périodes perdantes. Zone et paliers inchangés. Chiffres : `recherche/2026-12-22-tout-d-un-coup.txt`.
- **`Rebound.account(markets, c, from)`** : plusieurs cryptos, un seul capital, 3 paliers au total. Le test de l'onglet Stratégie l'utilise ; `proof.js` et le Journal comptent encore un capital par crypto.

## 23. Version 27 (22 déc. 2026) : jamais à perte, acheter ou attendre

**Demande** : ne jamais vendre à perte ; savoir s'il faut acheter ou attendre, avec un pourcentage ; peur de louper la hausse.

- **Règle** : `Rebound.MIN` = 80 (77 avant), plus de limite de 7 jours (`Ladder.deadline` supprimé). Avec 77 % et sans vente à perte, 54 % des périodes perdaient depuis 2024 ; plateau de 79 à 87 %.
- **`#choice`** (home-view.js, sous le verdict, sans palier détenu) : chance d'acheter maintenant et d'attendre la zone, `Rebound.stuck` (risque de plus de 30 jours), `Direct.first` (zone d'abord ou +2 % d'abord). Titre « Achat possible » à partir de 70 %.
- **Corrigé** : `Direct.first` faussé par l'arrondi des coefficients depuis la v25. Toujours recontrôler les chances avec les coefficients écrits dans l'app, pas ceux du script.
- **Preuve** : `preuve.js` compare avec l'ancienne règle (77 %, vente à 7 jours : +1 335 €, 8 % perdantes, contre +1 170 €, 12 %). Chiffres : `recherche/2026-12-22-acheter-ou-attendre.txt`.

## 24. Version 28 (22 déc. 2026) : chaque palier dans une zone

**Demande** : continuer à améliorer la précision des zones d'achat.

- **Règle** : 1er palier dans la zone à 80 % (`Rebound.MIN`), paliers 2 et 3 dans une zone à 75 % (`Rebound.NEXT`), au moins 2 % sous le palier le plus bas (`Ladder.nextBuy`). Sans zone : aucun ordre, `plan` renvoie `wait`. Avant : posés 2 % plus bas quoi qu'il arrive (option `fixed` de `Rebound.backtest`, pour comparer).
- **Où** : `Rebound.now().next` (écran Marché dès qu'un palier est détenu), `levels().next` (backtests, Journal, test OKX).
- **Effet, un compte pour BTC et ETH** : gain total presque égal depuis 2020 (−1 %, moteur de l'app), +19 % depuis 2024, périodes de 6 mois perdantes depuis 2024 : 7 % contre 19 %. Moins bon quand le marché rebondit vite : 6 derniers mois +129 € contre +639 € (test OKX de l'app), 2 ans et demi +6 435 € contre +7 166 €.
- **Modèle inchangé** : 16 autres cryptos (705 000 exemples) et données des futures (financement, positions ouvertes, prime, long / short, flux) n'améliorent ni l'AUC ni la calibration. Ne pas les retenter sans idée nouvelle.
- **À savoir** : le 1er palier fait +2 % net en 3 jours 79 fois sur 100 depuis 2020, 74 depuis 2024 (82 achats seulement, donc ± 10 points).
- **Preuve** : `preuve.js` ; chiffres : `recherche/2026-12-22-paliers-dans-la-zone.txt`, scripts `recherche/scripts/paliers/`.

## 25. Version 29 (22 déc. 2026) : agitation prévue, week-end, forêt d'arbres

**Demande** : continuer à améliorer la précision, tester et inventer des idées.

- **Modèle** : moyenne de 3 (régression à 11 variables `a`, 250 petits arbres `g`, forêt de 30 arbres `e`), 61 variables. Nouvelles : `s72` (heure de la semaine), `fv` (agitation prévue des 72 h), `fr` (`fv` moins l'agitation des 24 h), `zt` et `dz` (objectif et baisse en mouvements ordinaires, calculées dans `at`). Réglages de l'agitation figés avec chaque modèle (`m.h[0]` BTC, `m.h[1]` ETH). Dernier modèle appris jusqu'au 18 décembre 2026.
- **Effet** : pourcentages plus justes ; 1er palier à +2 % net en 3 jours 84 fois sur 100 depuis 2020 (79 avant), 80 depuis 2024 (70). **Gain en euros égal, pas meilleur** ; sur les seuils voisins, un peu moins. `MIN` 80 et `NEXT` 75 inchangés.
- **Où** : analyse, point « Agitation » (`f.soon`, phrases `an.soon1` / `an.soon3`) ; mots `w.agit`, `w.chance`, `w.zone`. `Rebound.stuck` remesuré.
- **Réentraîner** : `scripts/saison/w16.py` écrit `v29.json` et `parite29.json` ; puis `mkmodel.js`, `verif-v29.js` (écart max 0,23 point, dû aux arrondis), `w17.py` (exemples des tests), `preuve.js`. `model.js` pèse 890 Ko (330 compressé).
- **Ne pas retenter sans idée nouvelle** : cible à 7, 14 ou 30 jours, prévoir les achats bloqués, Fed, ambiance des autres cryptos, 5 min, délais ou écarts entre paliers. Chiffres : `recherche/2026-12-22-week-end-et-agitation.txt`.

## 26. Version 30 (22 déc. 2026) : chance de chaque achat dans le Journal

**Demande** : enregistrer la chance de chaque achat et la comparer au résultat.

- **Enregistré** : `chance` sur le palier au clic « J'ai acheté » (`home-view.js`), recopiée dans le trade à la vente. `hit` : heures pour faire +2 % net, 0 si raté après 3 jours, absent tant qu'on ne sait pas. `calc` : chance recalculée après coup. `fx` : prix en € pour 1 USDT à l'heure d'achat.
- **Achats importés ou anciens** : `score()` (`journal-view.js`) les complète avec `Feed.past` (depuis juillet 2026). Ajout à la main : pas d'heure d'achat, donc pas de chance.
- **Bilan honnête** : `Journal.compare` compte aussi les paliers encore détenus, et seulement les achats de plus de 3 jours (les réussites arrivent plus vite que les échecs). L'heure de l'achat est ignorée dans `Journal.outcome`.

**Précision, dernier tour (22 déc. 2026)** : réseaux de neurones, sens imposé, recalage récent, réapprentissage mensuel, or, euro, stablecoins, chance lissée, autre crypto : rien ne passe dans les deux périodes. Modèle inchangé. Chiffres : `recherche/2026-12-22-limite-du-modele.txt`.

## 27. Version 31 (22 déc. 2026) : widget iPhone « Ma position »

- **Widget** : fait avec le modèle « iPhone widget » de Claude (application Claude, iOS 26.4 ou plus), dans un artefact privé, hors du dépôt. Prix OKX, gain en €, vente à +2 % net, chance sous 1, 3 et 7 jours (coefficients `up` de `direct.js`, recopiés : les changer aussi là-bas). 300 bougies 1 h + 4 h au lieu de 721 bougies 1 h : écart moyen 0,26 point, 1 au plus.
- **Lien avec l'app** : un widget ne peut pas lire les données du téléphone de l'app. « Copier pour le widget » (accueil, sous les paliers) copie `Ladder.widget()` ; collé dans Claude, ce texte remplace le `data.json` du widget. Sans cela, ses boutons « Acheté » (prix du moment, 5000 €) et « Vendu » suffisent.
- **Limite d'iOS** : le widget demande un nouveau prix toutes les 5 minutes, iOS n'accorde souvent que 15 à 60 minutes. Le bouton ↻ le fait tout de suite.
- **Vie privée** : ne jamais mettre la position dans ce dépôt public.

## 28. Version 32 (22 déc. 2026) : la bougie en cours compte

- **Défaut corrigé** : la note datait du début de l'heure ; au-dessus de l'ouverture, la chance restait bloquée jusqu'à l'heure suivante.
- **Maintenant** : `Rebound.live()` compte la bougie en cours comme terminée. `Feed` relit la bougie toutes les 20 s et à chaque appui sur « Analyser » ; la note est refaite si le prix a bougé de 0,25 % ou au bout de 5 min (sinon la zone sautillerait). `d.start` garde la note du début de l'heure.
- **Affiché** : mouvement et volume de la bougie en cours, chance avant et après, et après +1 % dans l'heure la fréquence d'un retour de 1 % (3 fois sur 4 en 24 h).
- **Inchangé** : la strategy rejouée, le Journal et les notifications (app fermée) restent sur les heures terminées. Chiffres : `recherche/2026-12-22-bougie-en-cours.txt`.

## 29. Version 33 (22 déc. 2026) : importer une vente ferme l'achat suivi

- **Avant** : coller un trade vendu dans le Journal laissait l'achat ouvert à l'accueil.
- **Maintenant** : `Journal.closedBy()` retrouve l'achat (même crypto, même jour, prix à 0,3 % près), le retire de l'accueil et garde sa chance notée à l'achat.
- **Limite** : les alertes GitHub (app fermée) passent toutes les 3 à 7 h en réalité, pas toutes les 10 min, et `PUSH_CONFIG` n'est pas rempli. L'utilisateur met ses alertes dans OKX.

## 30. Version 34 (22 déc. 2026) : compte à rebours de la bougie

- Sous l'étiquette du prix, à droite du graphique : temps avant la fin de la bougie affichée (`Market.countdown`, bougies calées sur l'heure UTC), de la couleur de la bougie.

## 31. Fibonacci testé seul (22 déc. 2026) : rien à en tirer

- 5 tracés (impulsion de 3 et 6 %, plus bas et plus haut de 3, 7, 30 jours), 5 niveaux, comparés aux niveaux voisins : +2 % net en 72 h, 66,9 contre 66,6 % (2020-23) et 57,7 contre 58,1 % (2024-26). Pas ajouté. Chiffres : `recherche/2026-12-22-fibonacci.txt`.
- L'affichage du pourcentage reste tel quel : l'idée d'un mot ou d'une note à côté n'a pas été retenue.

## 32. Version 35 (23 déc. 2026) : la chance de baisse à côté de la chance de rebond

- **Demande** : « pourquoi il y a la chance de monter mais pas de descendre ? ». Accueil : sous « Acheter maintenant », la chance que le prix baisse de 2 % dans les mêmes 3 jours (`Direct.reach`), avec « les deux peuvent arriver ». Graphique : toucher un prix plus bas donne la chance d'y descendre en 24 h, puis la chance de rebond.

## 33. Version 36 (23 déc. 2026) : chance corrigée pour les prix loin sous le marché

- Au-delà de 3 % sous le prix, la chance annoncée était trop basse (à 6 % : 83 → 88 réel en 2020-23, 78 → 85 en 2024-26). `Rebound.deep` la corrige (0,12 par % au-delà de 3 %). Effet : la zone à 80 % est un peu plus haute quand elle est loin, et existe beaucoup plus souvent. Gain d'argent non démontré.
- Essayé sans gain : accord des 3 modèles, confirmation après le toucher, zone fraîche ou déjà touchée, fériés, heure, chiffre rond, recalage général. Détail : `docs/recherche/2026-12-23-zones-profondes.txt`.
- Les lignes 2020-23 des recherches du 22 décembre (bougie en cours, Fibonacci) n'étaient pas un vrai test : note ajoutée.

## 34. Version 37 (23 déc. 2026) : rappel « Le prix monte sans vous ? »

- **Demande** : un rappel court quand le prix part sans l'utilisateur, avec un petit graphique (3-4 mois, puis « sur 12 mois »). `patience-view.js` : accueil, si on attend la zone, sans palier détenu, et +2 % ou plus en 24 h ; « Compris » le masque 3 jours (`prefs.patience`). Même graphique dans Stratégie.
- Données : `patience.js`, écrit par `docs/recherche/scripts/profondeur/attente.js`. Moyenne de seuils voisins, car 80 seul est un pic. Sur 4 mois, 75 % fait mieux 6 fois sur 10 : c'est dit dans l'app.

## 35. Version 38 (23 déc. 2026) : dessiner sur le graphique

- **Demande** : Fibonacci, flèches et dessins « comme TradingView ». Bouton crayon à côté des durées : Fibonacci, ligne, flèche, ligne horizontale, rectangle, trait libre, texte ; 5 couleurs du thème, annuler, supprimer, tout effacer. Glisser, ou appuyer deux fois. Aimant sur le haut et le bas des bougies (12 px).
- `drawings.js` (calculs, testé), `draw-view.js` (gestes et affichage), `ChartView.map()` / `at()`. Points en heure et en prix : le dessin suit quand la durée change. Enregistré à part (`zones-drawings`), par crypto, 100 au plus, sur l'appareil seulement.
- Outils fermés, les dessins ne se touchent pas : toucher un prix donne toujours sa chance. Les gestes sont pris sur `.chart-wrap` en capture, avant le graphique.
- Rappel : le retracement de Fibonacci n'a montré aucun avantage (§31). C'est un outil de lecture, l'app ne s'en sert pas.

## 36. Version 39 (23 déc. 2026) : tout le capital en un achat

- L'utilisateur met souvent tout en un seul achat. L'app le comptait pour 1 palier sur 3 (ou « hors stratégie » s'il était importé) et proposait encore d'acheter. Chaque achat note maintenant ses parts (`Ladder.partsOf`) ; à 3, l'accueil affiche seulement « Prochaine vente à … ».
- Une position ouverte importée compte comme un achat fait dans l'app, et peut l'être en même temps que la vente de la précédente. OKX BTC/USDC peut s'écarter un moment de BTC/USDT (23 déc. 3 h 35 : 46 477 contre 46 700 au plus bas) : l'app suit USDT, l'utilisateur trade en USDC.

## 37. Version 40 (23 déc. 2026) : prix BTC/USDC et ETH/USDC

- L'utilisateur trade uniquement en USDC. L'app suivait USDT : écart médian −0,09 % (−0,19 % à 0,01 %, soit ≈ 40 $ sur BTC), mais jusqu'à −0,48 % dans une mèche. Le 23 déc. à 3 h 35, son ordre USDC est passé alors que BTC/USDT n'était pas descendu jusque-là.
- Affichage, ordres, ventes, positions, taux € et alertes : USDC. Calcul des chances : toujours sur les bougies USDT, puis prix ramenés en USDC (`pair.js`, médiane des 3 dernières bougies).
- Pourquoi ne pas calculer sur USDC : marché ouvert le 21 août 2025, peu échangé au début (amplitude 1h ≈ 0,7 fois celle d'USDT), chances sous-estimées de 6 à 8 points jusqu'en février 2026, encore 1 à 3 points jusqu'en juillet ; depuis août 2026, moins de 1 point en moyenne.
- Journal « l'app » : zones USDT ramenées en USDC heure par heure, achats et ventes sur les vraies bougies USDC. Test longue durée de l'onglet Stratégie et preuve depuis 2020 : toujours USDT (USDC n'a pas l'historique).
- Scripts : `docs/recherche/scripts/usdc/` (`bougies.js BTC-USDC`, etc., puis `ecart.js BTC`).

## 38. Version 41 (23 déc. 2026) : mode ALL IN et position saisie à la main

- **Interrupteur « ALL IN »** en haut de l'accueil (`prefs.allIn`, gardé par `migrate.js`) : un seul achat avec tout le capital (`Ladder.buyEur`), puis plus rien tant qu'il n'est pas vendu, y compris sur l'autre crypto (`state().away`). Le Journal « l'app » et le test de l'onglet Stratégie restent en 3 paliers.
- **« + Ma position »** : prix, montant (USDC ou €), date et heure ; la vente à poser s'affiche dès que le prix est tapé. Une position déjà enregistrée est refusée (prix à 0,2 % près, montant à 2 % près). « J'ai acheté » utilise le même formulaire, prérempli.

## 39. Version 42 (23 déc. 2026) : la position montrée des deux côtés

- **Demande** : « très petite chance de repasser par mon prix d'achat, mais on y est repassé ». L'app annonçait 35 à 41 % ; c'est arrivé.
- **Contrôle** : 189 000 cas, 35 % annoncés, 35,5 % arrivés, et juste à 1 point près à toutes les distances. Rien ne prévoit mieux (logistique, arbres, 18 mesures). Ne pas retenter sans idée neuve. Chiffres : `recherche/2026-12-23-retour-au-prix-d-achat.txt`.
- **Le vrai défaut était l'affichage** : le haut de l'accueil donnait seulement la hausse possible (« une chance sur deux de toucher… »), le risque de retour était en bas. `renderHold` (home-view.js) montre maintenant ensemble : vente sous 7 jours, retour par l'achat, et le prix à une chance sur deux en haut **et** en bas.

## 40. Version 43 (24 déc. 2026) : élargir la zone dans le temps

- **Demande** : la zone des 6 dernières heures (`Rebound.BOX`) serait-elle plus précise sur une durée plus longue ? Testé de 1 h à 30 jours, puis avec des modèles réappris sur 14 fenêtres (3 h à 1 an) : **non**. BOX reste à 6, `model.js` ne change pas. Ne pas retenter sans idée neuve. Chiffres : `recherche/2026-12-24-elargir-le-temps.txt`.
- **Trouvé en chemin** : un ordre à 80 % laissé en place vaut ce que l'app donne à son prix AU MOMENT du contact : 78 % ou plus → 84,5 % de réussite ; moins de 74 % → 70,8 % (dans les deux périodes). L'âge seul ne compte pas.
- **Corrigé** : `v.orderSub` disait « laissez venir ». Il dit maintenant de revenir toutes les 6 à 8 h et de descendre l'ordre si la zone a baissé. `how.order` donne les chiffres.

## 41. Recherche du 24 déc. 2026 : le plafond (aucun changement dans l'app)

- **Demande** : « pousse ta recherche au maximum ». Onze scripts, `docs/recherche/scripts/plafond/`. Chiffres : `recherche/2026-12-24-plafond-et-nouvelles-idees.txt`.
- **Le plafond est la direction**, imprévisible. Même l'agitation future connue parfaitement ne donnerait que +0,014 d'AUC.
- **Les zones valent mieux que l'agitation seule** : +3 à +4 points à 80 %, +3 à +8 points à 83 %.
- **Rejeté** : agitation mieux prévue, tri par rendement, départ de la formule du hasard, étiquettes douces, poids d'originalité, objectif selon l'agitation, choix BTC / ETH. Ne pas retenter sans donnée nouvelle (prix et volumes seuls ne suffisent plus).

## 42. Version 44 (24 déc. 2026) : en ALL IN, jamais d'achat sous 80 %

- **Trouvé** : un seul achat à la fois, BTC et ETH, exécution 5 min, jamais à perte, achats ratés 1 fois sur 4 au hasard. 66 périodes d'un an (départ chaque mois, juillet 2020 à décembre 2025) : dès 70 % +733 €/an, 75 % +1 164, 78 % +1 270, **80 % +2 131**, 82 % +2 009, 84 % +1 999, 85 % +1 731. 80 % fait mieux que 70 % dans 79 % des périodes ; pire année −1 586 € contre −3 548 €. De 80 à 84, pas de différence sûre : `MIN` reste à 80.
- **Pourquoi** : un achat moyen bloque tout le capital et rate les bonnes zones. En 3 paliers, « Achat possible » dès 70 % (`MAYBE`) reste.
- **App** : en ALL IN, le titre dit « Attendez » et `v.allInWait` l'explique quand la chance est de 70 à 79 %.
- **Rejeté** : baisser l'objectif quand la position traîne (+0,2 à +1,5 % après 2 à 21 jours). Beau sur des périodes de 180 jours en bougies 1 h, nul ou perdant en continu à 5 min. +1,5 % : perdant dans les 14 cas.
- **Carnet d'ordres** (profondeur des futures Binance, 2023-2026, `scripts/allin/book.py`) : rejeté, les signes s'inversent entre 2023-24 et 2025-26. Chiffres : `recherche/2026-12-24-all-in-seuil.txt`.
- **À dire honnêtement** : en ALL IN, les pires blocages du test sont tous sur ETH : −63 % et 611 jours (mai 2022), −61 % et 170 jours (mai 2021), −59 % et 178 jours (janvier 2025). Jamais vendu à perte ne veut pas dire sans risque.

## 43. Version 45 (24 déc. 2026) : revoir ses trades sur le graphique

- **Journal** : toucher un jour où l'on a vendu ouvre l'accueil avec les trades de ce jour. Un jour sans vente à soi garde l'ancien comportement (détail sous le calendrier).
- **`trades-view.js`** : bandeau `#trades` au-dessus du graphique, une ligne par vente (la toucher cadre ce trade, et change de crypto si besoin), bouton « Masquer ». « Analyser », ou une crypto sans trade ce jour-là, masque aussi.
- **`ChartView.trades(list, only)`** : `past` choisit la durée des bougies (`Journal.candleFor`, 100 bougies au plus sur le trade) et charge l'historique jusqu'au trade (3 000 bougies au plus) sans toucher à `prefs.interval`. Zones, chances et paliers sont cachés pendant ce temps : ils concernent le prix d'aujourd'hui.
- Prix payés en € : convertis avec le taux USDC-EUR du quart d'heure de l'achat et de celui de la vente (au taux du jour, 17 points sur 18 tombaient hors de leur bougie), l'étiquette garde le prix en €. Trade ajouté à la main : heure inconnue, toute la journée est encadrée.

## 44. Version 46 (24 déc. 2026) : relier l'iPhone et le PC

- **OKX directement : impossible depuis l'app pour un compte européen.** Les clés européennes passent par `eea.okx.com`, qui refuse les appels d'une page web (demande préalable : 405, aucun en-tête CORS). `www.okx.com` les accepte, mais ne connaît pas ces clés (erreur 50119, d'après la FAQ d'OKX). Par le robot GitHub : il ne passe que toutes les 5 à 7 h malgré `*/10`, trop lent.
- **Choix** : une note secrète (gist) du compte GitHub de la personne, `zones-trading.json`. Un code « gist » par appareil, gardé dans `localStorage` (`zones-sync`), jamais dans les réglages ni dans la note. Rien ne part tant que la personne n'a pas relié l'appareil.
- **Partagé** : Journal, positions, capital, ALL IN. Pas les thèmes, ni les dessins.
- **`sync.js`** (pur, testé) : un trade absent de la note n'est jamais supprimé ; seules les suppressions notées dans `marks` comptent (la plus récente gagne). Même trade noté à la main des deux côtés : gardé une fois. Position ouverte d'un côté et déjà vendue dans le Journal de l'autre : fermée. Sur un même trade, la note gagne et l'appareil complète, sinon les chances calculées de chaque côté feraient des allers-retours.
- **`sync-view.js`** : lecture à l'ouverture, au retour sur l'app et toutes les 45 s ; écriture 1,5 s après un changement (événement `saved` de `App.save`). Attend si une fenêtre de saisie est ouverte.
- Testé avec un faux GitHub (deux navigateurs), pas avec un vrai compte.

## 45. Supports / résistances et 5 idées nouvelles pour les zones à 80 % (24 déc. 2026)

Aucun changement dans l'app. Détail : `docs/recherche/2026-12-24-supports-resistances.txt`, scripts `docs/recherche/scripts/supports/`.

- **Supports / résistances dans le modèle** (44 mesures sur 7, 30, 90 et 365 j : visites, rebonds tenus, creux et sommets au même prix, volume à ce prix, sommets et volume jusqu'à +2,2 %) : −34 et −5 e-4. Le témoin (mêmes mesures à un niveau décalé de 1,5 à 4 %) fait pareil : −33 et +3.
- **Filtre sur les zones à 78 % et plus** (18 filtres) : tous dans la marge, ou de sens opposé entre 2020-23 et 2024-26.
- **Ordre déplacé sur le support voisin (±1,2 %), exécution 5 min** : pas mieux que le même décalage pris au hasard. Remonter l'ordre sur un support juste au-dessus : plutôt pire.
- **Zone juste sous un support fort (cassure)** : bloquée plus souvent en 2020-23 seulement, et dans la marge de 100 tirages de niveaux déplacés.
- **Trous du CME** : gain en 2024-26, mais une fausse fermeture le mardi donne autant. Ce n'est pas le CME.
- **Taille moyenne des échanges (volume / nombre d'échanges, 5 min)** : léger mieux sur l'ensemble des pourcentages avec la distance au vendredi (+16 et +29 e-4 à moitié dose), rien sur les achats à 80 % (0,0 ±0,5 et +0,4 ±0,5 point).
- **Échéances d'options, BTC contre ETH, forme des chutes en 5 min** : rien de stable.
- **Fiabilité des zones à 80 %** (modèle réappris sur le passé, touchées dans les 6 h, 5 min) : +2 % net en 3 jours dans 85,0 % des cas (2020-23, ±3,0) et 82,3 % (2024-26, ±4,1) ; en 14 jours 93 % ; en 30 jours 95 %.

## 46. Bougies découpées autrement, acheteurs d'autres pays (24 déc. 2026)

Aucun changement dans l'app. Détail : `docs/recherche/2026-12-24-decoupages-et-acheteurs.txt`, scripts `docs/recherche/scripts/decoupages/`.

- **Bougies de 60 min coupées à :15, :30, :45** : la chance ne change que d'environ 1 point (écart type), elle est donc stable. La moyenne des 4 n'apporte rien (−3 et −0,6 e-4 ; +0,05 et −0,08 point à 80 %).
- **Réapprendre avec les 4 découpages** (4 fois plus d'exemples) : pas mieux, ce sont les mêmes marchés.
- **BTC/EUR, ETH/EUR, BTC/TRY, ETH/TRY, ETH/BTC sur Binance** (écart de prix, part des acheteurs, part du volume, taille des échanges) : comme les témoins au hasard.
- **Données** : `BTCUSDT5m.bin` et `ETHUSDT5m.bin` contiennent 466 bougies en double (0,06 %) ; les retirer avec `np.unique`.
- **Coinbase contre Binance** (écart de prix, écart corrigé du cours USDT-USD, part du volume ; 1 h, 2020-2026) : rejeté, rien de stable dans le modèle (−27 et +8 e-4) ni sur les achats à 80 % (−0,1 et +0,1 point). L'API publique `api.exchange.coinbase.com` accepte pourtant les pages web : la donnée est facile à lire, elle n'aide simplement pas.

## 47. Hors du cadre : mathématiques, croyances, blockchain, presse (24 déc. 2026)

**Demande** : « essaye tout ce que tu n'as pas essayé, des formules mathématiques, des rumeurs ». Aucun changement dans l'app. Règle : choisir sur 2021-23, juger sur 2024-26, et compter les achats à 80 %. Détail : `docs/recherche/2026-12-24-hors-du-cadre.txt`, scripts `docs/recherche/scripts/hors-cadre/` (`ev.py` : banc commun, réutilisable pour toute nouvelle famille).

- **Le seul signe confirmé : la signature de chemin** (aires et intégrales du trajet temps / prix / volume sur 1, 3 et 7 jours) : +9,9 et +14,7 e-4, positive 6 années sur 6. Mais rien sur les achats à 80 % (+0,04 et +0,22 point, marge ±0,5 et ±1,1). Une correction linéaire faite avec les 61 mesures actuelles gagne autant (+19,6 et +9,0) : c'est du réglage, pas une information nouvelle.
- **Autres formules** : Hurst et fractales, entropie, Fourier, Ornstein-Uhlenbeck, Hawkes, Kalman, loi de puissance et halving, 300 moments passés les plus ressemblants (24 h, 3 j, 7 j) : petits ou instables, rien à 80 %. La moyenne de toutes les familles non plus.
- **Croyances** : lune, Mercure et saisons (−19,8 e-4 en 2024-26), TD Sequential, Ichimoku, vagues, chandeliers japonais, séances Asie / Europe / États-Unis : rien à 80 %.
- **Blockchain** (registre public AWS `aws-public-blockchain`, blocs BTC et ETH) : frais, saturation, transactions, minage : rien.
- **Peur et Avidité** (`api.alternative.me`) : même réussite à 80 % en peur extrême (85,6 et 85,3 %) et en avidité (86,5 et 83,6 %).
- **Presse mondiale** (GDELT, fichiers bruts sur `storage.googleapis.com/data.gdeltproject.org`, 194 770 articles crypto, comptés par le titre dans l'adresse) : nombre, ton, mots de peur, de hausse et de rumeur : rien. La même presse décalée de 60 jours fait aussi bien.
- **Pas testé** : lectures Wikipédia (l'API refuse, 429), API de recherche GDELT (connexion coupée), réseaux sociaux.

## 48. ALL IN avec une partie du capital de côté (24 déc. 2026)

**Demande** : tester une réserve pour les achats qui restent bloqués. **Décision (25 déc.)** : attendre ne pose pas de problème, donc le ALL IN reste tel quel, sans bouton de réserve. Détail : `docs/recherche/2026-12-24-capital-de-cote.txt`, scripts `docs/recherche/scripts/reserve/`.

- **Meilleure forme** : 70 % dans la zone à 80 %, 30 % par ordre fixe 5 % sous l'achat, même crypto, puis tout revendu à +2 % net du **prix moyen**.
- **Sur 1 an (66 départs, 5 000 €, 1 achat sur 4 raté au hasard)** : moyenne +2 045 → +2 314 € ; 7 pires départs −671 → +513 € ; pire départ −1 691 → +15 €. Les 28 réglages voisins (20 à 50 % de côté, rachat de −3 à −10 %) battent le ALL IN dans les deux périodes.
- **Mais le gain moyen n'est pas prouvé** : sur un compte continu, écart +404 et +84 €/an (t 0,9 et 0,1) ; mieux que le ALL IN dans 47 % des départs seulement ; sans achat raté, moyenne identique. C'est une assurance contre les mauvaises années, pas un gain.
- **Achat par achat** (660) : réserve utilisée 29 et 23 % du temps ; plus de 30 jours bloqué : 4,3 → 3,1 % et 4,5 → 2,3 % ; une vente rapporte 77 à 79 € en moyenne au lieu de 100.
- **Ne protège pas des grands krachs** : achat ETH du 11 mai 2022, 573 → 571 jours ; pire baisse inchangée (−60 %). Seulement 16 blocages de plus de 14 jours en 6 ans.
- **Moins bien** : réserve sur l'autre crypto, réserve qui attend 3 à 30 jours, revente séparée des deux achats, réserve posée à −15 % et plus bas.
- **3 paliers** : revendus ensemble au prix moyen, ils font mieux que revendus un par un quand des achats sont ratés (18 réglages sur 18, +2 845 et +2 242 contre +2 398 et +1 950), mais pas sans achat raté. Même effet d'assurance ; contredit en partie l'ancienne note sur la sortie « panier ».

## 49. Échéance d'options de Noël et quatre idées neuves (25 déc. 2026)

Aucun changement dans l'app. Détail : `docs/recherche/2026-12-25-echeance-et-evolution.txt`, scripts `docs/recherche/scripts/evolution/`.

**Échéances de fin de mois (8 h UTC, 107 depuis 2018)**
- Les 8 h d'avant : BTC ne monte que 35 % du temps (40 % en 2018-21, 31 % depuis), ETH 41 %. Hors de la fourchette de 20 faux rendez-vous (42 à 62 %), mais petit : −0,36 % en moyenne.
- Les 24 h d'après : hausse 62 % (BTC) et 71 % (ETH) au total, mais 49 % et 64 % depuis 2022, 43 % et 57 % sur les 24 derniers mois. À 3 jours : pile ou face.
- BTC touche −6,5 % dans les 24 h après l'échéance : 6 % (autres vendredis : 5 %). Zones à 78 % et plus : aussi fiables que d'habitude autour des échéances.
- « Max pain » : pas de force d'attraction (presse : 7 à 16 % d'écart aux quatre dernières échéances trimestrielles).

**Zones d'achat**
- **Carte des liquidations** (positions ouvertes Binance 5 min × leviers 5 à 100) : rien, comme la même carte prise 45 jours plus tôt.
- **MiniRocket** (2 520 détecteurs de formes, 4 jours et 3 semaines) : rien, apprend par cœur. **Topologie** (creux, sommets, boucles) : rien.
- **Formules évoluées** (programmation génétique sur 213 mesures, choisies sur le passé, refaites chaque année) : premier signal net. t +4,45 (1re série) et +3,72 (2e série, autres tirages), positif 5 années sur 5 dans les deux séries, témoin −0,35. À 80 % : +0,52 ± 0,52 point pour l'ensemble des deux séries.
- **Mais rien en euros** : compte ALL IN 936 et 2 011 €/an (app) contre 1 078 et 2 236 (dose 0,08) ; de fausses formules de même taille donnent 1 061 et 2 316. À l'arrivée dans la zone, réussite inchangée. Non intégré ; il faudrait aussi charger un an de bougies 1 h.
- **Piste si on y revient** : faire évoluer les formules directement sur le compte ou sur les zones de 75 % et plus, sans fenêtres de plus de 30 jours.

## 50. Résistance 49 300 – 50 000 et formules évoluées dans l'app (v47, 25 déc. 2026)

**Demande** : analyser la résistance et continuer d'affiner les zones. Détail : `docs/recherche/2026-12-25-resistance-et-formules.txt`, scripts `docs/recherche/scripts/resistance/` et `evolution/`.

- **Sous un plafond testé 2 fois ou plus** (737 cas, BTC et ETH) : cassé dans les 3 jours 65 % du temps, mais pile ou face entre « il casse » et « il baisse d'autant ». +2 % net en 3 jours : tout de suite 59 à 64 %, à la cassure 64 à 73 %, au retour après cassure 58 à 71 %. Faux départ après une cassure : 37 %.
- **Acheter les cassures en plus des zones fait baisser le compte ALL IN** : +2 638 → +2 173 € et +2 076 → +829 € par an. Ne pas retenter sans idée neuve.
- **Formules évoluées intégrées** (`evo.js`, `Rebound.evolved`) : visées sur les zones hautes, fenêtres de 30 jours au plus. t +3,1 sur des années jamais vues (fausses formules +0,5), +0,70 ± 0,50 point à 80 %. Compte ALL IN +1 474 → +1 701 € par an, 2e sur 25 face à 24 témoins décalés, meilleurs pires départs des 25. Petit gain, pas prouvé en euros : surtout un peu plus de zones pour la même réussite.
- **Réentraîner** : `gc.sh` puis `gcb.sh` (2 séries par année), `gcf.py` (version actuelle), `evoexp.py` (écrit `evo.js`), `par.js` (écart Python / JS), `fix.js` (exemples des tests), `preuve.js`..
- **Limites** : `effect` (détail de l'analyse) et `direct.js` ne tiennent pas compte de ces formules.

## 51. Direction, et nouvelle règle ALL IN (v48, 25 déc. 2026)

**Demande** : prédire quand ça monte ou descend, rendre la stratégie bien plus rentable, tester un mois au choix. Détail : `docs/recherche/2026-12-25-direction-et-couteau.txt`, scripts `docs/recherche/scripts/direction/`, `couteau/` et `allin/`.

- **Direction** : 163 mesures, 8 délais. 1 h : 52 à 54 au lieu de 50, mais plus rien si on agit 5 minutes après. 12 h à 3 jours : pile ou face. 1 semaine à 1 mois : instable. Pas de flèche « ça va monter » dans l'app. Ne pas retenter sans données neuves.
- **Nouvelle règle ALL IN** (`Rebound.SURE` = 84, par crypto depuis la v52 : voir §55 ; `Rebound.FALL`, `falling`, `rule`) : zone à 84 %, et aucun achat tant que le plus bas des 120 dernières heures a moins de 30 h, sauf au-dessus de la moyenne 200 jours. En conditions réelles (5 regards par jour, oublis, retards) : +1 720 → +3 100 € par an pour 5 000 €, mieux dans 96 % des tirages. Moteur de l'app : 6 mois perdants 20 → 1 %, capital placé 70 → 26 % du temps.
- **Coût** : moins de trades, certains mois sans achat ; moins de gain que 80 % en 2023-2025 si l'ordre était revu chaque heure sans erreur.
- **ALL IN bat les 3 paliers** dans les trois rythmes testés (chaque heure, 5 fois par jour, matin et soir), seulement avec cette règle.
- **Rejeté** : vente à perte, coupe après x jours, laisser courir, autres objectifs, ordre suiveur, plus de cryptos, seuil selon l'état du marché (1 944 combinaisons).
- **Piste** : 3 paliers avec 84 % au premier achat (+1 760 → +2 326 € par an à 5 regards par jour). Il faudrait refaire `proof.js` et `patience.js`.
- **App** : `allin.js` (preuve du mode, fait par `allin/zones.js` puis `allin/preuve.js`), onglet Stratégie et Journal suivent le mode (un seul compte pour les deux cryptos en ALL IN), test sur un mois au choix depuis janvier 2024 (premier modèle embarqué) en prix USDC, avec la liste des achats et vos ventes du mois.

## 52. L'équipe : volumes, actus, sens, ordre, sceptique (v49, 25 déc. 2026)

**Demande** : étudier une vidéo de robots qui tradent en équipe, tester l'idée avec tout ce qui existe, l'ajouter à l'app. Détail : `docs/recherche/2026-12-25-equipe.txt`, scripts `docs/recherche/scripts/equipe/`.

- **Vidéo** : gains non vérifiés, aucune règle donnée. Seule l'idée des rôles est reprise.
- **Premier vrai signal de direction, « réveil »** (`Desk.wake`) : semaine calme, poussée sur 24 h et 48 h, volume en hausse sur 3 jours. +2 % net vient avant −2 % 58 fois sur 100 au lieu de 48 ; tient sur 16 autres cryptos et 9 réglages voisins. Une trentaine d'épisodes par an pour BTC et ETH ensemble. Rien d'équivalent pour la baisse.
- **Il n'augmente pas les gains** d'un compte qui ne vend jamais à perte : achat au réveil +3 715 → environ +2 100 € par an ; zone abaissée ou vente plus haute après un réveil : pareil ou moins bien. Seule une vente à −4 % rendrait l'achat acceptable, et le gain resterait dans la marge d'erreur. Ne pas retenter sans vente à perte.
- **Volume ×4** : le prix bouge 1,5 à 2 fois plus dans les 24 h, sans sens. **Presse** : n'apporte rien. **Sceptique appris** : pas mieux que le hasard.
- **App** : `desk.js` (calculs), `desk-view.js` (carte fermée par défaut sous le verdict). La décision reprend celle de `Rebound.verdict`, rien ne change dans l'achat ni la vente.
- **Actus** : fichiers GDELT de Google Storage (l'API DOC répond 429 une fois sur deux), lus seulement quand on ouvre la ligne. Ouvrir la lecture sur « clic », jamais sur « toggle » : un redessin rouvre la ligne et la lecture tournerait en boucle.
- **Test de la carte** : `node docs/recherche/scripts/equipe/carte.js <adresse>` (21 vérifications).

## 53. Ordre posé, ouverture rapide, mise à jour toute seule (v50, 25 déc. 2026)

**Demande** : améliorer tout l'écosystème de l'app. Détail : `docs/recherche/2026-12-25-ordre-pose.txt`, scripts `docs/recherche/scripts/ordre/`.

- **Garder l'ordre tant que sa chance reste à 4 points de la cible** (`Orders.KEEP`, 80 à 88 % en ALL IN) : même gain, trois fois moins de gestes. Ne jamais remonter l'ordre fait perdre environ un tiers des gains.
- **`orders.js`** (pur, testé) : `check` rend `hit`, `keep`, `up`, `down` ou `cancel`. ALL IN : un seul ordre pour les deux cryptos. Partagé entre iPhone et PC (`sync.js`, le dernier geste gagne).
- **`past.js`** : les bougies terminées restent dans IndexedDB. 2e ouverture : 9 demandes à OKX au lieu de 44 à 55, simulation prête en 3 s au lieu de 8 à 10.
- **`sw.js`** : tout vient du cache, version par version. L'empreinte de chaque fichier est vérifiée à l'installation : GitHub Pages peut servir un mélange d'ancien et de neuf pendant quelques minutes. **Après toute modification d'un fichier de l'app : `node scripts/version.js vNN`** (un test échoue sinon).
- **Notifications serveur** : suivent le mode (`allIn` dans le code de l'app). Un code d'avant la v50 est traité en ALL IN.

## 54. Objectif 10 à 15 % par mois, et app réorganisée (v50, 25 déc. 2026)

**Demande** : gagner 10 à 15 % par mois, améliorer encore la précision, tout ranger. Détail : `docs/recherche/2026-12-25-objectif-mensuel.txt`, scripts `docs/recherche/scripts/objectif/`.

- **Hors de portée en moyenne** : la règle fait environ +5 % par mois, un mois sur 5 ou 6 dépasse 10 %, 45 % des mois n'ont aucune vente. Plafond sans aucune longue attente : environ +7 %. Ne pas promettre plus.
- **Rien de mieux trouvé** : autres cryptos, seuil qui baisse avec le temps, cible selon l'agitation, filtre ETH/BTC, robot toutes les 5 minutes (+0,2). Le levier est exclu : une position est descendue de 63 % avant de remonter.
- **Seul vrai gain** : remettre chaque gain dans l'achat suivant (médiane à 12 mois +90 % contre +63 %). La vente propose donc de mettre le capital à jour (`prefs.grow`).
- **Rangement** : Marché = prix, décision, ordre ou position, graphique, puis les chances, l'équipe et le rappel (sur ordinateur, tout à gauche et le graphique fixe à droite). Stratégie = quatre volets (Règle, Résultats, Tester, Lexique). Journal = vous d'abord, gain en % du capital, trades du mois. Réglages = une ligne par sujet avec sa valeur, et la version installée. Le choix BTC / ETH n'apparaît que là où il sert.
- **À tenir** : un seul bouton plein par écran, les explications dans une ligne à déplier, rien de permanent qui ne change pas la décision du jour.

## 55. Chance exigée par crypto en ALL IN (v52, 25 déc. 2026)

**Demande** : améliorer encore la précision des zones, après une hausse partie sans achat. Détail : `docs/recherche/2026-12-25-ia-et-seuil-par-crypto.txt`, scripts `docs/recherche/scripts/ia/`.

- **`Rebound.SURE` = { BTC: 81, ETH: 83 }** au lieu de 84 partout : les longs blocages viennent d'ETH, presque jamais de BTC. Même fiabilité (87 % revendus en 3 jours, 92 % en 7, 96 % en 30), 30 % d'entrées en plus, 19 au lieu de 9 en 2026. Moteur de l'app : 6 mois +1 555 → +1 743 €, aucune période perdante. Choisi sur 2020-22, confirmé sur 2023-25.
- **Ne pas descendre ETH à 82 %** : les blocages de plus d'un an reviennent (décembre 2021, septembre 2022).
- **`Rebound.need(c, sym)`** demande la crypto ; dans les écrans, `App.need()`. `rule` et `now` reconnaissent BTC à l'absence de `btc`.
- **La prévision elle-même ne progresse plus** : deux IA pré-entraînées (TabPFN, Chronos-2), anciens modèles réunis, poids au passé récent, horloges au volume et au prix, tous les petits signaux ensemble : rien dans les zones. Zone lissée, ordre de nuit, seuil souple selon le marché : rejetés. Zones USDC exactes à 0,01 % près.
- **Mesurer un réglage** : un départ par mois, achats ratés au hasard et prix décalé de -1 à +1 %. Un seul départ continu dépend trop d'un achat bloqué.
- **Écran figé à l'ouverture, corrigé** : la simulation bloquait l'app environ 2 s par crypto, et noter d'anciens achats 4 s. `Feed.zones` calcule par morceaux avec une pause (même résultat, testé) ; `Rebound.each` accepte les seules heures voulues. Plus aucun blocage de plus de 0,2 s. **Ne pas appeler `Rebound.rule` sur des mois d'un seul bloc dans un écran.**
- **Relier iPhone et PC** : un enregistrement répété repoussait l'envoi, et l'autre appareil recevait une suppression jusqu'à 45 s plus tard. `later` garde maintenant le passage déjà prévu.

## 56. Données neuves et mesure plus solide : rien à changer (25 déc. 2026)

**Demande** : améliorer encore la précision des zones. Détail : `docs/recherche/2026-12-25-regle-robuste.txt`, scripts `docs/recherche/scripts/robuste/`. L'app reste en v52.

- **Rejeté, ne pas retenter sans idée neuve** : réglages de la règle de chute, préférence BTC ou ETH, ETH interdit quand BTC chute, blockchain (gain des détenteurs, flux vers les plateformes, stablecoins, mineurs), bourse (VIX, S&P 500, Nasdaq), dollar, taux, jours d'annonces (inflation, emploi, Fed), histoire 2016-2018 de Coinbase, entraînement centré sur les achats, moyenne de modèles jumeaux.
- **Apprendre plusieurs objectifs à la fois** (+1 à +4 %, 36 h à 6 jours) classe mieux dans les deux périodes, mais pas au-dessus de 80 % : aucun gain pour acheter. Seule piste à reprendre si l'app doit un jour noter des prix moins sûrs (50 à 75 %).
- **Mesurer un réglage, nouvelle méthode** : 6 modèles (l'app et 5 jumeaux) × les seuils voisins, puis retirer chaque gros blocage un par un. Un seul modèle varie de ±1 % par mois à cause d'un seul achat. Un calme de 36 h sur ETH paraissait valoir +0,4 % par mois : c'était un seul achat, le 11 mai 2022.
- **Seuils de la v52 confirmés** : ETH 83 (pas moins de 82), BTC à égalité entre 79 et 81.
- **À annoncer** : environ 1 500 € par 6 mois avec 5 500 €, pas 1 750 (le modèle en ligne a eu un peu de chance).

## 57. Bouton Prédiction : les 6 prochaines heures (v53, 25 déc. 2026)

**Demande** : un bouton à bascule qui dessine la suite du graphique sur 6 heures, le plus précis possible. Détail : `docs/recherche/2026-12-25-prediction-6h.txt`, scripts `docs/recherche/scripts/prediction/`.

- **Ce qui est fiable : la fourchette.** Le prix finit 8 fois sur 10 dans la bande claire, 5 fois sur 10 dans la foncée (80,2 et 51,5 % sur 3 538 prévisions aux prix OKX, jamais vues par le modèle). Elle vient de l'agitation récente et de l'heure de la semaine.
- **Le trait du milieu** part du bon côté 53 fois sur 100 (57 quand il est net). Il est presque plat, exprès : un trait plus marqué se trompe davantage. Formes semblables du passé, régression, tendance : pires qu'un trait plat. **Ne pas dessiner de fausses bougies ni grossir le trait.**
- **`forecast.js`** (calcul, testé contre Python), **`forecast-model.js`** (coefficients, générés), **`forecast-view.js`** (bouton, bougies 5 min des deux cryptos à chaque nouvelle bougie, phrase, dessin appelé par `chart-view.js`). Préférence `prefs.forecast`.
- **À l'écran** : la prévision remplace le profil de rebond tant que le bouton est allumé ; 16 h de bougies en 15 min, 26 en 1 h. En 4 h et 1 jour elle tiendrait en une bougie : l'allumer passe en 1 h. Retirée si les données ont plus de 15 min, et pendant qu'on revoit des trades.
- **Ne sert pas à acheter** : la règle (zones, 81 et 83 %) ne l'utilise pas.
- **À refaire une fois par an** : `d3.py`, `m1.py`, `gen.py`, `out.py` (largeurs calées sur les 3 dernières années).

## 58. Chance d'atteindre un prix selon l'heure (v54, 25 déc. 2026)

**Demande** : continuer à tout perfectionner. Détail : `docs/recherche/2026-12-25-atteindre-un-prix.txt`, scripts `docs/recherche/scripts/prediction/` (t1 à u2) et `scripts/semaine/`.

- **`Direct.reach` connaît l'heure** : l'échelle est multipliée par l'agitation habituelle des heures à venir (`ForecastModel.week`). Erreur en baisse de 1,3 à 1,6 % en tout, jusqu'à 3 % sous 24 h, mieux chaque année. `forecast-model.js` se charge donc avant `direct.js`. Coefficients : `u2.py <dépôt>`.
- **La phrase de la prédiction** dit la chance que l'achat ou la vente en cours (sinon la zone) soit touché dans les 6 heures. Prédiction allumée, toucher un prix du graphique donne aussi la chance sur 6 h au lieu de 24.
- **Jour de la semaine et zones : rejeté.** Un achat du jeudi met plus de temps à remonter (week-end calme), mais finit aussi bien en 7 jours. Modèle réappris avec l'heure et le jour : +0,06 % par mois, la moitié de l'écart entre deux graines. Ne pas retenter.
- **Mesures 5 min et trait de la prédiction dans la chance de rebond** : rien au-dessus de 80 %. Rejeté.
- **Écriture** : `App.per()` donne le signe pour cent selon la langue ; espace insécable avant « % » et « € ».

## 59. App plus légère, et « la zone est loin ? » (v55, 26 déc. 2026)

**Demande** : tout perfectionner ; « la zone à 81 % est super basse, tu penses que ça va redescendre jusque-là ? ».

- **Sous la zone, la chance d'y descendre** en 24 h, 3 et 7 jours (`Direct.reach`), à la place de la course « descendre d'abord ou +2 % avant », peu claire. Dans le verdict, le dernier jour où le prix y était (`seen`, absent si c'était il y a moins de 24 h ou plus d'un mois).
- **Zones passées gardées sur l'appareil** (`Feed.kept`, `Past.memo`) : la simulation depuis juillet ne recalcule que les heures nouvelles, et garde son avance si l'app est refermée. Calcul à l'ouverture : 2,1 s → 0,2 s. `ENGINE` dans `feed.js` est l'empreinte de `rebound.js`, `model.js`, `evo.js`, `phase.js` et `ladder.js`, écrite par `scripts/version.js` : si l'un change, tout est refait. **Ne pas la modifier à la main.**
- **Graphique au repos** : il ne redessine plus rien (`loop`, `wake`, `stir` dans `chart-view.js`) ; il regarde 8 fois par seconde si quelque chose a changé, et passe à chaque image dès qu'un doigt, un prix ou une animation bouge. Travail au repos : 17 % → 1,5 %. Un nouveau dessin s'inscrit par `ChartView.paint(f)`, `f` rend vrai s'il a redessiné. **Pas de `requestAnimationFrame` permanent ailleurs.**
- **La chance au prix touché** suit le marché et passe de 24 h à 6 h avec le bouton Prédiction. Compte à rebours aussi large que l'étiquette du prix. Couleurs de hausse et de baisse lisibles aussi sur le fond du thème Clair.
- **La zone remonte-t-elle si le prix se calme en haut ? Non, pas forcément** (affirmé à tort dans le chat, puis testé : `scripts/semaine/zmonte.py`). BTC, 2020 à 2026, zone à 8-10 % sous le prix, prix resté à ±2,5 % : 1 à 7 jours plus tard, elle est plus haute environ 4 fois sur 10, plus basse 35 à 39 fois sur 100 (parmi les cas où elle existe encore), et absente environ 4 fois sur 10. Partie de 6-8 %, elle descend plus souvent qu'elle ne monte. Le calme éloigne la zone.
- **Attente jusqu'au prochain achat ALL IN** (BTC à 81 % ou ETH à 83 %, règle de chute comprise, `zattente.py`) : depuis 2024, 25 jours une fois sur deux, 57 jours trois fois sur quatre. Le lexique (v56) disait 15 et 37 jours : c'était la zone à 80 % sans règle de chute. Quand BTC est à 7,5 % ou plus de sa zone et ETH à 6 % ou plus : 13 % d'achats sous 7 jours, 47 % sous 30 jours (environ 17 périodes distinctes seulement : ordre de grandeur).

## 60. Bougie rouge, et prédiction relue par l'app (v57, 26 déc. 2026)

**Demande** : acheter après une grosse bougie rouge ? Continuer d'inventer et de tester. Détail : `docs/recherche/2026-12-26-bougie-rouge-et-capital.txt`, scripts `docs/recherche/scripts/bougie-rouge/`.

- **Bougie rouge : rejeté.** Réussite égale à un achat au hasard ; une bougie verte fait aussi bien. Ce qui compte est la chute sur plusieurs heures, déjà dans la zone. Mot ajouté au lexique (`x.red`).
- **Rejeté aussi** : seuil plus bas pendant une chute (24 à 72 h, ou éclair), positions à crédit fermées, deux ordres à la fois, tenir BTC en tendance haussière, objectif selon la tendance, deux demi-comptes, bande de prédiction qui se corrige seule.
- **Méthode** : deux réglages paraissaient bons partout sur le modèle de l'app (+0,16 et +0,18 % par mois) et tombent à zéro ou moins sur 6 modèles. **Ne jamais adopter un réglage sans les 6 modèles** (`r8.py`, `r11.py`), et toujours ajouter un témoin qui ne doit rien changer.
- **L'app relit ses prédictions** (`Forecast.check`, `verify` dans `forecast-view.js`) : une prévision toutes les 6 heures sur 20 jours, avec ce qu'on savait alors ; « Vérifié : 62 des 80 dernières prévisions étaient justes ». 80 et pas 40 : sur 10 jours, le hasard seul fait bouger le chiffre de 6 points. Attendu : 64 sur 80.

## 61. Alertes de prix OKX (v58, 26 déc. 2026)

**Demande** : continuer d'inventer. Détail : `docs/recherche/2026-12-26-quand-regarder.txt`, scripts `docs/recherche/scripts/alertes/`.

- **Constat** : le gain dépend beaucoup du nombre de regards (un par jour +3,2 % par mois, deux +4,2, toutes les heures +5,4), pas de l'heure exacte.
- **Gardé** : des alertes à prix ronds dans l'app OKX (l'utilisateur ne veut pas de notifications de notre part). Un regard par jour passe à +4,4, deux à +4,7. Mieux sur les 6 modèles.
- **Dans l'app** : Réglages, « Alertes de prix OKX » : 3 prix de chaque côté pour BTC et ETH (`Orders.rings`, écarts `Orders.GAP`), à recopier une fois. « C'est fait » enregistre la liste (`prefs.rings`, propre à l'appareil) ; elle est à refaire quand le prix sort de la liste. Lien sur l'accueil tant qu'elles ne sont pas posées, caché quand tout le capital est placé.
- **Rejeté** : mélanger les 6 modèles, zone qui se juge sur ses résultats récents, seuil différent quand on regarde peu, alertes d'un seul côté.
- Chemin dans OKX : Trader, trois points en haut à droite, Alertes, Ajouter une alerte (aide officielle, lue le 26 déc. 2026). Elle ne dit pas si une alerte se répète.

## 62. Après une vente (v59 et v60, 26 déc. 2026)

**Demande** : continuer d'inventer. Détail : `docs/recherche/2026-12-26-apres-une-vente.txt`, scripts `docs/recherche/scripts/apres-vente/`.

- **Gardé : poser l'ordre suivant dès qu'une vente passe.** Un regard par jour sans alertes : +3,2 → +4,0 % par mois, mieux sur les 6 modèles ; deux regards et alertes : +0,1. Dit dans le texte d'une vente (`v.soldSub`) et des alertes (`rg.intro`).
- **Rejeté** : racheter au même prix qu'avant la vente (−0,8 à −2,5), pause (−0,3 à −1,0), seuil plus haut ou plus bas après une vente. Mot ajouté au lexique (`x.again`).
- **Rejeté** : « valeur de l'attente » (prix choisi à chaque heure selon la chance d'être touché, le gain et le coût d'un blocage, au lieu de 81 et 83 %) : bon en 2020-22, perdant ensuite.
- **Confirmé** : garder l'ordre à 4 points près (`Orders.KEEP`) reste la meilleure des 11 largeurs, et choisir entre BTC et ETH le prix le plus proche en % est aussi bon que de tenir compte de l'agitation. Ordre plus prudent le soir : rejeté.
- **Ne jamais vendre à perte est confirmé en ALL IN** (`c2.py`, 6 modèles) : stop à −5, −10, −20, −30 % : −4,1, −2,5, −1,3, −0,3 % par mois ; tout vendre après 3 à 60 jours : −1,3 à −0,2 ; sortir au prix d'achat après une longue attente, ou changer de crypto quand l'autre touche sa zone : +0,1 au mieux, contraire en 2020-22 ou selon le modèle. Mot ajouté au lexique (`x.stop`, v62), avec sa limite : BTC et ETH sont toujours remontés jusqu'ici.
- **Seuils rejugés avec les alertes et l'ordre après la vente** (`c3.py`, 49 couples) : 81 % BTC et 83 % ETH sont au milieu du plateau (BTC 79 à 82, ETH 83 à 84 : +4,6 à +4,8 % par mois). Descendre ETH à 80 % coûte 2,2 points par mois. Inchangé.
- **Pas de bouton « Ouvrir OKX »** : les liens que l'app OKX déclare (`apple-app-site-association`) ne comprennent pas la page de trading ; le bouton ouvrirait le site.
- **Nouvel An 2027 vérifié** en décalant l'horloge de 8 jours : prix, prédiction, calendrier, mois au choix.

## 63. L'app résiste aux pannes (v61, 26 déc. 2026)

**Demande** : devenir plus fort. Neuf pannes provoquées exprès : `node docs/recherche/scripts/pannes/pannes.js <adresse>` (environ 40 s), à relancer après toute modification de `okx.js`, `past.js` ou `migrate.js`.

- **Port bloqué** (certains Wi-Fi) : le port 8443 d'OKX ne répondait pas et le graphique attendait jusqu'à une minute, à chaque changement d'unité de temps. Maintenant 6 s au plus (`OPEN_MS`), puis l'autre adresse, retenue pour la suite (`best`).
- **Flux direct impossible** : prix relu par simple requête toutes les 10 s (`SLOW_MS`, état `slow`), au lieu d'un prix figé.
- **Retour du réseau ou de l'app** : reconnexion en 1 s environ si le flux est muet (`wake`), au lieu de 30 s au pire.
- **Une ligne illisible dans le Journal ou les positions** ne bloque plus toute l'app (`migrate.js` la retire). **Stockage refusé par Safari** : l'app s'ouvre quand même (`past.js`).
- **Minuit** : un achat exécuté à 23 h 50 et noté après minuit n'était pas reconnu à l'import, la position restait ouverte (`Journal.sameDay`). Trouvé parce que la suite tournait pour la première fois après minuit : un test qui casse à une certaine heure est un vrai bug jusqu'à preuve du contraire.
- **App ouverte longtemps** (`pannes/duree.js`) : mémoire stable (14 Mo), un seul flux ouvert après 24 changements de graphique. Heure d'été, heure d'hiver et fins de mois 2027 vérifiées.
- **Rejeté le même jour** : interdire ou abaisser les achats à moins de 2 à 10 % du plus haut des 3 à 30 derniers jours (`apres-vente/c1.py`) : −0,04 à −2,25 % par mois. 11 des 14 plus longues attentes étaient pourtant des achats près d'un sommet, mais la plupart des bons achats aussi.

## 64. Où refaire l'ordre (v63, 26 déc. 2026)

**Demande** : améliorer encore la précision des zones. Détail : `docs/recherche/2026-12-26-ordre-et-deux-cryptos.txt`, scripts `docs/recherche/scripts/deux-cryptos/`.

- **Gardé : un ordre à refaire va sur la crypto la plus proche de sa zone** (`Orders.elsewhere`, 0,5 point d'écart au moins). Avant, l'app le faisait monter ou descendre sur la même crypto, ce que la règle testée ne fait pas : +0,15 % par mois, mieux sur les 6 modèles, dans les deux périodes et les 8 rythmes de regards. Un ordre encore bon reste où il est, même si l'autre crypto se rapproche (en changer coûte jusqu'à 0,6).
- **Le premier ordre aussi va sur la crypto la plus proche** (l'app l'affiche déjà) : toujours le poser sur BTC coûte 0,41 à 0,53 % par mois.
- **Leçon : comparer de temps en temps ce que dit l'app à la règle simulée**, état par état. L'écart se trouvait dans l'écran, pas dans le modèle.
- **À l'écran** : `state().better` (l'autre crypto est meilleure), `state().other.move` (l'ordre posé là-bas est à refaire ici) ; textes `v.oSwitch`, `v.oSwitchNow`, `v.oFirst`. « Je l'ai annulé » passe alors sur l'autre crypto. Test : `node docs/recherche/scripts/deux-cryptos/deplacer.js <adresse>` (16 vérifications).
- **Rejeté** : un ordre sur chaque crypto à la fois ; refuser ou durcir selon la place de l'ordre par rapport aux plus bas récents, la raideur de la courbe des chances, une zone calme depuis 72 h ; baisse isolée ou commune aux deux cryptos (la chance annoncée est déjà juste dans les deux cas) ; 2e génération de formules évoluées (vraie information, mais rien au-dessus de 80 % depuis 2024).
