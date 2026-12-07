import type { Relay } from '@/types';
import { Card } from '@/components/ui/kit';

interface RelayMapProps { list: Relay[]; sel: number; onSel: (index: number) => void; admin?: boolean }

export function RelayMap({ list, sel, onSel, admin }: RelayMapProps) {
  const relay = list[sel];
  const visible = list.filter((item) => admin || item.st === 'ok');
  if (!relay || relay.latitude == null || relay.longitude == null) {
    return <Card className="text-sm text-slate2">La carte n’est pas disponible : le serveur n’a pas fourni de coordonnées pour ce point relais.</Card>;
  }
  const lat = relay.latitude;
  const lon = relay.longitude;
  const bbox = `${lon - 0.012},${lat - 0.009},${lon + 0.012},${lat + 0.009}`;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat}%2C${lon}`;

  return <section className="space-y-2">
    <iframe title={`Carte OpenStreetMap, ${relay.name}`} src={mapUrl} className="w-full rounded-xl border border-line bg-white" style={{ aspectRatio: '360 / 260' }} loading="lazy" referrerPolicy="no-referrer" />
    <a className="block text-right text-xs text-slate2 underline" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`} target="_blank" rel="noreferrer">© OpenStreetMap · Ouvrir la carte</a>
    <div className="flex gap-2 overflow-x-auto pb-1">{visible.map((item) => {
      const index = list.indexOf(item);
      return <button key={item.id ?? item.name} onClick={() => onSel(index)} aria-pressed={index === sel} className={`shrink-0 rounded-lg border px-3 py-2 text-sm font-semibold ${index === sel ? 'border-baobab bg-baobab text-white' : 'border-line bg-white text-ink'}`}>{item.name}</button>;
    })}</div>
  </section>;
}

export const Legend = ({ admin }: { admin?: boolean }) => <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate2">{admin && <span>En validation</span>}<span>Points actifs</span></div>;