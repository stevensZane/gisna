import { useState } from 'react';
import { Camera, CheckCircle2, Package, Receipt } from 'lucide-react';
import { ENV, RELAYS } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Row } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopA() {
  const { t, go, deposit, validateDeposit } = useA(); useVk('shopA');
  const [photo, setPhoto] = useState(false);
  const [done, setDone] = useState(false);
  const now = new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (done) return (
    <Screen title={null} footer={<Btn onClick={() => go('shopHome')}>{t('backShop')}</Btn>}>
      <div className="text-center pt-6 space-y-3"><div className="mx-auto h-20 w-20 rounded-full bg-baobab text-white grid place-items-center"><Receipt size={38} /></div><h1 className="text-2xl font-extrabold">{t('receipt')}</h1></div>
      <Card className="py-1.5"><Row k={t('rNum')} v={ENV} /><Row k={t('rDate')} v={now} /><Row k={t('relayL')} v={RELAYS[1].name} /><Row k={t('rStat')} v={t('inStock')} /></Card>
    </Screen>
  );
  return (
    <Screen title={t('recv', ENV.replace('-', '\u2011'))} onBack={() => go('shopScan')} footer={<Btn icon={CheckCircle2} disabled={!photo} onClick={() => { validateDeposit(); setDone(true); }}>{t('validDep')}</Btn>}>
      <Card className="text-center py-5"><p className="text-sm font-bold text-slate2">{t('depCodeS')}</p><p className="text-5xl font-black tracking-[0.2em] pl-[0.2em] mt-1 tabular-nums">{deposit?.code || '4719'}</p></Card>
      {photo ? <Card className="flex items-center gap-3 bg-baobab/5 border-baobab/30 animate-fade"><span className="h-16 w-16 rounded-xl bg-slate-300 grid place-items-center"><Package size={30} className="text-slate-500" /></span><p className="font-bold text-baobab flex-1">{t('photoOk')}</p><CheckCircle2 className="text-baobab" /></Card>
        : <Btn v="outline" icon={Camera} className="h-20 text-lg" onClick={() => setPhoto(true)}>{t('photoBtn')}</Btn>}
    </Screen>
  );
}

export default ShopA;
