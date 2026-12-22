# Analyse du backend GISNA et des écarts avec le frontend

Ce document compare le frontend `frontend/src` aux routeurs, schémas et modèles présents dans `backend`. Il décrit l’état du code lu dans le dépôt ; les routes n’ont pas été vérifiées en interrogeant une instance en cours d’exécution.

## Résumé

Le backend couvre déjà une grande partie des parcours : authentification par téléphone et mot de passe, OTP d’inscription et de récupération, catalogues de types de documents et de zones, déclarations, recherches, réclamations, paiements, réception au relais, remise physique et opérations administratives. Pour que les parcours frontend aboutissent réellement de bout en bout, il reste à exposer certaines données nécessaires et clarifier quelques transitions métier. Les actions de base de données nécessaires ou évitables sont précisées dans la section dédiée.

## Authentification téléphone + mot de passe

Le serveur implémente désormais `POST /api/auth/register`, `POST /api/auth/password/login`, le champ `purpose` des OTP, `users.password_hash`, les tentatives de connexion et `UserMeOut.has_password`. Le frontend appelle `register` à l’inscription, `password/login` à la connexion, `otp/request` avec `purpose: password_reset` pour la récupération, et renouvelle la session via `POST /api/auth/refresh` lorsqu’une requête hors authentification reçoit `401`.

### Ce qui reste ouvert côté serveur

- La route OTP génère un code et le journalise en développement ; elle n’envoie pas de SMS ou WhatsApp. L’inscription et la récupération en production dépendent encore d’un fournisseur, de ses secrets et de la délivrabilité. Ne pas renvoyer le code dans la réponse API en production.
- Les comptes déjà créés sans mot de passe doivent pouvoir en créer un après preuve OTP. Vérifier que ce parcours de premier mot de passe est bien couvert pour les comptes existants.
- Le frontend n’envoie toujours pas `device_fingerprint`.

## Catalogues publics

| Route | Écrans | Réponse |
|---|---|---|
| `GET /api/relays/catalog/document-types` | Citoyen « J’ai trouvé une pièce » (`Finder`) et « Je cherche ma pièce » (`Owner`) | Types actifs : `id`, `code`, `label_fr`, `label_wo`, `requires_nin`. Le NIN n’est exigé que pour les types qui portent ce verrou, aujourd’hui la CNI. |
| `GET /api/relays/catalog/zones` | `Finder`, `Owner` et candidature Point Relais (`ShopApply`) | Zones : `id`, `name`, `level`, `parent_id`. |

## Données de relais et carte

- `RelayOut` contient désormais `latitude`, `longitude` et `agreements`. Le helper `_serialize_relay` sait extraire ces coordonnées depuis `RelayPoint.geom`, mais `GET /api/relays` et `GET /api/relay/me` appellent encore `RelayOut.model_validate(relay)`. Cette validation ne lit pas `geom`, donc les listes publiques et le relais connecté restent sans coordonnées utilisables.
- La liste admin `GET /api/admin/relays` omet toujours latitude, longitude et horaires.
- Le frontend attend `latitude` et `longitude` dans `AppContext` et `RelayMap`. Tant que les listes ne les renvoient pas, la carte et le tri des relais les plus proches ne peuvent pas s’appuyer sur les données réelles. L’adresse reste disponible.

## Parcours et données qui restent incomplets

### Recherche et types de documents

- Le verrou NIN est porté par `DocumentTypeField` (`nin_last4`, rôle `verrou`). Le catalogue expose `requires_nin`. Les autres champs configurables ne sont toujours pas exposés, et les formulaires restent codés en dur hors de ce verrou.
- La recherche compare désormais le type, les noms normalisés avec une tolérance limitée, la date de naissance, la date d’expiration et les 4 derniers caractères du numéro. Une petite différence de nom ou d’expiration donne une correspondance possible, sans ouvrir la récupération.
- La recherche par zone applique une égalité stricte sur `zone_found_id`. Il n’y a pas de recherche par proximité géographique ou par zones parentes.

