import { useEffect, useState } from 'react';
import { Banknote, ChevronRight, Globe2, History, KeyRound, LogOut, Moon, Settings, Smartphone, Sun, Wallet, Waves, Wifi, WifiOff, X } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { LV } from '@/data/levels';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Choice, Row } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';

export function Profile() {
  const { t, authed, phone, displayName, wallet, pts, txs, withdraw, lang, theme, setLang, setTheme, logout, requestAccountRecovery, go } = useA(); useVk('profile');
  const [sheet, setSheet] = useState(false);
  const [settingsSheet, setSettingsSheet] = useState(false);
  const [recoverySheet, setRecoverySheet] = useState(false);
  const [recoveryPhone, setRecoveryPhone] = useState(phone);
  const [online, setOnline] = useState(navigator.onLine);
  const [wm, setWm] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  if (!authed) return <Locked to="profile" />;
  const li = LV.reduce((a, l, i) => (pts >= l.min ? i : a), 0); const nx = LV[li + 1];
  const pct = nx ? Math.round(((pts - LV[li].min) / (nx.min - LV[li].min)) * 100) : 100;
  const can = wallet >= 2000;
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
          <div className="mt-3"><div className="h-1.5 rounded-full bg-white/20 overflow-hidden"><i className="block h-full bg-teranga rounded-full transition-all" style={{ width: `${Math.min(100, wallet / 20)}%` }} /></div>
            {!can && <p className="text-xs text-white/75 mt-1.5">{t('need', N(2000 - wallet))}</p>}</div>
          <button disabled={!can} onClick={() => { setWm(null); setSheet(true); }} className="mt-3 h-11 w-full rounded-xl bg-teranga text-ink font-bold flex items-center justify-center gap-2 disabled:opacity-50"><Banknote size={18} />Retirer</button>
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
          <button onClick={() => setRecoverySheet(true)} className="w-full h-12 flex items-center gap-3 text-left text-sm font-bold border-t border-line"><span className="h-9 w-9 rounded-lg bg-baobab/10 text-baobab grid place-items-center"><KeyRound size={18} /></span><span className="flex-1">Récupérer mon compte</span><ChevronRight size={18} className="text-slate2" /></button>
          <button onClick={logout} className="w-full h-12 flex items-center gap-3 text-left text-sm font-bold text-coral border-t border-line"><span className="h-9 w-9 rounded-lg bg-coral/10 grid place-items-center"><LogOut size={18} /></span><span className="flex-1">Se déconnecter</span></button>
        </Card>
        <Card className="py-3">
          <div className={cx('flex items-center gap-3', online ? 'text-baobab' : 'text-teranga')}>
            {online ? <Wifi size={20} /> : <WifiOff size={20} />}
            <div className="flex-1"><p className="font-bold text-sm">{online ? 'Connecté' : 'Mode hors ligne'}</p><p className="text-xs text-slate2 mt-0.5">{online ? 'Les données sont synchronisées.' : 'Le Pass reste accessible.'}</p></div>
          </div>
        </Card>
        <Card className="py-2"><h2 className="font-extrabold py-2">{t('hist')}</h2>{txs.map((x, i) => <Row key={i} k={`${t('tx_' + x.k)}${x.m ? ' ' + x.m : ''}`} v={<span className={x.a > 0 ? 'text-baobab' : ''}>{`${x.a > 0 ? '+' : ''}${N(x.a)} FCFA`}</span>} />)}</Card>
      </Screen>
      {settingsSheet && (
        <div className="absolute inset-0 z-30 bg-sable flex flex-col animate-fade">
          <Screen title="Paramètres" onBack={() => setSettingsSheet(false)}>
            <Card className="space-y-3">
              <h2 className="font-extrabold flex items-center gap-2"><Globe2 size={18} className="text-baobab" />Langue</h2>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setLang('fr')} aria-pressed={lang === 'fr'} className={cx('h-12 rounded-xl border-2 font-bold', lang === 'fr' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>Français</button>
                <button onClick={() => setLang('wo')} aria-pressed={lang === 'wo'} className={cx('h-12 rounded-xl border-2 font-bold', lang === 'wo' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>Wolof</button>
              </div>
            </Card>
            <Card className="space-y-3">
              <h2 className="font-extrabold">Apparence</h2>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setTheme('light')} aria-pressed={theme === 'light'} className={cx('h-12 rounded-xl border-2 font-bold flex items-center justify-center gap-2', theme === 'light' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}><Sun size={18} />Clair</button>
                <button onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'} className={cx('h-12 rounded-xl border-2 font-bold flex items-center justify-center gap-2', theme === 'dark' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}><Moon size={18} />Sombre</button>
              </div>
            </Card>
            <Card className="space-y-2">
              <h2 className="font-extrabold">Compte</h2>
              <button onClick={() => setRecoverySheet(true)} className="w-full h-12 flex items-center gap-3 text-sm font-bold text-left"><KeyRound size={18} className="text-baobab" /><span className="flex-1">Récupérer mon compte</span><ChevronRight size={18} className="text-slate2" /></button>
              <button onClick={logout} className="w-full h-12 flex items-center gap-3 text-sm font-bold text-left text-coral border-t border-line"><LogOut size={18} /><span>Se déconnecter</span></button>
            </Card>
          </Screen>
        </div>
      )}
      {sheet && (
        <div className="absolute inset-0 bg-ink/50 flex items-end z-20 animate-fade" onClick={() => setSheet(false)}>
          <div className="w-full rounded-t-3xl bg-sable p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="font-extrabold text-lg">{t('chooseM')}</h2><button aria-label="Fermer" onClick={() => setSheet(false)} className="h-11 w-11 grid place-items-center rounded-full bg-white border border-line"><X size={20} /></button></div>
            <Choice on={wm === 'Wave'} onClick={() => setWm('Wave')} icon={Waves} title="Wave" />
            <Choice on={wm === 'Orange Money'} onClick={() => setWm('Orange Money')} icon={Smartphone} title="Orange Money" />
            <Btn disabled={!wm} onClick={() => { if (wm) withdraw(wm); setSheet(false); }}>{t('wdBtn', N(wallet))}</Btn>
          </div>
        </div>
      )}
      {recoverySheet && (
        <div className="absolute inset-0 bg-ink/50 flex items-end z-30 animate-fade" onClick={() => setRecoverySheet(false)}>
          <div className="w-full rounded-t-3xl bg-sable p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="font-extrabold text-lg">Récupération du compte</h2><button aria-label="Fermer" onClick={() => setRecoverySheet(false)} className="h-11 w-11 grid place-items-center rounded-full bg-white border border-line"><X size={20} /></button></div>
            <p className="text-sm text-slate2">Saisissez le numéro associé à votre compte. Un code de vérification vous sera envoyé.</p>
            <div><label className="block text-sm font-bold mb-1.5">Numéro de téléphone</label><input className="fld" inputMode="tel" value={recoveryPhone} onChange={(e) => setRecoveryPhone(e.target.value)} /></div>
            <Btn icon={KeyRound} disabled={recoveryPhone.replace(/\s/g, '').length < 9} onClick={() => { requestAccountRecovery(recoveryPhone); setRecoverySheet(false); go('otp'); }}>Envoyer le code</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

export default Profile;
