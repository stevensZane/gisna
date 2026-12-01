import { ArrowRight, Package, ScanLine, Store, Wallet } from 'lucide-react';
import { N } from '@/lib/format';
import { RELAYS } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopHome() {
  const { t, go, stock, shopWallet } = useA(); useVk('shopHome');
  return (
    <Screen>
      <Card className="flex items-center gap-3"><span className="h-12 w-12 rounded-xl bg-baobab text-white grid place-items-center"><Store size={24} /></span>
        <div><p className="font-extrabold leading-tight">{RELAYS[1].name}</p><p className="text-sm font-bold text-baobab flex items-center gap-1.5 mt-0.5"><i className="h-2 w-2 rounded-full bg-baobab" />{t('shopOn')}</p></div></Card>
      <button onClick={() => go('shopScan')} className="w-full rounded-3xl bg-baobab text-white p-5 flex items-center gap-4 text-left active:scale-[.98] transition">
        <span className="h-16 w-16 shrink-0 rounded-2xl bg-teranga text-ink grid place-items-center"><ScanLine size={34} strokeWidth={2.2} /></span>
        <span className="flex-1"><span className="block text-lg font-extrabold leading-tight">{t('shopOperations')}</span><span className="block text-sm text-white/80 mt-1">{t('shopOperationsHint')}</span></span>
        <ArrowRight size={22} />
      </button>
      <div className="grid grid-cols-2 gap-3">
        <Card><Package size={22} className="text-baobab" /><p className="text-3xl font-extrabold mt-2 tabular-nums">{stock}</p><p className="text-xs text-slate2 font-semibold">{t('stock')}</p></Card>
        <Card><Wallet size={22} className="text-baobab" /><p className="text-3xl font-extrabold mt-2 tabular-nums">{N(shopWallet)}</p><p className="text-xs text-slate2 font-semibold">Wallet FCFA</p></Card>
      </div>
    </Screen>
  );
}

export default ShopHome;
