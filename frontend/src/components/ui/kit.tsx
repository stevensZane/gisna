import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { Check, LoaderCircle, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/format';

export type BtnVariant = 'primary' | 'gold' | 'outline';
export const BTN: Record<BtnVariant, string> = {
  primary: 'bg-baobab text-white hover:bg-baobab-dark active:bg-baobab-dark',
  gold: 'bg-teranga text-ink hover:bg-teranga-dark active:bg-teranga-dark',
  outline: 'bg-white text-ink border border-line hover:bg-slate-50 active:bg-slate-50',
};
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { v?: BtnVariant; icon?: LucideIcon; loading?: boolean }
export const Btn = ({ v = 'primary', icon: I, loading = false, disabled, children, className, ...p }: BtnProps) => (
  <button {...p} disabled={disabled || loading} aria-busy={loading || undefined} className={cx('h-[50px] w-full rounded-xl px-4 text-[15px] font-medium flex items-center justify-center gap-2 transition-colors disabled:cursor-not-allowed disabled:opacity-45', BTN[v], className)}>
    {loading ? <LoaderCircle size={19} strokeWidth={2} className="animate-spin shrink-0" /> : I && <I size={19} strokeWidth={2} />}{children}
  </button>
);
export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div {...p} className={cx('rounded-2xl bg-white border border-line/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,.035)]', className)} />;
export type Tone = 'green' | 'gold' | 'gray' | 'red';
export const TONES: Record<Tone, string> = { green: 'bg-baobab/10 text-baobab', gold: 'bg-teranga/15 text-ink', gray: 'bg-slate-100 text-slate2', red: 'bg-coral/10 text-coral' };
export const Chip = ({ tone = 'green', children }: { tone?: Tone; children: ReactNode }) => <span className={cx('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold', TONES[tone])}>{children}</span>;
export const Row = ({ k, v }: { k: ReactNode; v: ReactNode }) => <div className="flex items-start justify-between gap-4 py-2.5 border-b border-line last:border-0 text-sm"><span className="text-slate2">{k}</span><span className="font-bold text-right">{v}</span></div>;
export const Label = ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor} className="block text-sm font-semibold mb-1.5">{children}</label>;

interface ChoiceProps { on: boolean; onClick: () => void; icon?: LucideIcon; title: ReactNode; sub?: ReactNode; right?: ReactNode; compact?: boolean }
export const Choice = ({ on, onClick, icon: I, title, sub, right, compact }: ChoiceProps) => (
  <button onClick={onClick} aria-pressed={on} className={cx(compact ? 'w-full text-left rounded-2xl px-3 py-2 flex items-center gap-3 min-h-[60px] transition border' : 'w-full text-left rounded-2xl p-4 flex items-center gap-3 min-h-[72px] transition border', on ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>
    {I && <span className={cx('h-10 w-10 shrink-0 rounded-xl grid place-items-center', on ? 'bg-baobab text-white' : 'bg-slate-100 text-slate2')}><I size={19} strokeWidth={1.8} /></span>}
    <span className="flex-1 min-w-0"><span className="block font-bold leading-tight">{title}</span>{sub && <span className="block text-sm text-slate2 mt-0.5">{sub}</span>}</span>
    {right && <span className="text-sm font-bold text-slate2">{right}</span>}
    <span className={cx('h-5 w-5 shrink-0 rounded-full border grid place-items-center', on ? 'bg-baobab border-baobab text-white' : 'border-line')}>{on && <Check size={12} strokeWidth={2.5} />}</span>
  </button>
);
export const Wrap = ({ children }: { children: ReactNode }) => <div className="mx-auto w-full max-w-5xl space-y-4">{children}</div>;
