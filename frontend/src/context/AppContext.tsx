import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RELAYS } from '@/data/relays';
import { D, V } from '@/i18n/dict';
import { HOME_OF, ROUTES, screenFromPath } from '@/app/routes';
import { findShopRelay } from '@/lib/relay';
import type {
  AppCtx, Deposit, Lang, Mode, Payment, Payout, Proof, Recovery, Relay, ScreenKey, Theme, Tx,
} from '@/types';

const Ctx = createContext<AppCtx | null>(null);

export const useA = (): AppCtx => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useA doit être utilisé dans <AppProvider>');
  return c;
};

/** Déclare la clé de l'aide vocale de l'écran courant. */
export const useVk = (k: string) => {
  const { setVk } = useA();
  useEffect(() => { setVk(k); }, [k, setVk]);
};

/** Données de démonstration. À remplacer par des appels API (voir src/lib/api.ts). */
const PAYMENTS: Payment[] = [
  { id: 'p1', name: 'Awa Ndiaye', amount: 2500, method: 'Wave', ref: 'W20887412', when: 'Hier, 18:42', status: 'pending' },
  { id: 'p2', name: 'Cheikh Ba', amount: 2500, method: 'Orange Money', ref: 'OM5521908', when: 'Hier, 09:15', status: 'pending' },
  { id: 'p3', name: 'Mame Diarra', amount: 2500, method: 'Wave', ref: 'W20871120', when: 'Lun, 14:03', status: 'ok' },
];
const PROOFS: Proof[] = [
  { id: 'j1', name: 'Awa Ndiaye', type: 'Ancienne photo de la pièce', nin: '8841', status: 'pending' },
  { id: 'j2', name: 'Cheikh Ba', type: 'Selfie de vérification', nin: '0276', status: 'pending' },
];
const PAYOUTS: Payout[] = [
  { id: 'o1', who: 'Multiservice Liberté 6', role: 'Responsable de Point Relais', via: 'Wave', amount: 1000, paid: false },
  { id: 'o2', who: 'Boutique Teranga Multiservices', role: 'Responsable de Point Relais', via: 'Orange Money', amount: 500, paid: false },
  { id: 'o3', who: 'Aminata Diop', role: 'Trouveur', via: 'Wave', amount: 1000, paid: false },
];

const loadLocal = <T,>(key: string, fallback: T): T => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) as T : fallback;
  } catch {
    return fallback;
  }
};

const loadLocalArray = <T,>(key: string, fallback: T[]): T[] => {
  const value = loadLocal<unknown>(key, fallback);
  return Array.isArray(value) ? value as T[] : fallback;
};

const saveLocal = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Local demo storage is best effort. */ }
};
const loadString = (key: string, fallback: string) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};
const saveString = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* Keep the in-memory demo usable when storage is unavailable. */ }
};
const removeLocal = (key: string) => {
  try { localStorage.removeItem(key); } catch { /* Keep the in-memory demo usable when storage is unavailable. */ }
};

