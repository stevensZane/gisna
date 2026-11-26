# GISNA — Description complète de l’application

Ce document sert de guide de reprise pour toute personne ou IA prenant en charge le projet. Il décrit l’application telle qu’elle existe actuellement dans le dépôt.

## 1. Objectif du produit

GISNA est une application PWA mobile destinée à aider à retrouver des pièces d’identité perdues au Sénégal de façon sécurisée et discrète.

Le parcours repose sur trois profils :

- **Citoyen** : rechercher une pièce perdue, signaler une pièce trouvée, suivre les dépôts, payer les frais de récupération et consulter son Pass.
- **Boutiquier** : gérer les dépôts et retraits des enveloppes depuis un Point Relais.
- **Administrateur** : superviser les paiements, justificatifs, Points Relais et versements.

Le domaine métier principal est la mise en relation privée entre un propriétaire de pièce d’identité et un trouveur, via des boutiques multiservices partenaires appelées Points Relais.

## 2. Technologies utilisées

- React 18
- TypeScript
- Vite
- React Router DOM
- Tailwind CSS
- lucide-react
- vite-plugin-pwa / Workbox
- QRCode Generator

Le frontend se lance avec `npm run dev` sur `http://localhost:5173` en développement.

Commandes principales :

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm run preview
```

La commande `npm run build` exécute le typecheck puis construit l’application PWA.

## 3. Structure du projet

```text
src/
  app/
    App.tsx          Configuration des routes React
    routes.ts        Table centrale des écrans, chemins et rôles
  components/
    layout/          Coque générale, navigation, onglets administrateur
    map/             Carte schématique des Points Relais
    ui/              Composants génériques : boutons, cartes, écran, logo, verrou
  config/
    colors.ts        Palette graphique centrale
  context/
    AppContext.tsx   État global temporaire et actions métier
  data/
    levels.ts        Niveaux Teranga
    relays.ts        Points Relais de démonstration
  i18n/
    dict.ts          Libellés français/wolof
  lib/
    api.ts           Point d’entrée futur du backend
    format.ts        Utilitaires d’affichage
  pages/
    Roles.tsx        Sélection initiale du rôle
    citizen/         Parcours citoyen
    shop/            Parcours boutiquier
    admin/           Parcours administrateur
  types/
    index.ts         Types, modèles et contrat du contexte
