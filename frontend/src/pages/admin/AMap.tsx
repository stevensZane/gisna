import { useState } from 'react';
import { cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Row, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Legend, RelayMap } from '@/components/map/RelayMap';

export function AMap() {
  const { t, relays, reviewShop } = useA(); useVk('a_map');
  const [sel, setSel] = useState(() => relays.reduce((selected, relay, index) => relay.st === 'pending' ? index : selected, 0));
  const R = relays[sel];
  if (!R) return <Screen title={t('aMap')}><Card>{t('nothing')}</Card></Screen>;
  const statusKey = R.st === 'ok' ? 'active' : R.st === 'rejected' ? 'rejected' : 'inVal';
  const statusTone = R.st === 'ok' ? 'green' : R.st === 'rejected' ? 'red' : 'gold';

  return (
    <Screen title={t('aMap')}><Wrap>
      <div className="grid md:grid-cols-[1.5fr_1fr] gap-4">
        <div className="space-y-2"><RelayMap list={relays} sel={sel} onSel={setSel} admin /><Legend admin /><p className="text-xs text-slate2 px-1">{t('mapNote')}</p></div>
        <div className="space-y-3">
          <Card className="space-y-1">
            <div className="flex items-start justify-between gap-2 pb-1"><p className="font-semibold leading-tight">{R.name}</p><Chip tone={statusTone}>{t(statusKey)}</Chip></div>
            <Row k={t('mgr')} v={R.mgr} /><Row k={t('addrL')} v={R.addr} /><Row k={t('stock')} v={R.stock} />
            {(R.selfie || R.shopPhoto) && <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
              {R.selfie && <figure><img src={R.selfie} alt={`Selfie de ${R.mgr}`} className="h-32 w-full rounded-lg object-cover" /><figcaption className="mt-1 text-xs text-slate2">Selfie du responsable</figcaption></figure>}
              {R.shopPhoto && <figure><img src={R.shopPhoto} alt={`Photo de ${R.name}`} className="h-32 w-full rounded-lg object-cover" /><figcaption className="mt-1 text-xs text-slate2">Photo de la boutique</figcaption></figure>}
            </div>}
            {R.st === 'pending' && <div className="grid grid-cols-2 gap-2 pt-2">
              <Btn v="outline" onClick={() => reviewShop(sel, false)}>{t('reject')}</Btn>
              <Btn onClick={() => reviewShop(sel, true)}>{t('validateShop')}</Btn>
            </div>}
          </Card>
          <Card className="py-1">{relays.map((relay, i) => (
            <button key={`${relay.ownerPhone || 'demo'}-${relay.name}`} onClick={() => setSel(i)} className={cx('w-full min-h-12 flex items-center justify-between gap-3 py-2 border-b border-line last:border-0 text-left text-sm', i === sel && 'font-semibold')}>
              <span>{relay.name}</span><Chip tone={relay.st === 'ok' ? 'green' : relay.st === 'rejected' ? 'red' : 'gold'}>{t(relay.st === 'ok' ? 'active' : relay.st === 'rejected' ? 'rejected' : 'inVal')}</Chip>
            </button>
          ))}</Card>
        </div>
      </div>
    </Wrap></Screen>
  );
}

export default AMap;
