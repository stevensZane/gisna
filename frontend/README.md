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

Pour parcourir les simulations frontend sans backend, mettre `VITE_DEMO_MODE=true` dans `frontend/.env` puis redémarrer Vite. Le code OTP de démonstration est `1234`; les données restent dans le stockage local du navigateur. Les requêtes métier réelles ne sont pas envoyées en mode démo. Pour le parcours chercheur, le jeu de test est **Cheikh Diop**, CNI, né le `1996-05-14`, NIN fictif `4821`. Une capture de test est nécessaire pour soumettre la demande, puis l’écran de suivi propose une validation de support simulée.

### Limites du contrat backend actuel

- L'API ne publie pas de routes de catalogue pour les zones et types de pièces (`/api/relays/catalog/zones` et `/api/relays/catalog/document-types`); les formulaires qui en dépendent affichent donc l'erreur API et ne peuvent pas être soumis.
- La demande OTP enregistre un défi mais ne retourne pas de code et n'envoie pas de SMS/WhatsApp dans le code backend fourni. Une intégration de livraison OTP est nécessaire pour se connecter.
- L'authentification disponible est uniquement par OTP. Il n'existe pas de connexion par mot de passe ni de récupération/réinitialisation de mot de passe. La vérification OTP crée un compte citoyen si le numéro n'existe pas encore; il n'y a pas de route d'inscription distincte.
- L'inscription affiche des documents juridiques provisoires fictifs. L'API ne reçoit ni ne conserve l'acceptation des CGU ou la preuve de consultation de la politique de confidentialité; ce parcours ne doit pas être utilisé en production avant l'ajout de documents validés et de leur persistance côté serveur.
- Le backend des relais ne renvoie pas les coordonnées géographiques à l'interface; les distances ne sont calculables que pour les relais qui fournissent ces coordonnées.
- Le numéro de paiement GISNA est facultatif (`VITE_GISNA_PAYMENT_PHONE`) et doit être renseigné uniquement après confirmation par GISNA. Les décisions administratives restent soumises aux permissions backend; le Pass dépend aussi du paiement, de la sécurisation du dépôt et des justificatifs requis.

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
Admin : /admin /admin/paiements /admin/justificatifs /admin/carte /admin/versements

L'accès admin n'est pas proposé sur l'écran public. Ouvrir `/admin/connexion` puis se connecter avec un compte qui possède le rôle administrateur correspondant; l'autorisation est vérifiée par le backend.

## Parcours utilisateur

- **Connexion :** le frontend demande et vérifie l'OTP via `/api/auth`; le backend doit disposer d'un canal de livraison fonctionnel pour fournir le code.
- **Trouveur et propriétaire :** dépôt, recherche, réclamation, vérification NIN, téléversement du justificatif et paiement utilisent l'API. Les catalogues et la comparaison de la date d'expiration nécessitent des endpoints/champs backend non disponibles.
- **Responsable de Point Relais :** demande avec photos, réception et sécurisation, inventaire et remise utilisent les endpoints backend correspondants. L'historique des remises affiché par le frontend est local à l'appareil.
- **Administrateur :** paiements, justificatifs et décisions de candidature relais sont connectés; les versements restent indisponibles dans l'interface actuelle.

Les libellés et certains parcours décrits dans [README_app_describe.md](./README_app_describe.md) proviennent de la version de démonstration. Les données métier connectées viennent désormais du backend; certaines étapes restent indisponibles lorsque le backend ne fournit pas encore leur endpoint. Ne pas utiliser de vraies pièces d'identité, de vrais codes NIN ou des références de paiement réelles.

## À faire ensuite

- Ajouter côté backend les routes de catalogue et le mécanisme de livraison des OTP, puis brancher ces étapes dans l'interface.
- Faire relire les libellés Wolof par un locuteur natif (hors les deux exemples du cahier, ce sont des brouillons).
- Remplacer la carte schématique par une vraie carte (Leaflet ou MapLibre).
- Le cadre téléphone et le sélecteur de rôle (`components/layout/Shell.tsx`) sont réservés à la démonstration.