```

## 4. Architecture actuelle

### Routes

Les routes sont centralisées dans `src/app/routes.ts`. Chaque écran possède :

- une clé TypeScript
- un chemin URL
- un mode/rôle associé

Routes citoyennes :

- `/accueil`
- `/carte`
- `/connexion`
- `/trouveur`
- `/proprietaire`
- `/paiement`
- `/pass`
- `/pieces`
- `/profil`

Routes boutiquier :

- `/boutique`
- `/boutique/scan`
- `/boutique/depot`
- `/boutique/retrait`

Routes administrateur :

- `/admin`
- `/admin/paiements`
- `/admin/justificatifs`
- `/admin/carte`
- `/admin/versements`

La racine `/` affiche normalement l’onboarding de choix du rôle pour un nouvel utilisateur.

### État global

`src/context/AppContext.tsx` contient l’état applicatif et expose les actions à travers `useA()`. Il contient notamment :

- la langue
- le thème
- le statut authentifié
- le rôle
- le téléphone
- le Wallet citoyen
- les points Teranga
- les dépôts
- les récupérations
- les paiements
- les justificatifs
- les Points Relais
- les versements
- les transactions

Il contient aussi des données locales simulant les futures données backend. Aucun serveur n’est encore requis pour les workflows actuels.

## 5. Parcours utilisateur

### Première ouverture

Lorsqu’un utilisateur arrive pour la première fois :

1. Il voit la page de choix du rôle.
2. Il peut choisir Citoyen, Boutiquier ou Administrateur.
3. Le rôle choisi est mémorisé.
4. Il est envoyé vers la connexion/inscription correspondante.

Les retours sont redirigés vers l’accueil correspondant au rôle authentifié.

### Connexion

Le parcours de connexion est actuellement un OTP simulé :

- saisie du numéro avec indicatif sénégalais
- choix WhatsApp ou SMS
- saisie d’un code à quatre chiffres
- validation locale

Le code réel n’est pas envoyé par le backend : un code correctement composé de quatre chiffres déclenche actuellement l’authentification simulée.

### Accès selon le rôle

La redirection vérifie le rôle mémorisé et l’écran demandé. Un utilisateur authentifié ne doit pas pouvoir basculer librement vers une interface d’un autre rôle depuis l’interface utilisateur.

Cette vérification côté frontend est uniquement une protection de navigation. Elle ne constitue pas une vraie autorisation serveur.

## 6. Fonctionnalités citoyennes

### Accueil citoyen

Propose deux actions principales :

- rechercher une pièce perdue
- signaler une pièce trouvée

Elle affiche également les informations réseau, le nombre de pièces sécurisées et permet d’accéder à la carte.

### Recherche privée

Le citoyen peut saisir :

- prénom
- nom
- date de naissance
- zone approximative
- date indicative

L’application cherche une correspondance dans une donnée locale simulée. Elle ne publie ni photo ni données personnelles sur une liste publique.

Si une correspondance existe, le parcours propose ensuite :

1. verrouillage par les quatre derniers chiffres du NIN
2. justificatif de perte
3. selfie de vérification
4. paiement séquestre
5. génération du Pass de récupération

### Dépôt d’une pièce trouvée

Le citoyen trouveur peut :

- photographier/simuler une pièce
- masquer automatiquement les zones sensibles
- choisir une zone
- choisir une gratification
- sélectionner un Point Relais
- obtenir un code de dépôt

Il peut sélectionner une prime de transport ou un don citoyen donnant des points Teranga.

### Paiement

Le paiement de récupération est actuellement simulé :

- montant : 2 500 FCFA
- moyens : Wave ou Orange Money
- ajout d’une capture
- saisie d’une référence
- envoi pour validation
- statut en attente, confirmé ou refusé

### Pass de récupération

Après confirmation, l’application propose un Pass contenant notamment :

- un identifiant
- un QR code
- les informations du Point Relais
- l’itinéraire
- les consignes de sécurité

Le pass permet au propriétaire d’être accompagné jusqu’au retrait de son enveloppe.

### Mes pièces

Cette page fait apparaître les dépôts ou récupérations suivis par le compte citoyen :

- en attente de dépôt
- sécurisée
- restituée
- prête à récupérer
- récupérée

### Profil et paramètres

Le profil citoyen affiche :

- identité simplifiée
- numéro masqué
- Wallet
- historique des transactions
- Points Teranga
- niveaux et progression
- langue
- apparence

Paramètres disponibles :

- Français ou Wolof
- mode clair ou mode sombre

La langue et le thème sont persistés dans le navigateur.

## 7. Fonctionnalités boutiquier

### Accueil Point Relais

Affiche :

- la boutique sélectionnée
- son statut actif
- l’action de scan
- le stock d’enveloppes
- le Wallet de la boutique

### Scan

Permet de simuler la lecture :

- d’une enveloppe déposée
- d’un Pass de récupération

### Dépôt

Le boutiquier peut :

- enregistrer un numéro de dépôt
- photographier l’enveloppe scellée
- valider la mise en stock
- obtenir un reçu numérique

### Retrait

Lors d’un retrait :

- le pass est vérifié
- l’enveloppe est remise au propriétaire
- la transaction est clôturée
- le Wallet de la boutique peut être crédité de 500 FCFA

## 8. Fonctionnalités administrateur

### Tableau de bord

Présente :

- le nombre d’enveloppes en stock
- les paiements à valider
- les justificatifs à valider
- les Points Relais actifs
- les indicateurs d’activité
- les revenus et versements

### Paiements

Permet de consulter les preuves de paiement et de valider ou rejeter chaque transaction.

### Justificatifs

Permet de consulter les justificatifs de perte et de valider ou rejeter leur usage dans le processus de récupération.

### Carte des Points Relais

Affiche une carte schématique des relais avec les statuts actifs ou en validation.

### Versements

Présente les bénéficiaires à payer et permet de marquer un versement comme effectué.

## 9. Internationalisation

Le dictionnaire français/wolof se trouve dans `src/i18n/dict.ts`.

Les libellés sont stockés sous la forme suivante :

```ts
cle: ['Français', 'Wolof']
```

Certains libellés peuvent être des fonctions pour injecter des valeurs dynamiques.

Si une traduction Wolof n’existe pas, le français est conservé.

## 10. Thèmes clair et sombre

Le thème sélectionné est persisté dans `localStorage` sous `gisna-theme`.

Il est appliqué à la racine HTML par :

```ts
document.documentElement.dataset.theme = theme;
document.documentElement.style.colorScheme = theme;
```

Le mode sombre utilise des surcharges CSS globales pour les fonds blancs, fonds sable, texte, bordures et formulaire.

Point d’attention : plusieurs composants peuvent encore contenir des couleurs non centralisées ou des contrastes à vérifier lors des prochaines étapes visuelles.

## 11. Persistance actuelle

Les données suivantes sont enregistrées dans le `localStorage` du navigateur :

| Clé | Contenu |
|---|---|
| `gisna-role` | rôle sélectionné : none, cit, shop ou admin |
| `gisna-authed` | booléen indiquant si l’utilisateur a terminé la connexion simulée |
| `gisna-phone` | numéro saisi |
| `gisna-name` | nom complet saisi après vérification |
| `gisna-deposit` | suivi local du dépôt citoyen |
| `gisna-recovery` | suivi local de la récupération et de sa date de suppression |
| `gisna-lang` | fr ou wo |
| `gisna-theme` | light ou dark |

Ces valeurs permettent de conserver la session et les préférences après rechargement.

**Important** : elles ne constituent pas une authentification sécurisée. Un utilisateur peut modifier ces valeurs depuis les outils développeur du navigateur.

À terme, remplacer au minimum :

- `gisna-authed` par une session ou un jeton sécurisé fourni par le backend
- `gisna-role` par le rôle renvoyé et vérifié côté serveur
- les données métier locales par des données récupérées depuis une API

Ne jamais faire confiance au seul rôle présent dans `localStorage` pour autoriser une opération sensible.

## 12. État visuel et responsive

L’application est conçue comme une PWA mobile-first.

Particularités :

- viewport avec `viewport-fit=cover`
- largeur proche d’un téléphone sur ordinateur
- adaptation plein écran sur les petits téléphones
- encoches prises en compte dans l’en-tête et la barre du bas
- hauteur dynamique `100dvh`
- suppression des barres de défilement décoratives
- boutons adaptés au toucher

Le cadre `.phone` se trouve dans `src/index.css`.

L’interface utilise principalement :

- coins arrondis
- cartes blanches
- vert Baobab pour les actions principales
- orange Teranga pour les accents
- fond Sable
- bleu Nuit pour le texte principal

Le logo fourni est actuellement chargé depuis `public/gisna-logo.png` par le composant `src/components/ui/Logo.tsx`.

## 13. PWA

La configuration PWA se trouve dans `vite.config.ts`.

Elle génère :

- un manifeste web
- une icône 192 × 192
- une icône 512 × 512
- une icône maskable 512 × 512
- un service worker
- mise à jour automatique du service worker

La PWA est configurée en mode écran autonome et en portrait.

Elle utilise actuellement le mode hors ligne principalement pour conserver l’application installée et les données locales déjà chargées dans `localStorage`. Un affichage du profil indique la disponibilité réseau en temps réel. Le mode hors ligne actuel ne garantit pas encore la synchronisation d’une action créée hors réseau ; cette synchronisation devra être implémentée avec une file d’attente et le backend.

## 14. Ancienne logique retirée

Les éléments suivants ont été supprimés ou ne doivent plus être exposés :

- barre supérieure permettant de changer artificiellement de rôle
- bouton « Rôles », « Citoyen », « Boutiquier » ou « Admin » comme navigation libre
- accès citoyen vers l’admin depuis le paiement pour simuler la validation
- sélecteur vocal/language directement affiché sur l’accueil
- boutons d’aide vocale sur l’accueil
- textes principaux désignant le produit comme un prototype

Les mécanismes internes temporaires peuvent rester dans le code pendant le développement, mais ils ne doivent pas être proposés comme fonctionnalité utilisateur finale.

## 15. A faire pour passer en véritable production

Priorités techniques :

1. Ajouter un backend réel avec base de données et API.
2. Remplacer l’OTP simulé par un service SMS/WhatsApp sécurisé.
3. Ajouter des comptes, sessions ou jetons sécurisés.
4. Vérifier les rôles et autorisations côté serveur.
5. Ajouter une vraie gestion des pièces, dépôts, retraits, paiements et preuves.
6. Protéger les données personnelles et les photos.
7. Ajouter les permissions d’accès caméra et géolocalisation.
8. Remplacer la carte schématique par une vraie carte.
9. Ajouter une gestion de logs, erreurs, monitoring et reprise des opérations.
10. Ajouter les tests unitaires, intégration et parcours end-to-end.
11. Relire les traductions Wolof avec des locuteurs natifs.
12. Ajouter une gestion complète du compte, déconnexion, récupération de compte et suppression des données.

Priorités métier :

- conformité légale liée aux données d’identité
- chiffrement ou stockage contrôlé des pièces d’identité
- traçabilité des dépôts et retraits
- anti-fraude sur les paiements
- vérification réelle des justificatifs
- délai de rétention et suppression des données
- responsabilités des Points Relais
- politiques de contestation et de litige

## 16. Convention pour reprendre le développement

Lors d’une reprise ou d’une modification importante :

- centraliser les routes dans `src/app/routes.ts`
- conserver les écrans dans `src/pages/<rôle>/`
- utiliser `useA()` pour l’état métier partagé
- utiliser les composants de `src/components/ui/kit.tsx`
- utiliser `Screen` pour les écrans avec en-tête, contenu déroulant et footer
- conserver les couleurs dans `src/config/colors.ts`
- ne pas créer une nouvelle source de persistance parallèle
- ne pas exposer les rôles ou capacités via des boutons publics
- tester les petits téléphones, grands écrans, thèmes clair/sombre et parcours par rôle

## 17. Point d’entrée technique pour une nouvelle IA

Commencer par lire :

1. `src/app/routes.ts`
2. `src/app/App.tsx`
3. `src/context/AppContext.tsx`
4. `src/types/index.ts`
5. `src/pages/`
6. `src/components/layout/Shell.tsx`
7. `src/i18n/dict.ts`
8. `src/index.css`

Le plus important à comprendre est que l’application est actuellement fonctionnelle comme prototype PWA local. L’état, les rôles, l’authentification simulée et les données métier doivent être remplacés progressivement par une vraie API. Le frontend est cependant déjà organisé autour des parcours et contraintes du produit cible.
