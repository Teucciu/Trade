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
| **Marché** | Le prix, le verdict (acheter, poser un ordre, attendre, vendre), le bouton **Analyser le marché**, le graphique, l'ordre à copier dans OKX, vos 3 paliers. |
| **Stratégie** | La règle en 4 étapes, ses résultats depuis juillet 2020, un test sur les prix OKX, les mots de l'app, ce qui a été retiré et pourquoi. |
| **Journal** | Le P&L jour par jour : l'app en simulation (vert) et vos trades (bleu). Ajout, import, suppression. |
| **Réglages** | Capital par crypto, notifications, thème, couleurs, langue. |

**Graphique** : à droite des bougies, le *profil de rebond*. Plus la barre est longue, plus un rebond à ce prix est probable ;
elle s'allume à partir de 80 %. Touchez un prix pour lire sa chance.

**Analyser le marché** lit cinq points (Stage 1 à 4, momentum, agitation, acheteurs ou vendeurs, repli depuis le plus haut de 24 h),
dit lesquels aident le rebond, puis donne la chance au prix actuel et ce qu'il faut faire. Le Stage est affiché pour le contexte :
testé, il ne rend pas les rebonds rapides plus sûrs.

## La stratégie (une seule)

1. Attendre la **zone** : le prix le plus haut où la chance de rebond atteint 80 %.
2. Acheter en **3 paliers** (5 500 € par défaut, soit 1 833 € chacun), espacés de 2 %.
3. Revendre chaque palier séparément, à **+2 % net** de frais.
4. Pas de rebond après **7 jours** : revendre le palier au prix du marché.

Résultats en simulation, frais compris, 5 500 € par crypto, 624 périodes de 6 mois (elles se chevauchent) de juillet 2020 à décembre 2026 :

| | Gain moyen | Périodes perdantes | Cas très défavorable (5 %) |
|---|---|---|---|
| **Zone de rebond** | **+1 170 €** | **13 %** | **−584 €** |
| La même, sans la limite de 7 jours | +1 088 € | 16 % | −1 213 € |
| Achat à chaque baisse de 2 % | +880 € | 36 % | −2 649 € |
| Acheter et garder | +2 168 € | 42 % | −2 859 € |

À chaque date, la chance est calculée avec un modèle appris seulement sur le passé. Limites : c'est une simulation, plusieurs variantes ont
été essayées sur les mêmes données, une vente sur dix se fait à perte (−9 à −11 % en moyenne), et l'ordre doit être ajusté 2 ou 3 fois par jour.
Détails : [`docs/memoire.md`](docs/memoire.md) §19. Ce n'est pas un conseil financier.

## Notifications, app fermée

GitHub Actions (`.github/workflows/alerts.yml`) calcule la zone toutes les 10 minutes environ et prévient l'iPhone quand une zone apparaît,
se déplace de plus de 2 %, ou est atteinte. À activer une fois : **Réglages → Notifications**, puis coller le code dans le secret GitHub `PUSH_CONFIG`.

## Le code

Site statique sans étape de build. `npm test` lance les tests.

| Fichier | Rôle |
|---|---|
| `rebound.js` | Chance de rebond, zone, verdict, backtest |
| `ladder.js` | Les 3 paliers, prix de vente, limite de 7 jours |
| `phase.js` | Stage 1 à 4, RSI, chasse aux stops |
| `alerts.js`, `scripts/alerts.js` | Quand notifier, et envoi |
| `okx.js`, `feed.js` | Prix OKX, bougies partagées, simulation |
| `journal.js`, `migrate.js`, `theme.js`, `i18n.js` | Journal, reprise des anciens réglages, couleurs, textes |
| `*-view.js`, `app.js` | L'écran |
| `proof.js` | Résultats longue durée (généré par `docs/recherche/scripts/rebond/preuve.js`) |

Police Archivo (licence OFL, `vendor/LICENSE-archivo.txt`). Graphiques : [TradingView Lightweight Charts™](https://www.tradingview.com/).
