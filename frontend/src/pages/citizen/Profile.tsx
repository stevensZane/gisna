import { useEffect, useState } from 'react';
import { Banknote, Globe2, KeyRound, LogOut, Moon, Smartphone, Sun, Wallet, Waves, Wifi, WifiOff, X } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { LV } from '@/data/levels';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Choice, Row } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';

export function Profile() {
  const { t, authed, phone, displayName, wallet, pts, txs, withdraw, lang, theme, setLang, setTheme, logout, requestAccountRecovery, go } = useA(); useVk('profile');
  const [sheet, setSheet] = useState(false);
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
  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      <Screen>
        <div className="flex items-center gap-4 pt-2">
          <span className="h-16 w-16 rounded-full bg-baobab text-white text-xl font-extrabold grid place-items-center">{displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U'}</span>
          <div><p className="text-xl font-extrabold">{displayName}</p><p className="text-sm text-slate2">{`+221 ${phone.slice(0, 2)} *** ** ${phone.slice(-2)}`}</p></div>
        </div>
        <div className="rounded-3xl bg-baobab text-white p-5 space-y-4">
          <div className="flex items-center justify-between"><span className="text-sm font-bold text-white/80">{t('walletT')}</span><Wallet size={22} className="text-teranga" /></div>
          <p className="text-4xl font-extrabold tabular-nums">{N(wallet)} <span className="text-xl font-bold text-white/80">FCFA</span></p>
          <div><div className="h-2 rounded-full bg-white/20 overflow-hidden"><i className="block h-full bg-teranga rounded-full transition-all" style={{ width: `${Math.min(100, wallet / 20)}%` }} /></div>
            {!can && <p className="text-xs text-white/85 mt-2">{t('need', N(2000 - wallet))}</p>}</div>
          <Btn v="gold" icon={Banknote} disabled={!can} onClick={() => { setWm(null); setSheet(true); }}>{t('withdraw')}</Btn>
        </div>
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="font-extrabold">{t('ptsT')}</h2><span className="font-extrabold text-lg tabular-nums">{pts} pts</span></div>
          <div><div className="h-2.5 rounded-full bg-line overflow-hidden"><i className="block h-full bg-teranga rounded-full transition-all" style={{ width: `${pct}%` }} /></div>
            <p className="text-xs text-slate2 mt-2">{nx ? t('toNext', nx.min - pts, nx.n) : t('maxLv')}</p></div>
          <div className="space-y-2">{LV.map((l, i) => (
            <div key={l.n} className={cx('flex items-center gap-3 rounded-xl p-3 border-2', i === li ? 'border-teranga bg-teranga/10' : 'border-line', i > li && 'opacity-60')}>
              <span className={cx('h-10 w-10 rounded-xl grid place-items-center', i <= li ? 'bg-baobab text-white' : 'bg-slate-100 text-slate2')}><l.I size={20} /></span>
              <span className="flex-1 font-bold">{l.n}</span><span className="text-xs font-semibold text-slate2">{t('from', N(l.min))}</span>
            </div>))}</div>
        </Card>
        <Card className="space-y-4">
          <h2 className="font-extrabold">Paramètres</h2>
          <div>
            <div className="flex items-center gap-2 mb-2 text-sm font-bold"><Globe2 size={18} className="text-baobab" />Langue</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setLang('fr')} aria-pressed={lang === 'fr'} className={cx('h-12 rounded-xl border-2 font-bold', lang === 'fr' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>Français</button>
              <button onClick={() => setLang('wo')} aria-pressed={lang === 'wo'} className={cx('h-12 rounded-xl border-2 font-bold', lang === 'wo' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>Wolof</button>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 mb-2 text-sm font-bold">Apparence</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setTheme('light')} aria-pressed={theme === 'light'} className={cx('h-14 rounded-xl border-2 font-bold flex items-center justify-center gap-2', theme === 'light' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}><Sun size={20} />Clair</button>
              <button onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'} className={cx('h-14 rounded-xl border-2 font-bold flex items-center justify-center gap-2', theme === 'dark' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}><Moon size={20} />Sombre</button>
            </div>
          </div>
        </Card>
        <Card className="space-y-3">
          <h2 className="font-extrabold">Connexion hors ligne</h2>
          <div className={cx('flex items-center gap-3 rounded-xl p-3', online ? 'bg-baobab/10' : 'bg-teranga/15')}>
            {online ? <Wifi size={22} className="text-baobab" /> : <WifiOff size={22} className="text-teranga" />}
            <div className="flex-1"><p className="font-bold text-sm">{online ? 'Vous êtes connecté' : 'Mode hors ligne actif'}</p><p className="text-xs text-slate2 mt-0.5">{online ? 'Les données sont synchronisées.' : 'Votre Pass et vos suivis restent accessibles.'}</p></div>
          </div>
        </Card>
        <Card className="space-y-2">
          <h2 className="font-extrabold">Compte</h2>
          <button onClick={() => setRecoverySheet(true)} className="w-full h-12 rounded-xl border border-line bg-white px-4 flex items-center gap-3 text-sm font-bold"><KeyRound size={20} className="text-baobab" /><span className="flex-1 text-left">Récupérer mon compte</span></button>
          <button onClick={logout} className="w-full h-12 rounded-xl border border-coral/30 bg-coral/5 px-4 flex items-center gap-3 text-sm font-bold text-coral"><LogOut size={20} /><span className="flex-1 text-left">Se déconnecter</span></button>
        </Card>
        <Card className="py-2"><h2 className="font-extrabold py-2">{t('hist')}</h2>{txs.map((x, i) => <Row key={i} k={`${t('tx_' + x.k)}${x.m ? ' ' + x.m : ''}`} v={<span className={x.a > 0 ? 'text-baobab' : ''}>{`${x.a > 0 ? '+' : ''}${N(x.a)} FCFA`}</span>} />)}</Card>
      </Screen>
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
