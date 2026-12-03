import { useEffect, useRef, useState } from 'react';
import { Banknote, Camera, Check, CreditCard, EyeOff, Gift, MapPin, ShieldCheck, Store, UserRound } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Choice, Row } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { RelayMap } from '@/components/map/RelayMap';

export function Cni({ blur, doc }: { blur: boolean; doc: string }) {
  const b = blur ? 'blur-[6px] select-none' : '';
  return (
    <div className="rounded-xl bg-white p-3 text-ink shadow-lg">
      <div className="flex justify-between text-[9px] font-extrabold tracking-wider text-baobab"><span>RÉPUBLIQUE DU SÉNÉGAL</span><span>{doc === 'pass' ? 'PASSEPORT' : 'CNI'}</span></div>
      <div className="flex gap-3 mt-2.5">
        <div className={cx('h-[88px] w-[70px] shrink-0 rounded-md bg-slate-300 grid place-items-end justify-center overflow-hidden transition', b)}><UserRound size={62} className="text-slate-500 translate-y-2" /></div>
        <div className="flex-1 min-w-0 text-[11px] leading-tight space-y-1.5">
          <div><span className="text-slate2">Prénom</span><div className="font-extrabold text-sm">Fatou</div></div>
          <div><span className="text-slate2">Nom</span><div className="font-extrabold text-sm">SARR</div></div>
          <div className={cx('transition', b)}><span className="text-slate2">NIN </span><b>1 756 1995 04321</b></div>
          <div className={cx('transition truncate', b)}><span className="text-slate2">Adresse </span><b>Rue LD 12, Liberté 6</b></div>
        </div>
      </div>
    </div>
  );
}

