import type { Payment, Proof } from '@/types';
import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, UserRound, X, XCircle } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Queue({ kind }: { kind: 'pay' | 'proof' }) {
  const { t, payments, proofs, decide } = useA(); useVk(kind === 'pay' ? 'a_pay' : 'a_proofs');
  const [f, setF] = useState('pending'); const [view, setView] = useState<Payment | null>(null);
  const list = ((kind === 'pay' ? payments : proofs) as (Payment & Proof)[]).filter((i) => (f === 'pending' ? i.status === 'pending' : i.status !== 'pending'));
  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      <Screen title={t(kind === 'pay' ? 'aPay' : 'aProofs')}><Wrap>
        <div className="flex rounded-xl bg-white border border-line p-1 gap-1 max-w-sm">{[['pending', 'toCheck'], ['done', 'done']].map(([k, l]) => <button key={k} onClick={() => setF(k)} aria-pressed={f === k} className={cx('flex-1 h-11 rounded-lg text-sm font-bold', f === k ? 'bg-baobab text-white' : 'text-slate2')}>{t(l)}</button>)}</div>
        {kind === 'pay' && <p className="text-sm text-slate2 flex items-start gap-2"><AlertTriangle size={18} className="shrink-0 mt-0.5" />{t('payNote')}</p>}
        {!list.length && <Card className="text-center py-10 text-slate2 font-semibold">{t('nothing')}</Card>}
        <div className="grid md:grid-cols-2 gap-3">{list.map((i) => (
          <Card key={i.id} className="space-y-3">
            <div className="flex items-start justify-between gap-2"><div><p className="font-extrabold leading-tight">{i.name}</p>
              <p className="text-sm text-slate2 mt-1">{kind === 'pay' ? `${N(i.amount)} FCFA, ${i.method}` : i.type}</p>
              <p className="text-sm text-slate2">{kind === 'pay' ? `${t('refShort')} ${i.ref}, ${i.when}` : `${t('ninIn')} ${i.nin}`}</p></div>
              {i.status !== 'pending' && <Chip tone={i.status === 'ok' ? 'green' : 'red'}>{t(i.status === 'ok' ? 'approved' : 'rejected')}</Chip>}</div>
            <button onClick={() => setView(i)} className="text-sm font-bold text-baobab underline h-9">{t(kind === 'pay' ? 'viewShot' : 'viewProof')}</button>
            {i.status === 'pending' && <div className="grid grid-cols-2 gap-2.5"><Btn v="outline" className="h-12" icon={XCircle} onClick={() => { decide(kind, i.id, false); setF('done'); }}>{t('reject')}</Btn><Btn className="h-12" icon={Check} onClick={() => { decide(kind, i.id, true); setF('done'); }}>{t('approve')}</Btn></div>}
          </Card>))}</div>
      </Wrap></Screen>
      {view && (
        <div className="absolute inset-0 z-20 bg-ink/50 grid place-items-center p-5" onClick={() => setView(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="font-extrabold">{t(kind === 'pay' ? 'viewShot' : 'viewProof')}</h2><button aria-label="Fermer" onClick={() => setView(null)} className="h-11 w-11 grid place-items-center rounded-full bg-sable border border-line"><X size={20} /></button></div>
            {kind === 'pay'
              ? <><p className="text-xs leading-relaxed text-slate2">Aucune capture réelle n’a été téléversée. Ces informations sont fictives et ne prouvent aucun transfert.</p><div className="rounded-2xl border border-line bg-sable p-4 text-center space-y-1"><CheckCircle2 className="mx-auto text-baobab" size={34} /><p className="text-2xl font-extrabold">{N(view.amount)} FCFA</p><p className="text-sm font-bold">{view.ref}</p><p className="text-xs text-slate2">{view.method}, {view.when}</p></div></>
              : <><p className="text-xs leading-relaxed text-slate2">Aucun fichier réel n’a été téléversé. Les informations du justificatif sont des données de démonstration.</p><div className="rounded-2xl border border-line bg-sable h-48 grid place-items-center text-slate2"><UserRound size={72} /></div></>}
          </div>
        </div>
      )}
    </div>
  );
}
export const APay = () => <Queue kind="pay" />;
export const AProofs = () => <Queue kind="proof" />;
