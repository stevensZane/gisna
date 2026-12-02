import { colors } from '@/config/colors';
import type { Relay } from '@/types';
import { cx } from '@/lib/format';
import { useA } from '@/context/AppContext';

export const DEF_H = 'Lun à Sam, 8h à 21h';
export const ME = { x: 176, y: 214 };
interface RelayMapProps { list: Relay[]; sel: number; onSel: (i: number) => void; route?: boolean; admin?: boolean }
export function RelayMap({ list, sel, onSel, route, admin }: RelayMapProps) {
  const R = list[sel];
  return (
    <svg viewBox="0 0 360 300" className="w-full rounded-2xl border border-line bg-mapland" style={{ aspectRatio: '360 / 300' }} role="img" aria-label="Carte schématique des Points Relais">
      <path d="M0 0H70C58 60 40 110 52 170C60 215 40 260 20 300H0Z" fill={colors.mapwater} />
      <g stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none">
        <path d="M66 60L340 42" /><path d="M58 150L350 172" /><path d="M96 252L340 262" /><path d="M140 14L172 292" /><path d="M244 14L252 292" /><path d="M304 24L330 284" />
      </g>
      <g stroke={colors.mapgrid} strokeWidth="1" fill="none"><path d="M66 60L340 42" /><path d="M58 150L350 172" /><path d="M96 252L340 262" /></g>
      <g fontSize="9" fontWeight="600" fill={colors.slate2}><text x="8" y="150">Océan</text><text x="122" y="36">Médina</text><text x="262" y="34">Parcelles</text><text x="100" y="104">Liberté</text><text x="298" y="276">Pikine</text></g>
      {route && R && <line x1={ME.x} y1={ME.y} x2={R.x} y2={R.y - 12} stroke={colors.ink} strokeWidth="3" strokeDasharray="1 7" strokeLinecap="round" />}
      <circle cx={ME.x} cy={ME.y} r="13" fill={colors.ink} opacity=".12" /><circle cx={ME.x} cy={ME.y} r="6" fill={colors.ink} stroke="#fff" strokeWidth="3" />
      {list.map((r, i) => (admin || r.st === 'ok') && (
        <g key={`${r.ownerPhone || 'demo'}-${r.name}`} transform={`translate(${r.x} ${r.y}) scale(${i === sel ? 1.3 : 1})`} onClick={() => onSel(i)} onKeyDown={(e) => e.key === 'Enter' && onSel(i)} role="button" tabIndex={0} aria-label={r.name} style={{ cursor: 'pointer' }}>
          <circle cy="-14" r="18" fill="transparent" />
          <path d="M0 0C-6-7-11-12-11-19a11 11 0 0 1 22 0C11-12 6-7 0 0Z" fill={i === sel ? colors.teranga.DEFAULT : r.st === 'ok' ? colors.baobab.DEFAULT : colors.mapidle} stroke="#fff" strokeWidth="1.5" />
          <circle cy="-19" r="4.5" fill="#fff" />
        </g>
      ))}
    </svg>
  );
}
export const Legend = ({ admin }: { admin?: boolean }) => {
  const { t } = useA();
  return <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate2 px-1">{[['bg-ink', 'legMe'], ['bg-baobab', 'legOk'], ...(admin ? [['bg-slate-400', 'legPend']] : []), ['bg-teranga', 'legSel']].map(([c, k]) => <span key={k} className="flex items-center gap-1.5"><i className={cx('h-2.5 w-2.5 rounded-full', c)} />{t(k)}</span>)}</div>;
};
