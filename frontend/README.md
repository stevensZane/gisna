# GISNA frontend (PWA)

React 18, Vite, TypeScript strict, Tailwind CSS 3, react-router, vite-plugin-pwa, lucide-react.
Le frontend utilise l'API GISNA pour les sessions, les relais, les dépôts, les réclamations, les paiements et les opérations disponibles. La configuration de l'API est `VITE_API_URL` (par défaut `http://localhost:8000`).

La description produit détaillée, les parcours utilisateur par profil et les limites de la démo sont documentés dans [README_app_describe.md](./README_app_describe.md).

## Démarrage

1. Démarrer le backend en suivant [backend/README.md](../backend/README.md), puis vérifier `http://localhost:8000/api/`.
2. Dans `frontend/`, copier `.env.example` vers `.env` et adapter `VITE_API_URL` si nécessaire.
3. Exécuter :

       npm install
       npm run dev          # http://localhost:5173
       npm run build        # typecheck + build + service worker
       npm run preview

Le backend autorise déjà `http://localhost:5173` et `http://127.0.0.1:5173` en CORS. Vite ne charge `.env` qu'au démarrage : redémarrer le serveur de développement après modification.

Pour parcourir les simulations frontend sans backend, mettre `VITE_DEMO_MODE=true` dans `frontend/.env` puis redémarrer Vite. Le code OTP de démonstration est `1234`; les données restent dans le stockage local du navigateur. Les requêtes métier réelles ne sont pas envoyées en mode démo. Pour le parcours chercheur, le jeu de test est **Cheikh Diop**, CNI, né le `1996-05-14`, expire le `2031-05-14`, NIN fictif `4821`. Une capture de test est nécessaire pour soumettre la demande, puis l’écran de suivi propose une validation de support simulée.

### Contrat backend actuel

Le détail pour la personne qui maintient l'API est dans [backend/readme_backend.md](../backend/readme_backend.md).

- Les catalogues `GET /api/relays/catalog/document-types` et `GET /api/relays/catalog/zones` alimentent les formulaires. Chaque type peut exposer son propre identifiant (`identifier`, `requires_suffix`) : NIN pour la CNI, numéro de passeport, de permis ou de carte pour les autres.
- La connexion se fait par `POST /api/auth/password/login` et l'inscription par `POST /api/auth/register`. L'OTP sert à vérifier le numéro et à récupérer le mot de passe. Le serveur journalise le code en développement et n'envoie ni SMS ni WhatsApp.
- La recherche compare le type, les noms, la date de naissance, la date d'expiration et les 4 derniers caractères de l'identifiant du type. Une correspondance possible n'ouvre pas la récupération.
- L'admin Documents crée et modifie ces identifiants sans changement de code. Les citoyens lisent ensuite le catalogue.
- `GET /api/relays` ne renvoie pas encore latitude et longitude, bien que le point existe dans `geom`. L'itinéraire reste masqué sans coordonnées.
- Le numéro de paiement GISNA est facultatif (`VITE_GISNA_PAYMENT_PHONE`). Le tarif affiché de 2 500 FCFA n'est pas encore imposé par le serveur. Le Pass dépend du paiement, de la sécurisation du dépôt et des justificatifs.
- L'inscription affiche des documents juridiques provisoires. L'API ne conserve pas l'acceptation des CGU.

## Couleurs (source unique : `src/config/colors.ts`)

| Jeton | Valeur | Usage |
|---|---|---|
| `baobab` / `baobab-dark` | #14532D / #0F3F22 | Actions principales, navigation active |
| `teranga` / `teranga-dark` | #D97706 / #B96305 | Accents, action trouveur, sélection |
| `sable` | #FAF9F6 | Fond de l'application |
| `ink` | #0F172A | Texte principal |
| `slate2` | #475569 | Texte secondaire |
| `coral` | #DC2626 | Erreurs, refus |
| `line` | #E2E8F0 | Bordures |
| `map*` | voir fichier | Carte schématique |

Les cartes sont `bg-white border border-line`. Aucune couleur en dur dans les composants.

## Structure

    src/
      app/            App.tsx (routes), routes.ts (écran -> URL -> rôle)
      config/         colors.ts
      context/        AppContext.tsx (état + actions, typé)
      types/          modèles et contrat du contexte
      i18n/           dict.ts (FR + WO)
      data/           relays.ts, levels.ts
      components/     ui/ (kit, Screen, Logo, Locked), map/, layout/ (Shell, AdminTabs, ShopTabs)
      pages/          Roles, citizen/*, shop/*, admin/*
      lib/            format.ts, api.ts (client HTTP du backend)

## Routes

Citoyen : /accueil /carte /connexion /trouveur /proprietaire /paiement /pass /pieces /profil
Responsable de Point Relais : /boutique /boutique/scan /boutique/depot /boutique/retrait /boutique/options /boutique/verification
Admin : /admin/connexion /admin /admin/paiements /admin/justificatifs /admin/carte /admin/versements /admin/documents /admin/options

L'accès admin n'est pas proposé sur l'écran public. Ouvrir `/admin/connexion` puis se connecter avec un compte qui possède le rôle administrateur correspondant; l'autorisation est vérifiée par le backend.

## Parcours utilisateur

- **Connexion :** mot de passe via `/api/auth/password/login`, inscription via `/api/auth/register`, OTP pour la vérification et la récupération. Le code OTP n'est livré que dans les logs de développement.
- **Trouveur et propriétaire :** dépôt, recherche, suffixe selon le type de pièce, réclamation, justificatif et paiement utilisent l'API. Mes Pièces ouvre le code de dépôt en grand tant que la pièce n'est pas déposée.
- **Responsable de Point Relais :** candidature, réception, inventaire et remise utilisent les endpoints backend. L'historique des remises affiché reste local à l'appareil, et le serveur ne vérifie pas encore le code du Pass.
- **Administrateur :** synthèse, paiements, justificatifs, relais, versements manuels et types de documents sont connectés. Le support gère le nom et le jeu de caractères de l'identifiant de chaque type.

Les libellés et certains parcours décrits dans [README_app_describe.md](./README_app_describe.md) proviennent de la version de démonstration. Les données métier connectées viennent désormais du backend; certaines étapes restent indisponibles lorsque le backend ne fournit pas encore leur endpoint. Ne pas utiliser de vraies pièces d'identité, de vrais codes NIN ou des références de paiement réelles.

## À faire ensuite

- Brancher un fournisseur OTP et faire vérifier le code du Pass avant la remise. Les autres écarts serveur sont listés dans [backend/readme_backend.md](../backend/readme_backend.md).
- Faire relire les libellés Wolof par un locuteur natif (hors les deux exemples du cahier, ce sont des brouillons).
- Remplacer la carte schématique par une vraie carte (Leaflet ou MapLibre) lorsque les coordonnées sont renvoyées par `GET /api/relays`.
