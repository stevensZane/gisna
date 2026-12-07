import { useEffect, useState } from 'react';
import { ChevronRight, History, LogOut, Settings, Wallet, Wifi, WifiOff } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { LV } from '@/data/levels';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';
import { Preferences } from '@/components/layout/Preferences';

export function Profile() {
  const { t, authed, phone, displayName, wallet, pts, logout, go } = useA(); useVk('profile');
  const [settingsSheet, setSettingsSheet] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  if (!authed) return <Locked to="profile" />;
  const li = LV.reduce((a, l, i) => (pts >= l.min ? i : a), 0); const nx = LV[li + 1];
  const pct = nx ? Math.round(((pts - LV[li].min) / (nx.min - LV[li].min)) * 100) : 100;
  const LiIcon = LV[li].I;
  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      <Screen>
        <div className="flex items-center gap-3 pt-1">
          <span className="h-14 w-14 shrink-0 rounded-full bg-baobab text-white text-lg font-extrabold grid place-items-center">{displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U'}</span>
          <div className="flex-1 min-w-0"><p className="text-lg font-extrabold truncate">{displayName}</p><p className="text-sm text-slate2">{`+221 ${phone.slice(0, 2)} *** ** ${phone.slice(-2)}`}</p></div>
          <button aria-label="Paramètres" onClick={() => setSettingsSheet(true)} className="h-11 w-11 shrink-0 rounded-full bg-white border border-line grid place-items-center text-baobab"><Settings size={20} /></button>
        </div>
        <div className="rounded-2xl bg-baobab text-white p-4">
          <div className="flex items-center justify-between"><div><p className="text-xs font-bold text-white/70">{t('walletT')}</p><p className="text-2xl font-extrabold tabular-nums mt-0.5">{N(wallet)} <span className="text-sm">FCFA</span></p></div><span className="h-11 w-11 rounded-xl bg-white/10 grid place-items-center"><Wallet size={22} className="text-teranga" /></span></div>
          <p className="mt-2 text-xs text-white/75">Solde calculé à partir du ledger GISNA.</p>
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
        <Card className="py-3">
          <div className={cx('flex items-center gap-3', online ? 'text-baobab' : 'text-teranga')}>
            {online ? <Wifi size={20} /> : <WifiOff size={20} />}
            <div className="flex-1"><p className="font-bold text-sm">{online ? 'Connexion disponible' : 'Mode hors ligne'}</p><p className="text-xs text-slate2 mt-0.5">Les données de compte proviennent du serveur GISNA.</p></div>
          </div>
        </Card>
        <Card className="text-sm text-slate2">Les retraits et l’historique détaillé ne sont pas encore disponibles dans l’API.</Card>
      </Screen>
      {settingsSheet && (
        <div className="absolute inset-0 z-30 bg-sable flex flex-col animate-fade">
          <Screen title="Paramètres" onBack={() => setSettingsSheet(false)}>
            <Preferences />
            <Card className="space-y-2">
              <h2 className="font-extrabold">Compte</h2>
              <button onClick={logout} className="w-full h-12 flex items-center gap-3 text-sm font-bold text-left text-coral border-t border-line"><LogOut size={18} /><span>Se déconnecter</span></button>
            </Card>
          </Screen>
        </div>
      )}
    </div>
  );
}

export default Profile;
