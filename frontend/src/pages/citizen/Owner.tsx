import type { ChangeEvent } from 'react';
import { useState } from 'react';
import { BellRing, Camera, Check, CheckCircle2, ChevronRight, EyeOff, FileUp, Loader2, Lock, Search, SearchX, ShieldCheck, Smartphone, Wallet, Waves } from 'lucide-react';
import { cx } from '@/lib/format';
import { ENV, ZONES } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Owner() {
  const { t, go, setRecovery, flash, addPayment, addProof } = useA();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ fn: 'Fatou', ln: 'Sarr', dob: '1995-04-12', zone: 'Liberté 6', date: '2026-11-16' });
  const [nin, setNin] = useState('');
  const [proof, setProof] = useState(0);
  const [up, setUp] = useState('none');
  const [pm, setPm] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [shot, setShot] = useState('none');
  const [ref, setRef] = useState('');
  const [disambiguated, setDisambiguated] = useState(false);
  const match = f.zone === 'Liberté 6';
  const set = (k: string) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  useVk('owner' + step);
  const upload = () => { setUp('loading'); setTimeout(() => setUp('ok'), 1100); };
  const ready = nin.length === 4 && up === 'ok' && pm && shot === 'ok' && ref.length >= 4;
  const pay = () => {
    setPaying(true);
    setTimeout(() => {
      addPayment({ id: 'p-user', name: 'Fatou Sarr', amount: 2500, method: pm ?? 'Wave', ref, when: "À l'instant", status: 'pending' });
      addProof({ id: 'j-user', name: 'Fatou Sarr', type: t('proofs')[proof], nin, status: 'pending' });
      setRecovery({ code: String(100000 + Math.floor(Math.random() * 900000)), env: ENV, status: 'awaiting' }); go('payWait');
    }, 900);
  };
  const back = () => {
    if (step === 1) go('home');
    else if (step === 2) { setDisambiguated(false); setStep(1); }
    else setStep(2);
  };

  if (step === 1) return (
    <Screen title={t('oTitle')} step={1} onBack={back} footer={<Btn icon={Search} disabled={!f.fn || !f.ln || !f.dob || !f.date} onClick={() => setStep(2)}>{t('searchBtn')}</Btn>}>
      <Card className="flex items-center gap-3 bg-baobab/5 border-baobab/20"><Lock size={20} className="text-baobab shrink-0" /><p className="text-sm font-semibold">{t('privacy')}</p></Card>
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
          <h2 className="text-2xl font-extrabold text-baobab">{disambiguated ? t('good') : 'Plusieurs correspondances possibles'}</h2>
          <p className="font-medium px-1">{disambiguated ? t('goodTxt') : 'Nous avons trouvé plusieurs pièces proches de votre recherche. Faites une précision pour confirmer la bonne personne.'}</p>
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
      footer={<Btn icon={paying ? Loader2 : Lock} disabled={!ready || paying} onClick={pay}>{paying ? t('paying') : t('sendPay')}</Btn>}>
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
          : <Btn v="outline" className="h-12" icon={up === 'loading' ? Loader2 : FileUp} disabled={up === 'loading'} onClick={upload}>{up === 'loading' ? t('uploading') : t('upload')}</Btn>}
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
          : <Btn v="outline" className="h-12" icon={shot === 'loading' ? Loader2 : Camera} disabled={shot === 'loading'} onClick={() => { setShot('loading'); setTimeout(() => setShot('ok'), 1000); }}>{t('shotAdd')}</Btn>}
      </Card>
    </Screen>
  );
}

export default Owner;
