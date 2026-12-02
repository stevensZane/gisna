import { Banknote, FileCheck, LayoutDashboard, MapPin, Wallet } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA } from '@/context/AppContext';

export function AdminTabs() {
  const { t, scr, go, payments, proofs } = useA();
  const n: Record<string, number> = { a_pay: payments.filter((p) => p.status === 'pending').length, a_proofs: proofs.filter((p) => p.status === 'pending').length };
  const T = [['a_dash', 'aDash', LayoutDashboard], ['a_pay', 'aPay', Banknote], ['a_proofs', 'aProofs', FileCheck], ['a_map', 'aMap', MapPin], ['a_payouts', 'aPayouts', Wallet]] as const;
  return (
    <nav aria-label="Navigation administrateur" className="shrink-0 bg-white border-b border-line/80 flex overflow-x-auto no-scrollbar px-2">
      {T.map(([k, l, I]) => (
        <button key={k} onClick={() => go(k)} aria-current={scr === k ? 'page' : undefined} className={cx('h-12 px-4 shrink-0 flex items-center gap-2 text-sm font-medium border-b-2', scr === k ? 'border-baobab text-baobab' : 'border-transparent text-slate2')}>
          <I size={17} strokeWidth={1.8} />{t(l)}{n[k] > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-baobab text-white text-xs grid place-items-center">{n[k]}</span>}
        </button>
      ))}
    </nav>
  );
}
