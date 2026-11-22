import { Navigation, Store } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { DEF_H, Legend, RelayMap } from '@/components/map/RelayMap';

export function MapScreen() {
  const { t, relays, mapSel, setMapSel, mapRoute, setMapRoute } = useA(); useVk('map');
  const R = relays[mapSel];
  return (
    <Screen title={t('mapT')}>
      <RelayMap list={relays} sel={mapSel} onSel={setMapSel} route={mapRoute} />
      <Legend />
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5">{relays.map((r, i) => r.st === 'ok' && (
        <button key={r.name} onClick={() => setMapSel(i)} aria-pressed={i === mapSel} className={cx('shrink-0 h-12 px-4 rounded-full border-2 text-sm font-bold', i === mapSel ? 'border-baobab bg-baobab text-white' : 'border-line bg-white')}>{r.name}{r.dist && ` · ${r.dist}`}</button>))}</div>
      <Card className="space-y-3">
        <div className="flex items-start gap-3"><span className="h-11 w-11 shrink-0 rounded-xl bg-baobab text-white grid place-items-center"><Store size={22} /></span>
          <div><p className="font-extrabold leading-tight">{R.name}</p><p className="text-sm text-slate2 mt-1">{R.addr}</p>{R.mark && <p className="text-sm text-slate2">{R.mark}</p>}<p className="text-sm font-bold mt-1">{R.hours || DEF_H}</p></div></div>
        <Btn v={mapRoute ? 'outline' : 'gold'} icon={Navigation} onClick={() => setMapRoute(!mapRoute)}>{t(mapRoute ? 'routeOff' : 'routeOn')}</Btn>
      </Card>
      <p className="text-xs text-slate2 px-1">{t('mapNote')}</p>
    </Screen>
  );
}

export default MapScreen;
