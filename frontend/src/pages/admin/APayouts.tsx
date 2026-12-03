import { Check, Wallet } from 'lucide-react';
import { N } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function APayouts() {
  const { t, payouts, togglePaid } = useA(); useVk('a_payouts');
  const due = payouts.filter((p) => !p.paid).reduce((s, p) => s + p.amount, 0);
  return (
    <Screen title={t('aPayouts')}><Wrap>
      <Card className="text-sm leading-relaxed text-slate2">Données de versement de démonstration, indépendantes des soldes affichés sur les profils. Marquer un versement comme payé ne déclenche aucun transfert réel.</Card>
      <Card className="flex items-center justify-between"><div><p className="text-sm text-slate2 font-semibold">{t('payWeek')}</p><p className="text-3xl font-extrabold tabular-nums mt-1">{N(due)} FCFA</p><p className="text-xs text-slate2">{t('toPay')}</p></div><Wallet size={34} className="text-baobab" /></Card>
      <div className="grid md:grid-cols-2 gap-3">{payouts.map((p) => (
        <Card key={p.id} className="space-y-3"><div className="flex items-start justify-between gap-2"><div><p className="font-extrabold leading-tight">{p.who}</p><p className="text-sm text-slate2 mt-1">{p.role}, {p.via}</p></div><p className="font-extrabold tabular-nums">{N(p.amount)} FCFA</p></div>
          {p.paid ? <Chip>{t('paidL')}</Chip> : <Btn className="h-12" icon={Check} onClick={() => togglePaid(p.id)}>{t('markPaid')}</Btn>}</Card>))}</div>
    </Wrap></Screen>
  );
}

export default APayouts;
