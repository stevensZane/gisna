import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, MessageCircle, Smartphone, UserRound } from 'lucide-react';
import { useA } from '@/context/AppContext';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { apiGet, apiPost, clearAccessToken, setAccessToken, setRefreshToken } from '@/lib/api';
import { DEMO_MODE } from '@/lib/demo';

type OtpRequest = { challenge_id: string; expires_at: string };
type TokenPair = { access_token: string; refresh_token: string };
type UserMe = { id: string; phone_e164: string; first_name: string; last_name: string; roles: string[] };
type AuthMode = 'login' | 'register';
type LegalDocument = 'terms' | 'privacy';

const OTP_LIFETIME_MS = 5 * 60 * 1000;

export function Otp() {
  const { onAuth, onDemoAuth, go } = useA();
  const location = useLocation();
  const isAdminLogin = location.pathname.startsWith('/admin');
  const [mode, setMode] = useState<AuthMode>('login');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [challengeId, setChallengeId] = useState('');
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalDocument, setLegalDocument] = useState<LegalDocument | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const phoneDigits = phone.replace(/\D/g, '').slice(0, 9);
  const phoneE164 = `+221${phoneDigits}`;
  const remainingSeconds = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;
  const maskedPhone = `+221 ••• ••• ${phoneDigits.slice(-2)}`;
  const phoneIsValid = phoneDigits.length === 9;
  const namesAreValid = Boolean(firstName.trim() && lastName.trim());
  const canRequestCode = phoneIsValid
    && (mode === 'login' || (namesAreValid && acceptedTerms));

  useEffect(() => {
    if (step !== 'code') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const requestCode = async (selectedChannel: 'whatsapp' | 'sms') => {
    if (!canRequestCode || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (DEMO_MODE) {
        setChallengeId('demo-challenge');
        setExpiresAt(Date.now() + OTP_LIFETIME_MS);
        setNotice('Code fictif de démonstration : 1234. Aucun SMS ou WhatsApp réel n’est envoyé.');
      } else {
        const result = await apiPost<OtpRequest>('/api/auth/otp/request', {
          phone_e164: phoneE164,
          channel: selectedChannel,
          locale: 'fr',
          platform: 'web',
        });
        setChallengeId(result.challenge_id);
        setExpiresAt(new Date(result.expires_at).getTime());
        setNotice('Demande de code créée. Sa réception dépend de la configuration du fournisseur SMS/WhatsApp.');
      }
      setChannel(selectedChannel);
      setCode('');
      setStep('code');
      setNow(Date.now());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La demande de code a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    if (!challengeId || code.length < 4 || busy) return;
    setBusy(true);
    setError('');
    try {
      if (DEMO_MODE) {
        if (code !== '1234') {
          setError('Code de démonstration incorrect. Saisissez 1234.');
          return;
        }
        onDemoAuth({
          phone: phoneE164,
          firstName: mode === 'register' ? firstName.trim() : 'Compte',
          lastName: mode === 'register' ? lastName.trim() : 'Démo',
        });
        return;
      }
      const tokens = await apiPost<TokenPair>('/api/auth/otp/verify', {
        challenge_id: challengeId,
        phone_e164: phoneE164,
        code,
        first_name: mode === 'register' ? firstName.trim() : undefined,
        last_name: mode === 'register' ? lastName.trim() : undefined,
        locale: 'fr',
        platform: 'web',
      });
      setAccessToken(tokens.access_token);
      setRefreshToken(tokens.refresh_token);
      const user = await apiGet<UserMe>('/api/auth/me');
      if (isAdminLogin && !user.roles.some((item) => item.startsWith('admin_'))) {
        clearAccessToken();
        setError('Ce compte ne possède aucun rôle administrateur.');
        return;
      }
      onAuth(tokens.access_token, user);
    } catch (verifyError) {
      clearAccessToken();
      setError(verifyError instanceof Error ? verifyError.message : 'La vérification du code a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const changeMode = (nextMode: AuthMode) => {
    if (busy) return;
    setMode(nextMode);
    setError('');
    setNotice('');
    setAcceptedTerms(false);
    setFirstName('');
    setLastName('');
  };

  const editPhone = () => {
    setStep('phone');
    setCode('');
    setChallengeId('');
    setExpiresAt(null);
    setError('');
    setNotice('');
  };

  const title = isAdminLogin
    ? 'Connexion administrateur'
    : step === 'code'
      ? 'Vérifier le code'
      : mode === 'register' ? 'Créer un compte' : 'Connexion';

  return (
    <>
      <Screen
        title={title}
        onBack={() => step === 'code' ? editPhone() : go('roles')}
        footer={step === 'phone'
          ? <>
            <Btn icon={MessageCircle} loading={busy} disabled={!canRequestCode} onClick={() => void requestCode('whatsapp')}>Continuer par WhatsApp</Btn>
            <Btn v="outline" icon={Smartphone} loading={busy} disabled={!canRequestCode} onClick={() => void requestCode('sms')}>Continuer par SMS</Btn>
            {!isAdminLogin && <div className="pt-1 text-center text-sm text-slate2">
              {mode === 'login' ? 'Vous n’avez pas encore de compte ? ' : 'Vous avez déjà un compte ? '}
              <button type="button" className="font-bold text-baobab underline underline-offset-2" onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}>
                {mode === 'login' ? 'Créer un compte' : 'Se connecter'}
              </button>
            </div>}
          </>
          : <Btn icon={UserRound} loading={busy} disabled={code.length < 4} onClick={() => void verifyCode()}>Vérifier le code</Btn>}
      >
        {step === 'phone' ? <>
          <div className="pt-2 text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-baobab/10 text-baobab"><UserRound size={27} /></div>
            <p className="text-sm text-slate2">
              {isAdminLogin
                ? 'Connectez-vous avec le numéro associé à votre compte administrateur.'
                : mode === 'register'
                  ? 'Créez votre compte citoyen avec un numéro vérifié par code.'
                  : 'Entrez votre numéro pour recevoir un code de vérification.'}
            </p>
          </div>
          {mode === 'register' && !isAdminLogin && <>
            <div><Label htmlFor="auth-first-name">Prénom</Label><input id="auth-first-name" className="fld" autoComplete="given-name" maxLength={100} value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
            <div><Label htmlFor="auth-last-name">Nom</Label><input id="auth-last-name" className="fld" autoComplete="family-name" maxLength={100} value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
          </>}
          <div>
            <Label htmlFor="auth-phone">Numéro de téléphone</Label>
            <div className="flex gap-2">
              <span className="fld grid w-24 shrink-0 place-items-center text-center" aria-label="Indicatif Sénégal">+221</span>
              <input
                id="auth-phone"
                className="fld min-w-0"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="77 000 00 00"
                aria-describedby="phone-help"
                aria-invalid={phone.length > 0 && !phoneIsValid}
                value={phone}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 9))}
              />
            </div>
            <p id="phone-help" className="mt-1.5 text-xs text-slate2">Indicatif Sénégal +221 · saisissez les 9 chiffres du numéro.</p>
            {phone.length > 0 && !phoneIsValid && <p className="mt-1 text-xs font-semibold text-coral">Le numéro doit contenir 9 chiffres.</p>}
          </div>
          {mode === 'register' && !isAdminLogin && <>
            <Card className="space-y-3">
              <p className="text-sm leading-relaxed">
                J’accepte les{' '}
                <button type="button" className="font-semibold text-baobab underline" onClick={() => setLegalDocument('terms')}>Conditions Générales d’Utilisation</button>
                {' '}et j’ai pris connaissance de la{' '}
                <button type="button" className="font-semibold text-baobab underline" onClick={() => setLegalDocument('privacy')}>Politique de confidentialité</button>
                {' '}de GISNA.
              </p>
              <label className="flex min-h-11 items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-baobab" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
                <span>Je confirme avoir consulté ces documents provisoires.</span>
              </label>
              <p className="text-xs font-semibold text-coral">Les documents sont fictifs et l’API actuelle ne conserve pas la preuve de consentement. Ne pas utiliser cette inscription en production avant leur remplacement et l’ajout de la persistance côté serveur.</p>
            </Card>
          </>}
          {!isAdminLogin && mode === 'login' && <button type="button" className="self-end py-1 text-sm font-semibold text-baobab underline underline-offset-2" onClick={() => { setError(''); setNotice('GISNA utilise actuellement une connexion par code OTP, sans mot de passe. La réinitialisation d’un mot de passe n’est donc pas disponible. Demandez un nouveau code de connexion.'); }}>
            Mot de passe oublié ?
          </button>}
          {!isAdminLogin && <p className="text-xs leading-relaxed text-slate2">Le backend utilise le même parcours OTP pour authentifier un numéro et créer un compte citoyen s’il n’existe pas encore.</p>}
        </> : <>
          <Card className="space-y-3 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-baobab/10 text-baobab"><Smartphone size={22} /></div>
            <p className="font-semibold">Code demandé pour {maskedPhone}</p>
            <p className="text-sm text-slate2">Vérifiez votre téléphone. La demande a été faite par {channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}; la livraison dépend du fournisseur configuré.</p>
            <button type="button" className="text-sm font-semibold text-baobab underline underline-offset-2" onClick={editPhone}>Corriger le numéro</button>
          </Card>
          {notice && <p role="status" className="rounded-xl bg-baobab/5 p-3 text-sm text-slate2">{notice}</p>}
          <div>
            <Label htmlFor="auth-code">Code de vérification</Label>
            <input id="auth-code" className="fld text-center text-2xl tracking-[0.3em]" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} aria-describedby="code-expiry" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))} />
            <p id="code-expiry" className="mt-2 text-center text-sm text-slate2">
              {remainingSeconds > 0
                ? `Vous pourrez demander un nouveau code dans ${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}.`
                : 'Le code a peut-être expiré. Vous pouvez en demander un nouveau.'}
            </p>
          </div>
          <Btn v="outline" loading={busy} disabled={remainingSeconds > 0} onClick={() => void requestCode(channel)}>Renvoyer le code</Btn>
        </>}
        {error && <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-coral"><AlertCircle size={18} className="shrink-0" />{error}</p>}
        {notice && step === 'phone' && <p role="status" className="rounded-xl bg-teranga/15 p-3 text-sm text-ink">{notice}</p>}
      </Screen>
      {legalDocument && <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/55 p-4">
        <section role="dialog" aria-modal="true" aria-labelledby="legal-title" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="legal-title" className="text-lg font-extrabold">{legalDocument === 'terms' ? 'Conditions Générales d’Utilisation' : 'Politique de confidentialité'}</h2>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-coral">Document provisoire fictif</p>
            </div>
            <button type="button" aria-label="Fermer le document" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sable text-ink" onClick={() => setLegalDocument(null)}><ArrowLeft size={18} /></button>
          </div>
          <Card className="space-y-3 text-sm leading-relaxed">
            <p><CheckCircle2 size={17} className="mr-1 inline text-teranga" />Ce document est un emplacement temporaire demandé pour la maquette de l’inscription.</p>
            <p>Son contenu officiel doit être fourni et validé par GISNA avant toute utilisation réelle. Cette page ne constitue pas un document juridique applicable.</p>
          </Card>
          <Btn onClick={() => setLegalDocument(null)}>Fermer</Btn>
        </section>
      </div>}
    </>
  );
}

export default Otp;