### Espace Point Relais

- `GET /api/relay/me/inventory` donne les enveloppes et les déclarations encore actives. Il fournit `secured_at` pour les déclarations, mais pas un flux complet d’opérations, les dates des enveloppes, ni les événements de remise.
- L’écran d’historique du frontend combine les réceptions datées renvoyées par l’inventaire avec les remises conservées localement sur l’appareil. Il ne s’agit donc pas d’un historique complet partagé entre appareils. Il manque une route d’activité/historique relais, idéalement paginée et avec référence, type d’opération, statut et horodatage.
- Les candidatures peuvent stocker des pièces jointes via `RelayAgreement`, mais `RelayOut` ne renvoie pas ces documents. L’espace Paramètres actif ne peut donc pas relire ou gérer les photos déjà soumises. L’édition de candidature existe, mais le frontend ne propose pas de parcours complet de modification et de renvoi après refus.

### Carte et médias

- Le backend reçoit et stocke les fichiers privés, mais `backend/app/routers/uploads.py` ne propose pas de route de consultation/téléchargement. L’administration reçoit `file_key`, mais le frontend ignore ce champ dans sa liste de justificatifs et ne peut pas afficher le document à contrôler.
- Les justificatifs de réclamation (`ClaimProof`) et les preuves de paiement (`PaymentProof`) sont deux modèles distincts. Le parcours actuel du propriétaire joint le fichier comme `ClaimProof` de type `preuve_paiement`, puis soumet le paiement sans `proof_key`. Il faut clarifier si la preuve appartient au dossier de réclamation, au paiement, ou aux deux, et faire correspondre les vues de contrôle à ce choix.

### Administration et fonctionnalités existantes non intégrées

Plusieurs routes backend existent alors que l’interface correspondante reste absente, limitée ou indique à tort que l’API n’existe pas :

| Fonction | Routes présentes | État frontend observé |
|---|---|---|
| Synthèse admin | `GET /api/admin/dashboard/summary` | `ADash` appelle cette synthèse hors démonstration. Le compteur d’incidents ouverts est affiché, mais aucun écran ne traite `POST /api/admin/incidents`. |
| Versements | `GET /api/admin/payouts`, `POST /api/admin/payouts/{id}/mark-paid` | `APayouts` liste les versements et permet à Finance de les marquer payés, avec l’avertissement que cela n’envoie pas l’argent. `destination_hash` reste inutilisable pour exécuter le virement. |
| Types de documents admin | `GET/POST/PATCH/DELETE /api/admin/document-types` | L’écran admin Documents liste les types. Le support peut en créer, les réactiver ou les masquer. Ces routes restent réservées aux rôles admin : elles ne remplacent pas le catalogue public manquant pour les citoyens. |
| Détail de candidature relais | `GET /api/admin/relay-applications/{id}` | La carte admin affiche la version et la date des pièces. `file_key` n’est pas ouvrable : aucune route de lecture de fichier privé n’existe. Finance n’a pas accès à ce détail. |
| Retraits et transactions citoyen | `POST /api/me/withdrawals`, `GET /api/me/transactions`, `GET /api/me/rewards` | Le profil affiche `GET /api/me/transactions`. Le bouton de retrait n’est pas exposé : la destination est hashée, donc une demande ne pourrait pas être payée. `GET /api/me/rewards` n’alimente pas encore l’historique des points. |
| Remboursement | `POST /api/payments/refunds/request` | Aucun parcours frontend repéré. |
| Incidents, rôles, purge | `POST /api/admin/incidents`, `POST /api/admin/incidents/{id}/resolve`, `POST /api/admin/roles/assign`, `POST /api/admin/purge/run` | Aucune interface frontend repérée. |

Les versements, retraits et opérations sensibles nécessitent bien sûr des parcours de confirmation et une présentation des réponses serveur avant leur activation dans l’interface.

## Qualité et risques techniques à traiter

