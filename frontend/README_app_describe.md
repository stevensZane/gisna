# GISNA — Description de l’application et parcours utilisateurs

Ce document décrit les parcours UX de la première démonstration locale. Il ne décrit pas le contrat actuel de l’API.

Pour lancer l’application, lire [README.md](./README.md). Pour le comportement réel du serveur, des identifiants de documents et de la recherche, lire [backend/readme_backend.md](../backend/readme_backend.md). Les étapes ci-dessous qui parlent d’OTP `1234`, de PIN admin, de données uniquement dans le navigateur ou d’un NIN unique ne sont plus la source de vérité.

## 1. Présentation du produit

GISNA est une application mobile/PWA qui facilite la restitution sécurisée et discrète des pièces d’identité perdues au Sénégal. Le service met en relation :

- le **citoyen trouveur**, qui signale une pièce et la dépose dans un Point Relais ;
- le **citoyen propriétaire**, qui recherche sa pièce et la récupère après vérification ;
- le **responsable de Point Relais**, qui sécurise physiquement la pièce et la remet à la bonne personne ;
- l’**administrateur**, qui supervise les paiements, justificatifs, relais et versements.

La pièce est remise **nue par le trouveur** au Point Relais. Le responsable la place ensuite dans une enveloppe GISNA et la conserve jusqu’au retrait.

## 2. État de la version actuelle

- Application React 18, TypeScript, Vite, Tailwind CSS et React Router.
- PWA configurée avec `vite-plugin-pwa` et Workbox.
- Les données et actions métier sont locales au navigateur, principalement dans `src/context/AppContext.tsx`.
- Les préférences, comptes de démonstration, candidatures et photos de boutique, dépôts, demandes de paiement/justificatif, décisions admin, soldes et inventaires sont persistés dans `localStorage` sur cet appareil. Ce stockage ne remplace ni une base de données ni une synchronisation entre appareils; il n’est pas chiffré.
- Utiliser uniquement des noms, numéros, références et images de test. Ne jamais saisir de vraies pièces d’identité, de vrais codes NIN ou des références de paiement réelles.
- Les écrans caméra, lecture de code, paiement, envoi d’OTP, correspondance et vérification d’identité sont des simulations ou des confirmations manuelles. Aucun SMS, paiement, téléversement de justificatif ou contrôle d’identité réel n’est effectué.
- Les traitements visuels qui prennent un instant (compression des photos, scan et simulations de justificatif/capture) affichent un indicateur de chargement. Les validations locales immédiates ne simulent pas d’attente.
- Les notifications de confirmation sont compactes et adaptées à la largeur de l’écran; elles ne servent pas de seul retour après une validation admin.
- La carte est schématique et utilise des Points Relais de démonstration.
- Les couleurs sont centralisées dans `src/config/colors.ts`. Les composants partagés sont dans `src/components/ui/`.

### Démarrer et vérifier

Depuis `frontend/` :

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm run preview
```

Le build effectue le contrôle TypeScript puis produit l’application et son service worker.

## 3. Organisation technique

```text
src/
  app/            App.tsx (routes), routes.ts (écrans, URL, profils)
  components/
    layout/       coque de l’application et navigations par profil
    map/          carte schématique des Points Relais
    ui/           boutons, cartes, écrans, logo et états verrouillés
  config/         palette GISNA
  context/        état local et actions de démonstration
  data/           Points Relais et niveaux Teranga de démonstration
  i18n/           libellés français et wolof
  lib/            formatage et point d’entrée API futur
  pages/
    citizen/      parcours citoyen
    shop/         parcours responsable de Point Relais
    admin/        parcours administrateur
  types/          modèles et contrat du contexte applicatif
