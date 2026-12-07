import { useState } from 'react';
import { AlertTriangle, Check, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Queue({ kind }: { kind: 'pay' | 'proof' }) {
  const { t, payments, decide, roleCodes } = useA();
  useVk(kind === 'pay' ? 'a_pay' : 'a_proofs');
  const [filter, setFilter] = useState<'pending' | 'done'>('pending');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  if (kind === 'proof') return <Screen title={t('aProofs')}><Wrap><Card className="space-y-2"><AlertTriangle className="text-teranga" /><h2 className="font-extrabold">Validation non disponible</h2><p className="text-sm text-slate2">Le backend ne fournit pas encore d’API d’envoi, de consultation ou de validation des justificatifs. Aucune donnée fictive n’est affichée.</p></Card></Wrap></Screen>;

  const list = payments.filter((payment) => filter === 'pending' ? payment.status === 'pending' : payment.status !== 'pending');
  const review = async (id: string, approved: boolean) => {
    setBusyId(id);
    setError('');
    await decide('pay', id, approved);
    setBusyId('');
    setFilter('done');
  };

  return (
    <Screen title={t('aPay')}><Wrap>
      <p className="flex items-start gap-2 text-sm text-slate2"><AlertTriangle size={18} className="mt-0.5 shrink-0" />Vérifiez la transaction auprès de l’opérateur avant toute décision. La validation backend ne contacte pas automatiquement Wave ou Orange Money.</p>
      <div className="flex max-w-sm gap-1 rounded-xl border border-line bg-white p-1">{(['pending', 'done'] as const).map((value) => <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={cx('h-11 flex-1 rounded-lg text-sm font-bold', filter === value ? 'bg-baobab text-white' : 'text-slate2')}>{value === 'pending' ? t('toCheck') : t('done')}</button>)}</div>
      {error && <p role="alert" className="text-sm text-coral">{error}</p>}
      {!list.length && <Card className="py-10 text-center font-semibold text-slate2">{t('nothing')}</Card>}
      <div className="grid gap-3 md:grid-cols-2">{list.map((payment) => <Card key={payment.id} className="space-y-3">
        <div className="flex items-start justify-between gap-2"><div><p className="break-all font-extrabold">Paiement {payment.id.slice(0, 8)}</p><p className="mt-1 text-sm text-slate2">{N(payment.amount)} FCFA · {payment.method}</p><p className="break-all text-sm text-slate2">Réf. {payment.ref}</p><p className="text-xs text-slate2">{payment.when}</p></div>{payment.status !== 'pending' && <Chip tone={payment.status === 'ok' ? 'green' : 'red'}>{payment.status === 'ok' ? t('approved') : t('rejected')}</Chip>}</div>
        {payment.status === 'pending' && roleCodes.includes('admin_finance') && <div className="grid grid-cols-2 gap-2"><Btn v="outline" loading={busyId === payment.id} icon={XCircle} onClick={() => void review(payment.id, false)}>{t('reject')}</Btn><Btn loading={busyId === payment.id} icon={Check} onClick={() => void review(payment.id, true)}>{t('approve')}</Btn></div>}
        {payment.status === 'pending' && !roleCodes.includes('admin_finance') && <p className="text-xs text-slate2">Seul le rôle Finance peut décider de ce paiement.</p>}
      </Card>)}</div>
    </Wrap></Screen>
  );
}
export const APay = () => <Queue kind="pay" />;
export const AProofs = () => <Queue kind="proof" />;