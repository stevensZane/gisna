import { Banknote, Store } from 'lucide-react';
import { N } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Card, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ADash() {
  const { t, go, payments, relays } = useA();
  useVk('a_dash');
  const pendingPayments = payments.filter((payment) => payment.status === 'pending').length;
  const activeRelays = relays.filter((relay) => relay.st === 'ok').length;
  return (
    <Screen title={t('aDash')}><Wrap>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => go('a_pay')} className="rounded-xl border border-line bg-white p-4 text-left"><Banknote className="text-baobab" size={22} /><p className="mt-2 text-3xl font-extrabold tabular-nums">{pendingPayments}</p><p className="mt-0.5 text-xs font-semibold text-slate2">Paiements à vérifier</p></button>
        <button onClick={() => go('a_map')} className="rounded-xl border border-line bg-white p-4 text-left"><Store className="text-baobab" size={22} /><p className="mt-2 text-3xl font-extrabold tabular-nums">{activeRelays}/{relays.length}</p><p className="mt-0.5 text-xs font-semibold text-slate2">Points relais actifs / connus</p></button>
      </div>
      <Card className="space-y-2"><h2 className="font-extrabold">Données disponibles</h2><p className="text-sm text-slate2">{N(payments.length)} paiements récupérés depuis le backend.</p><p className="text-sm text-slate2">Le backend ne fournit pas encore d’indicateurs d’activité, de justificatifs ou de versements.</p></Card>
    </Wrap></Screen>
  );
}

export default ADash;