import { PackageCheck, RotateCcw } from 'lucide-react';
import { useA } from '@/context/AppContext';
import { Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { formatActivityDate, useRelayInventory } from './useRelayInventory';

export function ShopHistory() {
  const { go } = useA();
  const { relay, activities, isDemo, error } = useRelayInventory();
  if (!relay) return <Screen title="Historique" onBack={() => go('shopHome')}><Card className="text-sm text-slate2">Aucun Point Relais n’est associé à ce compte.</Card></Screen>;

  return <Screen title="Historique des opérations" onBack={() => go('shopHome')}>
    <p className="text-sm text-slate2">Toutes les opérations datées actuellement disponibles pour ce Point Relais.</p>
    {activities.length ? activities.map((activity) => <Card key={activity.id} className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-baobab/10 text-baobab">{activity.local ? <RotateCcw size={19} /> : <PackageCheck size={19} />}</span>
      <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><strong className="text-sm">{activity.label}</strong><Chip tone={activity.status === 'Effectuée' ? 'green' : 'gold'}>{activity.status}</Chip></div><p className="mt-1 text-xs text-slate2">{activity.reference}</p><p className="mt-1 text-xs text-slate2">{formatActivityDate(activity.at)}{activity.local ? ' · enregistré sur cet appareil' : ''}</p></div>
    </Card>) : <Card className="text-sm text-slate2">Aucune opération datée n’est disponible.</Card>}
    {!isDemo && <Card className="text-sm leading-relaxed text-slate2">Cet historique montre les réceptions connues et les remises faites sur cet appareil. Une remise enregistrée ailleurs peut ne pas apparaître ici.</Card>}
    {isDemo && <p className="text-center text-xs text-slate2">Historique fictif du mode de démonstration local.</p>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopHistory;
