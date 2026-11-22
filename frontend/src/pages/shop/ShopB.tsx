import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import { N } from '@/lib/format';
import { ENV } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopB() {
  const { t, go, recovery, closeRetrait, shopWallet } = useA(); useVk('shopB');
  const [done, setDone] = useState(false);
  if (recovery && recovery.status === 'awaiting') return (
    <Screen title={null} footer={<Btn onClick={() => go('shopHome')}>{t('backShop')}</Btn>}>
      <Card className="mt-6 text-center py-8 space-y-3 border-2 border-coral"><AlertTriangle size={44} className="mx-auto text-coral" /><p className="font-extrabold text-coral text-lg px-4">{t('badPass')}</p></Card>
    </Screen>
  );
  if (done) return (
    <Screen title={null} footer={<Btn onClick={() => go('shopHome')}>{t('backShop')}</Btn>}>
      <div className="text-center pt-8 space-y-3"><div className="mx-auto h-24 w-24 rounded-full bg-teranga text-ink grid place-items-center"><Sparkles size={46} /></div><h1 className="text-3xl font-extrabold text-baobab">{t('credited')}</h1></div>
      <Card className="text-center py-5"><p className="text-sm text-slate2 font-bold">{t('newBal')}</p><p className="text-4xl font-extrabold mt-1 tabular-nums">{N(shopWallet)} <span className="text-lg">FCFA</span></p></Card>
    </Screen>
  );
  return (
    <Screen title={null} footer={<><Btn v="gold" icon={CheckCircle2} onClick={() => { closeRetrait(); setDone(true); }}>{t('closeTx')}</Btn><p className="text-xs text-center text-slate2 font-semibold">{t('creditNote')}</p></>}>
      <div className="rounded-3xl bg-baobab text-white p-7 text-center space-y-4 mt-2 animate-fade">
        <CheckCircle2 size={64} className="mx-auto text-teranga" />
        <h1 className="text-2xl font-extrabold leading-tight">{t('payOk')}</h1>
        <div className="rounded-2xl bg-white/10 py-5"><p className="text-sm text-white/85 font-semibold">{t('hand')}</p><p className="text-4xl font-black tracking-wide mt-1">{ENV}</p></div>
      </div>
      <Card className="text-center"><p className="text-xs font-bold text-slate2">Pass</p><p className="text-2xl font-black tracking-[0.14em] tabular-nums">{(recovery?.code || '482913').replace(/(\d{3})(\d{3})/, '$1 $2')}</p></Card>
    </Screen>
  );
}

export default ShopB;