```

Les routes sont centralisées dans `src/app/routes.ts`.

| Profil | Routes principales |
|---|---|
| Citoyen | `/accueil`, `/carte`, `/connexion`, `/trouveur`, `/proprietaire`, `/paiement`, `/pass`, `/pieces`, `/profil` |
| Responsable de Point Relais | `/boutique`, `/boutique/scan`, `/boutique/depot`, `/boutique/retrait`, `/boutique/options`, `/boutique/verification` |
| Administrateur | `/admin/connexion`, `/admin`, `/admin/paiements`, `/admin/justificatifs`, `/admin/carte`, `/admin/versements`, `/admin/options` |

Les écrans `/boutique/depot` et `/boutique/retrait` sont des étapes opérationnelles internes accessibles depuis **Opérations**; ce ne sont pas des onglets persistants. La navigation du responsable comprend Accueil, Opérations et Options. Le citoyen dispose des onglets Accueil, Carte, Mes Pièces et Profil / Teranga.

## 4. Parcours commun et connexion

### Première ouverture

1. La page d’accueil publique permet de choisir **Citoyen** ou **Responsable de Point Relais**.
2. Le rôle choisi est mémorisé localement.
3. L’utilisateur suit le parcours de connexion simulé puis est redirigé vers l’accueil de son profil.
4. Aucun lien administrateur n’est affiché sur l’accueil public. L’accès de démonstration se fait directement par `/admin/connexion`.

### Authentification de démonstration

- Le parcours citoyen/responsable collecte un numéro puis simule le choix SMS/WhatsApp. Saisir le code de démonstration `1234`; aucun OTP n’est envoyé.
- La récupération de compte n’est pas proposée tant qu’il n’y a pas de backend. Le NIN ou l’identité ne sont pas vérifiés à la connexion.
- L’accès administrateur utilise un PIN de démonstration (`123457`) dans le frontend.
- Les contrôles de rôle et redirections sont côté client seulement : ils ne constituent pas une autorisation sécurisée.

**Ne pas utiliser ces mécanismes pour protéger des données ou opérations réelles.** En production, l’authentification, les rôles et les permissions doivent être vérifiés par le backend.

### Inscription responsable de Point Relais

Après la saisie de son nom et de son numéro, une personne qui s’inscrit comme responsable renseigne le nom et l’adresse de sa boutique, puis fournit :

- un selfie du responsable (capture avant) ;
- une photo de la façade ou de la boutique (capture arrière).

La demande reste en attente et l’accès aux opérations est bloqué jusqu’à l’examen des éléments par un administrateur dans **Carte / Points Relais**. L’administrateur peut approuver ou refuser la demande. Après approbation, le compte peut accéder aux opérations du relais. Pour tester seul le profil sans passer par l’écran admin, le responsable peut utiliser **Simuler l’approbation et ouvrir le profil** depuis l’écran d’attente. Cette action de démonstration marque localement le relais comme approuvé sur cet appareil; elle ne constitue pas une vérification réelle.

Dans cette démonstration, les images sont redimensionnées/compressées dans le navigateur et conservées avec la demande dans `localStorage`; elles ne sont envoyées à aucun serveur. Une demande trop volumineuse ou un fichier qui ne peut pas être lu est refusé avec un message d’erreur. Après l’envoi, le responsable est redirigé vers `/boutique/verification`. La déconnexion ferme la session, mais conserve la demande et les images dans le navigateur. Lors d’une nouvelle connexion avec le même numéro et le profil responsable, l’application retrouvée peut être modifiée depuis le parcours de connexion : le nom, l’adresse et les photos sont préremplis, puis la demande est renvoyée pour examen. Modifier ou renvoyer une demande la remet en attente. Tant que le relais n’est pas approuvé, les routes opérationnelles du profil boutique redirigent vers l’écran de vérification. Après approbation, le responsable peut accéder à l’accueil du relais.

L’état et les images de démonstration ne sont partagés qu’au sein du même navigateur et peuvent être effacés avec ses données locales. La demande est retrouvée par numéro de téléphone; pour tester plusieurs responsables, utiliser des numéros distincts. Cette étape ne constitue pas une vérification d’identité ou d’existence commerciale réelle. La validation backend, la conservation sécurisée des pièces et la notification du responsable restent à définir.

## 5. Parcours citoyen

### A. Trouver une pièce — déclaration par le trouveur

1. Depuis l’accueil, le citoyen choisit **J’ai trouvé une pièce**.
2. Il sélectionne le type de document et choisit une image de test.
3. La démonstration floute visuellement tout l’aperçu après un court délai; elle ne détecte pas les zones sensibles, n’extrait aucune donnée et ne protège pas réellement une pièce.
4. Il visualise la carte et les Points Relais proches, puis sélectionne le relais où il remettra la pièce.
5. Il choisit la gratification : prime de transport ou don citoyen en Points Teranga.
6. L’application affiche un **code de dépôt** et les consignes. Le trouveur se présente au relais avec la pièce **nue**.
7. Le responsable du Point Relais saisit ce code, met la pièce dans une enveloppe GISNA et la conserve.

Dans le frontend, un seul dépôt de démonstration est suivi localement à la fois. Il ne peut pas être remplacé tant qu’il est en attente ou sécurisé; il faut le terminer avant d’en créer un autre. Le code, l’état et le relais destinataire sont contrôlés localement, mais ne sont pas enregistrés dans un backend.

### B. Rechercher une pièce — parcours du propriétaire

1. Depuis l’accueil, le citoyen choisit **J’ai perdu ma pièce**.
2. Il indique prénom, nom, date de naissance, zone approximative et date indicative de perte.
3. La correspondance de démonstration n’apparaît que pour le profil fictif **Fatou Sarr**, née le **12/04/1995**, si un dépôt est déjà sécurisé dans la zone sélectionnée (comparée à l’adresse du relais).
4. Le parcours demande de confirmer la date de naissance. Aucune photo de pièce n’est affichée.
5. Pour réclamer la pièce, le testeur saisit quatre chiffres fictifs et choisit un type de justificatif.
6. Il saisit une référence fictive et utilise les actions de simulation pour le justificatif et la capture.
7. La demande de paiement et le type de justificatif sont enregistrés localement pour examen dans les files administrateur; aucun fichier de paiement ou justificatif n’est transmis.
8. Le Pass n’est disponible qu’après approbation locale du paiement **et** du justificatif, et si le dépôt est déjà sécurisé.
9. Le propriétaire se rend au Point Relais avec le code ou le QR du dépôt. Le responsable retrouve l’enveloppe, vérifie physiquement son identité par rapport à la pièce originale, puis lui remet la pièce.

La **déclaration de perte n’est pas demandée** comme justificatif. La case de contrôle d’identité au relais est une confirmation manuelle de démonstration; elle ne vérifie pas une pièce d’identité réelle.

### C. Paiement et Pass

- Le montant affiché est de **2 500 FCFA**. Aucun paiement réel ne doit être effectué; Wave et Orange Money ne sont que des choix de démonstration.
- La capture et le justificatif sont simulés; l’administrateur ne voit que les champs de démonstration. Valider la demande ne confirme aucun transfert.
- Le Pass présente un code, un QR, le Point Relais, l’itinéraire et des consignes.
- Le format du QR de démonstration est `GISNA:DEPOT:<code>`.
- Le code du Pass est celui du dépôt sécurisé, ce qui permet au responsable de retrouver cette enveloppe dans le même navigateur. L’association multi-utilisateur et multi-dépôt devra être faite et autorisée côté backend.

### D. Mes pièces, profil et paramètres

**Mes Pièces** permet de consulter les statuts de dépôt et de récupération : à déposer, sécurisée, restituée, Pass prêt ou récupérée selon les données locales.

Le **Profil / Teranga** regroupe identité simplifiée, Wallet, historique de transactions et progression Teranga. L’écran Paramètres garde les préférences sous forme de lignes compactes dépliables :

- langue : français ou wolof ;
- apparence : thème clair ou sombre ;
- déconnexion. La récupération de compte n’est pas proposée avant l’ajout d’un backend.

Le Wallet et les retraits sont simulés; aucun transfert n’est effectué. Les préférences et les données de démonstration restent dans le navigateur et ne sont pas synchronisées.

## 6. Parcours responsable de Point Relais

### Accueil et navigation

L’accueil affiche le Point Relais actif, le nombre d’enveloppes en stock, le Wallet de démonstration et un accès aux opérations. La barre du bas contient :

- **Accueil**
- **Opérations**
- **Options**

### Opération 1 : enregistrer une pièce reçue

1. Le trouveur remet la pièce nue au responsable.
2. Le responsable choisit **Enregistrer une pièce reçue**.
3. Il saisit le code de dépôt fourni par le trouveur. Le bouton de démonstration remplit le code local; aucun lecteur caméra réel n’est branché.
4. Le frontend vérifie que le code correspond au dépôt local et que son statut est `pending`.
5. Le responsable confirme la mise de la pièce dans une enveloppe GISNA et son stockage au relais.
6. Le dépôt passe à `secured`; le stock local est mis à jour.

### Opération 2 : remettre une pièce à son propriétaire

1. Le propriétaire présente soit le code de dépôt, soit le QR code qui contient le même code.
2. Le responsable choisit **Remettre une pièce**, puis saisit le code (ou utilise le remplissage de démonstration).
3. Si le code correspond à une enveloppe en statut `secured`, le frontend affiche le dépôt retrouvé.
4. Le responsable vérifie physiquement l’identité du propriétaire en la comparant à la pièce originale et confirme ce contrôle dans l’interface.
5. Il confirme la remise. Le dépôt passe à `returned`; le stock et le Wallet de démonstration sont mis à jour.
6. Un second retrait est refusé pour éviter une double remise/crédit.

La case de vérification est une confirmation explicite du responsable, pas une vérification d’identité numérique. Le scanner affiché est visuel/simulé; la saisie manuelle reste disponible. Le dépôt ne peut être enregistré ou remis que par le profil du Point Relais choisi lors de sa création. Le stock du tableau de bord agrège les relais; le stock et le Wallet de l’accueil du responsable sont propres à son relais.

### Options du Point Relais

La page **Options** présente le compte connecté, le statut et les informations du Point Relais, les préférences compactes de langue et d’apparence ainsi que la déconnexion. Pour une demande créée localement, le responsable peut ouvrir sa demande et modifier les informations ou les photos; son nouvel envoi la remet en attente. Une approbation simulée depuis l’écran d’attente permet de tester les opérations sans administrateur. Aucune notification n’est envoyée par serveur.

## 7. Parcours administrateur

L’administrateur accède directement à `/admin/connexion`; le portail n’est pas annoncé sur l’écran public. Le PIN de test est `123457`, vérifié côté frontend uniquement.

Après connexion, la navigation donne accès à :

- **Tableau de bord** : indicateurs de stock, paiements et justificatifs à traiter, relais, versements et métriques de démonstration.
- **Paiements** : consultation des preuves et approbation ou refus.
- **Justificatifs** : consultation et approbation ou refus des justificatifs.
- **Carte / Points Relais** : visualisation et validation ou refus des relais en attente. Pour une candidature de démonstration, l’administrateur peut examiner le selfie du responsable et la photo de la boutique soumis à l’inscription.
- **Versements** : suivi de montants statiques de démonstration et marquage local comme payé. Cette liste n’est pas reliée aux Wallets des Points Relais et aucun transfert n’est effectué.
- **Options** : nom de démonstration, langue, apparence et déconnexion. Les préférences sont locales; les alertes et la gestion sécurisée des comptes nécessitent un backend et ne sont pas proposées ici.

Toutes les listes et décisions sont locales. Le masquage du lien admin et le PIN de test ne sécurisent pas l’accès; le backend devra appliquer une authentification forte, des rôles et une journalisation des actions.

Après une décision sur un paiement ou un justificatif, l’interface ouvre **Traités** et laisse la demande visible avec son statut **Validé** ou **Rejeté**. La validation d’un Point Relais met à jour son statut directement sur sa fiche et dans la liste de la carte. Ces retours dans le contenu remplacent une grande notification flottante et facilitent la vérification de l’action. Marquer un versement comme payé met également à jour son état dans la liste. Les notifications restantes s’affichent sous forme compacte; elles peuvent signaler les erreurs de stockage ou d’autres retours ponctuels.

### Scénario de test complet sur un seul appareil

1. Créer un profil responsable avec un numéro de test distinct et une adresse contenant **Liberté 6**. Utiliser des images de test et saisir le code de connexion `1234`.
2. Depuis l’écran d’attente, choisir **Simuler l’approbation et ouvrir le profil**. Le relais est alors actif uniquement dans le stockage local de ce navigateur.
3. Se déconnecter, choisir **Citoyen**, puis dans **J’ai trouvé une pièce**, choisir une image de test, ce relais actif et une gratification. Garder le code de dépôt affiché.
4. Se déconnecter, se reconnecter au profil responsable avec son numéro de test et le code `1234`, puis ouvrir **Opérations / Enregistrer une pièce reçue**. Le bouton de démonstration remplit le code en attente; confirmer la mise en enveloppe.
5. Se déconnecter, choisir **Citoyen** et rechercher le profil fictif Fatou Sarr (date de naissance `12/04/1995`) dans la zone qui correspond à l’adresse du relais. Saisir quatre chiffres fictifs, choisir les actions de simulation du justificatif et de capture, une référence fictive, puis envoyer la demande.
6. Ouvrir directement `/admin/connexion`, saisir le PIN `123457`, puis approuver la demande dans **Paiements** et **Justificatifs**. Ces validations sont locales et ne vérifient aucun paiement réel.
7. Se déconnecter et revenir au profil citoyen. Dans **Mes Pièces**, ouvrir le Pass; son QR contient le même code que le dépôt.
8. Revenir au profil responsable concerné, ouvrir **Opérations / Remettre une pièce**, remplir le code de démonstration, confirmer le contrôle manuel et valider la remise. Le stock du relais et les soldes de démonstration sont mis à jour localement.

Utiliser le même navigateur pendant ce parcours. La déconnexion change de profil, mais ne supprime pas les données locales; effacer les données du site réinitialise la démonstration. Ne pas utiliser de vraies pièces, images, références de paiement ou sommes d’argent.

## 8. Modèle métier et intégration backend future

Le frontend expose actuellement ses états/actions via `useA()` dans `src/context/AppContext.tsx`. Les types partagés sont dans `src/types/index.ts`; `src/lib/api.ts` est le point d’entrée prévu pour les échanges réseau. Conserver des opérations à entrées explicites (par exemple code de dépôt) facilite le remplacement des actions locales par des appels API.

Le backend devra notamment relier explicitement :

- un utilisateur et son rôle ;
- une déclaration de pièce et son code de dépôt ;
- le dépôt, le Point Relais, l’enveloppe et son historique d’état ;
- une recherche propriétaire et ses critères de distinction ;
- le paiement, la preuve et la validation ;
- le Pass/QR, qui doit référencer le **même code de dépôt** présenté au relais ;
- la vérification d’identité et la remise, atomiques et non répétables ;
- la gratification, le Wallet et les versements.

Les opérations sensibles (validation, remise, crédit, déduplication, autorisation) doivent être autoritatives côté serveur. Les états du navigateur ne doivent pas être considérés comme fiables.

## 9. Évolutions nécessaires avant une mise en production

- Ajouter API/backend, base de données, authentification réelle et autorisations par rôle.
- Remplacer OTP, lecture QR/caméra, capture/validation de paiement et données de carte simulés.
- Associer sans ambiguïté le Pass du propriétaire au dépôt exact et gérer plusieurs dépôts simultanés.
- Rendre la remise atomique et idempotente côté serveur; journaliser les contrôles et mouvements de stock.
- Définir la politique de conservation/suppression des données et sécuriser les documents et images.
- Faire relire et compléter les libellés wolof par un locuteur natif.
