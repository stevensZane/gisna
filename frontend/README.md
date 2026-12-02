# GISNA frontend (PWA)

React 18, Vite, TypeScript strict, Tailwind CSS 3, react-router, vite-plugin-pwa, lucide-react.
Application en mode démonstration : l'état est local (`src/context/AppContext.tsx`), aucun backend requis.

La description produit détaillée, les parcours utilisateur par profil et les limites de la démo sont documentés dans [README_app_describe.md](./README_app_describe.md).

## Démarrage

    npm install
    npm run dev          # http://localhost:5173
    npm run build        # typecheck + build + service worker
    npm run preview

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
      lib/            format.ts, api.ts (point d'entrée du futur backend)

## Routes

Citoyen : /accueil /carte /connexion /trouveur /proprietaire /paiement /pass /pieces /profil
Responsable de Point Relais : /boutique /boutique/scan /boutique/depot /boutique/retrait /boutique/options /boutique/verification
Admin : /admin /admin/paiements /admin/justificatifs /admin/carte /admin/versements

L'accès admin n'est pas proposé sur l'écran public. Pour les tests, ouvrir directement `/admin/connexion` et saisir le PIN de démonstration `123457`. La connexion est simulée côté frontend et ne protège pas de vraies données.

## Parcours utilisateur

- **Citoyen trouveur :** choisir le type de pièce, la photographier, choisir un Point Relais sur la carte, sélectionner la gratification et remettre la pièce nue avec son code de dépôt. Le responsable du relais la place ensuite dans une enveloppe GISNA.
- **Citoyen propriétaire :** rechercher avec ses informations, préciser sa correspondance pour distinguer les homonymes, fournir les éléments demandés et soumettre le paiement simulé. Après validation, présenter au relais le code/QR lié au dépôt; le responsable vérifie l'identité sur la pièce originale avant remise.
- **Responsable de Point Relais :** dans Opérations, enregistrer la pièce reçue avec le code de dépôt, la mettre en enveloppe et la conserver; à la récupération, retrouver l'enveloppe avec le même code, contrôler l'identité puis confirmer la remise. Les onglets persistants sont Accueil, Opérations et Options.
- **Inscription responsable :** saisir le nom et l'adresse de la boutique, fournir un selfie et une photo de façade; les opérations restent verrouillées jusqu'à l'examen manuel de la demande par l'administrateur.
- **Administrateur :** accès direct à `/admin/connexion` (PIN de démonstration `123457`), puis traitement des paiements, justificatifs, relais et versements. L'accès n'est ni caché de façon sécurisée ni authentifié côté serveur.

Tous ces parcours sont des prototypes frontend. La caméra/lecture QR, l'OTP, les paiements et les validations sont simulés; aucune opération n'est persistée par un backend.

## À faire ensuite

- Connecter l'authentification et les données admin à un backend lorsqu'il sera disponible.
- Faire relire les libellés Wolof par un locuteur natif (hors les deux exemples du cahier, ce sont des brouillons).
- Remplacer la carte schématique par une vraie carte (Leaflet ou MapLibre).
- Le cadre téléphone et le sélecteur de rôle (`components/layout/Shell.tsx`) sont réservés à la démonstration.
