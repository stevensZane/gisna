import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Files, House, MapPin, ShieldCheck, Store, User, UserRound, Users, Volume2 } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA, useShell } from '@/context/AppContext';
import { Logo } from '@/components/ui/Logo';
import { AdminTabs } from '@/components/layout/AdminTabs';
import type { Mode, ScreenKey } from '@/types';

const MODES: [Mode, string, typeof Users][] = [['none', 'Rôles', Users], ['cit', 'Citoyen', User], ['shop', 'Boutiquier', Store], ['admin', 'Admin', ShieldCheck]];
const TABS: [ScreenKey, string, typeof House][] = [['home', 'nHome', House], ['map', 'nMap', MapPin], ['pieces', 'nPieces', Files], ['profile', 'nProfile', UserRound]];

/** Coque de l'application : cadre mobile, en-tête, aide vocale, toast, navigation du bas. */
export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { t, go, scr, lang, switchMode } = useA();
  const { mode, voice, toast, speak, clearVoice, setLang } = useShell();
  const tab: ScreenKey = ['pieces', 'pass', 'payWait'].includes(scr) ? 'pieces' : scr === 'profile' ? 'profile' : scr === 'map' ? 'map' : 'home';
  const pos = mode === 'cit' ? 'bottom-24' : 'bottom-6';

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-2.5 py-2">
      <div role="group" aria-label="Mode de démonstration" className="flex items-center gap-1 rounded-full bg-white border border-line p-1 text-xs font-bold text-slate2">
        {MODES.map(([m, l, I]) => (
          <button key={m} onClick={() => switchMode(m)} aria-pressed={mode === m} className={cx('h-9 px-4 rounded-full flex items-center gap-1.5', mode === m ? 'bg-ink text-white' : '')}><I size={14} />{l}</button>
        ))}
      </div>
      <div className={cx('phone relative flex flex-col bg-sable overflow-hidden rounded-[32px] border border-line shadow-2xl text-ink', mode === 'admin' && 'wide')}>
        <header className="h-16 shrink-0 px-4 flex items-center justify-between bg-white border-b border-line z-10">
          <div className="flex items-center gap-2"><Logo size={36} /><span className="text-lg font-extrabold tracking-[0.05em] text-baobab">GISNA</span>{mode === 'admin' && <span className="hidden sm:inline-flex rounded-full bg-baobab/10 text-baobab text-xs font-bold px-2.5 py-1">Admin</span>}</div>
          <div className="flex items-center gap-2">
            <div role="group" aria-label="Langue" className="flex items-center rounded-full bg-sable border border-line p-0.5 text-xs font-extrabold">
              {(['fr', 'wo'] as const).map((l, i) => (
                <span key={l} className="flex items-center">{i > 0 && <i className="h-4 w-px bg-line" />}<button onClick={() => setLang(l)} aria-pressed={lang === l} className={cx('h-9 w-11 rounded-full transition', lang === l ? 'bg-baobab text-white' : 'text-slate2')}>{l.toUpperCase()}</button></span>
              ))}
            </div>
            <button onClick={speak} aria-label="Aide vocale" aria-pressed={!!voice} className={cx('h-11 w-11 rounded-full grid place-items-center transition', voice ? 'bg-teranga text-ink' : 'bg-teranga/15 text-ink')}><Volume2 size={22} /></button>
          </div>
        </header>
        {mode === 'admin' && <AdminTabs />}
        <main key={pathname} className="flex-1 min-h-0 flex flex-col animate-fade">{children}</main>
        {voice && (
          <button onClick={clearVoice} className={cx('absolute left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-30 rounded-2xl bg-ink text-white p-4 flex items-center gap-3 text-left shadow-xl animate-fade', pos)} aria-live="polite">
            <span className="flex items-end gap-1 h-7 shrink-0">{[0, 1, 2, 3].map((i) => <i key={i} className="w-1.5 h-full rounded bg-teranga animate-bars origin-bottom" style={{ animationDelay: `${i * 0.15}s` }} />)}</span>
            <span className="text-sm font-medium leading-snug">{voice}</span>
          </button>
        )}
        {toast && <div className={cx('absolute left-1/2 -translate-x-1/2 w-[calc(100%-3rem)] max-w-sm z-30 rounded-2xl bg-baobab text-white text-sm font-bold p-4 text-center shadow-xl animate-fade', pos)} role="status">{toast}</div>}
        {mode === 'cit' && (
          <nav className="h-[72px] shrink-0 grid grid-cols-4 bg-white border-t border-line">
            {TABS.map(([k, l, I]) => (
              <button key={k} onClick={() => go(k)} aria-current={tab === k ? 'page' : undefined} className={cx('relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold', tab === k ? 'text-baobab' : 'text-slate2')}>
                {tab === k && <i className="absolute top-0 h-1 w-10 rounded-b-full bg-teranga" />}
                <I size={24} strokeWidth={tab === k ? 2.6 : 2} />{t(l)}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
