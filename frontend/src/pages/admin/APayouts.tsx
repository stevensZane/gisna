import { AlertTriangle } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function APayouts() {
  const { t } = useA();
  useVk('a_payouts');
  return <Screen title={t('aPayouts')}><Wrap><Card className="space-y-2"><AlertTriangle className="text-teranga" /><h2 className="font-extrabold">Versements indisponibles</h2><p className="text-sm text-slate2">Le backend enregistre les soldes du ledger, mais ne propose pas encore d’API de liste, de rapprochement ou d’exécution des versements. Aucun bénéficiaire ni montant estimé n’est affiché ici.</p></Card></Wrap></Screen>;
}

export default APayouts;