# Brewfather

## Présentation

Cette intégration amène vos brassins **Brewfather** dans Gladys : les relevés de votre densimètre (iSpindel, Tilt, RAPT Pill, Float, Plaato…), le profil de fermentation du brassin et ses rappels. Elle utilise l'**API officielle Brewfather v2**, avec votre identifiant utilisateur et une clé d'API que vous créez dans Brewfather.

- Un appareil Gladys par **densimètre**, gardé d'un brassin à l'autre : densité (SG), température du moût, alcool, température de l'étape en cours du profil de fermentation, le brassin et l'étape en toutes lettres.
- Des déclencheurs de scène (statut d'un brassin changé, fermentation stable, étape de fermentation commencée, rappel de brassin, densimètre muet ou de retour) et des actions de scène (changer le statut d'un brassin, relever maintenant).
- Trois widgets de tableau de bord : les brassins en fermentation et en garde, la courbe de densité d'un brassin, et la connexion.

**Transport : cloud.** Votre densimètre envoie ses relevés à Brewfather ; Gladys les y lit toutes les 5 à 30 minutes (10 par défaut), jamais sur le densimètre lui-même. Vos données de brassage sont déjà chez Brewfather ; l'intégration n'ajoute que la copie gardée par Gladys.

Sans lien avec Brewfather. Pas encore testée avec un vrai compte Brewfather : merci de signaler ce qui marche et ce qui ne marche pas.

![Illustration générée des trois widgets : les fermentations (Pale Ale à 1.014, 19,4 °C, 5 % vol. ; Oatmeal Stout en garde), la courbe de densité de la Pale Ale avec sa densité, son alcool et son atténuation, et la connexion à l'API Brewfather — pas une capture d'écran](https://raw.githubusercontent.com/William-De71/gladys-brewfather/main/docs/assets/widgets.fr.png)

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent.
- Un compte Brewfather dont l'offre inclut l'API, et un densimètre qui envoie ses relevés à Brewfather (réglé dans Brewfather, Paramètres → Intégrations).
- Une **clé d'API** : dans Brewfather, ouvrez **Paramètres → API keys**, créez une clé avec le droit **Read Batches** (ajoutez **Edit Batches** si une scène doit changer le statut d'un brassin), et notez l'**identifiant utilisateur** affiché. Gardez une clé pour Gladys seule : vous pourrez la révoquer à tout moment sans toucher à vos autres outils.

## Configuration

Dans Gladys, ouvrez **Intégrations → Brewfather** :

| Champ                           | Description                                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Identifiant utilisateur         | Affiché dans Brewfather, Paramètres → API keys.                                                       |
| Clé d'API                       | Droit « Read Batches » (et « Edit Batches » pour l'action de statut). Envoyée à Brewfather seulement. |
| Intervalle de relevé            | Toutes les 5, 10, 15 ou 30 minutes (10 par défaut). Brewfather autorise 500 appels par heure.         |
| Densité stable après            | 24, 48 ou 72 heures (48 par défaut) : la durée du déclencheur « fermentation stable ».                |
| Sans relevé après (heures)      | 1 à 48 (3 par défaut) : le déclencheur « un densimètre n'envoie plus rien ».                          |
| Langue des textes des appareils | Noms des fonctionnalités, textes du brassin et de l'étape ; automatique par défaut.                   |

Cliquez sur **Tester la connexion** : l'intégration lit vos brassins et liste ceux en cours avec leur densimètre. Ouvrez ensuite l'onglet **Découverte** et ajoutez vos densimètres : rien n'est créé sans vous. Un densimètre apparaît dès qu'il a envoyé un relevé à un brassin en fermentation ou en garde.

## Utilisation

### Appareils

| Fonctionnalité        | Type Gladys                 | Remarques                                                             |
| --------------------- | --------------------------- | --------------------------------------------------------------------- |
| Densité (SG)          | Compteur, sans unité        | Le dernier relevé, par ex. 1.014 (Gladys n'a pas d'unité de densité). |
| Température du moût   | Capteur de température (°C) | Mesurée par le densimètre.                                            |
| Alcool (% vol.)       | Compteur, sans unité        | (DI − SG) × 131,25, avec la DI mesurée (sinon celle prévue).          |
| Température du profil | Capteur de température (°C) | La température de l'étape en cours du profil de fermentation.         |
| Brassin               | Texte                       | « #12 Pale Ale · Fermentation », ou « Aucun brassin en cours ».       |
| Étape de fermentation | Texte                       | « Primary · 19 °C ».                                                  |