1. **Données personnelles du NIN.** `FoundReport.verrou_enc` est rempli avec les quatre chiffres encodés en UTF-8, puis décodé et comparé en clair dans `verify_nin_last4`. Le nom de la colonne suggère un chiffrement qui n’est pas effectué. Cette donnée devrait être protégée par un mécanisme adapté et la comparaison devrait éviter de la relire en clair.
2. **Route de lecture qui modifie l’état.** `GET /api/claims/{id}/pass` génère un nouveau code, remplace son hash et renouvelle sa date d’expiration à chaque appel. Un GET devrait être sans effet de bord ; la réémission devrait avoir un comportement explicite afin d’éviter qu’un ancien QR soit invalidé de façon inattendue.
3. **État temporaire des uploads en mémoire.** `PENDING_UPLOADS` est un dictionnaire du processus web. Un redémarrage ou plusieurs workers peuvent perdre l’autorisation d’upload entre `presign`, l’envoi du fichier et `complete`. Les métadonnées devraient être persistées ou gérées par un stockage partagé.
4. **Contrôle de taille d’upload après lecture complète.** Le binaire est entièrement lu en mémoire avant la vérification de taille. Une limite au niveau du serveur et une lecture en flux réduiraient le risque de consommation mémoire excessive.
5. **Contrats API dupliqués.** Certaines opérations sont disponibles sous le routeur métier et sous `frontend_compat` (par exemple les dépôts et les profils). Le frontend mélange singulier/pluriel (`/api/relay/...` et `/api/relays/...`). Il faut documenter une route canonique et maintenir des contrats/schémas partagés ou générés pour éviter les divergences de types.
6. **Filtres et pagination inégaux.** Certaines listes admin acceptent `limit`/`offset`, mais le frontend ne les exploite pas ; d’autres écrans gardent uniquement un état local. Les contrats devraient préciser les filtres, l’ordre, les limites et la pagination.

## Compléments après revue des parcours frontend de bout en bout

### Connexion et session

- `frontend/src/lib/api.ts` renouvelle désormais la session avec `POST /api/auth/refresh` après un `401`, puis rejoue la requête une fois. Si le refresh échoue, les jetons sont effacés.
- `POST /api/auth/otp/request` et `POST /api/auth/register` créent le challenge et, selon la configuration, écrivent le code dans les logs de développement. Aucun fournisseur SMS/WhatsApp n’est appelé dans le backend lu. En production, l’inscription et la récupération dépendent donc d’une intégration de livraison OTP qui reste à faire. Le frontend affiche cette dépendance.
- Le flux OTP accepte `platform` côté frontend et backend, mais le frontend n’envoie pas `device_fingerprint`. Si l’identification, la limite de tentatives ou la gestion des appareils doit s’appuyer dessus, il faut connecter le champ et définir ses règles.

### Parcours « J’ai trouvé une pièce »

1. Le chargement des types et zones est bloqué par les deux routes catalogue absentes décrites plus haut.
2. Après sélection, `POST /api/deposits` existe et reçoit les informations principales. Le frontend collecte la date d’expiration et des coordonnées de découverte dans `attributes`, mais le moteur de recherche n’utilise pas ces informations ; seul le hash de la date de naissance sert de critère départageant aujourd’hui.
3. Le dépôt renvoie un identifiant et un code. La liste `/api/me/pieces` existe, mais le frontend conserve principalement le dépôt le plus récent dans son état global ; le suivi complet dépend de l’écran citoyen et de la forme exacte de `MyPiecesOut`.

À faire côté serveur : exposer les catalogues et leurs champs, documenter le format des attributs et décider quelles informations participent vraiment à la recherche. Les règles ne doivent pas faire croire au citoyen qu’une date d’expiration est comparée si elle ne l’est pas.

### Parcours « Je cherche ma pièce » et réclamation

