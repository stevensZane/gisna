import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { D, V } from '@/i18n/dict';
import { HOME_OF, ROUTES, screenFromPath } from '@/app/routes';
import { findShopRelay } from '@/lib/relay';
import { apiGet, apiPost, clearAccessToken, getAccessToken, getRefreshToken, setAccessToken } from '@/lib/api';
import {
  DEMO_MODE, DEMO_RELAYS, DEMO_USER_ID, clearDemoSession, emptyDemoData, hasWorkspace,
  isDemoSession, readDemoData, readDemoProfile, saveDemoData, saveDemoProfile,
} from '@/lib/demo';
import type {
  AppCtx, ClaimProof, Deposit, Lang, Mode, Payment, Recovery, Relay, ScreenKey, Theme,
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

const loadString = (key: string, fallback: string) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};
const saveString = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* Preference persistence is best effort. */ }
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
  const [isDemo, setIsDemo] = useState(() => isDemoSession());
  const [authed, setAuthed] = useState(() => Boolean(getAccessToken()) || isDemoSession());
  const [welcomeSeen, setWelcomeSeen] = useState(() => loadString('gisna-welcome-seen', '') === '1');
  const [role, setRole] = useState<Mode>('none');
  const [roleCodes, setRoleCodes] = useState<string[]>(() => isDemoSession() ? ['citizen', 'relay_manager'] : []);
  const [phone, setPhone] = useState(() => readDemoProfile()?.phone.replace(/^\+221/, '') ?? '');
  const [userId, setUserId] = useState(() => isDemoSession() ? DEMO_USER_ID : '');
  const [displayName, setDisplayNameState] = useState(() => {
    const profile = readDemoProfile();
    return profile ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') : '';
  });
  const [next, setNext] = useState<ScreenKey>('home');
  const [wallet, setWallet] = useState(0);
  const [pts, setPts] = useState(0);
  const [deposit, setDepositState] = useState<Deposit | null>(null);
  const [recovery, setRecoveryState] = useState<Recovery | null>(null);
  const setDeposit = (value: Deposit | null | ((d: Deposit | null) => Deposit | null)) => setDepositState((current) => {
    const updated = typeof value === 'function' ? value(current) : value;
    if (isDemo) saveDemoData({ ...readDemoData(), deposit: updated });
    return updated;
  });
  const setRecovery = (value: Recovery | null | ((r: Recovery | null) => Recovery | null)) => setRecoveryState((current) => {
    const updated = typeof value === 'function' ? value(current) : value;
    if (isDemo) saveDemoData({ ...readDemoData(), recovery: updated });
    return updated;
  });
  const [mapSel, setMapSel] = useState(1);
  const [mapRoute, setMapRoute] = useState(false);
  const [relays, setRelays] = useState<Relay[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [proofs, setProofs] = useState<ClaimProof[]>([]);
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
    let active = true;
    if (DEMO_MODE) {
      setRelays(role === 'shop' ? DEMO_RELAYS.slice(0, 1) : DEMO_RELAYS);
      return () => { active = false; };
    }
    const relayPath = authed && role === 'admin'
      ? '/api/admin/relays'
      : authed && role === 'shop' ? '/api/relay/me' : '/api/relays';
    apiGet<Array<{ id: string; manager_user_id: string; name: string; address: string; landmark?: string | null; status: string; longitude?: number | null; latitude?: number | null; hours?: Record<string, string> | null }> | { id: string; manager_user_id: string; name: string; address: string; landmark?: string | null; status: string; longitude?: number | null; latitude?: number | null; hours?: Record<string, string> | null }>(relayPath)
      .then((result) => {
        if (!active) return;
        const items = Array.isArray(result) ? result : [result];
        setRelays(items.map((item) => ({
          id: item.id,
          managerUserId: item.manager_user_id,
          name: item.name,
          addr: item.address,
          mark: item.landmark ?? undefined,
          hours: item.hours ? Object.values(item.hours).join(', ') : undefined,
          st: item.status === 'actif' ? 'ok' : item.status === 'en_validation' ? 'pending' : 'rejected',
          longitude: item.longitude ?? undefined,
          latitude: item.latitude ?? undefined,
          x: item.longitude == null ? 180 : 40 + ((item.longitude + 18.5) / 3) * 280,
          y: item.latitude == null ? 150 : 260 - ((item.latitude - 12) / 3) * 220,
          stock: 0,
          mgr: '',
        })));
      })
      .catch((error: Error) => { if (active) flash(error.message); });
    return () => { active = false; };
  }, [authed, isDemo, role]);

  useEffect(() => {
    if (isDemo) {
      setPayments(readDemoData().payments);
      setProofs([]);
      return;
    }
    if (!authed || role !== 'admin' || !roleCodes.some((code) => code === 'admin_finance' || code === 'admin_viewer')) return;
    let active = true;
    apiGet<Array<{ id: string; claim_id: string | null; amount_xof: number; provider: string; reference: string; status: string; submitted_at: string }>>('/api/admin/payments?status=')
      .then((items) => {
        if (!active) return;
        setPayments(items.map((item) => ({
          id: item.id,
          claimId: item.claim_id ?? undefined,
          name: 'Compte ' + item.id.slice(0, 8),
          amount: item.amount_xof,
          method: item.provider === 'orange_money' ? 'Orange Money' : 'Wave',
          ref: item.reference,
          when: new Date(item.submitted_at).toLocaleString('fr-FR'),
          status: item.status === 'valide' ? 'ok' : item.status === 'rejete' || item.status === 'rembourse' ? 'ko' : 'pending',
        })));
      })
      .catch((error: Error) => { if (active) flash(error.message); });
    return () => { active = false; };
  }, [authed, isDemo, role, roleCodes]);

  useEffect(() => {
    if (isDemo || !authed || role !== 'admin' || !roleCodes.some((code) => ['admin_support', 'admin_finance', 'admin_viewer'].includes(code))) return;
    let active = true;
    apiGet<Array<{ id: string; claim_id: string; type: string; status: string }>>('/api/admin/proofs?status=')
      .then((items) => {
        if (active) setProofs(items.map((item) => ({ id: item.id, claimId: item.claim_id, type: item.type, status: item.status })));
      })
      .catch((error: Error) => { if (active) flash(error.message); });
    return () => { active = false; };
  }, [authed, isDemo, role, roleCodes]);

  useEffect(() => {
    if (isDemo) {
      setWallet(0);
      setPts(0);
      return;
    }
    if (!authed) return;
    let active = true;
    apiGet<{ balance_xof: number; points_balance?: number }>(role === 'shop' ? '/api/relay/me/wallet' : '/api/me/wallet')
      .then((summary) => {
        if (!active) return;
        setWallet(summary.balance_xof);
        setPts(summary.points_balance ?? 0);
      })
      .catch((error: Error) => { if (active) flash(error.message); });
    return () => { active = false; };
  }, [authed, isDemo, role]);

  useEffect(() => {
    if (isDemo) {
      const demoData = readDemoData();
      setDepositState(demoData.deposit);
      setRecoveryState(demoData.recovery);
      setPayments(demoData.payments);
      return;
    }
    if (!authed) return;
    let active = true;
    apiGet<{ found_reports: Array<{ id: string; relay_id: string; document_type_id: string; deposit_code: string; reward_choice: string | null; status: string; created_at: string }>; claims: unknown[] }>('/api/me/pieces')
      .then(({ found_reports }) => {
        if (!active) return;
        const latest = [...found_reports].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        if (!latest) return setDepositState(null);
        const relay = relays.find((item) => item.id === latest.relay_id);
        setDepositState({
          id: latest.id,
          relayId: latest.relay_id,
          relay: relay?.name ?? latest.relay_id,
          reward: latest.reward_choice ?? '',
          code: latest.deposit_code,
          doc: latest.document_type_id,
          status: latest.status === 'restitue' ? 'returned' : latest.status === 'securise' || latest.status === 'reserve' ? 'secured' : 'pending',
        });
      })
      .catch((error: Error) => { if (active) flash(error.message); });
    apiGet<Array<{ id: string; status: string; created_at: string }>>('/api/me/claims')
      .then((claims) => {
        if (!active) return;
        const latest = claims[0];
        if (!latest) return setRecoveryState(null);
        setRecoveryState({ code: latest.id, claimId: latest.id, env: '', status: latest.status === 'retiree' ? 'done' : 'awaiting' });
        if (latest.status === 'pass_emis') {
          apiGet<{ claim_id: string; relay_id: string; pass_code: string; qr_payload: string; expires_at: string }>(`/api/claims/${latest.id}/pass`)
            .then((pass) => {
              if (active) setRecoveryState({ code: pass.pass_code, claimId: pass.claim_id, relayId: pass.relay_id, passCode: pass.pass_code, qrPayload: pass.qr_payload, expiresAt: pass.expires_at, env: '', status: 'ready' });
            })
            .catch((error: Error) => { if (active) flash(error.message); });
        }
      })
      .catch((error: Error) => { if (active) flash(error.message); });
    return () => { active = false; };
  }, [authed, isDemo, relays]);

  useEffect(() => {
    if (isDemo) return;
    const token = getAccessToken();
    if (!token) return;
    let active = true;
    apiGet<{ id: string; phone_e164: string; first_name: string; last_name: string; roles: string[] }>('/api/auth/me')
      .then((user) => {
        if (!active) return;
        onAuth(token, user);
      })
      .catch(() => { if (active) logout(); });
    return () => { active = false; };
  }, [isDemo]);

  useEffect(() => {
    if (!welcomeSeen) {
      if (pathname !== '/') go('roles');
      return;
    }
    if (authed) {
      if (role === 'none') {
        if (!roleCodes.length) return;
        if (hasWorkspace(roleCodes, 'cit') && hasWorkspace(roleCodes, 'shop')) {
          if (pathname !== ROUTES.roles.path) go('roles');
          return;
        }
        const defaultWorkspace: Mode = hasWorkspace(roleCodes, 'shop') ? 'shop' : 'cit';
        setRole(defaultWorkspace);
        return;
      }
      if (pathname === '/') go(HOME_OF[role]);
      const targetMode = ROUTES[scr].mode;
      if (targetMode !== 'none' && targetMode !== role) go(HOME_OF[role]);
      if (role === 'shop' && targetMode === 'shop') {
        const applicant = findShopRelay(relays, userId);
        if (scr !== 'shopPending' && scr !== 'shopOptions' && applicant?.st !== 'ok') go('shopPending');
        else if (scr === 'shopPending' && applicant?.st === 'ok') go('shopHome');
      }
    } else if (pathname === '/' && role !== 'none') {
      go('otp');
    } else if (ROUTES[scr].mode === 'admin') {
      go('adminLogin');
    } else if (pathname !== '/' && scr !== 'otp' && ROUTES[scr].mode !== 'none') {
      go('otp');
    }
  }, [authed, pathname, role, roleCodes, scr, relays, userId, welcomeSeen]);

  const t = (k: string, ...a: any[]): any => {
    const v = D[k];
    if (!v) return k;
    const x = lang === 'wo' && v[1] ? v[1] : v[0];
    return typeof x === 'function' ? (x as (...p: any[]) => string)(...a) : x;
  };
  const go = (s: ScreenKey) => nav(ROUTES[s].path);
  const continueWelcome = () => {
    saveString('gisna-welcome-seen', '1');
    setWelcomeSeen(true);
    if (!authed) go('otp');
    else if (role === 'none') go('roles');
    else go(HOME_OF[role]);
  };
  const flash = (m: string) => { setToast(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), 3000); };
  const start = (r: ScreenKey) => { if (authed) go(r); else { setNext(r); go('otp'); } };
  const applyAuthenticatedUser = (accessToken: string, user: { id: string; phone_e164: string; first_name: string; last_name: string; roles: string[] }) => {
    if (accessToken) setAccessToken(accessToken);
    setIsDemo(false);
    setAuthed(true);
    setUserId(user.id);
    setPhone(user.phone_e164.replace(/^\+221/, ''));
    setDisplayNameState([user.first_name, user.last_name].filter(Boolean).join(' '));
    setRoleCodes(user.roles);
    const hasCitizen = hasWorkspace(user.roles, 'cit');
    const hasRelay = hasWorkspace(user.roles, 'shop');
    if (hasCitizen && hasRelay) {
      setRole('none');
      go('roles');
      return;
    }
    const userRole: Mode = user.roles.some((item) => item.startsWith('admin_'))
      ? 'admin'
      : hasRelay ? 'shop' : 'cit';
    setRole(userRole);
    if (userRole === 'admin') go('a_dash');
    else if (userRole === 'shop') go('shopHome');
    else go(next === 'otp' ? 'home' : next);
  };
  const onAuth = applyAuthenticatedUser;
  const onDemoAuth = (user: { phone: string; firstName: string; lastName: string }) => {
    if (!DEMO_MODE) return;
    saveDemoProfile(user);
    setIsDemo(true);
    setAuthed(true);
    setUserId(DEMO_USER_ID);
    setPhone(user.phone.replace(/^\+221/, ''));
    setDisplayNameState([user.firstName, user.lastName].filter(Boolean).join(' '));
    setRoleCodes(['citizen', 'relay_manager']);
    setRole('none');
    setDepositState(readDemoData().deposit);
    setRecoveryState(readDemoData().recovery);
    go('roles');
  };
  const selectWorkspace = (workspace: 'cit' | 'shop') => {
    if (!hasWorkspace(roleCodes, workspace)) return;
    setRole(workspace);
    go(workspace === 'cit' ? 'home' : 'shopHome');
  };
  const switchWorkspace = () => {
    if (!hasWorkspace(roleCodes, 'cit') || !hasWorkspace(roleCodes, 'shop')) return;
    setRole('none');
    go('roles');
  };
  const logout = () => {
    const refreshToken = isDemo ? null : getRefreshToken();
    if (refreshToken) {
      void apiPost('/api/auth/logout', { refresh_token: refreshToken })
        .catch((error: Error) => flash(error.message));
    }
    clearAccessToken();
    clearDemoSession();
    setAuthed(false);
    setIsDemo(false);
    setRole('none');
    setRoleCodes([]);
    setPhone('');
    setUserId('');
    setDisplayNameState('');
    setPayments([]);
    setProofs([]);
    setWallet(0);
    setPts(0);
    setDepositState(null);
    setRecoveryState(null);
    if (isDemo) {
      saveDemoData(emptyDemoData());
    }
    go('roles');
  };
  const speak = () => {
    clearTimeout(vt.current);
    if (voice) return setVoice(null);
    const v = V[vk] || V.home;
    setVoice(lang === 'wo' && v[1] ? v[1] : v[0]);
    vt.current = setTimeout(() => setVoice(null), 6500);
  };
  const setTheme = (m: Theme) => setThemeState(m);
  const openMap = (i: number, r = false) => { setMapSel(i); setMapRoute(r); go('map'); };
  const decide = async (_kind: 'pay', id: string, ok: boolean) => {
    try {
      const result = await apiPost<{ status: string }>(`/api/payments/${id}/verify`, { approved: ok });
      setPayments((list) => list.map((payment) => payment.id === id
        ? { ...payment, status: result.status === 'valide' ? 'ok' : 'ko' }
        : payment));
      flash(ok ? 'Paiement validé par le backend.' : 'Paiement rejeté par le backend.');
    } catch (error) {
      flash(error instanceof Error ? error.message : 'La décision du paiement a échoué.');
      throw error;
    }
  };
  const decideProof = async (id: string, approved: boolean) => {
    try {
      const result = await apiPost<{ status: string }>(`/api/admin/proofs/${id}/decision`, {
        approved,
        reason: approved ? undefined : 'Justificatif non conforme.',
      });
      setProofs((items) => items.map((item) => item.id === id ? { ...item, status: result.status } : item));
      flash(approved ? 'Justificatif validé.' : 'Justificatif rejeté.');
    } catch (error) {
      flash(error instanceof Error ? error.message : 'La décision du justificatif a échoué.');
      throw error;
    }
  };
  const reviewShop = (i: number, approved: boolean) => {
    const relay = relays[i];
    if (!relay?.id) return;
    void apiPost(`/api/admin/relay-applications/${relay.id}/decision`, {
      approved,
      reason: approved ? undefined : 'Demande refusée depuis l’espace administration.',
    })
      .then(() => setRelays((list) => list.map((item) => item.id === relay.id ? { ...item, st: approved ? 'ok' : 'rejected' } : item)))
      .catch((error: Error) => flash(error.message));
  };
  const addPayment = (payment: Payment) => {
    setPayments((list) => [payment, ...list.filter((item) => item.id !== payment.id)]);
    if (isDemo) {
      const current = readDemoData();
      saveDemoData({ ...current, payments: [payment, ...current.payments.filter((item) => item.id !== payment.id)] });
    }
  };
  const A: AppCtx = {
    t, lang, theme, scr, go, flash, start, continueWelcome, selectWorkspace, switchWorkspace,
    authed, role, roleCodes, userId, phone, displayName, setLang, onAuth, onDemoAuth, logout, isDemo, wallet, pts, deposit, setDeposit, recovery, setRecovery,
    setVk, mapSel, setMapSel, mapRoute, setMapRoute, openMap,
    relays, payments, proofs, addPayment, decide, decideProof, reviewShop,
    setTheme,
  };
  const S: ShellState = { mode, voice, toast, speak, clearVoice: () => setVoice(null), setLang };
  return <Ctx.Provider value={A}><Shell.Provider value={S}>{children}</Shell.Provider></Ctx.Provider>;
}
