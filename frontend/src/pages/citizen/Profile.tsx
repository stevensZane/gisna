import { useState } from 'react';
import { Banknote, Smartphone, Wallet, Waves, X } from 'lucide-react';
import { N, cx } from '@/lib/format';
import { LV } from '@/data/levels';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Choice, Row } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Locked } from '@/components/ui/Locked';

export function Profile() {
  const { t, authed, phone, wallet, pts, txs, withdraw } = useA(); useVk('profile');
  const [sheet, setSheet] = useState(false);
  const [wm, setWm] = useState<string | null>(null);
  if (!authed) return <Locked to="profile" />;
  const li = LV.reduce((a, l, i) => (pts >= l.min ? i : a), 0); const nx = LV[li + 1];
  const pct = nx ? Math.round(((pts - LV[li].min) / (nx.min - LV[li].min)) * 100) : 100;
  const can = wallet >= 2000;
  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      <Screen>
        <div className="flex items-center gap-4 pt-2">
          <span className="h-16 w-16 rounded-full bg-baobab text-white text-xl font-extrabold grid place-items-center">FS</span>
          <div><p className="text-xl font-extrabold">Fatou Sarr</p><p className="text-sm text-slate2">{`+221 ${phone.slice(0, 2)} *** ** ${phone.slice(-2)}`}</p></div>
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
    </div>
  );
}

export default Profile;