- Le même blocage de catalogues empêche le formulaire de recherche connecté de démarrer.
- `/api/claims/search`, `/api/claims`, `/api/claims/{id}/verify-nin` et `/api/claims/{id}/status` sont présents. La recherche ne rapproche cependant les documents que par type, noms normalisés, zone égale et date de naissance hachée. La date d’expiration et les autres `attributes` du frontend sont enregistrés mais ignorés par la comparaison.
- La vérification du NIN intervient après la création de la réclamation. Une saisie erronée laisse donc un dossier créé et incrémente ses tentatives ; le frontend doit présenter explicitement cet état et permettre de reprendre le dossier plutôt que de relancer une recherche qui pourrait en créer un autre.
- Le frontend impose actuellement les mêmes champs de saisie pour tous les documents. Le modèle `DocumentTypeField` permettrait une configuration par type, mais il faut ajouter les données de champs initiales et les routes de lecture avant de rendre le formulaire réellement dynamique.

### Paiement, justificatifs et Pass

- Le frontend fixe le prix à `2 500 FCFA`, tandis que `FeeConfig` contient le tarif effectif. Aucune route ne renvoie le tarif actif au frontend. Surtout, `PaymentSubmitIn` accepte tout montant positif et `submit_payment` ne le compare pas au tarif attendu ; la validation crédite ensuite le montant soumis. Il faut exposer le tarif actif et calculer/refuser côté serveur tout montant qui ne correspond pas à la configuration applicable à la réclamation.
- Le frontend téléverse la capture puis la crée comme `ClaimProof` de type `preuve_paiement`; il ne transmet pas `proof_key` à `POST /api/payments/submit`. Le backend peut donc avoir une preuve de réclamation sans ligne correspondante dans `PaymentProof`. Définir une seule source métier de vérité ou créer explicitement les deux relations avec les mêmes règles de purge.
- L’admin reçoit `file_key` dans la réponse de `/api/admin/proofs`, mais le contexte frontend l’élimine et aucun endpoint privé de lecture de fichier n’existe. L’agent ne peut pas inspecter la capture avant d’approuver ou rejeter. Ajouter un endpoint de consultation temporaire, authentifié et autorisé, puis conserver `file_key` dans le type et l’écran admin.
- À la validation d’un paiement, `verify_payment` passe directement la réclamation à `pass_emis`, alors que l’émission effective dépend aussi du dépôt sécurisé et des justificatifs approuvés. Le frontend recharge ensuite les réclamations et tente de lire le Pass sur la seule base de ce statut, ce qui peut provoquer une réponse `409` prématurée. Le statut devrait représenter une transition réelle ; sinon le frontend doit se baser uniquement sur `ClaimStatusOut.pass_available`.
- `GET /api/claims/{id}/pass` génère un nouveau code et remplace son hash à chaque lecture. Il peut donc invalider un QR précédent. Il faut définir une émission/réémission explicite et la rendre cohérente avec les rechargements du contexte frontend.
- **Le code du Pass n’est pas vérifié lors de la remise.** `ShopB` envoie `pass_code` à `POST /api/relays/handovers/complete`, mais `_execute_handover` ne reçoit pas ce code et ne compare jamais sa valeur au `claim.pass_code_hash`. La route de remise par dépôt accepte aussi un code facultatif sans le valider. Le backend contrôle l’état du dossier, l’expiration et la pièce, mais pas la possession du Pass : un responsable du relais associé (ou un administrateur Support autorisé) ayant l’identifiant d’une réclamation éligible pourrait la remettre sans connaître le code. Vérifier le Pass côté serveur avant de créer le `Handover`, et tester les deux routes.
- Le scanner frontend transmet comme `pass_code` toute la chaîne QR `GISNA:PASS:<claim_id>:<pass_code>`, tandis que le modèle serveur est nommé comme s’il attendait le code seul. Définir un format contractuel : soit le client extrait et envoie le code seul, soit le backend parse et vérifie explicitement le payload complet, lié au `claim_id`. Ne pas compter sur l’identifiant du dossier comme preuve d’authenticité.
- Le paiement est confirmé manuellement par Finance. Aucun rapprochement automatique Wave/Orange Money n’est présent ; l’interface l’indique. Pour automatiser ce flux, il faudra une intégration fournisseur, des webhooks idempotents et la vérification de signature, en plus des routes actuelles.

