import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Row, TONES } from '@/components/ui/kit';
import { Pieces } from '@/pages/citizen/Pieces';
import { Screen } from '@/components/ui/Screen';

export function PayWait() {
  const { t, go, payments, asAdmin } = useA(); useVk('payWait');
  const p = payments.find((x) => x.id === 'p-user');
  if (!p) return <Pieces />;
  const S = ({ pending: [Clock, 'waitT', 'waitS', 'gold'], ok: [CheckCircle2, 'okT', 'okS', 'green'], ko: [XCircle, 'koT', 'koS', 'red'] } as const)[p.status];
  const I = S[0];
  return (
    <Screen title={null} footer={p.status === 'ok' ? <Btn icon={ShieldCheck} onClick={() => go('pass')}>{t('seePass')}</Btn> : p.status === 'ko' ? <Btn onClick={() => go('owner')}>{t('resendProof')}</Btn> : <Btn v="outline" onClick={() => go('pieces')}>{t('piecesT')}</Btn>}>
      <div className="text-center pt-6 space-y-3">
        <div className={cx('mx-auto h-20 w-20 rounded-full grid place-items-center', TONES[S[3]])}><I size={40} /></div>
        <h1 className="text-2xl font-extrabold">{t(S[1])}</h1><p className="text-slate2 px-2">{t(S[2])}</p>
      </div>
      <Card className="py-1.5"><Row k={t('amount')} v={`${N(p.amount)} FCFA`} /><Row k={t('methodL')} v={p.method} /><Row k={t('refShort')} v={p.ref} /></Card>
      {p.status === 'pending' && <Card className="space-y-3 bg-teranga/10 border-teranga/30"><p className="text-sm font-semibold">{t('demoAdmin')}</p><Btn v="gold" className="h-12" icon={ShieldCheck} onClick={asAdmin}>{t('openAdmin')}</Btn></Card>}
    </Screen>
  );
}

export default PayWait;
