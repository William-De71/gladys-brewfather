# Gladys Brewfather

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-brewfather?sort=semver)](https://github.com/William-De71/gladys-brewfather/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-brewfather/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-brewfather/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Brewfather pour Gladys Assistant](cover.jpg)

Intégration externe [Gladys Assistant](https://gladysassistant.com) pour **Brewfather**, l'application de brassage amateur : les relevés de votre densimètre (iSpindel, Tilt, RAPT Pill, Float…), vos brassins et leur profil de fermentation. Elle utilise l'API officielle Brewfather v2 avec votre propre clé, et ajoute des déclencheurs de scène (fermentation stable, nouvelle étape du profil pour piloter une chambre de fermentation, rappel de houblonnage à cru…), des actions de scène et des widgets.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Sans lien avec Brewfather. **Pas encore testée avec un vrai compte Brewfather** : les requêtes suivent la documentation officielle de l'API Brewfather. L'usage de l'API suit les [API Terms of Service de Brewfather](https://docs.brewfather.app/legal/api-terms-of-service).

## Fonctionnalités

- **Un appareil par densimètre**, gardé d'un brassin à l'autre : densité, température du moût, alcool, température de l'étape en cours du profil de fermentation, brassin et étape.
- Les brassins relevés toutes les 5 à 30 minutes : une liste plus un dernier relevé par brassin actif, bien en dessous des 500 appels par heure autorisés par Brewfather (le widget d'état les compte).
- **6 déclencheurs de scène**, **2 actions de scène** et **3 widgets** (ci-dessous), un bouton **Tester la connexion**.
- Limites de Brewfather respectées : un 429 attend son `Retry-After`, un droit manquant n'est jamais réessayé en boucle.
- Quatre langues partout : anglais, français, allemand, espagnol.

## Fonctionnement

![Architecture : le densimètre envoie ses relevés à Brewfather ; le conteneur de l'intégration y lit les brassins et les relevés et donne à Gladys appareils, événements de scène et widgets (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[conteneur gladys-brewfather]
  I -- "densimètres, états modifiés, événements de scène, widgets" --> G
  I -- "GET /v2/batches toutes les 5-30 min (Basic identifiant + clé)" --> B[API Brewfather]
  I -- "GET /v2/batches/:id/readings/last par brassin actif" --> B
  H[Densimètre : iSpindel, Tilt, RAPT…] -- "relevé toutes les ~15 min" --> B
  S[(/data/state.json)] -- "références des déclencheurs, densité sur 7 jours" --> I
```

D'un relevé à une scène :

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant B as API Brewfather
  participant H as iSpindel
  H->>B: relevé 1.014, 19,4 °C
  I->>B: GET /v2/batches, puis readings/last du #12 Pale Ale
  B-->>I: Fermentation, DI 1.052, profil Primary 19 °C, iSpindel GREEN
  I->>G: appareils découverts (iSpindel GREEN)
  U->>G: Découverte, ajoute « iSpindel GREEN »
  G->>I: appareil créé
  I->>G: densité 1.014, alcool 5, profil 19 °C…
  Note over I: jour 7 : le profil passe à « Diacetyl rest 21 °C »
  I->>G: événement de scène fermentation_step_started (21 °C)
  G->>G: la scène règle la chambre de fermentation à 21 °C
```

### Transport

`transports: ["cloud"]` : chaque requête part vers `api.brewfather.app` avec votre identifiant et votre clé ; Gladys ne parle jamais au densimètre. `/data` garde les références des déclencheurs, les densimètres vus et la densité des 7 derniers jours de chaque brassin.

## Appareils et fonctionnalités

| Fonctionnalité        | Catégorie / type                 | Unité | Remarques                         |
| --------------------- | -------------------------------- | ----- | --------------------------------- |
| Densité (SG)          | `counter-sensor` / `decimal`     | —     | Gladys n'a pas d'unité de densité |
| Température du moût   | `temperature-sensor` / `decimal` | °C    | du densimètre                     |
| Alcool (% vol.)       | `counter-sensor` / `decimal`     | —     | (DI − SG) × 131,25                |
| Température du profil | `temperature-sensor` / `decimal` | °C    | l'étape en cours du profil        |
| Brassin               | `text` / `text`                  | —     | « #12 Pale Ale · Fermentation »   |
| Étape de fermentation | `text` / `text`                  | —     | « Primary · 19 °C »               |

L'identifiant externe vient du type et du nom du densimètre dans ses relevés (`ispindel:GREEN`). Toutes les fonctionnalités sont en lecture seule.

## Déclencheurs, actions de scène et widgets

![Illustration générée des trois widgets : les fermentations, la courbe de densité d'un brassin et la connexion à l'API Brewfather — pas une capture d'écran](docs/assets/widgets.fr.png)

Widgets :

- **Fermentations** : les brassins en fermentation et en garde, densité, température, alcool, une pastille (fermente, stable, garde, sans relevé), détails au toucher (DI, densité finale attendue, atténuation, étape, étape suivante, prochain rappel, densimètre), **Actualiser**.
- **Courbe de densité** : la densité d'un brassin depuis son début, avec densité, alcool et atténuation actuels. Réglage : le densimètre (vide : le premier brassin en fermentation).
- **Brewfather** : brassins en cours, connexion, dernier relevé, appels de l'heure face aux 500 autorisés, **Actualiser**.

Déclencheurs : le statut d'un brassin change (dans Brewfather, jamais par Gladys), la fermentation est stable, une étape de fermentation commence, un rappel de brassin arrive, un densimètre n'envoie plus rien, envoie de nouveau.

Actions : changer le statut d'un brassin (par densimètre ou numéro, droit « Edit Batches »), relever Brewfather.

Exemples :

- Quand une étape de fermentation commence → régler le thermostat de la chambre de fermentation sur la température de l'étape.
- Quand la fermentation est stable → notifier densité et alcool, passer le brassin en garde.
- Quand un rappel de houblonnage à cru arrive → notifier.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (les instances plus anciennes ne peuvent pas l'installer).
- Une offre Brewfather avec l'API, et un densimètre qui envoie ses relevés à Brewfather.
- Une clé de Brewfather, Paramètres → API keys, droit « Read Batches » (et « Edit Batches » pour l'action de statut), et l'identifiant utilisateur affiché.

## Installation

- **Depuis le store** : Intégrations → Brewfather → Installer.
- **Depuis l'URL du dépôt** : Intégrations → intégration externe → `https://github.com/William-De71/gladys-brewfather`.
- **Mode développeur** : lancez `npm start` avec les variables données par Gladys (voir Développement).

## Configuration

| Champ ou bouton                 | Défaut      | Rôle                                                         |
| ------------------------------- | ----------- | ------------------------------------------------------------ |
| Identifiant utilisateur         | —           | Obligatoire, affiché dans Brewfather, Paramètres → API keys  |
| Clé d'API                       | —           | Obligatoire, secrète : jamais réaffichée, jamais journalisée |
| Intervalle de relevé            | 10 min      | 5, 10, 15 ou 30 minutes                                      |
| Densité stable après            | 48 h        | Durée du déclencheur « fermentation stable »                 |
| Sans relevé après (heures)      | 3           | Le déclencheur « un densimètre n'envoie plus rien »          |
| Langue des textes des appareils | automatique | Noms des fonctionnalités, textes du brassin et de l'étape    |
| Tester la connexion             | —           | Relève les brassins et liste ceux en cours                   |

## Utilisation

1. Collez l'identifiant et la clé, puis cliquez sur **Tester la connexion** (Intégrations → Brewfather → Configuration).
2. **Découverte**, puis ajoutez vos densimètres.
3. Ajoutez les widgets **Fermentations**, **Courbe de densité** et **Brewfather** à un tableau de bord.
4. Construisez vos scènes avec les déclencheurs et les actions.

## Développement

```bash
npm install
npm test                       # node --test, ne touche jamais au réseau
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<langue>.png
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` (donnés par Gladys en mode développeur), et l'intégration lit `TZ` (les dates des widgets). `DEBUG=gladys-integration-sdk` affiche les journaux du SDK.

Les tests couvrent le client d'API (identifiants Basic, pagination, 401 / 403 / 429 avec Retry-After / 5xx, API injoignable, identifiants bizarres tenus hors des URL, espacement), le modèle de données (densités, alcool, atténuation, étapes du profil, rappels, densité stable), les appareils (champs exigés par la Découverte, couples catégorie / type, unités), les déclencheurs, les widgets (`validateWidgetContent`), le manifeste, les quatre langues, le script de release, et toute l'intégration face au faux Gladys du SDK et à une fausse API (densimètres, déclencheurs, actions, cache de la courbe, clé refusée, droit manquant, 429, redémarrage). `test/structure.test.js` fige toutes les clés stockées par les utilisateurs.

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version depuis les [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (mineure avant 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l'image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l'image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l'utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` montre la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l'environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run lancé depuis une autre branche ne l'obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l'image) pour terminer une release.
- Après la première release, rendez le paquet `ghcr.io` public (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez un problème avec les versions de Gladys et de l'intégration, votre densimètre, le résultat de « Tester la connexion » et les journaux de l'intégration. Ne collez jamais votre clé d'API.

## Contribuer

Issues et pull requests bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d'ouvrir une pull request, et gardez inchangés tous les identifiants externes et clés stockées (voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. La clé d'API est un champ `secret` : jamais journalisée, jamais écrite dans `/data`, envoyée seulement à `api.brewfather.app` en HTTPS. L'intégration ne demande que les droits qu'elle utilise. Révoquez la clé dans Brewfather, Paramètres → API keys, pour couper l'accès à tout moment.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d'écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png` (identifiant, clé et « Tester la connexion »), `discovery.png`, `device.png` (un densimètre), `scene.png`.

## Licence

[Apache License 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). Brewfather est une marque de Warpkode AS. Les faits sur l'API viennent de la documentation officielle de l'API Brewfather ; aucun code n'a été copié. Merci à la documentation et au SDK de Gladys.