### Point Relais, stock et historique

- Le frontend utilise `GET /api/relay/me/inventory` pour séparer les enveloppes et les déclarations à réceptionner. Les statuts doivent rester la source de vérité : une déclaration `en_attente_depot` ne doit pas compter en stock avant `POST /api/relay/deposits/{id}/receive`.
- L’écran `ShopHistory` ne peut montrer qu’un sous-ensemble : `secured_at` de l’inventaire et les remises mises en cache localement. Il manque une route persistante et paginée d’historique. `StatusEvent`, `EnvelopeEvent` et `Handover` existent déjà et peuvent servir à constituer cet historique ; il faut vérifier que toutes les transitions les alimentent de façon cohérente.
- Le profil relais actif n’a pas de route dédiée de modification : `PATCH /api/relay-applications/me` refuse un relais actif. Le formulaire de candidature charge les photos, mais `RelayOut` ne restitue pas les références de `RelayAgreement`. Pour gérer réellement nom, adresse, position, horaires et photos après activation, il faut des opérations de lecture/mise à jour du relais et de ses documents.
- À l’approbation d’une candidature, le rôle relais est ajouté côté serveur, mais le frontend conseille de se déconnecter/reconnecter pour recharger les rôles. Prévoir un rafraîchissement de `/api/auth/me` et du contexte après décision, ou expliquer clairement cette reprise de session.

### Admin, wallet et opérations d’argent

- Le tableau de bord admin lit `GET /api/admin/dashboard/summary` hors démonstration. Les incidents ouverts restent un compteur : il n’existe pas d’écran pour les créer ou les clôturer.
- Les API de versements sont branchées en lecture et en marquage manuel. `GET /api/admin/payouts` ne renvoie que l’identifiant de compte, le montant, le fournisseur et les statuts. Le modèle `PayoutItem` ne garde que `destination_hash`, impossible à utiliser pour exécuter ou rapprocher un versement. Pour de vrais virements sortants, il faut une destination récupérable de manière sécurisée (par exemple donnée chiffrée ou jeton fournisseur), son cycle de vie et une migration de base de données ; un hash seul ne suffit pas.
- `POST /api/admin/payouts/{id}/mark-paid` enregistre une déclaration manuelle de paiement, mais ne transfère pas l’argent au fournisseur. L’écran le dit explicitement. L’exécution et le rapprochement automatique restent absents.
- Le profil citoyen affiche l’historique renvoyé par `GET /api/me/transactions`. Le retrait n’est pas proposé dans l’interface tant que la destination n’est pas récupérable : appeler `POST /api/me/withdrawals` créerait une demande que Finance ne peut pas payer. Il faudra alors montrer le solde insuffisant et l’état du versement. `GET /api/me/rewards` peut alimenter l’historique des Points Teranga, qui reste calculé localement à partir du solde déjà chargé.
- Le numéro de paiement GISNA est une variable frontend `VITE_GISNA_PAYMENT_PHONE`, sans source serveur ni lien avec le fournisseur. Le prix, le numéro destinataire et la configuration tarifaire peuvent diverger. Les informations de paiement devraient venir d’une configuration serveur publique contrôlée.

### Préférences, alertes et notifications

- Langue et thème sont stockés dans `localStorage`. Ils fonctionnent sur le navigateur courant, mais ne sont pas synchronisés avec `User.locale` ni conservés dans le compte. Si les préférences doivent suivre l’utilisateur entre appareils, utiliser le champ `locale` existant et ajouter un stockage serveur pour le thème (ou une table de préférences).
- Les modèles `SearchAlert` et `Notification` existent mais aucune route frontend/backend de consultation, gestion ou envoi n’a été repérée. Si l’objectif inclut les alertes lorsqu’une pièce correspond et le suivi des notifications, ces parcours restent à construire.

