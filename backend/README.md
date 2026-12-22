# GISNA Backend API

**Fattaleeku ak Sutura**

API de déclaration, de recherche, de sécurisation et de restitution des pièces d'identité via les Points Relais.

Le contrat métier actuel, les écarts encore ouverts et les fichiers à lire en premier sont dans [readme_backend.md](./readme_backend.md). La page servie sur `/documentation` décrit les routes pour l'intégration frontend.

## Technologies

- FastAPI, point d'entrée `main.py`
- SQLAlchemy et Alembic
- PostgreSQL avec PostGIS, `pg_trgm` et `unaccent`
- Pydantic
- Docker Compose pour Postgres et pgAdmin

## Structure

```text
backend/
├── main.py                 # Application FastAPI, CORS et démarrage
├── seed.py                 # Jeu minimal : rôles, zones, types, un relais, deux pièces
├── seed_full.py            # Jeu plus large, même mot de passe que seed.py
├── seed_admins.py          # Comptes admin Support, Finance et Viewer
├── docs_frontend.html      # Catalogue de routes servi sur /documentation
├── tests/                  # Correspondance unitaire et recherche HTTP
├── alembic/                # Migration initiale
└── app/
    ├── core/               # Configuration, session SQLAlchemy, sécurité
    ├── models/             # Tables et enums
    ├── routers/            # auth, deposits, claims, relays, payments, admin, uploads
    ├── schemas/            # Contrats Pydantic
    └── services/
        ├── document_locks.py      # Identifiant configurable par type de pièce
        └── document_matching.py   # Normalisation et niveaux de correspondance
```

`frontend_compat.py` republie certaines routes sous les chemins historiques du frontend (`/api/me`, `/api/relay/...`, `/api/found-reports`). Les routeurs métier restent la source à faire évoluer.

## Démarrage

Depuis `backend/` :

```bash
docker compose up -d
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
python seed.py
python seed_admins.py
uvicorn main:app --reload
```

Sur Linux ou macOS, activer l'environnement avec `source venv/bin/activate`.

Le fichier `.env` reste local et ne doit pas être versionné. Les variables utilisées par Docker et l'application sont `POSTGRES_*`, `SECRET_KEY`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `PURGE_AFTER_DAYS` et `PASS_VALIDITY_DAYS`. Si `FIRST_ADMIN_PHONE` est défini et que la table `users` est vide, le démarrage crée ce compte avant tout seed.

Au démarrage, `ensure_default_nin_locks` complète les identifiants des types déjà connus (CNI, passeport, permis, carte étrangère) lorsqu'ils n'ont pas encore de champ verrou. Une configuration admin existante n'est pas écrasée.

| Ressource | URL |
|---|---|
| API | http://localhost:8000/api/ |
| Swagger | http://localhost:8000/docs |
| Documentation d'intégration | http://localhost:8000/documentation |

CORS autorise `http://localhost:5173` et `http://127.0.0.1:5173`. Ajouter `FRONTEND_URL` pour une origine supplémentaire.

## Comptes de test

Mot de passe commun de `seed.py` et `seed_full.py` : `GisnaTestPassword123!`

| Téléphone | Rôle | Usage |
|---|---|---|
| `+221770000001` | `admin_support` | Support du seed minimal |
| `+221770000002` | `admin_finance` | Finance du seed minimal |
| `+221770000003` | citoyen et `relay_manager` | Relais GISNA Plateau |
| `+221770000004` | citoyen | Trouveur, dépôt `DEP-SEED02` |
| `+221770000005` | citoyen | Propriétaire de la pièce sécurisée `DEP-SEED01` |

`python seed_admins.py` ajoute des comptes admin dont le mot de passe par défaut est `AdminGisna2026!`, remplaçable par `ADMIN_DEFAULT_PASSWORD` :

| Téléphone | Rôles |
|---|---|
| `+221770000101` et `+221770000102` | `admin_support` |
| `+221770000103` | `admin_finance` |
| `+221770000104` | `admin_viewer` |
| `+221770000105` | `admin_support` et `admin_finance` |

