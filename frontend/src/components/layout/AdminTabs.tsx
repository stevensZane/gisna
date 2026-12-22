import { Banknote, FileCheck, IdCard, LayoutDashboard, MapPin, Wallet } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA } from '@/context/AppContext';

export function AdminTabs() {
  const { t, scr, go, payments, roleCodes } = useA();
  const n: Record<string, number> = { a_pay: payments.filter((payment) => payment.status === 'pending').length };
  const T = [['a_dash', 'aDash', LayoutDashboard], ['a_pay', 'aPay', Banknote], ['a_proofs', 'aProofs', FileCheck], ['a_map', 'aMap', MapPin], ['a_docs', 'aDocs', IdCard], ['a_payouts', 'aPayouts', Wallet]] as const;
  const staff = roleCodes.some((code) => code.startsWith('admin_'));
  const visible = T.filter(([key]) => {
    if (!staff && (key === 'a_docs' || key === 'a_proofs' || key === 'a_payouts' || key === 'a_pay')) return false;
    if (key === 'a_pay') return roleCodes.includes('admin_finance') || roleCodes.includes('admin_viewer');
    if (key === 'a_proofs') return roleCodes.includes('admin_support') || roleCodes.includes('admin_finance');
    if (key === 'a_docs') return roleCodes.some((code) => ['admin_support', 'admin_finance', 'admin_viewer'].includes(code));
    if (key === 'a_payouts') return roleCodes.includes('admin_finance') || roleCodes.includes('admin_viewer');
    return true;
  });
  return (
    <nav aria-label="Navigation administrateur" className="shrink-0 border-b border-line/80 bg-white px-3 py-2 flex gap-2 overflow-x-auto no-scrollbar">
      {visible.map(([k, l, I]) => (
        <button key={k} onClick={() => go(k)} aria-current={scr === k ? 'page' : undefined} className={cx('h-9 shrink-0 rounded-full px-3 flex items-center gap-1.5 text-sm font-medium', scr === k ? 'bg-baobab text-white' : 'bg-sable text-slate2')}>
          <I size={16} strokeWidth={1.8} />{t(l)}{n[k] > 0 && <span className={cx('min-w-5 h-5 px-1.5 rounded-full text-xs grid place-items-center', scr === k ? 'bg-white text-baobab' : 'bg-baobab text-white')}>{n[k]}</span>}
        </button>
      ))}
    </nav>
  );
}