## Modifications de base de données : nécessaires ou non

| Besoin | Migration de schéma ? | Précision |
|---|---|---|
| Lire les types de documents, champs et zones | Non pour les tables ; données à vérifier | `document_types`, `document_type_fields` et `zones` existent déjà. Ajouter les routes. Vérifier que `seed.py` remplit les `DocumentTypeField` nécessaires ; la table vide rendrait le formulaire dynamique inutilisable. |
| Afficher les coordonnées réelles sur les cartes | Non | Les coordonnées sont déjà dans `RelayPoint.geom`. Convertir le point en latitude/longitude dans les schémas de sortie. |
| Historique de dépôts et remises | Probablement non | `StatusEvent`, `EnvelopeEvent` et `Handover` existent. Ajouter les routes et les événements manquants. Une table `relay_operations` ne serait nécessaire que si ces tables ne peuvent pas porter le contrat d’historique souhaité. |
| Lire les fichiers privés | Non | `file_key` existe déjà. Ajouter une route sécurisée de téléchargement/URL temporaire et conserver la clé dans les réponses frontend nécessaires. |
| Lire le tarif actif | Non | `FeeConfig` existe ; ajouter la route de lecture et faire valider le montant par le serveur. |
| Renouveler le token | Non | La table `sessions` et `POST /api/auth/refresh` existent. Le client API utilise désormais le refresh token. |
| Valider le Pass à la remise | Non | `Claim.pass_code_hash` et `pass_expires_at` existent ; transmettre le format prévu et vérifier le code côté serveur avant toute remise. |
| Protéger les 4 chiffres du NIN | Pas forcément de colonne nouvelle | `verrou_enc` peut stocker une valeur protégée, mais les lignes existantes contiennent du texte encodé en clair. Il faut une migration de données/backfill ou invalider et redéclarer les anciens verrous ; ne jamais interpréter l’encodage UTF-8 comme un chiffrement. |
| Récupérer/émettre un Pass de façon stable | Selon le comportement choisi | Pour une émission unique et une réémission explicite, les colonnes de hash/expiration existantes peuvent suffire. Pour relire le même code après coup, le hash ne permet pas de le retrouver : il faut soit stocker le secret chiffré, soit ajouter une table de Pass avec hash, dates, révocation et historique. |
| Exécuter les retraits automatiquement | Oui, si la destination demandée doit être conservée | `account_id` permet de retrouver le compte, mais `destination_hash` ne révèle pas un numéro de destination éventuellement différent. Ajouter une destination chiffrée ou un identifiant/token fournisseur et prévoir une migration ; ne pas remplacer le hash par un numéro en clair. |
| Synchroniser les préférences entre appareils | Facultatif | `User.locale` existe déjà pour la langue. Le thème nécessiterait un champ ou une table de préférences si cette persistance devient une exigence. |

## Routes principales déjà couvertes

Ces routes relient les parcours principaux du frontend au backend :

- Authentification : `/api/auth/register`, `/api/auth/password/login`, `/api/auth/otp/request`, `/api/auth/otp/verify`, `/api/auth/refresh`, `/api/auth/me`, `/api/auth/logout`.
- Catalogues : `/api/relays/catalog/document-types`, `/api/relays/catalog/zones`.
- Déclaration et suivi : `POST /api/deposits`, `GET /api/me/pieces`, réception relais `/api/relay/deposits/{id}/receive`.
- Recherche/réclamation : `/api/claims/search`, `/api/claims`, `/api/claims/{id}/verify-nin`, `/api/claims/{id}/status`, `/api/claims/{id}/pass`, `/api/claims/{id}/proofs`.
- Paiement : `/api/payments/submit`, `/api/payments/{id}/verify`.
- Point Relais : `/api/relay/me`, `/api/relay/me/inventory`, `/api/relays/handovers/complete`.
- Contrôle admin : `/api/admin/payments`, `/api/admin/proofs`, `/api/admin/document-types`, `/api/admin/relay-applications/{id}`, décisions de paiement, justificatif et candidature relais.

