import { useState } from 'react';
import { AlertCircle, MessageCircle, Smartphone, UserRound } from 'lucide-react';
import { useA } from '@/context/AppContext';
import { Btn, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { apiGet, apiPost, clearAccessToken, setAccessToken, setRefreshToken } from '@/lib/api';
import { DEMO_MODE } from '@/lib/demo';

type OtpRequest = { challenge_id: string; dev_code?: string | null };
type TokenPair = { access_token: string; refresh_token: string };
type UserMe = { id: string; phone_e164: string; first_name: string; last_name: string; roles: string[] };

export function Otp() {
  const { onAuth, onDemoAuth, go } = useA();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [challengeId, setChallengeId] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const phoneE164 = `+221${phone.replace(/\D/g, '').slice(-9)}`;
  const requestCode = async (selectedChannel: 'whatsapp' | 'sms') => {
    setBusy(true);
    setError('');
    try {
      if (DEMO_MODE) {
        setChannel(selectedChannel);
        setChallengeId('demo-challenge');
        setDevCode('1234');
        setCode('');
        setStep('code');
        return;
      }
      const result = await apiPost<OtpRequest>('/api/auth/otp/request', {
        phone_e164: phoneE164,
        channel: selectedChannel,
        locale: 'fr',
        platform: 'web',
      });
      setChannel(selectedChannel);
      setChallengeId(result.challenge_id);
      setDevCode(result.dev_code ?? null);
      setCode('');
      setStep('code');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La demande de code a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    if (!challengeId || code.length < 4) return;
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
          firstName: firstName.trim() || 'Compte',
          lastName: lastName.trim() || 'Démo',
        });
        return;
      }
      const tokens = await apiPost<TokenPair>('/api/auth/otp/verify', {
        challenge_id: challengeId,
        phone_e164: phoneE164,
        code,
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
        locale: 'fr',
        platform: 'web',
      });
      setAccessToken(tokens.access_token);
      setRefreshToken(tokens.refresh_token);
      const user = await apiGet<UserMe>('/api/auth/me');
      const wantsAdmin = location.pathname.startsWith('/admin');
      if (wantsAdmin && !user.roles.some((item) => item.startsWith('admin_'))) {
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

  return (
    <Screen title={step === 'phone' ? 'Connexion GISNA' : 'Vérifier le code'} onBack={() => step === 'code' ? setStep('phone') : go('roles')}
      footer={step === 'phone' ? <>
        <Btn icon={MessageCircle} loading={busy} disabled={phone.replace(/\D/g, '').length < 9} onClick={() => void requestCode('whatsapp')}>Demander par WhatsApp</Btn>
        <Btn v="outline" icon={Smartphone} loading={busy} disabled={phone.replace(/\D/g, '').length < 9} onClick={() => void requestCode('sms')}>Demander par SMS</Btn>
      </> : <Btn icon={UserRound} loading={busy} disabled={code.length < 4} onClick={() => void verifyCode()}>Vérifier et continuer</Btn>}>
      {step === 'phone' ? <>
        <p className="text-sm text-slate2">Le code sera envoyé si un fournisseur SMS/WhatsApp est configuré. En développement, l’API peut retourner un code de test.</p>
        <div><Label htmlFor="auth-phone">Numéro sénégalais</Label><div className="flex gap-2"><span className="fld w-24 shrink-0 text-center">+221</span><input id="auth-phone" className="fld" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="77 000 00 00" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(-9))} /></div></div>
        <div><Label htmlFor="auth-first-name">Prénom (nouveau compte)</Label><input id="auth-first-name" className="fld" autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
        <div><Label htmlFor="auth-last-name">Nom (nouveau compte)</Label><input id="auth-last-name" className="fld" autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
      </> : <>
        <p className="text-sm text-slate2">Code demandé par {channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} pour {phoneE164}.</p>
        {devCode && <p className="rounded-lg bg-teranga/20 p-3 text-sm font-bold">Code local de développement : {devCode}</p>}
        <div><Label htmlFor="auth-code">Code reçu</Label><input id="auth-code" className="fld text-center text-2xl tracking-[0.3em]" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
      </>}
      {error && <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-coral"><AlertCircle size={18} className="shrink-0" />{error}</p>}
    </Screen>
  );
}

export default Otp;