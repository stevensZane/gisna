import type { ReactNode } from 'react';
import type { Tone } from '@/components/ui/kit';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight, Files, Package, SearchCheck } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';

interface ItemProps { icon: LucideIcon; title: ReactNode; sub: ReactNode; chip: ReactNode; tone: Tone; action?: ReactNode }
export function Item({ icon: I, title, sub, chip, tone, action }: ItemProps) {
  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-3"><span className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 text-ink grid place-items-center"><I size={22} /></span>
        <div className="flex-1 min-w-0"><p className="font-extrabold leading-tight">{title}</p><p className="text-sm text-slate2 mt-1">{sub}</p></div></div>
      <div className="flex items-center justify-between gap-3"><Chip tone={tone}>{chip}</Chip>{action}</div>
    </Card>
  );
}
export function Pieces() {
  const { t, authed, deposit, recovery, go, start } = useA(); useVk('pieces');
  if (!authed) return <Locked to="pieces" />;
  const dm = { pending: ['stPending', 'gold', t('depPend', deposit?.code, deposit?.relay)], secured: ['stSecured', 'green', t('depSec')], returned: ['stReturned', 'gray', t('depRet')] };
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
      {deposit && <Item icon={Package} title={t('depTitle')} sub={dm[deposit.status][2]} chip={t(dm[deposit.status][0])} tone={dm[deposit.status][1]} />}
      {!deposit && !recovery && <div className="grid grid-cols-2 gap-3"><Btn v="primary" className="h-12 text-sm" onClick={() => start('owner')}>{t('lost')}</Btn><Btn v="gold" className="h-12 text-sm" onClick={() => start('finder')}>{t('found')}</Btn></div>}
    </Screen>
  );
}

export default Pieces;
