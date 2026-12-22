import { useState } from 'react';
import { AlertTriangle, Check, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Queue({ kind }: { kind: 'pay' | 'proof' }) {
  const { t, payments, proofs, decide, decideProof, roleCodes } = useA();
  useVk(kind === 'pay' ? 'a_pay' : 'a_proofs');
  const [filter, setFilter] = useState<'pending' | 'done'>('pending');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  if (kind === 'proof') {
    const list = proofs.filter((proof) => filter === 'pending' ? proof.status === 'pending' : proof.status !== 'pending');
    const canReview = roleCodes.includes('admin_support') || roleCodes.includes('admin_finance');
    const reviewProof = async (id: string, approved: boolean) => {
      setBusyId(id);
      setError('');
      try {
        await decideProof(id, approved);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'La décision a échoué.');
      } finally {
        setBusyId('');
      }
    };
    return <Screen title={t('aProofs')}><Wrap>
      <div className="flex max-w-sm gap-1 rounded-xl border border-line bg-white p-1">{(['pending', 'done'] as const).map((value) => <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={cx('h-11 flex-1 rounded-lg text-sm font-bold', filter === value ? 'bg-baobab text-white' : 'text-slate2')}>{value === 'pending' ? t('toCheck') : t('done')}</button>)}</div>
      {error && <p role="alert" className="text-sm text-coral">{error}</p>}
      {!list.length && <Card className="py-10 text-center font-semibold text-slate2">{t('nothing')}</Card>}
      <div className="grid gap-3 md:grid-cols-2">{list.map((proof) => <Card key={proof.id} className="space-y-3">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate2">Justificatif</p><p className="mt-1 font-semibold">{proof.type.replaceAll('_', ' ')}</p><p className="mt-1 text-sm text-slate2">Dossier ···{proof.claimId.slice(-6)}</p></div><Chip tone={proof.status === 'ok' || proof.status === 'approved' || proof.status === 'valide' ? 'green' : proof.status === 'ko' || proof.status === 'rejected' || proof.status === 'rejete' ? 'red' : 'gold'}>{proof.status === 'pending' ? 'À revoir' : proof.status === 'ok' || proof.status === 'valide' || proof.status === 'approved' ? 'Validé' : proof.status === 'ko' || proof.status === 'rejete' || proof.status === 'rejected' ? 'Refusé' : proof.status}</Chip></div>
        {proof.status === 'pending' && canReview && <div className="grid grid-cols-2 gap-2"><Btn v="outline" loading={busyId === proof.id} icon={XCircle} onClick={() => void reviewProof(proof.id, false)}>{t('reject')}</Btn><Btn loading={busyId === proof.id} icon={Check} onClick={() => void reviewProof(proof.id, true)}>{t('approve')}</Btn></div>}
        {proof.status === 'pending' && !canReview && <p className="text-xs text-slate2">Le rôle Support ou Finance peut décider de ce justificatif.</p>}
      </Card>)}</div>
    </Wrap></Screen>;
  }

  const list = payments.filter((payment) => filter === 'pending' ? payment.status === 'pending' : payment.status !== 'pending');
  const review = async (id: string, approved: boolean) => {
    setBusyId(id);
    setError('');
    try {
      await decide('pay', id, approved);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La décision a échoué.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <Screen title={t('aPay')}><Wrap>
      <p className="flex items-start gap-2 text-sm text-slate2"><AlertTriangle size={18} className="mt-0.5 shrink-0" />Vérifiez la transaction auprès de l’opérateur avant toute décision. La validation backend ne contacte pas automatiquement Wave ou Orange Money.</p>
      <div className="flex max-w-sm gap-1 rounded-xl border border-line bg-white p-1">{(['pending', 'done'] as const).map((value) => <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={cx('h-11 flex-1 rounded-lg text-sm font-bold', filter === value ? 'bg-baobab text-white' : 'text-slate2')}>{value === 'pending' ? t('toCheck') : t('done')}</button>)}</div>
      {error && <p role="alert" className="text-sm text-coral">{error}</p>}
      {!list.length && <Card className="py-10 text-center font-semibold text-slate2">{t('nothing')}</Card>}
      <div className="grid gap-3 md:grid-cols-2">{list.map((payment) => <Card key={payment.id} className="space-y-3">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate2">{payment.method}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{N(payment.amount)} <span className="text-sm">FCFA</span></p><p className="mt-2 break-all text-sm text-slate2">Réf. {payment.ref}</p><p className="text-xs text-slate2">{payment.when}</p></div>{payment.status !== 'pending' && <Chip tone={payment.status === 'ok' ? 'green' : 'red'}>{payment.status === 'ok' ? t('approved') : t('rejected')}</Chip>}</div>
        {payment.status === 'pending' && roleCodes.includes('admin_finance') && <div className="grid grid-cols-2 gap-2"><Btn v="outline" loading={busyId === payment.id} icon={XCircle} onClick={() => void review(payment.id, false)}>{t('reject')}</Btn><Btn loading={busyId === payment.id} icon={Check} onClick={() => void review(payment.id, true)}>{t('approve')}</Btn></div>}
        {payment.status === 'pending' && !roleCodes.includes('admin_finance') && <p className="text-xs text-slate2">Seul le rôle Finance peut décider de ce paiement.</p>}
      </Card>)}</div>
    </Wrap></Screen>
  );
}
export const APay = () => <Queue kind="pay" />;
export const AProofs = () => <Queue kind="proof" />;