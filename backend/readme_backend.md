# Analyse du backend GISNA et des écarts avec le frontend

Ce document compare le frontend `frontend/src` aux routeurs, schémas et modèles présents dans `backend`. Il décrit l’état du code lu dans le dépôt ; les routes n’ont pas été vérifiées en interrogeant une instance en cours d’exécution.

## Résumé

Le backend couvre déjà une grande partie des parcours : authentification OTP, déclarations, recherches, réclamations, paiements, réception au relais, remise physique et opérations administratives. Pour que les parcours frontend aboutissent réellement de bout en bout, il reste à combler les catalogues manquants, exposer certaines données nécessaires, connecter les écrans aux API déjà présentes et clarifier quelques transitions métier. Les actions de base de données nécessaires ou évitables sont précisées dans la section dédiée.

## Routes appelées par le frontend mais absentes du backend

| Route appelée | Écrans | Conséquence |
|---|---|---|
| `GET /api/relays/catalog/document-types` | Citoyen « J’ai trouvé une pièce » (`Finder`) et « Je cherche ma pièce » (`Owner`) | Le sélecteur de type de document reste vide. Dans `Finder`, le bouton Continuer reste désactivé. |
| `GET /api/relays/catalog/zones` | `Finder`, `Owner` et candidature Point Relais (`ShopApply`) | Les zones ne peuvent pas être chargées ; la recherche et la création d’une candidature dépendent d’un identifiant de zone. |

Les modèles `DocumentType`, `DocumentTypeField` et `Zone` existent, et le dépôt exige un `document_type_id` actif. En revanche, aucun endpoint de catalogue correspondant n’est déclaré dans `backend/app/routers`. Ce manque bloque les formulaires en mode connecté, même si des valeurs de démonstration existent dans le frontend.

## Données de relais et carte

- `GET /api/relays` existe, mais renvoie le schéma `RelayOut` de `backend/app/schemas/relays.py`, qui ne contient ni latitude ni longitude. La position est stockée dans `RelayPoint.geom`, mais n’est pas exposée par ce schéma.
- La liste admin `GET /api/admin/relays` omet également les coordonnées.
- Le frontend attend `latitude` et `longitude` dans `AppContext` et `RelayMap`. Sans ces champs, la carte et le tri des cinq relais « les plus proches » ne peuvent pas être alimentés par les données réelles. L’adresse reste disponible.
- Le filtre de relais le plus proche ne peut de toute façon pas calculer de distance si l’API ne fournit pas de coordonnées.

## Parcours et données qui restent incomplets

### Recherche et types de documents

- Le modèle `DocumentTypeField` prévoit des champs configurables par type de document, mais aucune route ne les expose et les formulaires du frontend sont codés en dur.
- Les formulaires demandent notamment une date d’expiration. Le backend de recherche compare actuellement le type, les noms normalisés, la zone exacte et le hash de la date de naissance ; les autres attributs envoyés par le frontend ne participent pas au rapprochement.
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
| Synthèse admin | `GET /api/admin/dashboard/summary` | `ADash` calcule deux chiffres à partir des paiements et relais chargés ; il n’utilise pas la synthèse serveur et affirme que ces indicateurs ne sont pas fournis. |
| Versements | `GET /api/admin/payouts`, `POST /api/admin/payouts/{id}/mark-paid` | `APayouts` affiche « indisponibles » et n’appelle pas ces routes. |
| Retraits et transactions citoyen | `POST /api/me/withdrawals`, `GET /api/me/transactions`, `GET /api/me/rewards` | Le profil dit que les retraits et l’historique ne sont pas disponibles dans l’API ; aucune interface de retrait ou d’historique n’est branchée. |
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

- Le frontend stocke bien le `refresh_token` reçu à la connexion, mais `frontend/src/lib/api.ts` ne tente jamais `POST /api/auth/refresh` lorsqu’une requête reçoit `401`. La session cesse donc de fonctionner à l’expiration de l’access token, alors que le backend a déjà une route de renouvellement. Il faut ajouter le renouvellement et la reprise contrôlée de la requête, puis déconnecter seulement si le refresh échoue.
- `POST /api/auth/otp/request` crée le challenge et, selon la configuration, écrit le code dans les logs de développement. Aucun fournisseur SMS/WhatsApp n’est appelé dans le backend lu. En production, la connexion dépend donc d’une intégration de livraison OTP qui reste à faire. Le frontend affiche cette dépendance.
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

