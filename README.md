# Képi Roulette

Roulette russe burlesque entre collègues d'une gendarmerie de campagne fictive. De 2 à 6 joueurs, en ligne, dans le navigateur.

## Jouer sur ton ordinateur

Il faut [Node.js 22 ou plus récent](https://nodejs.org).

```bash
npm install
npm run dev
```

Ouvre http://localhost:5173. Pour jouer seul, crée un salon et ajoute des bots. Pour simuler plusieurs joueurs, ouvre d'autres onglets.

## Mettre en ligne

GitHub Pages ne peut héberger que des pages statiques. Le serveur de jeu tourne donc ailleurs, ici sur Render.

### 1. Mettre le code sur GitHub

Crée un dépôt vide et **public** (GitHub Pages est payant sur un dépôt privé), puis :

```bash
git remote add origin https://github.com/manu28046/kepi-roulette.git
git push -u origin main
```

Tant que l'adresse du serveur n'est pas renseignée, le workflow lance seulement les tests.

### 2. Lancer le serveur sur Render

1. Sur https://render.com, connecte-toi avec GitHub.
2. Choisis **New > Blueprint**, puis ton dépôt. Render lit `render.yaml`.
3. Note l'adresse obtenue, du type `https://kepi-roulette-xxxx.onrender.com`.

Cette adresse permet déjà de jouer : le serveur sert aussi le jeu. L'étape 3 ajoute la version GitHub Pages.

### 3. Publier sur GitHub Pages

1. Mets l'adresse Render dans `client/.env.production` (`VITE_SERVER_URL=https://...`) et pousse.
2. Le workflow teste le code, puis publie le jeu sur la branche `gh-pages`.
3. Si la page n'apparaît pas, va dans **Settings > Pages** et choisis la branche `gh-pages`.

Le jeu est alors sur `https://manu28046.github.io/kepi-roulette/`. Chaque `git push` relance les tests et met tout à jour.

### À savoir sur l'offre gratuite de Render

- Le serveur s'endort après 15 minutes sans activité. Le premier joueur attend environ une minute ; le jeu l'en informe.
- Les parties vivent en mémoire : un redémarrage ou un `git push` pendant une partie l'interrompt.

## Organisation

| Dossier | Rôle |
| --- | --- |
| `shared/` | Types, constantes, objets, personnages, messages |
| `server/src/engine/` | Moteur de règles pur, sans réseau ni horloge |
| `server/src/BrigadeRoom.ts` | Salons Colyseus, chrono, déconnexions, vues privées |
| `server/src/bot.ts` | Bots : ils ne voient que ce qu'un joueur verrait |
| `client/src/ui/` | Menus et interface (React) |
| `client/src/scene/` | Scène 3D (React Three Fiber) |
| `client/src/director.ts` | Enchaînement des animations |

Les réglages faciles à changer (PV, durée du tour, proportion de balles) sont dans `shared/src/constants.ts`, les durées d'animation dans `shared/src/protocol.ts`.

## Sécurité

Le client n'envoie que des intentions. Le serveur valide, tire au sort avec un générateur cryptographique et envoie à chaque joueur **sa propre vue**. L'ordre des balles n'est jamais transmis. L'inventaire exact, la Lampe et l'Éthylotest ne partent que vers le joueur concerné.

## Tests

```bash
npm test           # règles, 4 000 parties simulées, vrais clients réseau
npm run typecheck
```

Le dossier `tools/` contient les scripts Python optionnels (Playwright) qui génèrent les vignettes et jouent une partie dans de vrais navigateurs.

## Choix de règles

Points que le cahier des charges laissait ouverts :

- Premier joueur tiré au sort ; entre un tiers et deux tiers de balles réelles.
- Dernière balle à blanc sur soi : la nouvelle manche démarre normalement, sans rejouer.
- Les effets en attente survivent au changement de manche et ne se cumulent pas.
- Gendarme en carton : un seul rebond, jamais vers son propriétaire, consommé même à blanc. Dévié à blanc sur le tireur, il ne le fait pas rejouer.
- Garde à vue : la cible doit rejouer un tour avant d'y retourner.
- Le sandwich périmé peut éliminer. Les soins sont refusés à 4 PV.
- Carnet de PV : la cible peut utiliser ses objets avant de se tirer dessus.
- Le chrono s'arrête pendant les animations. Les 2 minutes d'absence repartent à zéro à chaque déconnexion.
- Quitter volontairement une partie élimine aussitôt.
