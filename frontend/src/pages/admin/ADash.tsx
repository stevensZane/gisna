import { Banknote, FileCheck, Package, Store } from 'lucide-react';
import { N } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Card, Chip, Row, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ADash() {
  const { t, go, payments, proofs, relays, stock, count, payouts } = useA(); useVk('a_dash');
  const K = [['kStock', stock, Package, null], ['kPay', payments.filter((p) => p.status === 'pending').length, Banknote, 'a_pay'], ['kProof', proofs.filter((p) => p.status === 'pending').length, FileCheck, 'a_proofs'], ['kRelay', `${relays.filter((r) => r.st === 'ok').length}/${relays.length}`, Store, 'a_map']] as const;
  return (
    <Screen title={t('aDash')}><Wrap>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{K.map(([k, v, I, to]) => (
        <button key={k} disabled={!to} onClick={() => to && go(to)} className="text-left rounded-2xl bg-white border border-line p-4 disabled:cursor-default active:scale-[.98] transition"><I size={22} className="text-baobab" /><p className="text-3xl font-extrabold mt-2 tabular-nums">{v}</p><p className="text-xs font-semibold text-slate2 mt-0.5">{t(k)}</p></button>))}</div>
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="py-2"><div className="flex items-center justify-between py-2"><h2 className="font-extrabold">{t('kTest')}</h2><Chip tone="gray">{t('kDemo')}</Chip></div>
          <Row k={t('kDep')} v="12" /><Row k={t('kMatch')} v="38 %" /><Row k={t('kConv')} v="71 %" /><Row k={t('kDelay')} v="2,4 jours" /></Card>
        <Card className="py-2"><h2 className="font-extrabold py-2">{t('kTotal')}</h2>
          <Row k={t('kSecured')} v={N(count)} /><Row k={t('toPay')} v={`${N(payouts.filter((p) => !p.paid).reduce((s, p) => s + p.amount, 0))} FCFA`} /><Row k={t('kRev')} v={`${N(payments.filter((p) => p.status === 'ok').length * 2500)} FCFA`} /></Card>
      </div>
    </Wrap></Screen>
  );
}

export default ADash;
