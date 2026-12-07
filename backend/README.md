
# GISNA Backend API

**Fattaleeku ak Sutura**

API backend de la plateforme GISNA permettant la déclaration, la sécurisation, la recherche, la réclamation et la restitution des objets et pièces perdus à travers un réseau de points relais.

## Technologies

- FastAPI
- SQLAlchemy
- PostgreSQL (PostGIS, pg_trgm, unaccent)
- Alembic
- Pydantic
- Docker & Docker Compose

## Structure du projet

```text
backend/
├── alembic/              # Migrations de la base de données
├── app/
│   ├── core/             # Configuration, base de données et sécurité
│   ├── models/           # Modèles SQLAlchemy et enums
│   ├── routers/          # Routes de l'API
│   ├── schemas/          # Schémas Pydantic
│   └── main.py           # Point d'entrée FastAPI
├── seed.py               # Données initiales de test
├── alembic.ini
├── requirements.txt
└── pyproject.toml
```

## Fonctionnalités principales

- **Gestion des dépôts :** déclaration des objets retrouvés et génération de codes de dépôt.
- **Sécurisation :** enregistrement des objets dans des enveloppes sécurisées au niveau des points relais.
- **Recherche :** recherche de pièces perdues avec vérification de la date de naissance pour limiter les erreurs d'homonymie.
- **Réclamations :** vérification du NIN avec verrouillage après trois tentatives infructueuses.
- **Paiements :** prise en charge de Wave et Orange Money avec gestion du séquestre.
- **Répartition financière :** distribution des montants entre le trouveur (40 %), le relais (20 %) et la plateforme (40 %).
- **Restitution :** attribution des primes ou des Points Teranga lors de la remise physique.
- **Remboursements :** gestion des demandes de remboursement avec validation.
- **Protection des données :** purge et anonymisation automatiques après 14 jours, sauf pour les dossiers liés à un incident ouvert.

## Installation et configuration

### Prérequis

- Python 3.10+
- Docker et Docker Compose
- Git

### 1. Cloner le projet

```bash
git clone <repository-url>
cd backend
```

### 2. Configurer les variables d'environnement

Créer un fichier `.env` à la racine du backend :

```ini
APP_NAME=GISNA API
ENV=dev
DEBUG=true

POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=gisna_db
POSTGRES_USER=gisna_user
POSTGRES_PASSWORD=gisna_password

PGADMIN_DEFAULT_EMAIL=admin@gisna.com
PGADMIN_DEFAULT_PASSWORD=admin_password

SECRET_KEY=change-this-secret-in-dev
ACCESS_TOKEN_EXPIRE_MINUTES=60
PURGE_AFTER_DAYS=14
PASS_VALIDITY_DAYS=7
```

Ne jamais ajouter le fichier `.env` au dépôt Git.

En mode `ENV=dev`, la route OTP renvoie `dev_code` dans sa réponse pour les tests locaux. Aucun SMS ou message WhatsApp n'est envoyé sans fournisseur configuré; ne pas exposer cette configuration en production.

### 3. Démarrer les services Docker

```bash
docker compose up -d
```

Vérifier que les conteneurs sont actifs :

```bash
docker ps
```

### 4. Activer les extensions PostgreSQL

Se connecter à la base de données `gisna_db` depuis pgAdmin ou `psql`, puis exécuter :

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
```

### 5. Installer les dépendances

Créer et activer un environnement virtuel :

```bash
python -m venv .venv
# PowerShell
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate
```

Installer les dépendances :

```bash
pip install -r requirements.txt
```

### 6. Appliquer les migrations

```bash
alembic upgrade head
```

### 7. Initialiser les données de test

```bash
python seed.py
```

Le script initialise notamment :

- Les rôles utilisateurs.
- Les zones de test (Dakar / Plateau).
- Les types de pièces (CNI, passeport, permis).
- La configuration tarifaire (2 500 FCFA).
- Un point relais actif.
- Des comptes et dossiers de démonstration.

### 8. Lancer le serveur

```bash
uvicorn main:app --reload
```

## Documentation de l'API

Une fois le serveur démarré, les interfaces suivantes sont disponibles :

| Ressource | URL |
|---|---|
| Vérification API | http://localhost:8000/api |
| Swagger UI | http://localhost:8000/docs |
| Documentation frontend | http://localhost:8000/documentation |

## Configuration métier

| Paramètre | Valeur par défaut |
|---|---|
| Tarif de recherche | 2 500 FCFA |
| Validité du pass | 7 jours |
| Délai de purge | 14 jours |
| Trouveur | 40 % |
| Point relais | 20 % |
| Plateforme | 40 % |
| Tentatives NIN autorisées | 3 |

---

**GISNA | Fattaleeku ak Sutura**
