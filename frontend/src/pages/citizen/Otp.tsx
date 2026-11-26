import type { ClipboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, MessageCircle, Smartphone, User } from 'lucide-react';
import { cx, fmtPhone } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Otp() {
  const { t, go, phone, displayName, setPhone, setDisplayName, onAuth } = useA(); useVk('otp');
  const [step, setStep] = useState<'phone' | 'code' | 'name'>('phone');
  const [ch, setCh] = useState('WhatsApp');
  const [d, setD] = useState(['', '', '', '']);
  const [err, setErr] = useState(false);
  const [sec, setSec] = useState(60);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  useEffect(() => { if (step !== 'code' || sec <= 0) return; const i = setTimeout(() => setSec((s) => s - 1), 1000); return () => clearTimeout(i); }, [step, sec]);
  const valid = phone.replace(/\s/g, '').length === 9;
  const send = (c: string) => { setCh(c); setStep('code'); setSec(60); setD(['', '', '', '']); setErr(false); setTimeout(() => refs[0].current?.focus(), 60); };
  const verify = (c: string) => { if (/^\d{4}$/.test(c)) setStep('name'); else setErr(true); };
  const setDigit = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, '').slice(-1); const n = [...d]; n[i] = v; setD(n); setErr(false);
    if (v && i < 3) refs[i + 1].current?.focus();
    if (n.every(Boolean)) verify(n.join(''));
  };
  const paste = (e: ClipboardEvent) => { const s = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4); if (s.length === 4) { e.preventDefault(); setD(s.split('')); verify(s); } };
  return (
    <Screen title={t('otpTitle')} onBack={() => (step === 'phone' ? go('roles') : setStep(step === 'name' ? 'code' : 'phone'))}
      footer={step === 'phone' ? (<>
        <Btn icon={MessageCircle} disabled={!valid} onClick={() => send('WhatsApp')}>{t('viaWa')}</Btn>
        <Btn v="outline" icon={Smartphone} disabled={!valid} onClick={() => send('SMS')}>{t('viaSms')}</Btn>
      </>) : step === 'name' ? (
        <Btn icon={User} disabled={displayName.trim().length < 2} onClick={onAuth}>Créer mon compte</Btn>
      ) : undefined}>
      {step === 'phone' ? (
        <>
          <p className="text-slate2">{t('otpSub')}</p>
          <div><Label>{t('phoneLbl')}</Label>
            <div className="flex gap-2">
              <div className="h-14 px-4 rounded-xl bg-white border border-line flex items-center gap-2 font-bold"><span className="text-xs bg-baobab text-white rounded px-1.5 py-0.5">SN</span>+221</div>
              <input className="fld flex-1 tracking-wide" inputMode="tel" placeholder="77 000 00 00" value={phone} onChange={(e) => setPhone(fmtPhone(e.target.value))} />
            </div>
          </div>
        </>
      ) : step === 'code' ? (
        <>
          <div><h2 className="text-lg font-extrabold">{t('codeTitle')}</h2><p className="text-slate2 text-sm mt-1">{t('codeSent', ch, phone)} <button className="text-baobab font-bold underline" onClick={() => setStep('phone')}>{t('edit')}</button></p></div>
          <div className="flex justify-between gap-3" onPaste={paste}>
            {d.map((v, i) => (
              <input key={i} ref={refs[i]} value={v} inputMode="numeric" maxLength={1} aria-label={`Chiffre ${i + 1}`}
                onChange={(e) => setDigit(i, e.target.value)} onKeyDown={(e) => e.key === 'Backspace' && !d[i] && i > 0 && refs[i - 1].current?.focus()}
                className={cx('h-[72px] w-full min-w-0 text-center text-3xl font-extrabold rounded-2xl bg-white border-2 outline-none transition focus:ring-4 focus:ring-teranga/30', err ? 'border-coral' : v ? 'border-baobab' : 'border-line focus:border-teranga')} />
            ))}
          </div>
          {err && <p className="text-coral font-semibold text-sm flex items-center gap-1.5"><AlertTriangle size={16} />{t('wrong')}</p>}
          <button disabled={sec > 0} onClick={() => send(ch)} className="h-12 text-sm font-bold text-baobab disabled:text-slate2">{sec > 0 ? t('resend', sec) : t('resendNow')}</button>
        </>
      ) : (
        <>
          <div className="text-center py-2">
            <span className="mx-auto h-16 w-16 rounded-full bg-baobab/10 text-baobab grid place-items-center"><User size={30} /></span>
            <h2 className="text-xl font-extrabold mt-3">Comment vous appeler ?</h2>
            <p className="text-sm text-slate2 mt-1">Votre nom sera utilisé sur votre profil GISNA.</p>
          </div>
          <div><Label>Nom complet</Label><input className="fld" autoComplete="name" placeholder="Ex. Fatou Sarr" value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>
        </>
      )}
    </Screen>
  );
}

export default Otp;
