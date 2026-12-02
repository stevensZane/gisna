import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RELAYS } from '@/data/relays';
import { D, V } from '@/i18n/dict';
import { HOME_OF, ROUTES, screenFromPath } from '@/app/routes';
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

  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('gisna-lang') as Lang) || 'fr');
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem('gisna-theme') as Theme) || 'light');
  const [authed, setAuthed] = useState(() => localStorage.getItem('gisna-authed') === 'true');
  const [role, setRole] = useState<Mode>(() => (localStorage.getItem('gisna-role') as Mode) || 'none');
  const [phone, setPhone] = useState(() => localStorage.getItem('gisna-phone') || '77 123 45 67');
  const [displayName, setDisplayNameState] = useState(() => localStorage.getItem('gisna-name') || 'Fatou Sarr');
  const [next, setNext] = useState<ScreenKey>('home');
  const [wallet, setWallet] = useState(1000);
  const [pts, setPts] = useState(120);
  const [txs, setTxs] = useState<Tx[]>([{ k: 'prime', a: 1000 }]);
  const [deposit, setDepositState] = useState<Deposit | null>(() => {
    try { return JSON.parse(localStorage.getItem('gisna-deposit') || 'null') as Deposit | null; } catch { return null; }
  });
  const [recovery, setRecoveryState] = useState<Recovery | null>(() => {
    try { return JSON.parse(localStorage.getItem('gisna-recovery') || 'null') as Recovery | null; } catch { return null; }
  });
  const setDeposit = (value: Deposit | null | ((d: Deposit | null) => Deposit | null)) => setDepositState(value);
  const setRecovery = (value: Recovery | null | ((r: Recovery | null) => Recovery | null)) => setRecoveryState(value);
  const [stock, setStock] = useState(3);
  const [shopWallet, setShopWallet] = useState(7500);
  const [count, setCount] = useState(4820);
  const [mapSel, setMapSel] = useState(1);
  const [mapRoute, setMapRoute] = useState(false);
  const [relays, setRelays] = useState<Relay[]>(() => {
    try {
      const saved = localStorage.getItem('gisna-relays');
      return saved ? JSON.parse(saved) as Relay[] : RELAYS;
    } catch {
      return RELAYS;
    }
  });
  const [payments, setPayments] = useState(PAYMENTS);
  const [proofs, setProofs] = useState(PROOFS);
  const [payouts, setPayouts] = useState(PAYOUTS);
  const [vk, setVk] = useState('roles');
  const [voice, setVoice] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const vt = useRef<ReturnType<typeof setTimeout>>();
  const tt = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    localStorage.setItem('gisna-lang', lang);
  }, [lang]);
  useEffect(() => {
    localStorage.setItem('gisna-theme', theme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  useEffect(() => {
    localStorage.setItem('gisna-authed', String(authed));
  }, [authed]);
  useEffect(() => {
    localStorage.setItem('gisna-role', role);
  }, [role]);
  useEffect(() => {
    localStorage.setItem('gisna-phone', phone);
  }, [phone]);
  useEffect(() => {
    localStorage.setItem('gisna-name', displayName);
  }, [displayName]);
  useEffect(() => {
    if (deposit) localStorage.setItem('gisna-deposit', JSON.stringify(deposit));
    else localStorage.removeItem('gisna-deposit');
  }, [deposit]);
  useEffect(() => {
    if (recovery) localStorage.setItem('gisna-recovery', JSON.stringify(recovery));
    else localStorage.removeItem('gisna-recovery');
  }, [recovery]);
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
        const applicant = relays.find((relay) => relay.ownerPhone
          ? relay.ownerPhone.replace(/\D/g, '') === phone.replace(/\D/g, '')
          : relay.mgr === displayName);
        if (scr !== 'shopPending' && scr !== 'shopApply' && applicant?.st !== 'ok') go('shopPending');
        else if (scr === 'shopPending' && applicant?.st === 'ok') go('shopHome');
      }
    } else if (pathname === '/' && role !== 'none') {
      go('otp');
    } else if (ROUTES[scr].mode === 'admin') {
      go('adminLogin');
    } else if (pathname !== '/' && ROUTES[scr].mode !== 'none') {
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
    localStorage.setItem('gisna-role', m);
    go('otp');
  };
  const setDisplayName = (value: string) => setDisplayNameState(value.replace(/\s{2,}/g, ' ').slice(0, 60));
  const onAuth = () => {
    setAuthed(true);
    localStorage.setItem('gisna-authed', 'true');
    go(next === 'otp' ? HOME_OF[role === 'none' ? 'cit' : role] : next);
  };
  const onAdminAuth = () => {
    setRole('admin');
    setAuthed(true);
    localStorage.setItem('gisna-role', 'admin');
    localStorage.setItem('gisna-authed', 'true');
    go('a_dash');
  };
  const createShopApplication: AppCtx['createShopApplication'] = ({ name, address, selfie, shopPhoto }) => {
    const applicant: Relay = {
      name: name.trim(),
      x: 180,
      y: 150,
      st: 'pending',
      stock: 0,
      mgr: displayName,
      ownerPhone: phone,
      addr: address.trim(),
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
    setAuthed(true);
    setRole('shop');
    localStorage.setItem('gisna-role', 'shop');
    localStorage.setItem('gisna-authed', 'true');
    go('shopPending');
    return true;
  };
  const logout = () => {
    setAuthed(false);
    setRole('none');
    localStorage.setItem('gisna-authed', 'false');
    localStorage.setItem('gisna-role', 'none');
    go('roles');
  };
  const requestAccountRecovery = (recoveryPhone: string) => {
    setPhone(recoveryPhone);
    flash('Code de récupération envoyé');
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
    if (!deposit || deposit.status !== 'pending' || deposit.code !== code) return false;
    setStock((s) => s + 1); setCount((c) => c + 1);
    setDeposit({ ...deposit, status: 'secured' });
    flash('Pièce enregistrée et placée dans une enveloppe GISNA');
    return true;
  };
  const closeRetrait = (code: string) => {
    if (!deposit || deposit.status !== 'secured' || deposit.code !== code) return false;
    setShopWallet((w) => w + 500); setStock((s) => Math.max(0, s - 1));
    setRecovery((r) => (r ? { ...r, status: 'done' } : r));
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
      if (id === 'p-user' && ok) setRecovery((r) => (r && r.status === 'awaiting' ? { ...r, status: 'ready' } : r));
    } else setProofs((l) => l.map((p) => (p.id === id ? { ...p, status: st } : p)));
    flash(t(ok ? 'approved' : 'rejected'));
  };
  const reviewShop = (i: number, approved: boolean) => {
    setRelays((list) => list.map((relay, index) => index === i ? { ...relay, st: approved ? 'ok' : 'rejected' } : relay));
    flash(t(approved ? 'approved' : 'rejected'));
  };
  const togglePaid = (id: string) => setPayouts((l) => l.map((p) => (p.id === id ? { ...p, paid: true } : p)));

  const A: AppCtx = {
    t, lang, theme, scr, go, flash, start, authed, role, phone, displayName, setPhone, setDisplayName, setLang, onAuth, onAdminAuth, logout, createShopApplication, requestAccountRecovery, chooseRole, wallet, pts, txs, deposit, setDeposit, recovery, setRecovery,
    stock, shopWallet, count, setVk, withdraw, validateDeposit, closeRetrait, mapSel, setMapSel, mapRoute, setMapRoute, openMap,
    relays, payments, proofs, payouts, addPayment: upsert(setPayments), addProof: upsert(setProofs), decide, reviewShop,
    togglePaid, setTheme,
  };
  const S: ShellState = { mode, voice, toast, speak, clearVoice: () => setVoice(null), setLang };
  return <Ctx.Provider value={A}><Shell.Provider value={S}>{children}</Shell.Provider></Ctx.Provider>;
}
