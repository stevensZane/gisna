import type { Relay } from '@/types';


export const ENV = 'ENV-2041';
export const RELAYS: Relay[] = [
  { name: 'Multiservice Liberté 6', dist: '200 m', x: 150, y: 118, st: 'ok', stock: 2, mgr: 'Moussa Diallo', addr: 'Avenue Bourguiba, Liberté 6, Dakar' },
  { name: 'Boutique Teranga Multiservices', dist: '450 m', x: 212, y: 150, st: 'ok', stock: 1, mgr: 'Aïssatou Ndiaye', addr: 'Rue LD 12, Liberté 6, Dakar', mark: 'Face à la pharmacie Liberté 6', hours: 'Lun à Sam, 8h à 21h' },
  { name: 'Kër Service Dieuppeul', dist: '800 m', x: 128, y: 196, st: 'ok', stock: 0, mgr: 'Ibrahima Sy', addr: 'Dieuppeul, Dakar' },
  { name: 'Multiservice Parcelles', x: 262, y: 76, st: 'ok', stock: 1, mgr: 'Fatima Gueye', addr: 'Unité 15, Parcelles Assainies' },
  { name: 'Boutique Médina', x: 84, y: 74, st: 'pending', stock: 0, mgr: 'Omar Faye', addr: 'Rue 11, Médina, Dakar' },
  { name: 'Kër Service Pikine', x: 288, y: 232, st: 'ok', stock: 0, mgr: 'Khady Mbaye', addr: 'Pikine, Dakar' },
];
export const NEAR = RELAYS.slice(0, 3);
export const ZONES = ['Liberté 6', 'Dakar Plateau', 'Médina', 'Parcelles Assainies', 'Pikine', 'Guédiawaye'];
