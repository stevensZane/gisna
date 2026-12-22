import { useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { apiGet } from '@/lib/api';
import { Btn, Card, Row, TONES } from '@/components/ui/kit';
import { Pieces } from '@/pages/citizen/Pieces';
import { Screen } from '@/components/ui/Screen';
import { readDemoData, saveDemoData } from '@/lib/demo';

type ClaimStatus = { claim_id: string; payment_status: string | null; pass_available: boolean };
type PassResponse = { claim_id: string; relay_id: string; pass_code: string; qr_payload: string; expires_at: string };

export function PayWait() {
  const { go, payments, addPayment, recovery, setRecovery, isDemo } = useA();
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
      if (isDemo) {
        setError('La démo ne contacte pas le serveur. Utilisez le bouton de simulation de validation ci-dessous.');
        return;
      }
      const claimId = recovery?.claimId ?? payment?.claimId;
      if (!claimId) throw new Error('Aucune réclamation associée à ce paiement.');
      const claim = await apiGet<ClaimStatus>(`/api/claims/${claimId}/status`);
      const status = claim.payment_status === 'valide' ? 'ok' : claim.payment_status === 'rejete' || claim.payment_status === 'rembourse' ? 'ko' : 'pending';
      setServerStatus(status);
      if (payment) addPayment({ ...payment, status });
      if (claim.pass_available) {
        const pass = await apiGet<PassResponse>(`/api/claims/${claimId}/pass`);
        setRecovery({ code: pass.pass_code, claimId: pass.claim_id, relayId: pass.relay_id, passCode: pass.pass_code, qrPayload: pass.qr_payload, expiresAt: pass.expires_at, env: '', status: 'ready' });
      } else if (status === 'ok') {
        setError('Paiement validé. Le Pass sera disponible après sécurisation du dépôt et validation des justificatifs.');
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Le statut ne peut pas être actualisé.');
    } finally {
      setBusy(false);
    }
  };

  const approveDemoPayment = () => {
    if (!isDemo || !payment || !recovery?.claimId) return;
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const passCode = `PASS-DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const approvedPayment = { ...payment, status: 'ok' as const };
    const data = readDemoData();
    saveDemoData({
      ...data,
      payments: data.payments.map((item) => item.id === payment.id ? approvedPayment : item),
      recovery: { ...recovery, status: 'ready', passCode, qrPayload: `GISNA-DEMO:${recovery.claimId}:${passCode}`, expiresAt },
    });
    addPayment(approvedPayment);
    setRecovery({ ...recovery, status: 'ready', passCode, qrPayload: `GISNA-DEMO:${recovery.claimId}:${passCode}`, expiresAt });
  };

  const status = serverStatus ?? payment?.status ?? 'pending';
  const statusConfig = ({ pending: [Clock, 'En attente de vérification', isDemo ? 'Cette demande reste sur cet appareil. Utilisez la simulation pour voir l’étape suivante.' : 'L’équipe Finance n’a pas encore confirmé ce paiement. Vous pouvez actualiser le statut.', 'gold'], ok: [CheckCircle2, 'Paiement vérifié', 'Le paiement est validé. Le Pass dépend aussi de la sécurisation du dépôt et de la validation des justificatifs.', 'green'], ko: [XCircle, 'Paiement rejeté', 'Ce paiement n’a pas été accepté. Vérifiez la référence auprès de GISNA avant d’en soumettre un autre.', 'red'] } as const)[status];
  const Icon = statusConfig[0];
  const passReady = recovery?.status === 'ready' && Boolean(recovery.passCode);
  return <Screen title="Suivi de la demande" footer={passReady ? <Btn icon={ShieldCheck} onClick={() => go('pass')}>Ouvrir mon Pass</Btn> : isDemo
    ? <Btn icon={CheckCircle2} disabled={status !== 'pending'} onClick={approveDemoPayment}>Simuler la validation du support</Btn>
    : <Btn icon={RefreshCw} loading={busy} onClick={() => void refresh()}>Actualiser depuis le serveur</Btn>}>
    <div className="space-y-3 pt-6 text-center"><div className={cx('mx-auto grid h-20 w-20 place-items-center rounded-full', TONES[statusConfig[3]])}><Icon size={40} /></div><h1 className="text-2xl font-extrabold">{statusConfig[1]}</h1><p className="px-2 text-slate2">{statusConfig[2]}</p></div>
    {payment
      ? <Card className="py-1.5"><Row k="Montant" v={`${N(payment.amount)} FCFA`} /><Row k="Moyen" v={payment.method} /><Row k="Référence" v={payment.ref} /></Card>
      : <Card className="py-1.5"><Row k="Réclamation" v={recovery?.claimId ?? '—'} /><p className="px-3 py-2 text-sm text-slate2">Actualisez pour lire le statut directement dans le backend.</p></Card>}
    {isDemo && <p className="text-center text-xs font-semibold text-slate2">Statut de démonstration local. Aucune validation ni transaction réelle n’a lieu.</p>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default PayWait;