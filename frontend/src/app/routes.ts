import type { Mode, ScreenKey } from '@/types';

/** Une entrée par écran : chemin d'URL et rôle auquel l'écran appartient. */
export const ROUTES: Record<ScreenKey, { path: string; mode: Mode }> = {
  roles: { path: '/', mode: 'none' },
  home: { path: '/accueil', mode: 'cit' },
  map: { path: '/carte', mode: 'cit' },
  payWait: { path: '/paiement', mode: 'cit' },
  otp: { path: '/connexion', mode: 'cit' },
  finder: { path: '/trouveur', mode: 'cit' },
  owner: { path: '/proprietaire', mode: 'cit' },
  pass: { path: '/pass', mode: 'cit' },
  pieces: { path: '/pieces', mode: 'cit' },
  profile: { path: '/profil', mode: 'cit' },
  shopHome: { path: '/boutique', mode: 'shop' },
  shopScan: { path: '/boutique/scan', mode: 'shop' },
  shopPieces: { path: '/boutique/pieces', mode: 'shop' },
  shopHistory: { path: '/boutique/historique', mode: 'shop' },
  shopA: { path: '/boutique/depot', mode: 'shop' },
  shopB: { path: '/boutique/retrait', mode: 'shop' },
  shopOptions: { path: '/boutique/options', mode: 'shop' },
  shopPending: { path: '/boutique/verification', mode: 'shop' },
  shopApply: { path: '/boutique/demande', mode: 'cit' },
  adminLogin: { path: '/admin/connexion', mode: 'none' },
  a_dash: { path: '/admin', mode: 'admin' },
  a_pay: { path: '/admin/paiements', mode: 'admin' },
  a_proofs: { path: '/admin/justificatifs', mode: 'admin' },
  a_map: { path: '/admin/carte', mode: 'admin' },
  a_payouts: { path: '/admin/versements', mode: 'admin' },
  a_docs: { path: '/admin/documents', mode: 'admin' },
  a_options: { path: '/admin/options', mode: 'admin' },
};

export const HOME_OF = { none: 'roles', cit: 'home', shop: 'shopHome', admin: 'a_dash' } as const;

export const screenFromPath = (p: string): ScreenKey =>
  ((Object.keys(ROUTES) as ScreenKey[]).find((k) => ROUTES[k].path === p) ?? 'roles');