Pièce de recherche fiable du seed minimal : **Cheikh Diop**, CNI, né le `1996-05-14`, expire le `2031-05-14`, suffixe `4821`, code `DEP-SEED01`, statut `securise`. Le passeport **Aminata Ndiaye** (`DEP-SEED02`, suffixe `9B2K`) reste `en_attente_depot` et n'est donc pas recherchable.

La connexion de test passe par `POST /api/auth/password/login`. L'OTP est journalisé en développement ; aucun SMS ni WhatsApp n'est envoyé.

## Identifiants de documents

Chaque type peut avoir un identifiant spécifique, stocké dans `document_type_fields` avec le rôle `verrou`. Il n'y a pas de migration supplémentaire : la table existe déjà.

`seed.py` crée les types `CNI`, `PASSEPORT` et `PERMIS`. Si un type `CE` existe déjà, le démarrage lui donne aussi un identifiant par défaut.

| Code | Nom par défaut | Caractères | Clé |
|---|---|---|---|
| `CNI` | NIN | `digits` | `nin_last4` |
| `PASSEPORT` | Numéro de passeport | `alnum` | `document_suffix` |
| `PERMIS` | Numéro de permis | `alnum` | `document_suffix` |
| `CE` | Numéro de carte | `alnum` | `document_suffix` |

Le support crée ou modifie cet identifiant avec `POST` et `PATCH /api/admin/document-types` :

- `has_identifier`
- `identifier_label`, le nom court affiché
- `identifier_charset`, `digits` ou `alnum`
- `requires_nin` reste accepté pour les anciens clients

Le catalogue public `GET /api/relays/catalog/document-types` renvoie `identifier`, `requires_suffix` et `requires_nin`. Les dépôts et les recherches lisent cette configuration. Quatre caractères sont demandés : chiffres seuls pour `digits`, lettres et chiffres pour `alnum`.

La valeur est enregistrée dans `found_reports.verrou_enc` en UTF-8. Ce n'est pas un chiffrement. La date d'expiration est dans `attributes.expiration_date`, et les empreintes de départage sont dans `tiebreak_hashes`.

## Recherche

`POST /api/claims/search` ne cherche que les pièces `securise` ou `a_risque`. Le service est `app/services/document_matching.py`.

| Niveau | Condition | Réponse |
|---|---|---|
| Forte | Type identique, naissance exacte, suffixe exact ou pièce ancienne sans suffixe, noms exacts après normalisation, expiration exacte ou absente des deux côtés | `result=one`, `match_level=strong` |
| Possible | Naissance et suffixe compatibles, mais nom proche ou expiration différente | `result=several`, `match_level=possible`, aucun identifiant de pièce |
| Insuffisante | Type, naissance ou suffixe différent, ou noms trop éloignés | `result=none` |

Une correspondance possible ne permet pas `POST /api/claims`. Plusieurs candidats plausibles ne sont jamais réduits au premier. La zone, si elle est fournie, est un filtre exact sur `zone_found_id`. Douze recherches par utilisateur et par 15 minutes renvoient `429`.

`POST /api/claims/{id}/verify-nin` compare aussi le suffixe du type, pas seulement un NIN. Le nom de route est conservé. Trois échecs verrouillent la réclamation.

## Tests

Le serveur local doit tourner pour les tests HTTP.

```bash
python -m pytest tests/test_document_matching.py tests/test_search_api.py -q
```

`test_document_matching.py` couvre la normalisation et les niveaux. `test_search_api.py` appelle `http://localhost:8000` avec `httpx`, parce que l'hôte `testclient` n'est pas une adresse IP acceptée par `login_attempts.ip`.

## Paramètres métier par défaut

| Paramètre | Valeur |
|---|---|
| Tarif | 2 500 FCFA dans `fee_configs` |
| Trouveur / relais / plateforme | 40 % / 20 % / 40 % |
| Validité du Pass | 7 jours |
| Purge | 14 jours, sauf dossier lié à un incident ouvert |
| Tentatives de suffixe | 3 |

Le frontend affiche encore 2 500 FCFA et lit le numéro destinataire dans `VITE_GISNA_PAYMENT_PHONE`. Le serveur ne refuse pas encore un montant différent du tarif actif.
