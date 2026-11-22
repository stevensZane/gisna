/**
 * Point d'entrée futur vers le backend GISNA.
 * Tant que l'application tourne en démonstration, l'état est local (voir AppContext).
 */
export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
