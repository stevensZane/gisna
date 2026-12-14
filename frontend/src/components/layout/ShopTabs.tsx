import { Files, House, ScanLine, Settings } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA } from '@/context/AppContext';
import type { ScreenKey } from '@/types';

const TABS: [ScreenKey, string, typeof House][] = [
  ['shopHome', 'shopNavHome', House],
  ['shopScan', 'shopNavScan', ScanLine],
  ['shopPieces', 'shopNavPieces', Files],
  ['shopOptions', 'shopNavOptions', Settings],
];

export function ShopTabs() {
  const { t, scr, go } = useA();
  const active = scr === 'shopA' || scr === 'shopB' ? 'shopScan' : scr === 'shopHistory' ? 'shopHome' : scr;
  return (
    <nav aria-label="Navigation responsable de Point Relais" className="h-[68px] shrink-0 grid grid-cols-4 bg-white border-t border-line/80">
      {TABS.map(([k, label, Icon]) => (
        <button key={k} onClick={() => go(k)} aria-current={active === k ? 'page' : undefined} className={cx('flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium', active === k ? 'text-baobab' : 'text-slate2')}>
          <span className={cx('h-8 min-w-10 px-2 rounded-full grid place-items-center transition-colors', active === k && 'bg-baobab/10')}><Icon size={21} strokeWidth={active === k ? 2.2 : 1.8} /></span>
          <span>{t(label)}</span>
        </button>
      ))}
    </nav>
  );
}
