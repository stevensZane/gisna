import { useState } from 'react';
import { cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Row, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Legend, RelayMap } from '@/components/map/RelayMap';

export function AMap() {
  const { t, relays, validateShop } = useA(); useVk('a_map');
  const [sel, setSel] = useState(4); const R = relays[sel];
  return (
    <Screen title={t('aMap')}><Wrap>
      <div className="grid md:grid-cols-[1.5fr_1fr] gap-4">
        <div className="space-y-2"><RelayMap list={relays} sel={sel} onSel={setSel} admin /><Legend admin /><p className="text-xs text-slate2 px-1">{t('mapNote')}</p></div>
        <div className="space-y-3">
          <Card className="space-y-1"><div className="flex items-start justify-between gap-2 pb-1"><p className="font-extrabold leading-tight">{R.name}</p><Chip tone={R.st === 'ok' ? 'green' : 'gold'}>{t(R.st === 'ok' ? 'active' : 'inVal')}</Chip></div>
            <Row k={t('mgr')} v={R.mgr} /><Row k={t('addrL')} v={R.addr} /><Row k={t('stock')} v={R.stock} />
            {R.st !== 'ok' && <div className="pt-2"><Btn onClick={() => validateShop(sel)}>{t('validateShop')}</Btn></div>}</Card>
          <Card className="py-1">{relays.map((r, i) => (
            <button key={r.name} onClick={() => setSel(i)} className={cx('w-full min-h-12 flex items-center justify-between gap-3 py-2 border-b border-line last:border-0 text-left text-sm', i === sel && 'font-extrabold')}><span>{r.name}</span><Chip tone={r.st === 'ok' ? 'green' : 'gold'}>{t(r.st === 'ok' ? 'active' : 'inVal')}</Chip></button>))}</Card>
        </div>
      </div>
    </Wrap></Screen>
  );
}

export default AMap;
