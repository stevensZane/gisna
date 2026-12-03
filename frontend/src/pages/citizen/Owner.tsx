import type { ChangeEvent } from 'react';
import { useState } from 'react';
import { BellRing, Camera, Check, CheckCircle2, ChevronRight, EyeOff, FileUp, Lock, Search, SearchX, ShieldCheck, Smartphone, Wallet, Waves } from 'lucide-react';
import { cx } from '@/lib/format';
import { ENV, ZONES } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Owner() {
  const { t, go, setRecovery, flash, addPayment, addProof, deposit, recovery, payments, proofs, relays } = useA();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ fn: 'Fatou', ln: 'Sarr', dob: '1995-04-12', zone: 'Liberté 6', date: new Date().toISOString().slice(0, 10) });
  const [nin, setNin] = useState('');
  const [proof, setProof] = useState(0);
  const [up, setUp] = useState('none');
  const [pm, setPm] = useState<string | null>(null);
  const [shot, setShot] = useState('none');
  const [ref, setRef] = useState('');
  const [disambiguated, setDisambiguated] = useState(false);
  const comparisonText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const depositRelay = deposit ? relays.find((relay) => relay.name === deposit.relay) : undefined;
  const zoneMatchesRelay = !!depositRelay && comparisonText(depositRelay.addr).includes(comparisonText(f.zone));
  const identityMatchesDemoRecord = comparisonText(f.fn) === 'fatou' && comparisonText(f.ln) === 'sarr' && f.dob === '1995-04-12';
  const match = deposit?.status === 'secured' && zoneMatchesRelay && identityMatchesDemoRecord;
  const set = (k: string) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setF((current) => ({ ...current, [k]: value }));
    if (k === 'dob') setDisambiguated(false);
  };
  useVk('owner' + step);
  const upload = () => { setUp('loading'); setTimeout(() => setUp('ok'), 1100); };
  const ready = nin.length === 4 && up === 'ok' && pm && shot === 'ok' && ref.length >= 4;
  const userPayment = payments.find((payment) => payment.id === 'p-user');
  const userProof = proofs.find((item) => item.id === 'j-user');
  const hasRejectedReview = userPayment?.status === 'ko' || userProof?.status === 'ko';
  const reviewPending = recovery?.status === 'awaiting' && !hasRejectedReview && (userPayment?.status === 'pending' || userProof?.status === 'pending');
  const pay = () => {
    if (!deposit || deposit.status !== 'secured') {
      flash('Aucune pièce sécurisée ne correspond à cette demande.');
      return;
    }
    addPayment({ id: 'p-user', name: `${f.fn.trim()} ${f.ln.trim()}`, amount: 2500, method: pm ?? 'Wave', ref, when: "À l'instant", status: 'pending' });
    addProof({ id: 'j-user', name: `${f.fn.trim()} ${f.ln.trim()}`, type: t('proofs')[proof], nin, status: 'pending' });
    setRecovery({ code: deposit.code, env: ENV, status: 'awaiting' });
    go('payWait');
  };
  const back = () => {
    if (step === 1) go('home');
    else if (step === 2) { setDisambiguated(false); setStep(1); }
    else setStep(2);
  };

  if (reviewPending) return <Screen title={t('claim')} footer={<Btn onClick={() => go('payWait')}>{t('seeStatus')}</Btn>}><Card className="text-center py-8"><p className="font-bold">Le paiement et le justificatif de démonstration sont en cours d’examen.</p></Card></Screen>;
  if (recovery?.status === 'ready' && recovery.code === deposit?.code) return <Screen title={t('claim')} footer={<Btn onClick={() => go('pass')}>{t('seePass')}</Btn>}><Card className="text-center py-8"><p className="font-bold">Le Pass de démonstration est déjà prêt.</p></Card></Screen>;

  if (step === 1) return (
    <Screen title={t('oTitle')} step={1} onBack={back} footer={<Btn icon={Search} disabled={!f.fn || !f.ln || !f.dob || !f.date} onClick={() => setStep(2)}>{t('searchBtn')}</Btn>}>
      <Card className="flex items-center gap-3 bg-baobab/5 border-baobab/20"><Lock size={20} className="text-baobab shrink-0" /><p className="text-sm font-semibold">{t('privacy')}</p></Card>
      <Card className="text-sm text-slate2">{t('demoHint')}</Card>
      <div><Label htmlFor="owner-first-name">{t('fn')}</Label><input id="owner-first-name" className="fld" value={f.fn} onChange={set('fn')} /></div>
      <div><Label htmlFor="owner-last-name">{t('ln')}</Label><input id="owner-last-name" className="fld" value={f.ln} onChange={set('ln')} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="owner-date-of-birth">{t('dob')}</Label><input id="owner-date-of-birth" type="date" className="fld px-3" value={f.dob} onChange={set('dob')} /></div>
        <div><Label htmlFor="owner-lost-date">{t('lostOn')}</Label><input id="owner-lost-date" type="date" className="fld px-3" value={f.date} onChange={set('date')} /></div>
      </div>
      <div><Label htmlFor="owner-zone">{t('zone')}</Label><select id="owner-zone" className="fld" value={f.zone} onChange={set('zone')}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select></div>
    </Screen>
  );

  if (step === 2) return (
    <Screen title={t('oTitle')} step={2} onBack={back}
      footer={match ? <Btn icon={ChevronRight} onClick={() => disambiguated ? setStep(3) : setDisambiguated(true)}>{disambiguated ? t('claim') : 'Préciser ma correspondance'}</Btn> : <Btn v="outline" onClick={() => setStep(1)}>{t('editS')}</Btn>}>
      {match ? (
        <Card className="border-2 border-baobab bg-baobab/5 text-center py-8 space-y-3 animate-fade">
          <div className="mx-auto h-16 w-16 rounded-full bg-baobab text-white grid place-items-center"><ShieldCheck size={34} /></div>
          <h2 className="text-2xl font-extrabold text-baobab">{disambiguated ? t('good') : 'Correspondance possible'}</h2>
          <p className="font-medium px-1">{disambiguated ? t('goodTxt', f.zone) : 'Confirmez la date de naissance pour poursuivre avec le résultat de démonstration.'}</p>
          {!disambiguated && <div className="text-left pt-2"><Label htmlFor="owner-match-date-of-birth">Date de naissance</Label><input id="owner-match-date-of-birth" type="date" className="fld" value={f.dob} onChange={set('dob')} /></div>}
          {disambiguated && <p className="text-sm text-slate2 flex items-center justify-center gap-1.5"><EyeOff size={16} />{t('noPic')}</p>}
        </Card>
      ) : (
        <Card className="text-center py-8 space-y-3 animate-fade">
          <div className="mx-auto h-16 w-16 rounded-full bg-slate-100 text-slate2 grid place-items-center"><SearchX size={32} /></div>
          <h2 className="text-xl font-extrabold">{t('noMatch')}</h2>
          <p className="text-sm text-slate2 px-2">{t('noMatchTxt')}</p>
          <Btn v="gold" icon={BellRing} onClick={() => flash(t('alertOn'))}>{t('alertMe')}</Btn>
        </Card>
      )}
    </Screen>
  );

  return (
    <Screen title={t('claim')} step={3} onBack={back}
      footer={<Btn icon={Lock} disabled={!ready} onClick={pay}>{t('sendPay')}</Btn>}>
      <Card className="space-y-3">
        <div className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl bg-baobab text-white grid place-items-center"><Lock size={20} /></span><div><p className="text-xs font-bold text-slate2">{t('l1')}</p><p className="font-extrabold">{t('l1t')}</p></div></div>
        <input id="owner-nin" className="fld text-center text-3xl font-extrabold tracking-[0.5em] pl-[0.5em]" inputMode="numeric" maxLength={4} placeholder="0000" aria-label={t('l1t')} value={nin} onChange={(e) => setNin(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl bg-baobab text-white grid place-items-center"><FileUp size={20} /></span><div><p className="text-xs font-bold text-slate2">{t('l2')}</p><p className="font-extrabold">{t('l2t')}</p></div></div>
        <div className="space-y-2">{t('proofs').map((p: string, i: number) => (
          <button key={p} onClick={() => setProof(i)} aria-pressed={proof === i} className={cx('w-full min-h-12 px-4 rounded-xl border-2 text-left text-sm font-bold flex items-center justify-between', proof === i ? 'border-baobab bg-baobab/5' : 'border-line')}>{p}{proof === i && <Check size={18} className="text-baobab" />}</button>
        ))}</div>
        {up === 'ok' ? <p className="h-12 rounded-xl bg-baobab/10 text-baobab font-bold flex items-center justify-center gap-2"><CheckCircle2 size={20} />{t('added')}</p>
          : <Btn v="outline" className="h-12" icon={FileUp} loading={up === 'loading'} onClick={upload}>{up === 'loading' ? t('uploading') : t('upload')}</Btn>}
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl bg-teranga text-ink grid place-items-center"><Wallet size={20} /></span><div><p className="text-xs font-bold text-slate2">{t('payT')}</p><p className="font-extrabold">2 500 FCFA</p></div></div>
        <div className="grid grid-cols-2 gap-2.5">
          {([['Wave', Waves], ['Orange Money', Smartphone]] as const).map(([n, I]) => (
            <button key={n} onClick={() => setPm(n)} aria-pressed={pm === n} className={cx('h-16 rounded-xl border-2 font-bold flex items-center justify-center gap-2 text-sm', pm === n ? 'border-baobab bg-baobab/5' : 'border-line')}><I size={20} />{n}</button>
          ))}
        </div>
        <p className="text-sm text-slate2">{t('payHow')}</p>
        <input className="fld" placeholder={t('refL')} aria-label={t('refL')} value={ref} onChange={(e) => setRef(e.target.value.toUpperCase().slice(0, 20))} />
        {shot === 'ok' ? <p className="h-12 rounded-xl bg-baobab/10 text-baobab font-bold flex items-center justify-center gap-2"><CheckCircle2 size={20} />{t('shotOk')}</p>
          : <Btn v="outline" className="h-12" icon={Camera} loading={shot === 'loading'} onClick={() => { setShot('loading'); setTimeout(() => setShot('ok'), 1000); }}>{shot === 'loading' ? 'Capture en cours…' : t('shotAdd')}</Btn>}
      </Card>
    </Screen>
  );
}

export default Owner;
