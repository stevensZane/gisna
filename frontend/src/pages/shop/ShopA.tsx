import { useState } from 'react';
import { CheckCircle2, Package, ScanLine } from 'lucide-react';
import { ENV, RELAYS } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

const depositCodeFromScan = (value: string) => value.trim().replace(/^GISNA:DEPOT:/, '');

export function ShopA() {
  const { t, go, deposit, validateDeposit } = useA();
  useVk('shopA');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const recordDeposit = () => {
    const enteredCode = depositCodeFromScan(code);
    if (!validateDeposit(enteredCode)) {
      setError(
        deposit?.status === 'secured'
          ? 'Cette pièce est déjà enregistrée dans le stock.'
          : deposit?.status === 'returned'
            ? 'Cette pièce a déjà été remise à son propriétaire.'
            : 'Aucune pièce en attente ne correspond à ce code.',
      );
      return;
    }
    setCode(enteredCode);
    setError('');
    setDone(true);
  };

  if (done) return (
    <Screen title={t('shopReceiveTitle')} footer={<Btn onClick={() => go('shopScan')}>{t('shopNewOperation')}</Btn>}>
      <div className="text-center pt-5 space-y-3">
        <span className="mx-auto h-16 w-16 rounded-full bg-baobab text-white grid place-items-center"><CheckCircle2 size={34} /></span>
        <h1 className="text-2xl font-extrabold">{t('shopStoredTitle')}</h1>
        <p className="text-sm text-slate2">{t('shopStoredHint')}</p>
      </div>
      <Card className="space-y-2">
        <p className="text-xs font-bold text-slate2">{t('depCodeS')}</p>
        <p className="text-3xl font-black tracking-[0.18em] tabular-nums">{code}</p>
        <p className="border-t border-line pt-3 text-sm font-bold">{ENV} · {RELAYS[1].name}</p>
      </Card>
    </Screen>
  );

  return (
    <Screen title={t('shopReceiveTitle')} onBack={() => go('shopScan')} footer={<Btn icon={Package} disabled={!code.trim()} onClick={recordDeposit}>{t('shopStoreButton')}</Btn>}>
      <p className="text-sm text-slate2">{t('shopReceiveHint')}</p>
      <Card className="space-y-3">
        <div className="relative h-40 rounded-2xl bg-ink overflow-hidden grid place-items-center">
          <ScanLine size={44} strokeWidth={1.6} className="text-white/35" />
          <i className="absolute left-6 right-6 h-0.5 bg-teranga shadow-scan animate-scan" />
          {['top-3 left-3 border-t-4 border-l-4 rounded-tl-xl', 'top-3 right-3 border-t-4 border-r-4 rounded-tr-xl', 'bottom-3 left-3 border-b-4 border-l-4 rounded-bl-xl', 'bottom-3 right-3 border-b-4 border-r-4 rounded-br-xl'].map((corner) => <i key={corner} className={`absolute h-8 w-8 border-teranga ${corner}`} />)}
        </div>
        <button type="button" disabled={!deposit?.code} onClick={() => { setCode(deposit?.code || ''); setError(''); }} className="w-full h-11 rounded-xl border border-line bg-white text-sm font-bold text-baobab disabled:opacity-50">
          {t('shopDemoScan')}
        </button>
        <div>
          <Label>{t('depCodeS')}</Label>
          <input className="fld text-center text-2xl font-extrabold tracking-[0.25em]" inputMode="numeric" autoComplete="off" value={code} onChange={(event) => { setCode(event.target.value.trim().slice(0, 32)); setError(''); }} />
        </div>
      </Card>
      <Card className="flex items-start gap-3 bg-baobab/5">
        <Package size={20} className="text-baobab shrink-0 mt-0.5" />
        <p className="text-sm text-slate2">{t('shopEnvelopeNote')}</p>
      </Card>
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
    </Screen>
  );
}

export default ShopA;