export function Finder() {
  const { t, go, setDeposit, relays, deposit } = useA();
  const [step, setStep] = useState(1);
  const [doc, setDoc] = useState('cni');
  const [ph, setPh] = useState('idle');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const [relay, setRelay] = useState(0);
  const [reward, setReward] = useState<string | null>(null);
  const availableRelays = relays.filter((item) => item.st === 'ok');
  const [code] = useState(() => String(1000 + Math.floor(Math.random() * 9000)));
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);
  useVk('finder' + step);
  useEffect(() => { if (ph !== 'scan') return; const i = setTimeout(() => setPh('done'), 1900); return () => clearTimeout(i); }, [ph]);
  const confirm = () => {
    const selectedRelay = availableRelays[relay];
    if (!selectedRelay || !reward) return;
    setDeposit({ relay: selectedRelay.name, reward, code, doc, status: 'pending' });
    setStep(3);
  };
  const corners = ['top-3 left-3 border-t-4 border-l-4 rounded-tl-xl', 'top-3 right-3 border-t-4 border-r-4 rounded-tr-xl', 'bottom-3 left-3 border-b-4 border-l-4 rounded-bl-xl', 'bottom-3 right-3 border-b-4 border-r-4 rounded-br-xl'];

  if (step === 3) return (
    <Screen title={null} footer={<Btn v="gold" onClick={() => go('home')}>{t('finish')}</Btn>}>
      <div className="text-center pt-6 space-y-3">
        <div className="mx-auto h-20 w-20 rounded-full bg-baobab text-white grid place-items-center"><ShieldCheck size={42} /></div>
        <h1 className="text-2xl font-extrabold">{t('f3')}</h1>
      </div>
      <Card className="text-center py-6 border-2 border-teranga">
        <p className="text-sm font-bold text-slate2">{t('depCode')}</p>
        <p className="text-[42px] leading-none font-semibold tracking-[0.16em] mt-2 tabular-nums pl-[0.16em]">{code}</p>
        <p className="text-sm text-slate2 mt-4 px-2">{t('depHow', availableRelays[relay]?.name || '')}</p>
      </Card>
      <Card className="py-1.5">
        <Row k={t('relayL')} v={availableRelays[relay]?.name || '—'} /><Row k={t('docL')} v={doc === 'pass' ? t('pass') : t('cni')} />
        <Row k={t('rewL')} v={reward === 'prime' ? '1 000 FCFA' : '+100 Points Teranga'} />
      </Card>
    </Screen>
  );

  if (step === 1 && deposit && (deposit.status === 'pending' || deposit.status === 'secured')) return (
    <Screen title={t('fTitle')} footer={<Btn onClick={() => go('pieces')}>{t('piecesT')}</Btn>}>
      <Card className="space-y-2 text-center py-8">
        <h2 className="font-extrabold">{deposit.status === 'pending' ? 'Un dépôt est déjà en attente au Point Relais.' : 'Une pièce est déjà sécurisée au Point Relais.'}</h2>
        <p className="text-sm text-slate2">Code {deposit.code} · {deposit.relay}. Termine ce suivi avant de créer un autre dépôt dans cette démonstration.</p>
      </Card>
    </Screen>
  );

  return (
    <Screen title={step === 1 ? t('f1') : t('f2')} step={step} onBack={() => (step === 1 ? go('home') : setStep(1))}
      footer={step === 1 ? (
        ph === 'idle' ? <><input ref={photoInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; setPhotoUrl(URL.createObjectURL(file)); setPh('scan'); }} /><Btn v="gold" icon={Camera} onClick={() => photoInput.current?.click()}>{t('shoot')}</Btn></>
          : ph === 'scan' ? <Btn v="gold" loading>{t('scanning')}</Btn>
            : <div className="flex gap-3"><Btn v="outline" className="flex-1" onClick={() => { setPh('idle'); setPhotoUrl(null); }}>{t('retake')}</Btn><Btn v="gold" className="flex-[1.4]" onClick={() => setStep(2)}>{t('next')}</Btn></div>
      ) : <Btn v="gold" disabled={reward === null || !availableRelays[relay]} onClick={confirm}>{t('next')}</Btn>}>
      {step === 1 ? (
        <>
          <div>
            <label htmlFor="finder-document-type" className="block text-sm font-bold mb-1.5">Type de pièce</label>
            <select id="finder-document-type" className="fld" value={doc} onChange={(event) => setDoc(event.target.value)}>
              <option value="cni">Carte Nationale d'Identité (CNI)</option>
              <option value="pass">Passeport</option>
            </select>
          </div>
          <div className="relative h-60 rounded-3xl bg-ink overflow-hidden grid place-items-center">
            {ph === 'idle' ? <div className="text-center text-white/80 px-10"><CreditCard size={32} strokeWidth={1.7} className="mx-auto mb-3" /><p className="text-sm">{t('frameHint')}</p></div>
              : photoUrl ? <img src={photoUrl} alt="Image de test" className={cx('absolute inset-0 h-full w-full object-contain bg-slate-900', ph === 'done' && 'blur-[6px]')} />
                : <div className="w-[88%]"><Cni blur={ph === 'done'} doc={doc} /></div>}
            {corners.map((c) => <i key={c} className={cx('absolute h-9 w-9 border-teranga', c)} />)}
            {ph === 'scan' && <i className="absolute left-4 right-4 h-0.5 bg-teranga shadow-scan animate-scan" />}
          </div>
          {ph === 'done' ? (
            <Card className="space-y-3 animate-fade">
              <p className="font-extrabold flex items-center gap-2 text-baobab"><EyeOff size={20} />{t('blurDone')}</p>
              <div className="flex flex-wrap gap-2">{['zFace', 'zNin', 'zAddr'].map((k) => <Chip key={k}><Check size={14} className="mr-1" />{t(k)}</Chip>)}</div>
              <p className="text-sm text-slate2">{t('readable')}</p>
            </Card>
          ) : <p className="text-sm text-slate2 px-1">{t('f1s')}</p>}
        </>
      ) : (
        <>
          <p className="text-slate2 text-sm">{t('f2s')}</p>
          {availableRelays.length ? <>
            <RelayMap list={availableRelays} sel={Math.min(relay, availableRelays.length - 1)} onSel={setRelay} route />
            <div className="grid grid-cols-1 gap-2">{availableRelays.map((r, i) => <Choice compact key={r.name} on={relay === i} onClick={() => setRelay(i)} icon={Store} title={r.name} sub={<span className="inline-flex items-center gap-1"><MapPin size={13} />{r.dist ? `à ${r.dist}` : r.addr}</span>} />)}</div>
          </> : <Card className="text-sm text-slate2">Aucun Point Relais actif n’est disponible actuellement.</Card>}
          <h2 className="font-extrabold pt-1">{t('rewT')}</h2>
          <div className="space-y-2">
            <Choice on={reward === 'prime'} onClick={() => setReward('prime')} icon={Banknote} title={t('rewA')} sub={t('rewAs')} />
            <Choice on={reward === 'points'} onClick={() => setReward('points')} icon={Gift} title={t('rewB')} sub={t('rewBs')} />
          </div>
        </>
      )}
    </Screen>
  );
}

export default Finder;
