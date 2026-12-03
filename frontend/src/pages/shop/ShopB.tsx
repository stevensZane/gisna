import { useState } from 'react';
import { CheckCircle2, PackageCheck, ScanLine, ShieldCheck } from 'lucide-react';
import { N } from '@/lib/format';
import { ENV } from '@/data/relays';
import { findShopRelay } from '@/lib/relay';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

const depositCodeFromScan = (value: string) => {
  const raw = value.trim();
  if (raw.startsWith('GISNA:DEPOT:')) return raw.split(':')[2] || '';
  if (raw.startsWith('GISNA:PASS:')) return raw.split(':')[2] || '';
  return raw;
};

export function ShopB() {
  const { t, go, deposit, closeRetrait, shopWallet, phone, relays } = useA();
  useVk('shopB');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [identityVerified, setIdentityVerified] = useState(false);
  const [done, setDone] = useState(false);
  const shopRelay = findShopRelay(relays, phone);
  const found = !!deposit && deposit.status === 'secured' && depositCodeFromScan(code) === deposit.code && deposit.relay === shopRelay?.name;

  const confirmHandover = () => {
    if (!found) {
      setError(
        deposit?.status === 'returned'
          ? 'Cette enveloppe a déjà été remise.'
          : 'Aucune enveloppe en stock ne correspond à ce code.',
      );
      return;
    }
    if (!identityVerified) {
      setError('Confirmez d’abord que l’identité a été vérifiée sur la pièce originale.');
      return;
    }
    if (!closeRetrait(deposit.code)) {
      setError('La remise n’a pas pu être confirmée. Vérifiez le statut de l’enveloppe.');
      return;
    }
    setError('');
    setDone(true);
  };

  if (done) return (
    <Screen title={t('shopReturnTitle')} footer={<Btn onClick={() => go('shopScan')}>{t('shopNewOperation')}</Btn>}>
      <div className="text-center pt-6 space-y-3">
        <span className="mx-auto h-20 w-20 rounded-full bg-baobab text-white grid place-items-center"><CheckCircle2 size={42} /></span>
        <h1 className="text-2xl font-extrabold">{t('shopHandoverDone')}</h1>
        <p className="text-sm text-slate2">{t('shopHandoverDoneHint')}</p>
      </div>
      <Card className="space-y-2 text-center">
        <p className="text-xs font-bold text-slate2">{t('depCodeS')}</p>
        <p className="text-3xl font-black tracking-[0.18em] tabular-nums">{deposit?.code}</p>
        <p className="text-sm font-bold">{ENV} · {deposit?.relay}</p>
      </Card>
      <Card className="flex items-center justify-between"><span className="text-sm font-semibold text-slate2">{t('newBal')}</span><span className="font-extrabold tabular-nums">{N(shopWallet)} FCFA</span></Card>
    </Screen>
  );

  return (
    <Screen title={t('shopReturnTitle')} onBack={() => go('shopScan')} footer={<Btn icon={PackageCheck} disabled={!found || !identityVerified} onClick={confirmHandover}>{t('shopConfirmHandover')}</Btn>}>
      <p className="text-sm text-slate2">{t('shopReturnHint')}</p>
      <Card className="space-y-3">
        <div className="relative h-40 rounded-2xl bg-ink overflow-hidden grid place-items-center">
          <ScanLine size={44} strokeWidth={1.6} className="text-white/35" />
          <i className="absolute left-6 right-6 h-0.5 bg-teranga shadow-scan animate-scan" />
          {['top-3 left-3 border-t-4 border-l-4 rounded-tl-xl', 'top-3 right-3 border-t-4 border-r-4 rounded-tr-xl', 'bottom-3 left-3 border-b-4 border-l-4 rounded-bl-xl', 'bottom-3 right-3 border-b-4 border-r-4 rounded-br-xl'].map((corner) => <i key={corner} className={`absolute h-8 w-8 border-teranga ${corner}`} />)}
        </div>
        <button type="button" disabled={!deposit?.code} onClick={() => { setCode(deposit?.code || ''); setError(''); setIdentityVerified(false); }} className="w-full h-11 rounded-xl border border-line bg-white text-sm font-bold text-baobab disabled:opacity-50">
          {t('shopDemoScan')}
        </button>
        <div>
          <Label>{t('depCodeS')}</Label>
          <input className="fld text-center text-2xl font-extrabold tracking-[0.25em]" autoComplete="off" value={code} onChange={(event) => { setCode(event.target.value.trim().slice(0, 64)); setError(''); setIdentityVerified(false); }} />
        </div>
      </Card>
      {found && deposit && (
        <Card className="space-y-3 border-2 border-baobab animate-fade">
          <div className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl bg-baobab text-white grid place-items-center"><PackageCheck size={21} /></span><div><p className="font-extrabold">{t('shopEnvelopeFound')}</p><p className="text-sm text-slate2">{ENV} · {deposit.doc.toUpperCase()}</p></div></div>
          <label className="flex items-start gap-3 rounded-xl bg-sable p-3 text-sm font-semibold">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-baobab" checked={identityVerified} onChange={(event) => { setIdentityVerified(event.target.checked); setError(''); }} />
            <span className="flex gap-2"><ShieldCheck size={19} className="shrink-0 text-baobab" />{t('shopVerifyIdentity')}</span>
          </label>
        </Card>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
    </Screen>
  );
}

export default ShopB;