L'étape du profil est calculée depuis la date de début de fermentation et la durée de chaque étape (rampe puis durée), comme Brewfather les planifie.

### Widgets du tableau de bord

- **Fermentations** : chaque brassin en fermentation ou en garde avec sa densité, sa température et son alcool, une pastille (fermente, stable, garde, sans relevé). Touchez un brassin pour ses détails : style, densités initiale et finale attendue, atténuation, jours de fermentation, étape jusqu'à quand, étape suivante, prochain rappel, densimètre et sa batterie. **Actualiser** relève maintenant.
- **Courbe de densité** : la densité d'un brassin depuis son début (300 points au plus), avec sa densité, son alcool et son atténuation actuels. Choisissez le densimètre dans les réglages du widget ; vide, le premier brassin en fermentation.
- **Brewfather** : les brassins en fermentation et en garde, l'état de la connexion, le dernier relevé, les appels de la dernière heure face aux 500 autorisés, un bouton **Actualiser**.

### Scènes

Déclencheurs :

- **Le statut d'un brassin change** (peut être limité à un statut) : dans Brewfather, jamais par Gladys elle-même. Variables : brassin, numéro, statut, statut précédent.
- **La fermentation est stable** (par densimètre) : la densité a varié de 0,001 au plus sur la durée de la configuration. Variables : densité, alcool, atténuation.
- **Une étape de fermentation commence** (par densimètre) : une nouvelle étape du profil, avec sa température et la précédente.
- **Un rappel de brassin arrive** (peut être limité à un type : houblonnage à cru, embouteillage, fin de fermentation…).
- **Un densimètre n'envoie plus rien** / **envoie de nouveau** (par densimètre) : aucun relevé pendant la durée de la configuration alors que son brassin est actif.

Actions :

- **Changer le statut d'un brassin** : le brassin d'un densimètre, ou un brassin récent par son numéro (droit « Edit Batches » ; sorties : nom du brassin, statut).
- **Relever Brewfather** : sorties : brassins en fermentation et en garde.

Exemples :

- Quand une étape de fermentation commence → régler le thermostat de la chambre de fermentation sur {{triggerEvent.data.target_temperature}} °C.
- Quand la fermentation est stable → notifier « {{triggerEvent.data.batch_name}} est terminé : {{triggerEvent.data.gravity}}, {{triggerEvent.data.abv}} % vol. », et passer le brassin en garde.
- Quand un rappel « houblonnage à cru » arrive → notifier « C'est l'heure du dry hop de {{triggerEvent.data.batch_name}} ».
- Quand un densimètre n'envoie plus rien → alerte : sa batterie est sans doute vide.

### Transport

Le catalogue affiche le badge **cloud** : chaque requête part vers `api.brewfather.app` avec votre identifiant et votre clé. L'intégration ne fait que lire vos brassins et relevés, et ne change le statut d'un brassin que si une scène le demande ; rien ne part chez l'auteur de l'intégration ni vers un autre service, et ce qu'elle garde (la densité des 7 derniers jours, pour les déclencheurs) reste dans votre Gladys. L'usage de l'API suit les [conditions d'utilisation de l'API Brewfather](https://docs.brewfather.app/legal/api-terms-of-service).

## Dépannage

- **« Brewfather refuse l'identifiant ou la clé d'API »** : vérifiez les deux dans Paramètres → API keys, ou créez une nouvelle clé.
- **« Droit manquant »** : la clé n'a pas « Read Batches » ; créez une clé avec ce droit. Sans « Edit Batches », seule l'action de statut échoue.
- **Aucun densimètre dans la Découverte** : le densimètre doit avoir envoyé un relevé à un brassin en fermentation ou en garde ; un relevé manuel n'a pas de densimètre.
- **« Trop de requêtes »** : la clé est partagée avec d'autres outils ; l'intégration attend le temps demandé par Brewfather. Donnez à Gladys sa propre clé.
- **Pastille « Sans relevé »** : le densimètre n'a rien envoyé depuis la durée de la configuration (batterie, Wi-Fi, envoi réglé sur un autre brassin).
- Signalez un problème sur [GitHub](https://github.com/William-De71/gladys-brewfather/issues) avec votre version de Gladys, la version de l'intégration et le résultat de « Tester la connexion ».
