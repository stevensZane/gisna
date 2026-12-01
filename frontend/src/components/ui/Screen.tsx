import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA } from '@/context/AppContext';

export const Steps = ({ n, total = 3 }: { n: number; total?: number }) => {
  return (
    <div className="mt-1.5">
      <div className="flex gap-1.5">{Array.from({ length: total }, (_, i) => <i key={i} className={cx('h-1.5 flex-1 rounded-full', i < n ? 'bg-baobab' : 'bg-line')} />)}</div>
      <p className="text-xs font-semibold text-slate2 mt-1.5">{`Étape ${n} sur ${total}`}</p>
    </div>
  );
};

interface ScreenProps { title?: ReactNode; onBack?: () => void; step?: number; footer?: ReactNode; children?: ReactNode }
export const Screen = ({ title, onBack, step, footer, children }: ScreenProps) => {
  const { t } = useA();
  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      {(title || onBack) && (
        <div className="px-5 pt-4 pb-2 flex items-start gap-3">
          {onBack && <button aria-label={t('back')} onClick={onBack} className="h-10 w-10 shrink-0 rounded-full bg-white border border-line grid place-items-center active:scale-95"><ArrowLeft size={20} /></button>}
          <div className="flex-1 min-w-0 pt-1"><h1 className="text-[20px] font-semibold tracking-tight leading-tight">{title}</h1>{step && <Steps n={step} />}</div>
        </div>
      )}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-5 pt-2 space-y-4">{children}</div>
      {footer && <div className="px-5 pt-3 pb-4 bg-sable border-t border-line space-y-2.5">{footer}</div>}
    </div>
  );
};
