# Zones, rebonds BTC et ETH

App pour iPhone (et ordinateur) qui repère, avec les **prix OKX en direct**, les prix où Bitcoin et Ethereum ont
**au moins 80 % de chance de rebondir de +2 % net en 3 jours**, pour acheter en **spot** et prendre un gain rapide.

Aucun compte, aucune clé. L'app ne passe aucun ordre : vous achetez et vendez vous-même sur OKX. Français ou anglais.

## Installer sur iPhone

1. Ouvrez `https://teucciu.github.io/Trade/` dans **Safari**.
2. **Partager** → **Sur l'écran d'accueil** → **Ajouter**.

Les mises à jour arrivent toutes seules, à l'ouverture de l'app avec du réseau.

## Les quatre onglets

| Onglet | Ce qu'on y trouve |
|---|---|
| **Marché** | Le prix, le verdict, « acheter maintenant ou attendre » avec la chance de chaque choix, le bouton **Analyser le marché**, le graphique, l'ordre à copier dans OKX, vos 3 paliers. |
| **Stratégie** | Quatre volets : la règle, ses résultats depuis juillet 2020, un test sur les prix OKX, le lexique (avec ce qui a été retiré et pourquoi). |
| **Journal** | Le P&L jour par jour : vos trades (bleu) et l'app en simulation (vert), en € et en % du capital. Ajout, import, suppression. Chance annoncée à chaque achat, comparée au résultat. |
| **Réglages** | Capital, liaison iPhone et PC, notifications, apparence, langue, version installée. |

**Graphique** : à droite des bougies, le *profil de rebond*. Plus la barre est longue, plus un rebond à ce prix est probable ;
elle s'allume dans la zone, à partir de 80 %. Touchez un prix pour lire sa chance.

**L'ordre posé** : touchez « Ordre posé » une fois l'ordre passé sur OKX. À chaque ouverture, l'app dit de le garder, de le déplacer, de l'annuler, ou de vérifier s'il a été exécuté.

**L'équipe** (carte repliée sous les chances) : volumes anormaux, titres de presse, sens du marché, ordre du moment et objections du sceptique.
Elle explique la décision, elle ne la change pas.

**Prédiction** (à bascule) dessine les 6 prochaines heures : la bande claire contient le prix 8 fois sur 10, la foncée 5 fois sur 10. Le trait du milieu n'a le bon sens que 53 fois sur 100.

**Analyser** encadre les 6 dernières heures sur le graphique, avec la chance de rebond si on achète maintenant. Sous le graphique :
quoi faire, la chance en bas de cette zone, puis cinq points (tendance, momentum, agitation, acheteurs ou vendeurs, repli sur 24 h) avec
les points de chance que chacun ajoute ou retire. Touchez un point pour le détail.

## La stratégie (une seule)

1. Attendre la **zone** : le prix le plus haut où la chance de rebond atteint 80 %.
2. Acheter en **3 paliers** (5 500 € par défaut, soit 1 833 € chacun) : le 1er dans cette zone, les suivants dans une zone à **75 %**, au moins 2 % sous le précédent. Pas de zone, pas d'achat.
3. Revendre chaque palier séparément, à **+2 % net** de frais.
4. Ne **jamais vendre à perte** : garder le palier jusqu'à +2 %, même si c'est long.

**Mode ALL IN** (bouton de l'accueil) : tout le capital en un seul achat, sur la crypto dont la zone est la plus proche, à partir de
**81 % pour BTC et 83 % pour ETH**, et jamais tant que le prix vient de faire son plus bas des 5 derniers jours (il doit tenir 30 heures, sauf au-dessus de la
moyenne 200 jours). De 2020 à 2026, en simulation avec 5 500 € : +1 743 € par période de 6 mois, aucune période perdante
(`docs/memoire.md` §51 et §55). L'onglet **Stratégie** permet aussi de tester un mois au choix, depuis janvier 2024.

Résultats en simulation, frais compris, 5 500 € par crypto, 624 périodes de 6 mois (elles se chevauchent) de juillet 2020 à décembre 2026 :

| | Gain moyen | Périodes perdantes | Cas très défavorable (5 %) |
|---|---|---|---|
| **Zone de rebond, jamais à perte** | **+1 148 €** | **10 %** | **−861 €** |
| Même zone, mais paliers 2 et 3 posés 2 % plus bas quoi qu'il arrive | +1 177 € | 13 % | −1 200 € |
| Zone à 77 %, vente à perte après 7 jours | +1 208 € | 14 % | −269 € |
| Achat à chaque baisse de 2 % | +880 € | 36 % | −2 649 € |
| Acheter et garder | +2 168 € | 42 % | −2 859 € |

À chaque date, la chance est calculée avec un modèle appris seulement sur le passé. Limites : c'est une simulation, plusieurs variantes ont
été essayées sur les mêmes données, ne jamais vendre à perte bloque parfois l'argent des mois (20 mois au pire), et l'ordre doit être ajusté toutes les 6 à 8 heures
(une fois par jour : environ un quart de gain en moins).
Détails : [`docs/memoire.md`](docs/memoire.md) §20, §23, §24 et §25. Ce n'est pas un conseil financier.

## Notifications, app fermée

GitHub Actions (`.github/workflows/alerts.yml`) calcule la zone toutes les 10 minutes environ et prévient l'iPhone quand une zone apparaît,
se déplace de plus de 2 %, ou est atteinte. À activer une fois : **Réglages → Notifications**, puis coller le code dans le secret GitHub `PUSH_CONFIG`.

## Le code

Site statique sans étape de build. `npm test` lance les tests.

| Fichier | Rôle |
|---|---|
| `direct.js` | Suivi en direct : jusqu'où le prix peut aller, chance de vendre chaque palier |
| `rebound.js` | Chance de rebond, zone, verdict, backtest |
| `model.js` | Les modèles, un par semestre depuis 2024 (généré par `docs/recherche/scripts/rebond/t12.py`) |
| `evo.js` | Formules évoluées qui affinent la chance d'un ou deux points (généré par `docs/recherche/scripts/evolution/evoexp.py`) |
| `desk.js` | L'équipe : volumes, sens du marché, objections, lecture de la presse (GDELT) |
| `ladder.js` | Les 3 paliers, prix de vente |
| `phase.js` | Stage 1 à 4, RSI, chasse aux stops |
| `alerts.js`, `scripts/alerts.js` | Quand notifier, et envoi |
| `orders.js` | L'ordre posé : garder, monter, descendre, annuler, exécuté |
| `okx.js`, `feed.js`, `past.js` | Prix OKX, bougies partagées, simulation, bougies terminées gardées sur l'appareil |
| `sync.js`, `sync-view.js` | Liaison iPhone et PC par une note secrète GitHub |
| `sw.js`, `scripts/version.js` | App hors ligne et mise à jour. **Après chaque modification : `node scripts/version.js vNN`** |
| `journal.js`, `migrate.js`, `theme.js`, `i18n.js` | Journal, reprise des anciens réglages, couleurs, textes |
| `*-view.js`, `app.js` | L'écran |
| `proof.js` | Résultats longue durée (généré par `docs/recherche/scripts/rebond/preuve.js`) |
| `allin.js` | Résultats du mode ALL IN (généré par `docs/recherche/scripts/allin/preuve.js`) |

Police Archivo (licence OFL, `vendor/LICENSE-archivo.txt`). Graphiques : [TradingView Lightweight Charts™](https://www.tradingview.com/).
