import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Row, TONES } from '@/components/ui/kit';
import { Pieces } from '@/pages/citizen/Pieces';
import { Screen } from '@/components/ui/Screen';

export function PayWait() {
  const { t, go, payments, proofs, recovery } = useA(); useVk('payWait');
  const p = payments.find((x) => x.id === 'p-user');
  if (!p) return <Pieces />;
  const proof = proofs.find((item) => item.id === 'j-user');
  const passReady = p.status === 'ok' && proof?.status === 'ok' && recovery?.status === 'ready';
  const rejected = p.status === 'ko' || proof?.status === 'ko';
  const status = passReady ? 'ok' : rejected ? 'ko' : 'pending';
  const S = ({ pending: [Clock, 'waitT', 'waitS', 'gold'], ok: [CheckCircle2, 'okT', 'okS', 'green'], ko: [XCircle, 'koT', 'koS', 'red'] } as const)[status];
  const I = S[0];
  const statusText = p.status === 'ok' && proof?.status === 'pending'
    ? 'Paiement simulé validé; le justificatif attend encore la décision de démonstration.'
    : p.status === 'ok' && proof?.status === 'ko'
      ? 'Paiement simulé validé, mais le justificatif a été refusé. Simulez un nouvel envoi.'
      : !proof && p.status === 'ok'
        ? 'Le justificatif de démonstration est introuvable; le Pass reste bloqué.'
        : t(S[2]);
  return (
    <Screen title={null} footer={passReady ? <Btn icon={ShieldCheck} onClick={() => go('pass')}>{t('seePass')}</Btn> : rejected ? <Btn onClick={() => go('owner')}>{t('resendProof')}</Btn> : <Btn v="outline" onClick={() => go('pieces')}>{t('piecesT')}</Btn>}>
      <div className="text-center pt-6 space-y-3">
        <div className={cx('mx-auto h-20 w-20 rounded-full grid place-items-center', TONES[S[3]])}><I size={40} /></div>
        <h1 className="text-2xl font-extrabold">{t(S[1])}</h1><p className="text-slate2 px-2">{statusText}</p>
      </div>
      <Card className="py-1.5"><Row k={t('amount')} v={`${N(p.amount)} FCFA`} /><Row k={t('methodL')} v={p.method} /><Row k={t('refShort')} v={p.ref} /></Card>
    </Screen>
  );
}

export default PayWait;
