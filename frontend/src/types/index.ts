import type { LucideIcon } from 'lucide-react';

export type Lang = 'fr' | 'wo';
export type Theme = 'light' | 'dark';
export type Mode = 'none' | 'cit' | 'shop' | 'admin';
export type ScreenKey =
  | 'roles' | 'home' | 'map' | 'payWait' | 'otp' | 'finder' | 'owner' | 'pass' | 'pieces' | 'profile'
  | 'shopHome' | 'shopScan' | 'shopPieces' | 'shopHistory' | 'shopA' | 'shopB' | 'shopOptions' | 'shopPending' | 'shopApply'
  | 'adminLogin' | 'a_dash' | 'a_pay' | 'a_proofs' | 'a_map' | 'a_payouts' | 'a_docs' | 'a_options';

export type Status = 'pending' | 'ok' | 'ko';

export interface Relay {
  id?: string; managerUserId?: string; name: string; dist?: string; x: number; y: number; longitude?: number; latitude?: number; st: 'ok' | 'pending' | 'rejected';
  mgr?: string; addr: string; mark?: string; hours?: string;
  ownerPhone?: string;
}
export interface Level { n: string; min: number; I: LucideIcon }
export interface Deposit { id?: string; relayId?: string; relay: string; reward: string; code: string; doc: string; status: 'pending' | 'secured' | 'returned'; firstName?: string; lastName?: string; envelopeNumber?: string; receivedAt?: string }
export interface Recovery { code: string; env: string; status: 'awaiting' | 'ready' | 'done'; claimId?: string; relayId?: string; passCode?: string; qrPayload?: string; expiresAt?: string; recoveredAt?: string; deletionAt?: string }
export interface Payment { id: string; claimId?: string; name: string; amount: number; method: string; ref: string; when: string; status: Status }
export interface ClaimProof { id: string; claimId: string; type: string; status: string }

export type DictValue = string | string[] | ((...a: any[]) => string);
export type Dict = Record<string, DictValue[]>;

export interface AppCtx {
  t: (k: string, ...a: any[]) => any;
  lang: Lang; theme: Theme; scr: ScreenKey;
  go: (s: ScreenKey) => void; flash: (m: string) => void; start: (r: ScreenKey) => void;
  continueWelcome: () => void;
  selectWorkspace: (workspace: 'cit' | 'shop') => void;
  switchWorkspace: () => void;
  authed: boolean; role: Mode; userId: string; phone: string; displayName: string;
  onAuth: (accessToken: string, user: { id: string; phone_e164: string; first_name: string; last_name: string; roles: string[] }) => void;
  onDemoAuth: (user: { phone: string; firstName: string; lastName: string }) => void;
  logout: () => void;
  isDemo: boolean;
  roleCodes: string[];
  wallet: number; pts: number;
  deposit: Deposit | null; setDeposit: (d: Deposit | null | ((d: Deposit | null) => Deposit | null)) => void;
  recovery: Recovery | null; setRecovery: (r: Recovery | null | ((r: Recovery | null) => Recovery | null)) => void;
  setVk: (k: string) => void;
  mapSel: number; setMapSel: (i: number) => void; mapRoute: boolean; setMapRoute: (b: boolean) => void;
  openMap: (i: number, r?: boolean) => void;
  relays: Relay[]; payments: Payment[]; proofs: ClaimProof[];
  addPayment: (p: Payment) => void;
  decideProof: (id: string, approved: boolean) => Promise<void>;
  decide: (kind: 'pay', id: string, ok: boolean) => Promise<void>;
  reviewShop: (i: number, approved: boolean) => void;
  setLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
}