- Le montant du dashboard admin peut provenir de `GET /api/admin/dashboard/summary`, déjà disponible ; `ADash` ne l’appelle pas.
- Les API de versements existent, mais `GET /api/admin/payouts` ne renvoie que l’identifiant de compte, le montant, le fournisseur et les statuts. Le modèle `PayoutItem` ne garde que `destination_hash`, impossible à utiliser pour exécuter ou rapprocher un versement. Pour de vrais virements sortants, il faut une destination récupérable de manière sécurisée (par exemple donnée chiffrée ou jeton fournisseur), son cycle de vie et une migration de base de données ; un hash seul ne suffit pas.
- `POST /api/admin/payouts/{id}/mark-paid` enregistre une déclaration manuelle de paiement, mais ne transfère pas l’argent au fournisseur. Le libellé frontend « indisponibles » est trop large : la liste et le marquage sont disponibles, l’exécution/rapprochement automatique ne l’est pas.
- Le profil citoyen affirme que retraits et historique ne sont pas disponibles dans l’API, alors que les routes de wallet, transactions, retraits et récompenses existent. Les interfaces de consultation et de demande restent à brancher ; il faut aussi montrer les erreurs de solde insuffisant et l’état du versement.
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
| Renouveler le token | Non | La table `sessions` et `POST /api/auth/refresh` existent ; seul le client API doit utiliser le refresh token. |
| Valider le Pass à la remise | Non | `Claim.pass_code_hash` et `pass_expires_at` existent ; transmettre le format prévu et vérifier le code côté serveur avant toute remise. |
| Protéger les 4 chiffres du NIN | Pas forcément de colonne nouvelle | `verrou_enc` peut stocker une valeur protégée, mais les lignes existantes contiennent du texte encodé en clair. Il faut une migration de données/backfill ou invalider et redéclarer les anciens verrous ; ne jamais interpréter l’encodage UTF-8 comme un chiffrement. |
| Récupérer/émettre un Pass de façon stable | Selon le comportement choisi | Pour une émission unique et une réémission explicite, les colonnes de hash/expiration existantes peuvent suffire. Pour relire le même code après coup, le hash ne permet pas de le retrouver : il faut soit stocker le secret chiffré, soit ajouter une table de Pass avec hash, dates, révocation et historique. |
| Exécuter les retraits automatiquement | Oui, si la destination demandée doit être conservée | `account_id` permet de retrouver le compte, mais `destination_hash` ne révèle pas un numéro de destination éventuellement différent. Ajouter une destination chiffrée ou un identifiant/token fournisseur et prévoir une migration ; ne pas remplacer le hash par un numéro en clair. |
| Synchroniser les préférences entre appareils | Facultatif | `User.locale` existe déjà pour la langue. Le thème nécessiterait un champ ou une table de préférences si cette persistance devient une exigence. |

## Routes principales déjà couvertes

Ces routes relient les parcours principaux du frontend au backend :

- Authentification : `/api/auth/otp/request`, `/api/auth/otp/verify`, `/api/auth/me`, `/api/auth/logout`.
- Déclaration et suivi : `POST /api/deposits`, `GET /api/me/pieces`, réception relais `/api/relay/deposits/{id}/receive`.
- Recherche/réclamation : `/api/claims/search`, `/api/claims`, `/api/claims/{id}/verify-nin`, `/api/claims/{id}/status`, `/api/claims/{id}/pass`, `/api/claims/{id}/proofs`.
- Paiement : `/api/payments/submit`, `/api/payments/{id}/verify`.
- Point Relais : `/api/relay/me`, `/api/relay/me/inventory`, `/api/relays/handovers/complete`.
- Contrôle admin : `/api/admin/payments`, `/api/admin/proofs`, décisions de paiement, justificatif et candidature relais.

## Ordre de traitement suggéré

1. Ajouter les catalogues manquants et vérifier les données de `DocumentTypeField`.
2. Exposer la géolocalisation depuis `geom` et fournir la configuration tarifaire effective.
3. Rendre le refresh de session opérationnel et connecter un fournisseur OTP pour les environnements de production.
4. Donner à l’administration accès sécurisé aux justificatifs et aligner le parcours ClaimProof/PaymentProof.
5. Rendre cohérents les statuts paiement, justificatif, dépôt et Pass ; définir explicitement réémission et rapprochement fournisseur.
6. Ajouter l’historique relais et connecter les écrans existants aux API admin, wallet et payouts déjà disponibles.
7. Traiter le stockage sensible du NIN et l’état temporaire des uploads ; prévoir une migration de données du verrou existant.
8. N’ajouter des migrations de schéma que pour les besoins identifiés du Pass récupérable, d’une destination de retrait sécurisée ou de préférences synchronisées.
9. Ajouter une vérification d’intégration qui compare les chemins/méthodes frontend aux routes OpenAPI backend et couvre les parcours de bout en bout.
