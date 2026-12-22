import { useEffect, useState } from 'react';
import { N, cx } from '@/lib/format';
import { apiGet, apiPost } from '@/lib/api';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

type Payout = {
  payout_id: string;
  account_id: string;
  amount_xof: number;
  provider: string;
  status: string;
  paid_at: string | null;
  provider_ref: string | null;
};

export function APayouts() {
  const { t, roleCodes, isDemo } = useA();
  useVk('a_payouts');
  const [filter, setFilter] = useState<'pending' | 'paye'>('pending');
  const [items, setItems] = useState<Payout[]>([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmId, setConfirmId] = useState('');
  const [providerRef, setProviderRef] = useState('');
  const canMark = roleCodes.includes('admin_finance');

  useEffect(() => {
    if (isDemo) return;
    let active = true;
    setError('');
    apiGet<Payout[]>(`/api/admin/payouts?status=${filter}`)
      .then((rows) => { if (active) setItems(rows); })
      .catch((loadError: Error) => { if (active) setError(loadError.message); });
    return () => { active = false; };
  }, [filter, isDemo]);

  const markPaid = async (payoutId: string) => {
    setBusyId(payoutId);
    setError('');
    try {
      await apiPost(`/api/admin/payouts/${payoutId}/mark-paid`, { provider_ref: providerRef.trim() || null });
      setItems((list) => list.filter((item) => item.payout_id !== payoutId));
      setConfirmId('');
      setProviderRef('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Le versement n’a pas pu être marqué.');
    } finally {
      setBusyId('');
    }
  };

  return <Screen title={t('aPayouts')}><Wrap>
    <Card className="text-sm text-slate2">Marquer un versement comme payé enregistre votre déclaration. GISNA n’envoie pas l’argent au bénéficiaire, et le numéro de destination n’est pas affiché.</Card>
    {isDemo && <Card className="text-sm text-slate2">Aucun versement de démonstration n’est disponible sur cet appareil.</Card>}
    {!isDemo && <div className="flex max-w-sm gap-1 rounded-xl border border-line bg-white p-1">
      {(['pending', 'paye'] as const).map((value) => <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={cx('h-11 flex-1 rounded-lg text-sm font-bold', filter === value ? 'bg-baobab text-white' : 'text-slate2')}>{value === 'pending' ? 'À traiter' : 'Déclarés payés'}</button>)}
    </div>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
    {!isDemo && !items.length && !error && <Card className="py-10 text-center font-semibold text-slate2">Aucun versement dans cette liste.</Card>}
    {!isDemo && <div className="grid gap-3 md:grid-cols-2">{items.map((item) => <Card key={item.payout_id} className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate2">{item.provider === 'orange_money' ? 'Orange Money' : item.provider === 'wave' ? 'Wave' : item.provider}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{N(item.amount_xof)} <span className="text-sm">FCFA</span></p>
          <p className="mt-2 text-sm text-slate2">Compte ···{item.account_id.slice(-6)}</p>
          {item.provider_ref && <p className="mt-1 text-xs text-slate2">Réf. {item.provider_ref}</p>}
          {item.paid_at && <p className="mt-1 text-xs text-slate2">Déclaré le {new Date(item.paid_at).toLocaleString('fr-FR')}</p>}
        </div>
        <Chip tone={item.status === 'paye' ? 'green' : 'gold'}>{item.status === 'paye' ? 'Payé' : 'À payer'}</Chip>
      </div>
      {filter === 'pending' && canMark && confirmId !== item.payout_id && <Btn v="outline" onClick={() => { setConfirmId(item.payout_id); setProviderRef(''); }}>Marquer comme payé</Btn>}
      {confirmId === item.payout_id && <div className="space-y-2">
        <label className="block text-sm font-semibold" htmlFor={`payout-ref-${item.payout_id}`}>Référence du virement, si vous en avez une</label>
        <input id={`payout-ref-${item.payout_id}`} className="fld" value={providerRef} onChange={(event) => setProviderRef(event.target.value.slice(0, 120))} />
        <Btn loading={busyId === item.payout_id} onClick={() => void markPaid(item.payout_id)}>Confirmer : le virement a été fait</Btn>
        <Btn v="outline" onClick={() => setConfirmId('')}>Annuler</Btn>
      </div>}
    </Card>)}</div>}
  </Wrap></Screen>;
}

export default APayouts;
