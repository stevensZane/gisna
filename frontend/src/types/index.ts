import type { LucideIcon } from 'lucide-react';

export type Lang = 'fr' | 'wo';
export type Theme = 'light' | 'dark';
export type Mode = 'none' | 'cit' | 'shop' | 'admin';
export type ScreenKey =
  | 'roles' | 'home' | 'map' | 'payWait' | 'otp' | 'finder' | 'owner' | 'pass' | 'pieces' | 'profile'
  | 'shopHome' | 'shopScan' | 'shopA' | 'shopB' | 'shopOptions' | 'shopPending' | 'shopApply'
  | 'adminLogin' | 'a_dash' | 'a_pay' | 'a_proofs' | 'a_map' | 'a_payouts' | 'a_options';

export type Status = 'pending' | 'ok' | 'ko';

export interface Relay {
  name: string; dist?: string; x: number; y: number; st: 'ok' | 'pending' | 'rejected'; stock: number;
  mgr: string; addr: string; mark?: string; hours?: string;
  selfie?: string; shopPhoto?: string; ownerPhone?: string;
}
export interface Level { n: string; min: number; I: LucideIcon }
export interface Tx { k: 'prime' | 'wd'; a: number; m?: string }
export interface Deposit { relay: string; reward: string; code: string; doc: string; status: 'pending' | 'secured' | 'returned' }
export interface Recovery { code: string; env: string; status: 'awaiting' | 'ready' | 'done'; recoveredAt?: string; deletionAt?: string }
export interface Payment { id: string; name: string; amount: number; method: string; ref: string; when: string; status: Status }
export interface Proof { id: string; name: string; type: string; nin: string; status: Status }
export interface Payout { id: string; who: string; role: string; via: string; amount: number; paid: boolean }

export type DictValue = string | string[] | ((...a: any[]) => string);
export type Dict = Record<string, DictValue[]>;

export interface AppCtx {
  t: (k: string, ...a: any[]) => any;
  lang: Lang; theme: Theme; scr: ScreenKey;
  go: (s: ScreenKey) => void; flash: (m: string) => void; start: (r: ScreenKey) => void;
  authed: boolean; role: Mode; phone: string; displayName: string; setPhone: (v: string) => void; setDisplayName: (v: string) => void;
  onAuth: () => void; onAdminAuth: () => void; logout: () => void;
  createShopApplication: (application: { name: string; address: string; selfie: string; shopPhoto: string }) => boolean;
  chooseRole: (m: Exclude<Mode, 'none' | 'admin'>) => void;
  wallet: number; pts: number; txs: Tx[];
  deposit: Deposit | null; setDeposit: (d: Deposit | null | ((d: Deposit | null) => Deposit | null)) => void;
  recovery: Recovery | null; setRecovery: (r: Recovery | null | ((r: Recovery | null) => Recovery | null)) => void;
  stock: number; shopWallet: number; count: number; setVk: (k: string) => void;
  withdraw: (m: string) => void; validateDeposit: (code: string) => boolean; closeRetrait: (code: string) => boolean;
  mapSel: number; setMapSel: (i: number) => void; mapRoute: boolean; setMapRoute: (b: boolean) => void;
  openMap: (i: number, r?: boolean) => void;
  relays: Relay[]; payments: Payment[]; proofs: Proof[]; payouts: Payout[];
  addPayment: (p: Payment) => void; addProof: (p: Proof) => void;
  decide: (kind: 'pay' | 'proof', id: string, ok: boolean) => void;
  reviewShop: (i: number, approved: boolean) => void; togglePaid: (id: string) => void;
  requestAccountRecovery: (phone: string) => void;
  setLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
}
