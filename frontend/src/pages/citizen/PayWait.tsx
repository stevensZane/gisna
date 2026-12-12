import { useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { apiGet } from '@/lib/api';
import { Btn, Card, Row, TONES } from '@/components/ui/kit';
import { Pieces } from '@/pages/citizen/Pieces';
import { Screen } from '@/components/ui/Screen';

type ClaimStatus = { claim_id: string; payment_status: string | null; pass_available: boolean };
type PassResponse = { claim_id: string; relay_id: string; pass_code: string; expires_at: string };

export function PayWait() {
  const { go, payments, addPayment, recovery, setRecovery } = useA();
  useVk('payWait');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [serverStatus, setServerStatus] = useState<'pending' | 'ok' | 'ko' | null>(null);
  const payment = payments.find((item) => item.claimId === recovery?.claimId) ?? payments[0];
  if (!payment && !recovery?.claimId) return <Pieces />;

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      const claimId = recovery?.claimId ?? payment?.claimId;
      if (!claimId) throw new Error('Aucune réclamation associée à ce paiement.');
      const claim = await apiGet<ClaimStatus>(`/api/claims/${claimId}/status`);
      const status = claim.payment_status === 'valide' ? 'ok' : claim.payment_status === 'rejete' || claim.payment_status === 'rembourse' ? 'ko' : 'pending';
      setServerStatus(status);
      if (payment) addPayment({ ...payment, status });
      if (claim.pass_available) {
        const pass = await apiGet<PassResponse>(`/api/claims/${claimId}/pass`);
        setRecovery({ code: pass.pass_code, claimId: pass.claim_id, relayId: pass.relay_id, passCode: pass.pass_code, env: '', status: 'ready' });
      } else if (status === 'ok') {
        setError('Paiement validé. Le Pass sera disponible après sécurisation du dépôt et validation des justificatifs.');
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Le statut ne peut pas être actualisé.');
    } finally {
      setBusy(false);
    }
  };

  const status = serverStatus ?? payment?.status ?? 'pending';
  const statusConfig = ({ pending: [Clock, 'En attente de vérification', 'Le serveur n’a pas encore confirmé ce paiement. Actualisez le statut après la vérification par l’équipe Finance.', 'gold'], ok: [CheckCircle2, 'Paiement vérifié', 'Le paiement est validé. Le Pass dépend aussi de la sécurisation du dépôt et de la validation des justificatifs.', 'green'], ko: [XCircle, 'Paiement rejeté', 'Le backend a rejeté le paiement. Vérifiez la référence auprès de l’équipe GISNA.', 'red'] } as const)[status];
  const Icon = statusConfig[0];
  const passReady = recovery?.status === 'ready' && Boolean(recovery.passCode);
  return <Screen title="Suivi du paiement" footer={passReady ? <Btn icon={ShieldCheck} onClick={() => go('pass')}>Ouvrir mon Pass</Btn> : <Btn icon={RefreshCw} loading={busy} onClick={() => void refresh()}>Actualiser depuis le serveur</Btn>}>
    <div className="space-y-3 pt-6 text-center"><div className={cx('mx-auto grid h-20 w-20 place-items-center rounded-full', TONES[statusConfig[3]])}><Icon size={40} /></div><h1 className="text-2xl font-extrabold">{statusConfig[1]}</h1><p className="px-2 text-slate2">{statusConfig[2]}</p></div>
    {payment
      ? <Card className="py-1.5"><Row k="Montant" v={`${N(payment.amount)} FCFA`} /><Row k="Moyen" v={payment.method} /><Row k="Référence" v={payment.ref} /></Card>
      : <Card className="py-1.5"><Row k="Réclamation" v={recovery?.claimId ?? '—'} /><p className="px-3 py-2 text-sm text-slate2">Actualisez pour lire le statut directement dans le backend.</p></Card>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default PayWait;