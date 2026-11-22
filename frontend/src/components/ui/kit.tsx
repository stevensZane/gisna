import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { Check, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/format';

export type BtnVariant = 'primary' | 'gold' | 'outline';
export const BTN: Record<BtnVariant, string> = {
  primary: 'bg-baobab text-white active:bg-baobab-dark',
  gold: 'bg-teranga text-ink active:bg-teranga-dark',
  outline: 'bg-white text-ink border-2 border-line active:bg-slate-50',
};
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { v?: BtnVariant; icon?: LucideIcon }
export const Btn = ({ v = 'primary', icon: I, children, className, ...p }: BtnProps) => (
  <button {...p} className={cx('h-14 w-full rounded-2xl px-5 text-base font-bold flex items-center justify-center gap-2.5 transition active:scale-[.98] disabled:opacity-40 disabled:active:scale-100', BTN[v], className)}>
    {I && <I size={22} strokeWidth={2.4} />}{children}
  </button>
);
export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div {...p} className={cx('rounded-2xl bg-white border border-line p-4', className)} />;
export type Tone = 'green' | 'gold' | 'gray' | 'red';
export const TONES: Record<Tone, string> = { green: 'bg-baobab/10 text-baobab', gold: 'bg-teranga/15 text-ink', gray: 'bg-slate-100 text-slate2', red: 'bg-coral/10 text-coral' };
export const Chip = ({ tone = 'green', children }: { tone?: Tone; children: ReactNode }) => <span className={cx('inline-flex items-center rounded-full px-3 py-1 text-xs font-bold', TONES[tone])}>{children}</span>;
export const Row = ({ k, v }: { k: ReactNode; v: ReactNode }) => <div className="flex items-start justify-between gap-4 py-2.5 border-b border-line last:border-0 text-sm"><span className="text-slate2">{k}</span><span className="font-bold text-right">{v}</span></div>;
export const Label = ({ children }: { children: ReactNode }) => <label className="block text-sm font-bold mb-1.5">{children}</label>;

interface ChoiceProps { on: boolean; onClick: () => void; icon?: LucideIcon; title: ReactNode; sub?: ReactNode; right?: ReactNode; compact?: boolean }
export const Choice = ({ on, onClick, icon: I, title, sub, right, compact }: ChoiceProps) => (
  <button onClick={onClick} aria-pressed={on} className={cx(compact ? 'w-full text-left rounded-2xl px-3 py-2 flex items-center gap-3 min-h-[60px] transition border-2' : 'w-full text-left rounded-2xl p-4 flex items-center gap-3 min-h-[72px] transition border-2', on ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>
    {I && <span className={cx('h-11 w-11 shrink-0 rounded-xl grid place-items-center', on ? 'bg-baobab text-white' : 'bg-slate-100 text-slate2')}><I size={22} /></span>}
    <span className="flex-1 min-w-0"><span className="block font-bold leading-tight">{title}</span>{sub && <span className="block text-sm text-slate2 mt-0.5">{sub}</span>}</span>
    {right && <span className="text-sm font-bold text-slate2">{right}</span>}
    <span className={cx('h-6 w-6 shrink-0 rounded-full border-2 grid place-items-center', on ? 'bg-baobab border-baobab text-white' : 'border-line')}>{on && <Check size={14} strokeWidth={3.5} />}</span>
  </button>
);
export const Wrap = ({ children }: { children: ReactNode }) => <div className="mx-auto w-full max-w-5xl space-y-4">{children}</div>;
