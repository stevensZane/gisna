import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Files, House, MapPin, Settings, UserRound } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA, useShell } from '@/context/AppContext';
import { Logo } from '@/components/ui/Logo';
import { AdminTabs } from '@/components/layout/AdminTabs';
import { ShopTabs } from '@/components/layout/ShopTabs';
import type { ScreenKey } from '@/types';

const TABS: [ScreenKey, string, typeof House][] = [['home', 'nHome', House], ['map', 'nMap', MapPin], ['pieces', 'nPieces', Files], ['profile', 'nProfile', UserRound]];

/** Coque de l'application : cadre mobile, en-tête, aide vocale, toast, navigation du bas. */
export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { t, go, scr } = useA();
  const { mode, voice, toast, clearVoice } = useShell();
  const showProfileChrome = scr !== 'otp' && scr !== 'shopApply';
  const tab: ScreenKey = ['pieces', 'pass', 'payWait'].includes(scr) ? 'pieces' : scr === 'profile' ? 'profile' : scr === 'map' ? 'map' : 'home';
  const pos = mode === 'admin' ? 'right-5 bottom-5' : 'left-1/2 -translate-x-1/2 bottom-24';

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-2.5 py-2">
      <div className={cx('phone relative flex flex-col bg-sable overflow-hidden rounded-[32px] border border-line shadow-2xl text-ink', mode === 'admin' && 'wide')}>
        <header className="h-16 shrink-0 px-5 flex items-center justify-between bg-white border-b border-line/80 z-10">
          <div className="flex items-center gap-2"><Logo size={32} /><span className="text-base font-semibold tracking-[0.035em] text-baobab">GISNA</span>{mode === 'admin' && <span className="hidden sm:inline-flex rounded-full bg-baobab/10 text-baobab text-xs font-semibold px-2.5 py-1">Admin</span>}</div>
          {mode !== 'none' && showProfileChrome && <button onClick={() => go(mode === 'admin' ? 'a_options' : mode === 'shop' ? 'shopOptions' : 'profile')} aria-label={mode === 'admin' || mode === 'shop' ? 'Options' : 'Profil'} className="h-10 w-10 rounded-full bg-sable text-baobab grid place-items-center">{mode === 'admin' ? <Settings size={20} /> : <UserRound size={20} />}</button>}
        </header>
        {mode === 'admin' && <AdminTabs />}
        <main key={pathname} className="flex-1 min-h-0 flex flex-col animate-fade">{children}</main>
        {voice && (
          <button onClick={clearVoice} className={cx('absolute left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-30 rounded-2xl bg-ink text-white p-4 flex items-center gap-3 text-left shadow-xl animate-fade', pos)} aria-live="polite">
            <span className="flex items-end gap-1 h-7 shrink-0">{[0, 1, 2, 3].map((i) => <i key={i} className="w-1.5 h-full rounded bg-teranga animate-bars origin-bottom" style={{ animationDelay: `${i * 0.15}s` }} />)}</span>
            <span className="text-sm font-medium leading-snug">{voice}</span>
          </button>
        )}
        {toast && <div className={cx('absolute z-30 w-fit max-w-[calc(100%-2rem)] max-h-[35%] overflow-y-auto [overflow-wrap:anywhere] whitespace-normal rounded-xl bg-baobab px-4 py-3 text-center text-sm font-semibold text-white shadow-xl animate-fade', pos)} role="status" aria-live="polite">{toast}</div>}
        {mode === 'shop' && scr !== 'shopPending' && showProfileChrome && <ShopTabs />}
        {mode === 'cit' && showProfileChrome && (
          <nav className="h-[68px] shrink-0 grid grid-cols-4 bg-white border-t border-line/80">
            {TABS.map(([k, l, I]) => (
              <button key={k} onClick={() => go(k)} aria-current={tab === k ? 'page' : undefined} className={cx('flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium', tab === k ? 'text-baobab' : 'text-slate2')}>
                <span className={cx('h-8 min-w-10 px-2 rounded-full grid place-items-center transition-colors', tab === k && 'bg-baobab/10')}><I size={21} strokeWidth={tab === k ? 2.2 : 1.8} /></span>{t(l)}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
