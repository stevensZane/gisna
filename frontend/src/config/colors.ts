/**
 * Palette GISNA : source unique des couleurs.
 * Importée par tailwind.config.ts (classes utilitaires) et par les composants SVG (carte).
 * Les cartes sont en blanc pur (#FFFFFF), soit la classe Tailwind `bg-white`.
 */
export const colors = {
  /** Vert Baobab Profond : actions principales, navigation active, confiance. */
  baobab: { DEFAULT: '#14532D', dark: '#0F3F22' },
  /** Or Teranga : accents, actions secondaires (trouveur), sélection. */
  teranga: { DEFAULT: '#D97706', dark: '#B96305' },
  /** Blanc Sable : fond de l'application. */
  sable: '#FAF9F6',
  /** Bleu Nuit : texte principal. */
  ink: '#0F172A',
  /** Gris Ardoise : texte secondaire. */
  slate2: '#475569',
  /** Rouge Corail : erreurs et refus. */
  coral: '#DC2626',
  /** Bordures des cartes et séparateurs. */
  line: '#E2E8F0',
  /** Fond autour du téléphone en démonstration. */
  canvas: '#EEF1F0',
  /** Carte schématique : terre, mer, routes, point inactif. */
  mapland: '#F4F2EC',
  mapwater: '#E2E8F0',
  maproad: '#FFFFFF',
  mapgrid: '#CBD5E1',
  mapidle: '#94A3B8',
};
