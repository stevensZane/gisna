import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle, LockKeyhole, MessageCircle, Smartphone, UserRound } from 'lucide-react';
import { useA } from '@/context/AppContext';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { apiGet, apiPost, clearAccessToken, setAccessToken, setRefreshToken } from '@/lib/api';
import { DEMO_MODE, readDemoPassword, readDemoProfile, saveDemoPassword, saveDemoProfile } from '@/lib/demo';

type OtpRequest = { challenge_id: string; expires_at: string };
type RegisterResult = { challenge_id: string; expires_at: string };
type TokenPair = { access_token: string; refresh_token: string };
type UserMe = { id: string; phone_e164: string; first_name: string; last_name: string; roles: string[] };
type AuthMode = 'login' | 'register' | 'reset';
const OTP_LIFETIME_MS = 5 * 60 * 1000;
const RESEND_DELAY_MS = 45 * 1000;

async function passwordDigest(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function Otp() {
  const { onAuth, onDemoAuth, go } = useA();
  const location = useLocation();
  const isAdminLogin = location.pathname.startsWith('/admin');
  const [mode, setMode] = useState<AuthMode>('login');
  const [step, setStep] = useState<'credentials' | 'code'>('credentials');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [challengeId, setChallengeId] = useState('');
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const phoneDigits = phone.replace(/\D/g, '').slice(0, 9);
  const phoneE164 = `+221${phoneDigits}`;
  const phoneIsValid = phoneDigits.length === 9;
  const namesAreValid = Boolean(firstName.trim() && lastName.trim());
  const passwordIsValid = password.length >= 8 && new TextEncoder().encode(password).length <= 72;
  const passwordsMatch = password === confirmPassword;
  const remainingSeconds = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;
  const resendWait = resendAt ? Math.max(0, Math.ceil((resendAt - now) / 1000)) : 0;
  const credentialsReady = phoneIsValid && (mode === 'login'
    ? Boolean(password)
    : mode === 'register'
      ? namesAreValid && acceptedTerms && passwordIsValid && passwordsMatch
      : passwordIsValid && passwordsMatch);

  useEffect(() => {
    if (step !== 'code') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const authenticate = async (tokens: TokenPair) => {
    setAccessToken(tokens.access_token);
    setRefreshToken(tokens.refresh_token);
    const user = await apiGet<UserMe>('/api/auth/me');
    if (isAdminLogin && !user.roles.some((item) => item.startsWith('admin_'))) {
      clearAccessToken();
      throw new Error('Ce compte ne possède aucun rôle administrateur.');
    }
    onAuth(tokens.access_token, user);
  };

  const login = async () => {
    if (!phoneIsValid || !password || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (DEMO_MODE) {
        const saved = readDemoPassword();
        const digest = await passwordDigest(password);
        const phoneMatches = !saved?.phone || saved.phone === phoneE164;
        if (!saved || saved.hash !== digest || !phoneMatches) throw new Error('Numéro ou mot de passe incorrect.');
        const profile = readDemoProfile();
        const samePhone = profile?.phone === phoneE164;
        onDemoAuth({
          phone: phoneE164,
          firstName: samePhone ? profile.firstName : 'Compte',
          lastName: samePhone ? profile.lastName : 'Démo',
        });
      } else {
        await authenticate(await apiPost<TokenPair>('/api/auth/password/login', { phone_e164: phoneE164, password, platform: 'web' }));
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Connexion impossible.'); }
    finally { setBusy(false); }
  };

  const requestCode = async (selectedChannel: 'whatsapp' | 'sms') => {
    if (!phoneIsValid || busy) return;
    if (!credentialsReady) {
      setError(mode === 'register'
        ? 'Vérifiez vos noms, un mot de passe d’au moins 8 caractères, la confirmation et l’acceptation des conditions.'
        : 'Le nouveau mot de passe doit contenir au moins 8 caractères et les deux saisies doivent correspondre.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      if (DEMO_MODE) {
        setChallengeId('demo-challenge'); setExpiresAt(Date.now() + OTP_LIFETIME_MS); setResendAt(Date.now() + RESEND_DELAY_MS);
        setNotice('Code fictif de démonstration : 1234. Aucun SMS ou WhatsApp réel n’est envoyé.');
      } else {
        const result = mode === 'register'
          ? await apiPost<RegisterResult>('/api/auth/register', {
            phone_e164: phoneE164, first_name: firstName.trim(), last_name: lastName.trim(), password,
            locale: 'fr', channel: selectedChannel, platform: 'web',
          })
          : await apiPost<OtpRequest>('/api/auth/otp/request', {
            phone_e164: phoneE164, channel: selectedChannel, locale: 'fr', platform: 'web', purpose: 'password_reset',
          });
        setChallengeId(result.challenge_id); setExpiresAt(new Date(result.expires_at).getTime()); setResendAt(Date.now() + RESEND_DELAY_MS);
        setNotice('Demande créée. La réception dépend de la configuration du fournisseur SMS/WhatsApp.');
      }
      setChannel(selectedChannel); setCode(''); setStep('code'); setNow(Date.now());
    } catch (e) { setError(e instanceof Error ? e.message : 'La demande de code a échoué.'); }
    finally { setBusy(false); }
  };

  const verifyCode = async () => {
    if (!challengeId || code.length < 4 || busy) return;
    setBusy(true); setError('');
    try {
      if (DEMO_MODE) {
        if (code !== '1234') throw new Error('Code de démonstration incorrect. Saisissez 1234.');
        if (mode === 'register' || mode === 'reset') saveDemoPassword(phoneE164, await passwordDigest(password));
        if (mode === 'register') saveDemoProfile({ phone: phoneE164, firstName: firstName.trim(), lastName: lastName.trim() });
        onDemoAuth({ phone: phoneE164, firstName: mode === 'register' ? firstName.trim() : 'Compte', lastName: mode === 'register' ? lastName.trim() : 'Démo' });
        return;
      }
      const tokens = await apiPost<TokenPair>('/api/auth/otp/verify', {
        challenge_id: challengeId, phone_e164: phoneE164, code,
        password: mode === 'login' ? undefined : password,
        first_name: mode === 'register' ? firstName.trim() : undefined,
        last_name: mode === 'register' ? lastName.trim() : undefined,
        locale: 'fr', platform: 'web',
      });
      await authenticate(tokens);
    } catch (e) { clearAccessToken(); setError(e instanceof Error ? e.message : 'La vérification a échoué.'); }
    finally { setBusy(false); }
  };

  const changeMode = (next: AuthMode) => {
    if (busy || (isAdminLogin && next === 'register')) return;
    setMode(next); setStep('credentials'); setError(''); setNotice(''); setCode('');
    setPassword(''); setConfirmPassword(''); setAcceptedTerms(false);
  };
  const editPhone = () => { setStep('credentials'); setCode(''); setChallengeId(''); setExpiresAt(null); setResendAt(null); setError(''); };
  const title = step === 'code' ? 'Vérifier le code' : isAdminLogin ? 'Connexion administrateur' : mode === 'register' ? 'Créer un compte' : mode === 'reset' ? 'Réinitialiser le mot de passe' : 'Connexion';

  return <Screen title={title} onBack={() => step === 'code' ? editPhone() : go('roles')} footer={step === 'code'
    ? <Btn icon={UserRound} loading={busy} disabled={code.length < 4} onClick={() => void verifyCode()}>Vérifier le code</Btn>
    : mode === 'login'
      ? <><Btn icon={LockKeyhole} loading={busy} disabled={!phoneIsValid || !password} onClick={() => void login()}>Se connecter</Btn>
        {!isAdminLogin && <p className="text-center text-sm text-slate2">Vous n’avez pas de compte ?{' '}<button type="button" className="font-semibold text-baobab underline underline-offset-2" onClick={() => changeMode('register')}>Créer un compte</button></p>}</>
      : <><Btn icon={MessageCircle} loading={busy} disabled={!credentialsReady} onClick={() => void requestCode('whatsapp')}>Recevoir le code par WhatsApp</Btn>
        <Btn v="outline" icon={Smartphone} loading={busy} disabled={!credentialsReady} onClick={() => void requestCode('sms')}>Recevoir le code par SMS</Btn>
        <button type="button" className="text-sm font-semibold text-baobab underline" onClick={() => changeMode('login')}>Retour à la connexion</button></> }>
    {step === 'credentials' ? <>
      <p className="pt-2 text-center text-sm text-slate2">{mode === 'register' ? 'Vérifiez votre numéro une fois, puis connectez-vous avec votre mot de passe.' : mode === 'reset' ? 'Choisissez le nouveau mot de passe, puis confirmez que le numéro est bien le vôtre avec un code.' : 'Connectez-vous avec votre numéro et votre mot de passe.'}</p>
      {mode === 'register' && <>
        <div><Label htmlFor="auth-first-name">Prénom</Label><input id="auth-first-name" className="fld" autoComplete="given-name" maxLength={100} value={firstName} onChange={(e) => setFirstName(e.target.value)} /></div>
        <div><Label htmlFor="auth-last-name">Nom</Label><input id="auth-last-name" className="fld" autoComplete="family-name" maxLength={100} value={lastName} onChange={(e) => setLastName(e.target.value)} /></div>
      </>}
      <div><Label htmlFor="auth-phone">Numéro de téléphone</Label><div className="flex gap-2"><span className="fld grid w-24 shrink-0 place-items-center">+221</span><input id="auth-phone" className="fld min-w-0" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="77 000 00 00" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 9))} /></div></div>
      {mode === 'login' ? <div><Label htmlFor="auth-password">Mot de passe</Label><div className="relative"><input id="auth-password" className="fld pr-16" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-baobab" onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? 'Masquer' : 'Afficher'}</button></div><button type="button" className="mt-2 block ml-auto text-sm font-semibold text-baobab underline underline-offset-2" onClick={() => changeMode('reset')}>Mot de passe oublié ?</button></div> : <>
        <div><Label htmlFor="auth-password">{mode === 'reset' ? 'Nouveau mot de passe' : 'Mot de passe'}</Label><div className="relative"><input id="auth-password" className="fld pr-16" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-baobab" onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? 'Masquer' : 'Afficher'}</button></div><p className="mt-1 text-xs text-slate2">8 caractères minimum.</p></div>
        <div><Label htmlFor="auth-password-confirm">Confirmer le mot de passe</Label><input id="auth-password-confirm" className="fld" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />{confirmPassword && !passwordsMatch && <p className="mt-1 text-xs font-semibold text-coral">Les deux mots de passe ne correspondent pas.</p>}</div>
      </>}
      {mode === 'register' && <Card><label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-5 w-5 accent-baobab" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} /><span>J’accepte les conditions et la politique de confidentialité.</span></label></Card>}
      {mode !== 'login' && <p className="text-xs text-slate2">Le code est valable 5 minutes. Les demandes sont limitées pour protéger votre compte.</p>}
    </> : <>
      <Card className="space-y-3 text-center"><p className="font-semibold">Code envoyé au +221••• ••• {phoneDigits.slice(-2)}</p><p className="text-sm text-slate2">Vérifiez votre téléphone ({channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}).</p><button type="button" className="text-sm font-semibold text-baobab underline" onClick={editPhone}>Corriger le numéro</button></Card>
      {notice && <p role="status" className="rounded-xl bg-baobab/5 p-3 text-sm text-slate2">{notice}</p>}
      <div><Label htmlFor="auth-code">Code de vérification</Label><input id="auth-code" className="fld text-center text-2xl tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} /><p className="mt-2 text-center text-sm text-slate2">{remainingSeconds > 0 ? `Code valable encore ${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}.` : 'Ce code a expiré. Demandez-en un nouveau.'}</p></div>
      <Btn v="outline" loading={busy} disabled={resendWait > 0} onClick={() => void requestCode(channel)}>{resendWait > 0 ? `Renvoyer dans ${resendWait} s` : 'Renvoyer le code'}</Btn>
    </>}
    {error && <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-coral"><AlertCircle size={18} className="shrink-0" />{error}</p>}
  </Screen>;
}

export default Otp;
