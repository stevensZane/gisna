import { useEffect, useState } from 'react';
import { Banknote, FileCheck, ShieldCheck, Store, Wallet } from 'lucide-react';
import { N } from '@/lib/format';
import { apiGet } from '@/lib/api';
import { useA, useVk } from '@/context/AppContext';
import { Card, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import type { ScreenKey } from '@/types';

type Summary = {
  relays_active: number;
  relays_pending: number;
  found_reports_secured: number;
  claims_total: number;
  payments_pending: number;
  proofs_pending: number;
  payouts_pending: number;
  incidents_open: number;
};

function Stat({ icon: Icon, value, label, onClick }: { icon: typeof Store; value: string; label: string; onClick?: () => void }) {
  const body = <><span className="grid h-10 w-10 place-items-center rounded-xl bg-baobab/10 text-baobab"><Icon size={20} /></span><p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-sm text-slate2">{label}</p></>;
  if (!onClick) return <Card>{body}</Card>;
  return <button type="button" onClick={onClick} className="rounded-2xl border border-line/80 bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,.035)] transition hover:border-baobab">{body}</button>;
}

export function ADash() {
  const { t, go, payments, relays, roleCodes, isDemo } = useA();
  useVk('a_dash');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const canProofs = roleCodes.includes('admin_support') || roleCodes.includes('admin_finance');
  const canPayouts = roleCodes.includes('admin_finance') || roleCodes.includes('admin_viewer');
  const canPayments = canPayouts;

  useEffect(() => {
    if (isDemo) return;
    let active = true;
    apiGet<Summary>('/api/admin/dashboard/summary')
      .then((result) => { if (active) setSummary(result); })
      .catch((loadError: Error) => { if (active) setError(loadError.message); });
    return () => { active = false; };
  }, [isDemo]);

  const pendingPayments = summary?.payments_pending ?? payments.filter((payment) => payment.status === 'pending').length;
  const activeRelays = summary?.relays_active ?? relays.filter((relay) => relay.st === 'ok').length;
  const open = (screen: ScreenKey) => () => go(screen);

  return (
    <Screen title={t('aDash')}><Wrap>
      <p className="text-sm text-slate2">Les chiffres à traiter ouvrent directement la file correspondante.</p>
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={Banknote} value={String(pendingPayments)} label="Paiements à vérifier" onClick={canPayments ? open('a_pay') : undefined} />
        <Stat icon={Store} value={String(activeRelays)} label="Points Relais actifs" onClick={open('a_map')} />
        {canProofs && <Stat icon={FileCheck} value={summary ? String(summary.proofs_pending) : '…'} label="Justificatifs à revoir" onClick={open('a_proofs')} />}
        {canPayouts && <Stat icon={Wallet} value={summary ? String(summary.payouts_pending) : '…'} label="Versements à traiter" onClick={open('a_payouts')} />}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Card><p className="text-sm text-slate2">Pièces sécurisées</p><p className="mt-1 text-2xl font-semibold tabular-nums">{summary ? N(summary.found_reports_secured) : '—'}</p></Card>
        <Card><p className="text-sm text-slate2">Réclamations</p><p className="mt-1 text-2xl font-semibold tabular-nums">{summary ? N(summary.claims_total) : '—'}</p></Card>
        <Card><p className="text-sm text-slate2">Relais en attente</p><p className="mt-1 text-2xl font-semibold tabular-nums">{summary ? N(summary.relays_pending) : relays.filter((relay) => relay.st === 'pending').length}</p></Card>
      </div>
      <Card className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 shrink-0 text-baobab" size={20} />
        <p className="text-sm text-slate2">{summary?.incidents_open ? `${N(summary.incidents_open)} incident${summary.incidents_open > 1 ? 's restent ouverts' : ' reste ouvert'}. Le traitement détaillé n’a pas encore d’écran.` : 'Aucun incident ouvert.'}</p>
      </Card>
    </Wrap></Screen>
  );
}

export default ADash;
