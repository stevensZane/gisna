import { colors } from '@/config/colors';
import qrcode from 'qrcode-generator';
import { AlertTriangle, Copy, Lock, Navigation, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  const { t, go, recovery, relays, openMap, isDemo } = useA(); useVk('pass');
  const [copied, setCopied] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const relayIndex = recovery?.relayId ? relays.findIndex((relay) => relay.id === recovery.relayId) : -1;
  const R = relayIndex >= 0 ? relays[relayIndex] : undefined;
  const expiresAt = recovery?.expiresAt ? new Date(recovery.expiresAt) : null;
  const remainingDays = expiresAt ? Math.max(0, Math.ceil((expiresAt.getTime() - now) / 86_400_000)) : null;
  const copyValue = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(`${label} copié`);
    } catch {
      setCopied('Copie indisponible : sélectionnez le code et copiez-le manuellement.');
    }
  };
  if (!recovery || recovery.status !== 'ready' || !recovery.passCode) {
    const awaitingReview = recovery?.status === 'awaiting';
    const message = awaitingReview ? 'Le paiement doit être vérifié par l’équipe Finance avant l’émission du Pass.' : 'Aucun Pass prêt à présenter.';
    return <Screen title={t('passT')} footer={<Btn onClick={() => go(awaitingReview ? 'payWait' : 'pieces')}>{awaitingReview ? t('seeStatus') : t('piecesT')}</Btn>}>
      <Card className="text-center py-8 space-y-2"><Lock size={30} className="mx-auto text-slate2" /><p className="font-bold">{message}</p></Card>
    </Screen>;
  }
  return (
    <Screen title={t('passT')} onBack={() => go('pieces')} footer={<Btn v="gold" icon={Navigation} onClick={() => openMap(relayIndex, true)}>{t('route')}</Btn>}>
      <Card className="text-center space-y-3 border-2 border-baobab">
        <Chip><Lock size={13} className="mr-1.5" />{t('secured')}</Chip>
        <div className="flex justify-center"><Qr text={recovery.qrPayload ?? recovery.passCode} size={210} /></div>
        <p className="text-sm text-slate2">Montrez ce QR au responsable du Point Relais. S’il ne peut pas le scanner, donnez-lui la référence et le code ci-dessous.</p>
        {expiresAt && <p className="text-sm font-bold text-teranga">Valable jusqu’au {expiresAt.toLocaleDateString('fr-FR')} · {remainingDays} jour(s) restant(s)</p>}
        {isDemo && <p className="text-xs text-slate2">Pass fictif réservé à la démonstration locale.</p>}
      </Card>
      <Card className="space-y-3">
        <h2 className="font-extrabold">À lire au responsable si besoin</h2>
        <div><p className="mb-1 text-xs font-bold text-slate2">Code du Pass</p><div className="flex items-start gap-2"><code className="min-w-0 flex-1 select-all break-all text-base font-bold">{recovery.passCode}</code><button type="button" title="Copier le code" aria-label="Copier le code du Pass" onClick={() => void copyValue('Code', recovery.passCode ?? '')} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line bg-white text-baobab"><Copy size={18} /></button></div></div>
        <div><p className="mb-1 text-xs font-bold text-slate2">Référence du dossier</p><div className="flex items-center gap-2"><code className="min-w-0 flex-1 select-all break-all text-xs">{recovery.claimId}</code><button type="button" title="Copier la référence" aria-label="Copier la référence du dossier" onClick={() => void copyValue('Référence', recovery.claimId ?? '')} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line bg-white text-baobab"><Copy size={18} /></button></div></div>
        {copied && <p role="status" className="text-xs text-slate2">{copied}</p>}
      </Card>
      <div className="rounded-2xl border-2 border-yellow-400 bg-yellow-50 p-4 flex gap-3"><AlertTriangle className="shrink-0 text-yellow-600" size={24} /><p className="text-sm font-bold leading-snug">{t('warn')}</p></div>
      {R && <Card className="space-y-3">
        <div className="flex items-start gap-3"><span className="h-11 w-11 shrink-0 rounded-xl bg-baobab text-white grid place-items-center"><Store size={22} /></span>
          <div><p className="font-extrabold leading-tight">{R.name}</p><p className="text-sm text-slate2 mt-1">{R.addr}</p>{R.mark && <p className="text-sm text-slate2">{R.mark}</p>}<p className="text-sm font-bold mt-1">{R.hours || 'Horaires à confirmer'}</p></div></div>
      </Card>}
      {!R && <Card className="text-sm text-slate2">L’adresse du Point Relais n’est pas disponible dans les données chargées.</Card>}
    </Screen>
  );
}

export default Pass;
