import { useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { apiGet } from '@/lib/api';
import { Btn, Card, Row, TONES } from '@/components/ui/kit';
import { Pieces } from '@/pages/citizen/Pieces';
import { Screen } from '@/components/ui/Screen';

type PaymentRecord = { id: string; claim_id: string | null; amount_xof: number; provider: string; reference: string; status: string; submitted_at: string };
type PassResponse = { claim_id: string; relay_id: string; pass_code: string; pass_expires_at: string };

export function PayWait() {
  const { go, payments, addPayment, recovery, setRecovery } = useA();
  useVk('payWait');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const payment = payments.find((item) => item.claimId === recovery?.claimId) ?? payments[0];
  if (!payment) return <Pieces />;

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      const records = await apiGet<PaymentRecord[]>('/api/payments/mine');
      const latest = records.find((item) => item.id === payment.id);
      if (!latest) throw new Error('Paiement introuvable dans le compte connecté.');
      const status = latest.status === 'valide' ? 'ok' : latest.status === 'rejete' || latest.status === 'rembourse' ? 'ko' : 'pending';
      addPayment({ ...payment, claimId: latest.claim_id ?? undefined, amount: latest.amount_xof, method: latest.provider === 'orange_money' ? 'Orange Money' : 'Wave', ref: latest.reference, when: new Date(latest.submitted_at).toLocaleString('fr-FR'), status });
      if (latest.status === 'valide' && latest.claim_id) {
        const pass = await apiGet<PassResponse>(`/api/claims/${latest.claim_id}/pass`);
        setRecovery({ code: pass.pass_code, claimId: pass.claim_id, relayId: pass.relay_id, passCode: pass.pass_code, env: '', status: 'ready' });
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Le statut ne peut pas être actualisé.');
    } finally {
      setBusy(false);
    }
  };

  const status = payment.status;
  const statusConfig = ({ pending: [Clock, 'En attente de vérification', 'Le serveur n’a pas encore confirmé ce paiement. Actualisez le statut après la vérification par l’équipe Finance.', 'gold'], ok: [CheckCircle2, 'Paiement vérifié', 'Le paiement a été validé par le backend. Le Pass peut être ouvert.', 'green'], ko: [XCircle, 'Paiement rejeté', 'Le backend a rejeté le paiement. Vérifiez la référence auprès de l’équipe GISNA.', 'red'] } as const)[status];
  const Icon = statusConfig[0];
  const passReady = recovery?.status === 'ready' && Boolean(recovery.passCode);
  return <Screen title="Suivi du paiement" footer={passReady ? <Btn icon={ShieldCheck} onClick={() => go('pass')}>Ouvrir mon Pass</Btn> : <Btn icon={RefreshCw} loading={busy} onClick={() => void refresh()}>Actualiser depuis le serveur</Btn>}>
    <div className="space-y-3 pt-6 text-center"><div className={cx('mx-auto grid h-20 w-20 place-items-center rounded-full', TONES[statusConfig[3]])}><Icon size={40} /></div><h1 className="text-2xl font-extrabold">{statusConfig[1]}</h1><p className="px-2 text-slate2">{statusConfig[2]}</p></div>
    <Card className="py-1.5"><Row k="Montant" v={`${N(payment.amount)} FCFA`} /><Row k="Moyen" v={payment.method} /><Row k="Référence" v={payment.ref} /></Card>
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default PayWait;