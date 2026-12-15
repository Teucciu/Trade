# Détecteur de zones d'achat / vente (BTC, ETH) — design

## Intention
Outil d'aide à l'analyse : repérer en direct, sur BTC et ETH, les zones de demande
(achat) et d'offre (vente) pour décider où entrer et sortir. Pas de passage d'ordres.

## Objectifs
- Graphique en bougies en temps réel, BTC/USDT et ETH/USDT, unités 5m / 15m / 1h / 4h / 1j.
- Détection automatique des zones : base de 1 à 5 bougies d'hésitation suivie d'un départ
  violent (bougie de grande amplitude par rapport à l'ATR). Départ haussier → zone d'achat,
  baissier → zone de vente.
- Une zone est invalidée dès qu'une clôture la traverse ; elle disparaît alors.
- Note de fiabilité (0–100) : force du départ, zone encore jamais retestée, peu de bougies dans la base.
- Panneau latéral : zones les plus proches du prix, distance en %.
- Alerte sonore et visuelle quand le prix entre dans une zone.

## Non-objectifs
- Pas d'ordres automatiques, pas de compte, pas de clé d'API.
- Pas d'autres marchés (forex, actions) dans cette version.

## Contraintes
- Rien à installer : un fichier HTML qu'on ouvre dans le navigateur.
- Données : API publique Binance (REST pour l'historique, WebSocket pour le direct),
  avec repli sur les points d'accès « market data » de Binance (data-api.binance.vision).

## Approches envisagées
1. **Page web en un seul fichier (retenue)** : aucune installation, direct gratuit via Binance.
2. Script Python avec graphique : demande d'installer Python et des bibliothèques.
3. Indicateur TradingView (Pine Script) : nécessite un compte TradingView et sort du dépôt.

## Laissé au développeur
- Bibliothèque de graphique : TradingView Lightweight Charts (CDN), zones dessinées sur un calque.
- Seuils exacts de détection, réglables dans l'interface.
