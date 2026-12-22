import { useEffect, useState } from 'react';
import { cx } from '@/lib/format';
import { apiGet } from '@/lib/api';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Row, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Legend, RelayMap } from '@/components/map/RelayMap';

type ApplicationDocument = { id: string; version: string; signed_at: string };
type ApplicationDetail = {
  landmark: string | null;
  hours: Record<string, string> | null;
  documents: ApplicationDocument[];
};

export function AMap() {
  const { t, relays, reviewShop, roleCodes, isDemo } = useA();
  useVk('a_map');
  const [sel, setSel] = useState(() => relays.reduce((selected, relay, index) => relay.st === 'pending' ? index : selected, 0));
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [detailError, setDetailError] = useState('');
  const R = relays[sel];
  const canReadApplication = roleCodes.includes('admin_support') || roleCodes.includes('admin_viewer');

  useEffect(() => {
    setDetail(null);
    setDetailError('');
    if (isDemo || !R?.id || !canReadApplication) return;
    let active = true;
    apiGet<ApplicationDetail>(`/api/admin/relay-applications/${R.id}`)
      .then((result) => { if (active) setDetail(result); })
      .catch((error: Error) => { if (active) setDetailError(error.message); });
    return () => { active = false; };
  }, [R?.id, canReadApplication, isDemo]);

  if (!R) return <Screen title={t('aMap')}><Card className="py-10 text-center font-semibold text-slate2">{t('nothing')}</Card></Screen>;
  const statusKey = R.st === 'ok' ? 'active' : R.st === 'rejected' ? 'rejected' : 'inVal';
  const statusTone = R.st === 'ok' ? 'green' : R.st === 'rejected' ? 'red' : 'gold';
  const hours = R.hours || (detail?.hours ? Object.values(detail.hours).join(', ') : '');
  const landmark = R.mark || detail?.landmark || '';

  return (
    <Screen title={t('aMap')}><Wrap>
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-2">
          <RelayMap list={relays} sel={sel} onSel={setSel} admin />
          <Legend admin />
          <p className="px-1 text-xs text-slate2">{R.latitude != null && R.longitude != null ? t('mapNote') : 'Les coordonnées de ce relais ne sont pas encore renvoyées par le serveur. L’adresse reste visible.'}</p>
        </div>
        <div className="space-y-3">
          <Card className="space-y-1">
            <div className="flex items-start justify-between gap-2 pb-1"><p className="font-semibold leading-tight">{R.name}</p><Chip tone={statusTone}>{t(statusKey)}</Chip></div>
            <Row k={t('addrL')} v={R.addr} />
            {landmark && <Row k="Repère" v={landmark} />}
            {hours && <Row k="Horaires" v={hours} />}
            {R.latitude != null && R.longitude != null && <Row k="Coordonnées" v={`${R.latitude.toFixed(5)}, ${R.longitude.toFixed(5)}`} />}
            {R.st === 'pending' && roleCodes.includes('admin_support') && <div className="grid grid-cols-2 gap-2 pt-2">
              <Btn v="outline" onClick={() => reviewShop(sel, false)}>{t('reject')}</Btn>
              <Btn onClick={() => reviewShop(sel, true)}>{t('validateShop')}</Btn>
            </div>}
          </Card>
          {canReadApplication && <Card className="space-y-2">
            <p className="text-sm font-semibold">Pièces de la candidature</p>
            {detailError && <p role="alert" className="text-sm text-coral">{detailError}</p>}
            {!detail && !detailError && !isDemo && <p className="text-sm text-slate2">Chargement des pièces…</p>}
            {isDemo && <p className="text-sm text-slate2">Aucune pièce de candidature n’est stockée dans cette démonstration.</p>}
            {detail && !detail.documents.length && <p className="text-sm text-slate2">Aucune pièce jointe n’est enregistrée pour ce relais.</p>}
            {detail?.documents.map((document) => <div key={document.id} className="flex items-center justify-between gap-3 border-t border-line py-2 text-sm first:border-0">
              <span>Convention {document.version}</span>
              <span className="text-slate2">{new Date(document.signed_at).toLocaleDateString('fr-FR')}</span>
            </div>)}
            {detail && detail.documents.length > 0 && <p className="text-xs text-slate2">Le fichier n’est pas encore consultable depuis l’administration.</p>}
          </Card>}
          <Card className="py-1">{relays.map((relay, i) => (
            <button key={relay.id ?? relay.name} onClick={() => setSel(i)} className={cx('flex min-h-12 w-full items-center justify-between gap-3 border-b border-line py-2 text-left text-sm last:border-0', i === sel && 'font-semibold')}>
              <span className="min-w-0 truncate">{relay.name}</span>
              <Chip tone={relay.st === 'ok' ? 'green' : relay.st === 'rejected' ? 'red' : 'gold'}>{t(relay.st === 'ok' ? 'active' : relay.st === 'rejected' ? 'rejected' : 'inVal')}</Chip>
            </button>
          ))}</Card>
        </div>
      </div>
    </Wrap></Screen>
  );
}

export default AMap;
