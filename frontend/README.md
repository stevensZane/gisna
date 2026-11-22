# GISNA frontend (PWA)

React 18, Vite, TypeScript strict, Tailwind CSS 3, react-router, vite-plugin-pwa, lucide-react.
Application en mode démonstration : l'état est local (`src/context/AppContext.tsx`), aucun backend requis.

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
      components/     ui/ (kit, Screen, Logo, Locked), map/, layout/ (Shell, AdminTabs)
      pages/          Roles, citizen/*, shop/*, admin/*
      lib/            format.ts, api.ts (point d'entrée du futur backend)

## Routes

Citoyen : /accueil /carte /connexion /trouveur /proprietaire /paiement /pass /pieces /profil
Boutiquier : /boutique /boutique/scan /boutique/depot /boutique/retrait
Admin : /admin /admin/paiements /admin/justificatifs /admin/carte /admin/versements

## A faire ensuite

- Remplacer l'état local par des appels API (`src/lib/api.ts`, variable `VITE_API_URL`).
- Faire relire les libellés Wolof par un locuteur natif (hors les deux exemples du cahier, ce sont des brouillons).
- Remplacer la carte schématique par une vraie carte (Leaflet ou MapLibre).
- Le cadre téléphone et le sélecteur de rôle (`components/layout/Shell.tsx`) sont réservés à la démonstration.
