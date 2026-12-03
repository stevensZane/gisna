import { colors } from '@/config/colors';
import qrcode from 'qrcode-generator';
import { AlertTriangle, Lock, Navigation, Store } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Qr({ text, size = 210 }: { text: string; size?: number }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} shapeRendering="crispEdges" role="img" aria-label="QR code"><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={p} fill={colors.ink} /></svg>;
}
export function Pass() {
  const { t, go, recovery, deposit, relays, openMap } = useA(); useVk('pass');
  const relayIndex = deposit ? relays.findIndex((relay) => relay.name === deposit.relay) : -1;
  const R = relayIndex >= 0 ? relays[relayIndex] : undefined;
  if (!recovery || recovery.status !== 'ready' || deposit?.status !== 'secured' || recovery.code !== deposit.code || !R) {
    const awaitingReview = recovery?.status === 'awaiting';
    const message = deposit?.status === 'pending'
      ? 'Le responsable doit d’abord enregistrer la pièce au Point Relais.'
      : awaitingReview
        ? 'Le paiement et le justificatif doivent être validés avant d’ouvrir le Pass.'
        : 'Aucun Pass prêt à présenter.';
    return <Screen title={t('passT')} footer={<Btn onClick={() => go(awaitingReview ? 'payWait' : 'pieces')}>{awaitingReview ? t('seeStatus') : t('piecesT')}</Btn>}>
      <Card className="text-center py-8 space-y-2"><Lock size={30} className="mx-auto text-slate2" /><p className="font-bold">{message}</p></Card>
    </Screen>;
  }
  const depositCode = deposit.code;
  const code = depositCode.length > 4 ? `${depositCode.slice(0, 3)} ${depositCode.slice(3)}` : depositCode;
  return (
    <Screen title={t('passT')} onBack={() => go('pieces')} footer={<Btn v="gold" icon={Navigation} onClick={() => openMap(relayIndex, true)}>{t('route')}</Btn>}>
      <Card className="text-center space-y-3 border-2 border-baobab">
        <Chip><Lock size={13} className="mr-1.5" />{t('secured')}</Chip>
        <div className="flex justify-center"><Qr text={`GISNA:DEPOT:${depositCode}`} size={176} /></div>
        <p className="text-[38px] leading-none font-semibold tracking-[0.12em] tabular-nums pl-[0.12em]">{code}</p>
        <p className="text-sm text-slate2">{t('passS')}</p>
      </Card>
      <div className="rounded-2xl border-2 border-yellow-400 bg-yellow-50 p-4 flex gap-3"><AlertTriangle className="shrink-0 text-yellow-600" size={24} /><p className="text-sm font-bold leading-snug">{t('warn')}</p></div>
      <Card className="space-y-3">
        <div className="flex items-start gap-3"><span className="h-11 w-11 shrink-0 rounded-xl bg-baobab text-white grid place-items-center"><Store size={22} /></span>
          <div><p className="font-extrabold leading-tight">{R.name}</p><p className="text-sm text-slate2 mt-1">{R.addr}</p>{R.mark && <p className="text-sm text-slate2">{R.mark}</p>}<p className="text-sm font-bold mt-1">{R.hours || 'Horaires à confirmer'}</p></div></div>
      </Card>
    </Screen>
  );
}

export default Pass;
