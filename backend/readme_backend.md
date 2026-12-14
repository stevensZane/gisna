# Analyse du backend GISNA et des écarts avec le frontend

Ce document compare le frontend `frontend/src` aux routeurs, schémas et modèles présents dans `backend`. Il décrit l’état du code lu dans le dépôt ; les routes n’ont pas été vérifiées en interrogeant une instance en cours d’exécution.

## Résumé

Le backend couvre déjà une grande partie des parcours : authentification OTP, déclarations, recherches, réclamations, paiements, réception au relais, remise physique et opérations administratives. Les principaux blocages observés sont les catalogues de données manquants, les coordonnées absentes des réponses de relais et des écrans frontend qui n’utilisent pas certaines API déjà disponibles.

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

## Routes principales déjà couvertes

Ces routes relient les parcours principaux du frontend au backend :

- Authentification : `/api/auth/otp/request`, `/api/auth/otp/verify`, `/api/auth/me`, `/api/auth/logout`.
- Déclaration et suivi : `POST /api/deposits`, `GET /api/me/pieces`, réception relais `/api/relay/deposits/{id}/receive`.
- Recherche/réclamation : `/api/claims/search`, `/api/claims`, `/api/claims/{id}/verify-nin`, `/api/claims/{id}/status`, `/api/claims/{id}/pass`, `/api/claims/{id}/proofs`.
- Paiement : `/api/payments/submit`, `/api/payments/{id}/verify`.
- Point Relais : `/api/relay/me`, `/api/relay/me/inventory`, `/api/relays/handovers/complete`.
- Contrôle admin : `/api/admin/payments`, `/api/admin/proofs`, décisions de paiement, justificatif et candidature relais.

## Ordre de traitement suggéré

1. Ajouter les endpoints de lecture des types de documents, des champs configurés et des zones, avec filtres pays/actif et schémas documentés.
2. Exposer les coordonnées des relais dans les réponses publiques et admin, avec conversion explicite du champ géographique.
3. Fournir un historique d’opérations relais et des routes sécurisées de lecture de fichiers privés.
4. Aligner les écrans admin et citoyen avec les routes déjà disponibles ; corriger les messages qui annoncent à tort l’absence d’API.
5. Traiter les points de sécurité et de robustesse des données sensibles, de l’émission du Pass et des uploads.
6. Ajouter une vérification d’intégration qui compare les chemins/méthodes frontend aux routes OpenAPI backend.
