import { useState, type ReactNode } from 'react';
import type { Tone } from '@/components/ui/kit';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight, Copy, Files, Package, PackageCheck, SearchCheck } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';

interface ItemProps { icon: LucideIcon; title: ReactNode; sub: ReactNode; chip: ReactNode; tone: Tone; action?: ReactNode; onClick?: () => void }
export function Item({ icon: I, title, sub, chip, tone, action, onClick }: ItemProps) {
  return (
    <Card className={`space-y-3${onClick ? ' cursor-pointer' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } } : undefined}>
      <div className="flex items-start gap-3"><span className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 text-ink grid place-items-center"><I size={22} /></span>
        <div className="flex-1 min-w-0"><p className="font-extrabold leading-tight">{title}</p><p className="text-sm text-slate2 mt-1">{sub}</p></div></div>
      <div className="flex items-center justify-between gap-3"><Chip tone={tone}>{chip}</Chip>{action}</div>
    </Card>
  );
}
export function Pieces() {
  const { t, authed, deposit, recovery, go, start } = useA(); useVk('pieces');
  const [showDepositCode, setShowDepositCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  if (!authed) return <Locked to="pieces" />;
  const copyDepositCode = async () => {
    if (!deposit) return;
    try {
      await navigator.clipboard.writeText(deposit.code);
      setCopied(true);
      setCopyError('');
    } catch {
      setCopied(false);
      setCopyError('Copie indisponible : sélectionnez le code et copiez-le manuellement.');
    }
  };
  const dm = { pending: ['stPending', 'gold', `À présenter à ${deposit?.relay ?? 'votre Point Relais'}`], secured: ['stSecured', 'green', t('depSec')], returned: ['stReturned', 'gray', t('depRet')] };

  if (showDepositCode && deposit?.status === 'pending') {
    return (
      <Screen title="Code de dépôt" onBack={() => setShowDepositCode(false)} footer={<><Btn icon={Copy} v="outline" onClick={() => void copyDepositCode()}>{copied ? 'Code copié' : 'Copier le code'}</Btn><Btn onClick={() => setShowDepositCode(false)}>Retour à mes pièces</Btn></>}>
        <Card className="space-y-3 text-center">
          <PackageCheck size={38} className="mx-auto text-baobab" />
          <h2 className="text-xl font-extrabold">Code de dépôt</h2>
          <p className="select-text break-all text-3xl font-black tracking-[0.12em]">{deposit.code}</p>
          <p className="text-sm text-slate2">Présentez ce code et la pièce au responsable du Point Relais sélectionné.</p>
        </Card>
        <Card className="space-y-1">
          <p className="text-sm text-slate2">Point Relais</p>
          <p className="font-semibold">{deposit.relay}</p>
        </Card>
        {copyError && <p role="alert" className="text-sm font-semibold text-coral">{copyError}</p>}
      </Screen>
    );
  }

  return (
    <Screen title={t('piecesT')}>
      {!deposit && !recovery && (
        <Card className="text-center py-10 space-y-2"><div className="mx-auto h-16 w-16 rounded-full bg-slate-100 text-slate2 grid place-items-center"><Files size={30} /></div><h2 className="font-extrabold text-lg">{t('emptyT')}</h2><p className="text-sm text-slate2">{t('emptyS')}</p></Card>
      )}
      {recovery && (() => {
        const aw = recovery.status === 'awaiting', dn = recovery.status === 'done';
        const deletionLabel = dn && recovery.deletionAt
          ? `Suppression des données sensibles prévue le ${new Date(recovery.deletionAt).toLocaleDateString('fr-FR')}`
          : dn ? 'Suppression des données sensibles prévue sous 30 jours' : null;
        return <Item icon={SearchCheck} title={t('recTitle')} sub={<>{dn ? t('recDone') : aw ? t('recWait') : t('recReady')}{deletionLabel && <span className="block mt-2 text-xs font-bold text-coral">{deletionLabel}</span>}</>} chip={t(dn ? 'stDone' : aw ? 'stWait' : 'stReady')} tone={dn ? 'gray' : aw ? 'gold' : 'green'}
          action={!dn && <button onClick={() => go(aw ? 'payWait' : 'pass')} className="h-11 px-4 rounded-xl bg-baobab text-white font-bold text-sm flex items-center gap-1.5">{t(aw ? 'seeStatus' : 'openPass')}<ChevronRight size={16} /></button>} />;
      })()}
      {deposit && <Item
        icon={Package}
        title={t('depTitle')}
        sub={dm[deposit.status][2]}
        chip={t(dm[deposit.status][0])}
        tone={dm[deposit.status][1]}
        onClick={deposit.status === 'pending' ? () => setShowDepositCode(true) : undefined}
        action={deposit.status === 'pending' ? <span className="h-11 px-4 rounded-xl bg-baobab text-white font-bold text-sm flex items-center gap-1.5">Afficher le code<ChevronRight size={16} /></span> : undefined}
      />}
      {!deposit && !recovery && <div className="grid grid-cols-2 gap-3"><Btn v="primary" className="h-12 text-sm" onClick={() => start('owner')}>{t('lost')}</Btn><Btn v="gold" className="h-12 text-sm" onClick={() => start('finder')}>{t('found')}</Btn></div>}
    </Screen>
  );
}

export default Pieces;
