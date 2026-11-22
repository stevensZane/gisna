export const N = (n: number | string) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const cx = (...a: unknown[]) => a.filter(Boolean).join(' ');
export const fmtPhone = (v: string) => { const x = v.replace(/\D/g, '').slice(0, 9); return [x.slice(0, 2), x.slice(2, 5), x.slice(5, 7), x.slice(7, 9)].filter(Boolean).join(' '); };
