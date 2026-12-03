import { ArrowRight, Package, ScanLine, Store, Wallet } from 'lucide-react';
import { N } from '@/lib/format';
import { findShopRelay } from '@/lib/relay';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopHome() {
  const { t, go, shopWallet, relays, phone } = useA(); useVk('shopHome');
  const relay = findShopRelay(relays, phone);
  if (!relay) return <Screen><Card className="text-center py-8 space-y-3"><p className="font-bold">Aucun Point Relais n’est associé à ce numéro.</p><p className="text-sm text-slate2">Déconnectez-vous et reprenez la demande avec le numéro utilisé lors de l’inscription.</p></Card></Screen>;
  return (
    <Screen>
      <Card className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl bg-baobab/10 text-baobab grid place-items-center"><Store size={19} strokeWidth={1.8} /></span>
        <div><p className="font-semibold leading-tight">{relay.name}</p><p className="text-sm font-medium text-baobab flex items-center gap-1.5 mt-1"><i className="h-1.5 w-1.5 rounded-full bg-baobab" />{t('shopOn')}</p></div></Card>
      <button onClick={() => go('shopScan')} className="w-full rounded-2xl bg-baobab text-white p-4 flex items-center gap-3 text-left hover:bg-baobab-dark active:bg-baobab-dark transition-colors">
        <span className="h-11 w-11 shrink-0 rounded-xl bg-white/12 grid place-items-center"><ScanLine size={22} strokeWidth={1.8} /></span>
        <span className="flex-1"><span className="block text-base font-semibold leading-tight">{t('shopOperations')}</span><span className="block text-sm text-white/80 mt-1">{t('shopOperationsHint')}</span></span>
        <ArrowRight size={19} strokeWidth={1.8} />
      </button>
      <div className="grid grid-cols-2 gap-3">
        <Card><Package size={19} strokeWidth={1.8} className="text-baobab" /><p className="text-2xl font-semibold mt-3 tabular-nums">{relay.stock}</p><p className="text-xs text-slate2 font-medium mt-0.5">{t('stock')}</p></Card>
        <Card><Wallet size={19} strokeWidth={1.8} className="text-baobab" /><p className="text-2xl font-semibold mt-3 tabular-nums">{N(shopWallet)}</p><p className="text-xs text-slate2 font-medium mt-0.5">Wallet de démo · FCFA</p></Card>
      </div>
    </Screen>
  );
}

export default ShopHome;
