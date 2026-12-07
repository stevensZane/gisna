import type { Relay } from '@/types';

export const findShopRelay = (relays: Relay[], userId: string): Relay | undefined => {
  if (!userId) return undefined;
  return relays.find((relay) => relay.managerUserId === userId);
};