export interface ShellState { mode: Mode; voice: string | null; toast: string | null; speak: () => void; clearVoice: () => void; setLang: (l: Lang) => void }
const Shell = createContext<ShellState | null>(null);
export const useShell = (): ShellState => {
  const c = useContext(Shell);
  if (!c) throw new Error('useShell doit être utilisé dans <AppProvider>');
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const scr = screenFromPath(pathname);
  const mode = ROUTES[scr].mode;

  const [lang, setLang] = useState<Lang>(() => loadString('gisna-lang', 'fr') === 'wo' ? 'wo' : 'fr');
  const [theme, setThemeState] = useState<Theme>(() => loadString('gisna-theme', 'light') === 'dark' ? 'dark' : 'light');
  const [authed, setAuthed] = useState(() => loadString('gisna-authed', 'false') === 'true');
  const [role, setRole] = useState<Mode>(() => {
    const saved = loadString('gisna-role', 'none');
    return saved === 'cit' || saved === 'shop' || saved === 'admin' ? saved : 'none';
  });
  const [phone, setPhone] = useState(() => loadString('gisna-phone', '77 123 45 67'));
  const [displayName, setDisplayNameState] = useState(() => loadString('gisna-name', 'Fatou Sarr'));
  const [next, setNext] = useState<ScreenKey>('home');
  const [wallet, setWallet] = useState(() => loadLocal('gisna-wallet', 1000));
  const [pts, setPts] = useState(() => loadLocal('gisna-points', 120));
  const [txs, setTxs] = useState<Tx[]>(() => loadLocalArray('gisna-transactions', [{ k: 'prime', a: 1000 }]));
  const [deposit, setDepositState] = useState<Deposit | null>(() => loadLocal<Deposit | null>('gisna-deposit', null));
  const [recovery, setRecoveryState] = useState<Recovery | null>(() => loadLocal<Recovery | null>('gisna-recovery', null));
  const setDeposit = (value: Deposit | null | ((d: Deposit | null) => Deposit | null)) => setDepositState(value);
  const setRecovery = (value: Recovery | null | ((r: Recovery | null) => Recovery | null)) => setRecoveryState(value);
  const [count, setCount] = useState(() => loadLocal('gisna-count', 4820));
  const [mapSel, setMapSel] = useState(1);
  const [mapRoute, setMapRoute] = useState(false);
  const [relays, setRelays] = useState<Relay[]>(() => {
    try {
      return loadLocalArray('gisna-relays', RELAYS).map((relay) => !relay.ownerPhone && relay.st === 'pending' ? { ...relay, st: 'ok' } : relay);
    } catch {
      return RELAYS;
    }
  });
  const [payments, setPayments] = useState(() => loadLocalArray('gisna-payments', PAYMENTS));
  const [proofs, setProofs] = useState(() => loadLocalArray('gisna-proofs', PROOFS));
  const [payouts, setPayouts] = useState(() => loadLocalArray('gisna-payouts', PAYOUTS));
  const [vk, setVk] = useState('roles');
  const [voice, setVoice] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const vt = useRef<ReturnType<typeof setTimeout>>();
  const tt = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    saveString('gisna-lang', lang);
  }, [lang]);
  useEffect(() => {
    saveString('gisna-theme', theme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  useEffect(() => {
    saveString('gisna-authed', String(authed));
  }, [authed]);
  useEffect(() => {
    saveString('gisna-role', role);
  }, [role]);
  useEffect(() => {
    saveString('gisna-phone', phone);
  }, [phone]);
  useEffect(() => {
    saveString('gisna-name', displayName);
  }, [displayName]);
  useEffect(() => {
    if (deposit) saveLocal('gisna-deposit', deposit);
    else removeLocal('gisna-deposit');
  }, [deposit]);
  useEffect(() => {
    if (recovery) saveLocal('gisna-recovery', recovery);
    else removeLocal('gisna-recovery');
  }, [recovery]);
  useEffect(() => { saveLocal('gisna-wallet', wallet); }, [wallet]);
  useEffect(() => { saveLocal('gisna-points', pts); }, [pts]);
  useEffect(() => { saveLocal('gisna-transactions', txs); }, [txs]);
  useEffect(() => { saveLocal('gisna-count', count); }, [count]);
  useEffect(() => { saveLocal('gisna-payments', payments); }, [payments]);
  useEffect(() => { saveLocal('gisna-proofs', proofs); }, [proofs]);
  useEffect(() => { saveLocal('gisna-payouts', payouts); }, [payouts]);
  useEffect(() => {
    try {
      localStorage.setItem('gisna-relays', JSON.stringify(relays));
    } catch {
      flash('Le stockage local est plein. Libérez de l’espace avant de modifier les demandes de Point Relais.');
    }
  }, [relays]);

  useEffect(() => {
    if (authed) {
      if (pathname === '/') go(HOME_OF[role === 'none' ? 'cit' : role]);
      const targetMode = ROUTES[scr].mode;
      if (targetMode !== 'none' && targetMode !== role) go(HOME_OF[role === 'none' ? 'cit' : role]);
      if (role === 'shop' && targetMode === 'shop') {
        const applicant = findShopRelay(relays, phone);
        if (scr !== 'shopPending' && scr !== 'shopApply' && scr !== 'shopOptions' && applicant?.st !== 'ok') go('shopPending');
        else if (scr === 'shopPending' && applicant?.st === 'ok') go('shopHome');
      }
    } else if (pathname === '/' && role !== 'none') {
      go('otp');
    } else if (ROUTES[scr].mode === 'admin') {
      go('adminLogin');
    } else if (pathname !== '/' && ROUTES[scr].mode !== 'none' && !(scr === 'shopApply' && role === 'shop')) {
      go(role === 'none' ? 'roles' : 'otp');
    }
  }, [authed, pathname, role, scr, relays, phone, displayName]);

  const t = (k: string, ...a: any[]): any => {
    const v = D[k];
    if (!v) return k;
    const x = lang === 'wo' && v[1] ? v[1] : v[0];
    return typeof x === 'function' ? (x as (...p: any[]) => string)(...a) : x;
  };
  const go = (s: ScreenKey) => nav(ROUTES[s].path);
  const flash = (m: string) => { setToast(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), 3000); };
  const start = (r: ScreenKey) => { if (authed) go(r); else { setNext(r); go('otp'); } };
  const chooseRole = (m: Exclude<Mode, 'none' | 'admin'>) => {
    setRole(m);
    setNext(HOME_OF[m]);
    saveString('gisna-role', m);
    go('otp');
  };
  const setDisplayName = (value: string) => setDisplayNameState(value.replace(/\s{2,}/g, ' ').slice(0, 60));
  const onAuth = () => {
    setAuthed(true);
    saveString('gisna-authed', 'true');
    go(next === 'otp' ? HOME_OF[role === 'none' ? 'cit' : role] : next);
  };
  const onAdminAuth = () => {
    setRole('admin');
    setAuthed(true);
    saveString('gisna-role', 'admin');
    saveString('gisna-authed', 'true');
    go('a_dash');
  };
  const createShopApplication: AppCtx['createShopApplication'] = ({ name, address, selfie, shopPhoto }) => {
    const digits = phone.replace(/\D/g, '');
    const previous = findShopRelay(relays, phone);
    const normalizedName = name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const duplicate = relays.some((relay) => relay.ownerPhone?.replace(/\D/g, '') !== digits
      && relay.name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === normalizedName);
    if (duplicate) {
      flash('Un Point Relais porte déjà ce nom. Choisissez un nom distinct pour éviter les confusions.');
      return false;
    }
    const applicant: Relay = {
      name: name.trim(),
      x: previous?.x ?? 180,
      y: previous?.y ?? 150,
      st: 'pending',
      stock: previous?.stock ?? 0,
      mgr: displayName,
      ownerPhone: phone,
      addr: address.trim(),
      wallet: previous?.wallet ?? 0,
      selfie,
      shopPhoto,
    };
    const updatedRelays = [...relays.filter((relay) => relay.ownerPhone?.replace(/\D/g, '') !== phone.replace(/\D/g, '')), applicant];
    try {
      localStorage.setItem('gisna-relays', JSON.stringify(updatedRelays));
    } catch {
      flash('Impossible de sauvegarder les photos. Libérez de l’espace dans le navigateur ou choisissez des fichiers plus légers.');
      return false;
    }
    setRelays(updatedRelays);
    if (previous && deposit && deposit.status !== 'returned' && deposit.relay === previous.name) {
      setDeposit({ ...deposit, relay: applicant.name });
    }
    setAuthed(true);
    setRole('shop');
    saveString('gisna-role', 'shop');
    saveString('gisna-authed', 'true');
    go('shopPending');
    return true;
  };
  const logout = () => {
    setAuthed(false);
    setRole('none');
    saveString('gisna-authed', 'false');
    saveString('gisna-role', 'none');
    go('roles');
  };
  const speak = () => {
    clearTimeout(vt.current);
    if (voice) return setVoice(null);
    const v = V[vk] || V.home;
    setVoice(lang === 'wo' && v[1] ? v[1] : v[0]);
    vt.current = setTimeout(() => setVoice(null), 6500);
  };
  const withdraw = (m: string) => { setTxs((x) => [{ k: 'wd', a: -wallet, m }, ...x]); setWallet(0); flash(`${t('tx_wd')} ${m}`); };
  const validateDeposit = (code: string) => {
    const shopRelay = findShopRelay(relays, phone);
    if (!deposit || deposit.status !== 'pending' || deposit.code !== code || !shopRelay || deposit.relay !== shopRelay.name) return false;
    setRelays((list) => list.map((relay) => relay.ownerPhone?.replace(/\D/g, '') === phone.replace(/\D/g, '') ? { ...relay, stock: relay.stock + 1 } : relay));
    setCount((c) => c + 1);
    setDeposit({ ...deposit, status: 'secured' });
    flash('Pièce enregistrée et placée dans une enveloppe GISNA');
    return true;
  };
  const closeRetrait = (code: string) => {
    const shopRelay = findShopRelay(relays, phone);
    if (!deposit || deposit.status !== 'secured' || deposit.code !== code || !shopRelay || deposit.relay !== shopRelay.name) return false;
    setRelays((list) => list.map((relay) => relay.ownerPhone?.replace(/\D/g, '') === phone.replace(/\D/g, '')
      ? { ...relay, stock: Math.max(0, relay.stock - 1), wallet: (relay.wallet || 0) + 500 }
      : relay));
    setDeposit({ ...deposit, status: 'returned' });
    if (deposit.reward === 'prime') { setWallet((w) => w + 1000); setTxs((x) => [{ k: 'prime', a: 1000 }, ...x]); } else setPts((p) => p + 100);
    setRecovery((r) => r ? {
      ...r,
      status: 'done',
      recoveredAt: new Date().toISOString(),
      deletionAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    } : r);
    flash('Remise confirmée. Le stock et le Wallet ont été mis à jour.');
    return true;
  };
  const setTheme = (m: Theme) => setThemeState(m);
  const openMap = (i: number, r = false) => { setMapSel(i); setMapRoute(r); go('map'); };
  const upsert = <T extends { id: string }>(set: React.Dispatch<React.SetStateAction<T[]>>) => (x: T) =>
    set((l) => [x, ...l.filter((i) => i.id !== x.id)]);
  const decide = (kind: 'pay' | 'proof', id: string, ok: boolean) => {
    const st = ok ? 'ok' : 'ko';
    if (kind === 'pay') {
      setPayments((l) => l.map((p) => (p.id === id ? { ...p, status: st } : p)));
      const proofApproved = proofs.some((proof) => proof.id === 'j-user' && proof.status === 'ok');
      if (id === 'p-user' && ok && proofApproved) setRecovery((r) => (r && r.status === 'awaiting' ? { ...r, code: deposit?.code || r.code, status: 'ready' } : r));
    } else {
      setProofs((l) => l.map((p) => (p.id === id ? { ...p, status: st } : p)));
      const paymentApproved = payments.some((payment) => payment.id === 'p-user' && payment.status === 'ok');
      if (id === 'j-user' && ok && paymentApproved) setRecovery((r) => (r && r.status === 'awaiting' ? { ...r, code: deposit?.code || r.code, status: 'ready' } : r));
    }
  };
  const reviewShop = (i: number, approved: boolean) => {
    setRelays((list) => list.map((relay, index) => index === i ? { ...relay, st: approved ? 'ok' : 'rejected' } : relay));
  };
  const togglePaid = (id: string) => setPayouts((l) => l.map((p) => (p.id === id ? { ...p, paid: true } : p)));
  const stock = relays.reduce((total, relay) => total + relay.stock, 0);
  const shopWallet = findShopRelay(relays, phone)?.wallet || 0;

  const A: AppCtx = {
    t, lang, theme, scr, go, flash, start, authed, role, phone, displayName, setPhone, setDisplayName, setLang, onAuth, onAdminAuth, logout, createShopApplication, chooseRole, wallet, pts, txs, deposit, setDeposit, recovery, setRecovery,
    stock, shopWallet, count, setVk, withdraw, validateDeposit, closeRetrait, mapSel, setMapSel, mapRoute, setMapRoute, openMap,
    relays, payments, proofs, payouts, addPayment: upsert(setPayments), addProof: upsert(setProofs), decide, reviewShop,
    togglePaid, setTheme,
  };
  const S: ShellState = { mode, voice, toast, speak, clearVoice: () => setVoice(null), setLang };
  return <Ctx.Provider value={A}><Shell.Provider value={S}>{children}</Shell.Provider></Ctx.Provider>;
}
