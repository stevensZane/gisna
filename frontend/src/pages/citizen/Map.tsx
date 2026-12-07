import { Navigation, Store } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { RelayMap } from '@/components/map/RelayMap';

export function MapScreen() {
  const { t, relays, mapSel, setMapSel } = useA();
  useVk('map');
  const activeRelays = relays.filter((relay) => relay.st === 'ok');
  const selectedIndex = activeRelays[mapSel]?.st === 'ok' ? mapSel : 0;
  const relay = activeRelays[selectedIndex];
  if (!relay) return <Screen title={t('mapT')}><Card className="text-sm text-slate2">Aucun Point Relais actif n’est retourné par le serveur.</Card></Screen>;
  const directionsUrl = `https://www.openstreetmap.org/directions?to=${relay.latitude ?? ''}%2C${relay.longitude ?? ''}`;

  return <Screen title={t('mapT')}>
    <RelayMap list={activeRelays} sel={selectedIndex} onSel={setMapSel} />
    <Card className="space-y-3"><div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-baobab text-white"><Store size={22} /></span><div><p className="font-extrabold leading-tight">{relay.name}</p><p className="mt-1 text-sm text-slate2">{relay.addr}</p>{relay.mark && <p className="text-sm text-slate2">{relay.mark}</p>}<p className="mt-1 text-xs text-slate2">Coordonnées fournies par GISNA</p></div></div><Btn v="gold" icon={Navigation} onClick={() => window.open(directionsUrl, '_blank', 'noopener,noreferrer')}>Itinéraire OpenStreetMap</Btn></Card>
  </Screen>;
}

export default MapScreen;