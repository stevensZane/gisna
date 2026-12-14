import { ArrowRight, ClipboardList, PackageCheck, RotateCcw, ScanLine, Store } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { formatActivityDate, useRelayInventory } from './useRelayInventory';

export function ShopHome() {
  const { t, go } = useA();
  const { relay, recentActivities, pendingReports, stockEnvelopes, returnedCount, isDemo, error } = useRelayInventory();
  useVk('shopHome');

  if (!relay) return <Screen><Card className="text-center py-8 space-y-3"><p className="font-bold">Aucun Point Relais n’est associé à ce compte.</p><p className="text-sm text-slate2">Un administrateur doit attribuer le rôle de responsable et rattacher un relais au compte.</p></Card></Screen>;

  return <Screen title="Accueil du Point Relais">
    <Card className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl bg-baobab/10 text-baobab grid place-items-center"><Store size={19} strokeWidth={1.8} /></span>
      <div><p className="font-semibold leading-tight">{relay.name}</p><p className="text-sm font-medium text-baobab flex items-center gap-1.5 mt-1"><i className="h-1.5 w-1.5 rounded-full bg-baobab" />{t('shopOn')}</p></div></Card>

    <section className="grid grid-cols-2 gap-3" aria-label="Indicateurs du Point Relais">
      <Card className="space-y-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-baobab/10 text-baobab"><PackageCheck size={19} /></span><p className="text-2xl font-extrabold tabular-nums">{stockEnvelopes.length}</p><p className="text-xs font-semibold text-slate2">Pièces en stock</p></Card>
      <Card className="space-y-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-teranga/15 text-teranga"><ClipboardList size={19} /></span><p className="text-2xl font-extrabold tabular-nums">{pendingReports.length}</p><p className="text-xs font-semibold text-slate2">À réceptionner</p></Card>
      <Card className="col-span-2 flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold text-slate2"><RotateCcw size={17} />Pièces restituées</span><strong className="text-xl tabular-nums">{returnedCount}</strong></Card>
    </section>

    <button onClick={() => go('shopScan')} className="w-full rounded-2xl bg-baobab text-white p-4 flex items-center gap-3 text-left hover:bg-baobab-dark active:bg-baobab-dark transition-colors">
      <span className="h-11 w-11 shrink-0 rounded-xl bg-white/12 grid place-items-center"><ScanLine size={22} strokeWidth={1.8} /></span>
      <span className="flex-1"><span className="block text-base font-semibold leading-tight">{t('shopOperations')}</span><span className="block text-sm text-white/80 mt-1">{t('shopOperationsHint')}</span></span><ArrowRight size={19} />
    </button>

    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-extrabold">Activité récente</h2><Chip>{Math.min(recentActivities.length, 5)}</Chip></div>
      {recentActivities.length ? recentActivities.map((activity) => <Card key={activity.id} className="flex items-start justify-between gap-3">
        <span className="min-w-0"><strong className="block text-sm">{activity.label}</strong><span className="mt-1 block text-xs text-slate2">{activity.reference}</span><span className="mt-1 block text-xs text-slate2">{formatActivityDate(activity.at)}{activity.local ? ' · enregistré sur cet appareil' : ''}</span></span>
        <Chip tone={activity.status === 'Effectuée' ? 'green' : 'gold'}>{activity.status}</Chip>
      </Card>) : <Card className="text-sm text-slate2">Aucune opération datée disponible pour le moment.</Card>}
      <button onClick={() => go('shopHistory')} className="flex min-h-11 w-full items-center justify-between px-1 text-sm font-bold text-baobab">Consulter l’historique disponible <ArrowRight size={17} /></button>
    </section>
    {isDemo && <p className="text-center text-xs text-slate2">Données de démonstration locales.</p>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopHome;
