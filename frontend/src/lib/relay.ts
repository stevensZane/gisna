import type { Relay } from '@/types';

export const findShopRelay = (relays: Relay[], phone: string): Relay | undefined => {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return undefined;
  return relays.find((relay) => relay.ownerPhone?.replace(/\D/g, '') === digits);
};
