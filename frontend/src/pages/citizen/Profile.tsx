import { useEffect, useState } from 'react';
import { ChevronRight, History, LogOut, Settings, Wallet } from 'lucide-react';
import { N } from '@/lib/format';
import { LV } from '@/data/levels';
import { apiGet } from '@/lib/api';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';
import { Preferences } from '@/components/layout/Preferences';

type WalletMovement = { entry_id: string; kind: string; amount_xof: number; occurred_at: string };
const MOVEMENT_LABELS: Record<string, string> = {
  payment_in: 'Paiement reçu',
  escrow_split: 'Répartition du paiement',
  refund: 'Remboursement',
  payout: 'Retrait',
  reward: 'Prime',
};

export function Profile() {
  const { t, authed, phone, displayName, wallet, pts, logout, go, isDemo } = useA(); useVk('profile');
  const [settingsSheet, setSettingsSheet] = useState(false);
  const [movements, setMovements] = useState<WalletMovement[]>([]);
  const [movementError, setMovementError] = useState('');
  useEffect(() => {
    if (!authed || isDemo) return;
    let active = true;
    apiGet<WalletMovement[]>('/api/me/transactions')
      .then((rows) => { if (active) setMovements(rows); })
      .catch(() => { if (active) setMovementError('Les mouvements du portefeuille n’ont pas pu être chargés.'); });
    return () => { active = false; };
  }, [authed, isDemo]);
  if (!authed) return <Locked to="profile" />;
  const li = LV.reduce((a, l, i) => (pts >= l.min ? i : a), 0); const nx = LV[li + 1];
  const pct = nx ? Math.round(((pts - LV[li].min) / (nx.min - LV[li].min)) * 100) : 100;
  const LiIcon = LV[li].I;
  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      <Screen>
        <div className="flex items-center gap-3 pt-1">
          <span className="h-14 w-14 shrink-0 rounded-full bg-baobab text-white text-lg font-extrabold grid place-items-center">{displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U'}</span>
          <div className="flex-1 min-w-0"><p className="text-lg font-extrabold truncate">{displayName}</p><p className="text-sm text-slate2">{phone.length >= 4 ? `+221 ${phone.slice(0, 2)} ••• •• ${phone.slice(-2)}` : 'Numéro non renseigné'}</p></div>
        </div>
        <div className="rounded-2xl bg-baobab text-white p-4">
          <div className="flex items-center justify-between"><div><p className="text-xs font-bold text-white/70">{t('walletT')}</p><p className="text-2xl font-extrabold tabular-nums mt-0.5">{N(wallet)} <span className="text-sm">FCFA</span></p></div><span className="h-11 w-11 rounded-xl bg-white/10 grid place-items-center"><Wallet size={22} className="text-teranga" /></span></div>
          <p className="mt-2 text-xs text-white/75">{isDemo ? 'Solde de démonstration, conservé sur cet appareil.' : 'Solde de vos primes GISNA.'}</p>
        </div>
        <Card className="py-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 shrink-0 rounded-xl bg-teranga/15 text-teranga grid place-items-center"><LiIcon size={21} /></span>
            <div className="flex-1 min-w-0"><div className="flex items-center justify-between gap-2"><h2 className="font-extrabold">{t('ptsT')}</h2><span className="font-extrabold tabular-nums">{pts} pts</span></div><div className="h-2 rounded-full bg-line overflow-hidden mt-2"><i className="block h-full bg-teranga rounded-full" style={{ width: `${pct}%` }} /></div><p className="text-xs text-slate2 mt-1.5">{nx ? t('toNext', nx.min - pts, nx.n) : t('maxLv')}</p></div>
          </div>
        </Card>
        <Card className="py-1.5">
          <button onClick={() => setSettingsSheet(true)} className="w-full h-12 flex items-center gap-3 text-left text-sm font-bold"><span className="h-9 w-9 rounded-lg bg-baobab/10 text-baobab grid place-items-center"><Settings size={18} /></span><span className="flex-1">Paramètres</span><ChevronRight size={18} className="text-slate2" /></button>
          <button onClick={() => go('pieces')} className="w-full h-12 flex items-center gap-3 text-left text-sm font-bold border-t border-line"><span className="h-9 w-9 rounded-lg bg-baobab/10 text-baobab grid place-items-center"><History size={18} /></span><span className="flex-1">Suivis et historique</span><ChevronRight size={18} className="text-slate2" /></button>
          <button onClick={logout} className="w-full h-12 flex items-center gap-3 text-left text-sm font-bold text-coral border-t border-line"><span className="h-9 w-9 rounded-lg bg-coral/10 grid place-items-center"><LogOut size={18} /></span><span className="flex-1">Se déconnecter</span></button>
        </Card>
        <Card className="space-y-3">
          <h2 className="font-extrabold">Mouvements</h2>
          {isDemo && <p className="text-sm text-slate2">Aucun mouvement réel dans la démonstration. Le retrait vers Wave ou Orange Money n’est pas ouvert tant que GISNA ne peut pas verser sur votre numéro.</p>}
          {!isDemo && movementError && <p role="alert" className="text-sm font-semibold text-coral">{movementError}</p>}
          {!isDemo && !movementError && !movements.length && <p className="text-sm text-slate2">Aucun mouvement pour le moment. Le retrait vers Wave ou Orange Money sera proposé lorsque GISNA pourra l’exécuter.</p>}
          {!isDemo && movements.slice(0, 8).map((movement) => <div key={movement.entry_id} className="flex items-start justify-between gap-3 border-t border-line pt-3 text-sm"><span><span className="block font-semibold">{MOVEMENT_LABELS[movement.kind] ?? 'Opération'}</span><span className="text-xs text-slate2">{new Date(movement.occurred_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span></span><strong className={movement.amount_xof < 0 ? 'text-coral' : 'text-baobab'}>{movement.amount_xof > 0 ? '+' : ''}{N(movement.amount_xof)} FCFA</strong></div>)}
        </Card>
      </Screen>
      {settingsSheet && (
        <div className="absolute inset-0 z-30 bg-sable flex flex-col animate-fade">
          <Screen title="Paramètres" onBack={() => setSettingsSheet(false)}>
            <Preferences />
          </Screen>
        </div>
      )}
    </div>
  );
}

export default Profile;