## Ordre de traitement suggéré

1. Vérifier les données de `DocumentTypeField` si les formulaires doivent devenir dynamiques par type.
2. Exposer la géolocalisation depuis `geom` et fournir la configuration tarifaire effective.
3. Rendre le refresh de session opérationnel et connecter un fournisseur OTP pour les environnements de production.
4. Donner à l’administration accès sécurisé aux justificatifs et aligner le parcours ClaimProof/PaymentProof.
5. Rendre cohérents les statuts paiement, justificatif, dépôt et Pass ; définir explicitement réémission et rapprochement fournisseur.
6. Ajouter l’historique relais et connecter les écrans existants aux API admin, wallet et payouts déjà disponibles.
7. Traiter le stockage sensible du NIN et l’état temporaire des uploads ; prévoir une migration de données du verrou existant.
8. N’ajouter des migrations de schéma que pour les besoins identifiés du Pass récupérable, d’une destination de retrait sécurisée ou de préférences synchronisées.
9. Ajouter une vérification d’intégration qui compare les chemins/méthodes frontend aux routes OpenAPI backend et couvre les parcours de bout en bout.

## Revue ergonomie frontend

Le frontend a été repris pour que les écrans suivent le geste de l’utilisateur. Le backend n’a pas été modifié. Les contournements d’interface ci-dessous restent incomplets tant que le serveur ne fournit pas les contrats correspondants.

- Les catalogues `GET /api/relays/catalog/document-types` et `GET /api/relays/catalog/zones` alimentent désormais les formulaires citoyens et la candidature Point Relais.
- La date d’expiration n’est plus obligatoire dans les formulaires, parce que la recherche ne la compare pas. Elle peut encore être envoyée dans `attributes`. Le serveur doit dire quelles données départagent vraiment une pièce, puis le formulaire ne doit demander que celles-là.
- L’itinéraire d’un Point Relais est masqué lorsque `latitude` et `longitude` sont absentes. `_serialize_relay` sait les extraire de `geom`, mais les listes ne l’appellent pas encore. La carte admin le signale lorsque les coordonnées manquent.
- L’inventaire relais renvoie `document_type_id`. L’écran affiche « Document déclaré » quand cette valeur est un identifiant. Il manque un libellé lisible (`CNI`, `Passeport`, etc.) dans la réponse.
- L’historique Point Relais reste partiel : réceptions datées plus remises conservées sur l’appareil. Il faut une route d’activité paginée, partagée entre appareils.
- Le tarif de 2 500 FCFA et le numéro de paiement restent des valeurs du frontend. Il faut une configuration publique du tarif actif et du numéro destinataire, et refuser côté serveur un montant qui ne correspond pas.
- Le renouvellement de session via `POST /api/auth/refresh` est branché dans `frontend/src/lib/api.ts`.
- L’inscription appelle `POST /api/auth/register`. L’envoi réel du code OTP reste à faire côté serveur.
- Les types de documents admin sont gérés dans l’écran Documents. Les citoyens lisent les types actifs via `GET /api/relays/catalog/document-types`.
- La consultation des fichiers privés, justificatifs et conventions de candidature n’a pas d’URL de lecture. L’administration voit qu’une pièce existe, sans pouvoir l’ouvrir.
- La remise contrôle l’état du dossier, mais le serveur ne compare toujours pas le code du Pass. L’écran demande la référence et le code avec les mêmes libellés que le Pass citoyen ; la vérification doit se faire avant de créer le `Handover`.
- Un relais déjà actif ne se modifie pas depuis Paramètres, car `PATCH /api/relay-applications/me` refuse ce cas. Il manque une lecture et une mise à jour du relais actif, y compris ses photos.
- Les incidents admin n’ont pas d’écran. Le tableau de bord en montre seulement le nombre.
