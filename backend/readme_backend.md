# Contrat backend GISNA

Ce document décrit l'état du code backend et ce que le frontend en attend. Il remplace les notes qui supposaient encore un verrou NIN unique et des catalogues absents.

Lire d'abord [README.md](./README.md) pour installer, lancer et retrouver les comptes de test.

## Fichiers à ouvrir

| Sujet | Fichier |
|---|---|
| Application et démarrage | `main.py` |
| Types de pièces et suffixe | `app/services/document_locks.py` |
| Correspondance | `app/services/document_matching.py` |
| Dépôt | `app/routers/deposits.py`, `app/schemas/deposits.py` |
| Recherche et réclamation | `app/routers/claims.py`, `app/schemas/claims.py` |
| Catalogue et relais | `app/routers/relays.py` |
| Administration des types | `app/routers/admin.py` |
| Chemins historiques du frontend | `app/routers/frontend_compat.py` |
| Tables | `app/models/models.py` |
| Jeux de données | `seed.py`, `seed_full.py`, `seed_admins.py` |
| Tests | `tests/test_document_matching.py`, `tests/test_search_api.py` |

## Authentification

Le frontend se connecte avec `POST /api/auth/password/login` et s'inscrit avec `POST /api/auth/register`. `POST /api/auth/otp/request` sert à la vérification du numéro et à la récupération du mot de passe (`purpose`). `POST /api/auth/refresh` renouvelle la session après un `401`.

En développement, le code OTP est écrit dans les logs du serveur. Aucun fournisseur SMS ou WhatsApp n'est appelé. Le frontend n'envoie pas `device_fingerprint`.

## Catalogue et identifiants

`GET /api/relays/catalog/document-types` et `GET /api/relays/catalog/zones` existent et alimentent les formulaires citoyens ainsi que la candidature Point Relais.

Un type actif renvoie notamment :

```json
{
  "code": "CNI",
  "requires_nin": true,
  "requires_suffix": true,
  "identifier": {
    "key": "nin_last4",
    "name": "NIN",
    "label": "4 derniers chiffres du NIN",
    "placeholder": "4821",
    "charset": "digits",
    "length": 4
  }
}
```

`identifier` vient uniquement du champ `DocumentTypeField` de rôle `verrou`. `name` est le nom court saisi par le support et stocké dans `label` de la table. `label` de la réponse est le libellé citoyen, par exemple `4 derniers chiffres du NIN`. `charset` vient de `normalizer` (`digits` ou `alnum`). La clé `nin_last4` n'est utilisée que lorsque le nom est `NIN` et que les caractères sont des chiffres ; sinon la clé est `document_suffix`.

Sans champ verrou, le type n'a pas d'identifiant. Le dépôt n'exige alors pas de suffixe, et la recherche n'en exige pas non plus. Les valeurs par défaut des codes connus sont créées au démarrage et par les seeds, seulement si le champ est absent ou encore sans charset.

L'administration :

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/api/admin/document-types` | support, finance, viewer |
| `POST`, `PATCH` | `/api/admin/document-types` | support |
| `DELETE` | `/api/admin/document-types/{id}` | support, désactive le type |

`DELETE` met `active` à `false`. Il ne supprime pas la ligne, pour conserver les pièces déjà liées.

## Dépôt

`POST /api/deposits` attend le type, le relais, le nom, la date de naissance et, si le type a un identifiant, `document_suffix`. `nin_last4` reste accepté comme alias lorsque l'identifiant est numérique.

Le code de dépôt renvoyé dans `deposit_code` est celui que le trouveur présente au Point Relais. `GET /api/me/pieces` renvoie les déclarations du trouveur connecté. Le frontend n'affiche en grand que le dépôt le plus récent tant qu'il est `en_attente_depot`.

La réception physique passe par `POST /api/relay/deposits/lookup` puis `POST /api/relay/deposits/{id}/receive`, ou par `POST /api/deposits/secure-envelope`. Une pièce `en_attente_depot` ne doit pas être considérée en stock.

## Recherche

Seuls les statuts `securise` et `a_risque` sont comparés. Le filtre de zone est optionnel et exact.

La normalisation des noms retire la casse, les accents et la ponctuation, puis trie les mots. Une distance d'édition de 1 est tolérée au-delà de 3 caractères, ou de 2 à partir de 8 caractères. Les noms courts restent exacts. La naissance et le suffixe stocké ne tolèrent aucune différence.

| Situation | `result` | `match_level` | Réclamation |
|---|---|---|---|
| Une seule correspondance forte | `one` | `strong` | Autorisée |
| Au moins une correspondance possible, ou plusieurs fortes | `several` | `possible` | Refusée en `409` |
| Rien de retenu | `none` | `none` | Impossible |

Les messages renvoyés ne disent pas quel critère a échoué et ne citent pas les autres candidats. `LostSearch.attributes` garde `match_level`, `candidate_count`, `suffix_checked` et `decision_reasons`, sans identifiant de pièce.

Une pièce ancienne sans suffixe peut encore sortir en correspondance forte si les noms et la naissance concordent. C'est le cas `legacy` de `score_candidate`. Une expiration différente descend la correspondance au niveau possible ; elle ne l'élimine pas.

Si la recherche forte a déjà vérifié le suffixe, `POST /api/claims` crée la réclamation directement en `verrous_valides`. Sinon elle reste `cree` et `POST /api/claims/{id}/verify-nin` compare le suffixe stocké. Le corps accepte `document_suffix` ou `nin_last4`.

## Paiement, Pass et remise

Le paiement est soumis avec une référence Wave ou Orange Money, puis validé manuellement par Finance. Le serveur ne compare pas encore le montant à `FeeConfig`, et le numéro destinataire n'est pas une configuration serveur.

`GET /api/claims/{id}/pass` n'est pas une lecture neutre : chaque appel régénère le code, son hash et sa date d'expiration. Le QR a la forme `GISNA:PASS:<claim_id>:<pass_code>`.

`POST /api/relays/handovers/complete` contrôle l'état du dossier, l'expiration et le relais, mais ne compare pas le code du Pass au hash. Le même trou existe sur la remise par dépôt. Le frontend envoie pourtant `pass_code`.

## Ce qui reste à faire côté serveur

1. **Coordonnées des relais.** `_serialize_relay` sait lire `RelayPoint.geom`, mais `GET /api/relays` et `GET /api/relays/me` passent encore par `RelayOut.model_validate`. Les listes n'exposent donc pas latitude et longitude.
2. **Code du Pass.** Vérifier `pass_code` avant de créer le `Handover`, et décider si un `GET` peut réémettre le Pass ou s'il doit relire le même code.
3. **Suffixe en clair.** `verrou_enc` contient les quatre caractères en UTF-8. Le protéger demande un backfill des lignes existantes, pas seulement une nouvelle colonne.
4. **Tarif et destinataire.** Exposer le tarif actif et refuser un montant qui n'y correspond pas. Le numéro de paiement ne doit plus dépendre seulement de `VITE_GISNA_PAYMENT_PHONE`.
5. **Fichiers privés.** `uploads.py` autorise l'envoi, mais aucune route ne permet à l'admin d'ouvrir `file_key`. La preuve peut exister comme `ClaimProof` sans ligne `PaymentProof`.
6. **Historique relais.** L'inventaire donne les enveloppes et les déclarations actives. Les remises affichées par le frontend ne sont pas un historique partagé. `StatusEvent`, `EnvelopeEvent` et `Handover` peuvent servir de base.
7. **OTP de production.** Brancher un fournisseur et ne jamais renvoyer le code dans la réponse.
8. **Retraits.** `destination_hash` ne permet pas d'exécuter un virement. Le frontend ne propose donc pas le retrait.
9. **Relais actif.** `PATCH /api/relay-applications/me` refuse un relais déjà actif. Il manque une mise à jour du relais et de ses photos.

Aucune de ces suites ne demande aujourd'hui une nouvelle table pour les identifiants de documents.

## Routes canoniques utilisées par le frontend

- Auth : `/api/auth/register`, `/api/auth/password/login`, `/api/auth/otp/request`, `/api/auth/otp/verify`, `/api/auth/refresh`, `/api/auth/me`, `/api/auth/logout`.
- Catalogues : `/api/relays/catalog/document-types`, `/api/relays/catalog/zones`, `/api/relays`.
- Dépôt : `POST /api/deposits`, `GET /api/me/pieces`, `POST /api/relay/deposits/lookup`, `POST /api/relay/deposits/{id}/receive`.
- Recherche : `POST /api/claims/search`, `POST /api/claims`, `POST /api/claims/{id}/verify-nin`, `GET /api/claims/{id}/status`, `GET /api/claims/{id}/pass`, `POST /api/claims/{id}/proofs`.
- Paiement : `POST /api/payments/submit`, décisions admin `/api/admin/payments/{id}/decision`.
- Remise : `POST /api/relays/handovers/complete`.
- Admin : `/api/admin/dashboard/summary`, `/api/admin/proofs`, `/api/admin/payouts`, `/api/admin/document-types`, candidatures relais.

Les alias de `frontend_compat.py` doivent rester alignés avec ces handlers. Ne pas dupliquer la logique de correspondance ou de validation du suffixe.
