import { useEffect, useState } from 'react';
import { ImagePlus, LocateFixed, Store } from 'lucide-react';
import { ApiError, apiGet, apiPost, uploadPrivateFile } from '@/lib/api';
import { useA, useVk } from '@/context/AppContext';
import { DEMO_ZONES, readDemoData, saveDemoData } from '@/lib/demo';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

type Zone = { id: string; name: string; level: string };
type RelayApplication = { id: string; name: string; address: string; status: string; latitude?: number; longitude?: number };

const STATUS_LABEL: Record<string, string> = {
  en_validation: 'En attente de validation',
  actif: 'Approuvé et actif',
  suspendu: 'Suspendu',
  ferme: 'Fermé',
};

export function ShopApply() {
  const { go, flash, isDemo } = useA();
  useVk('shopApply');
  const [zones, setZones] = useState<Zone[]>([]);
  const [zoneId, setZoneId] = useState('');
  const [application, setApplication] = useState<RelayApplication | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [frontPhoto, setFrontPhoto] = useState<File | null>(null);
  const [insidePhoto, setInsidePhoto] = useState<File | null>(null);
  const [frontPreview, setFrontPreview] = useState('');
  const [insidePreview, setInsidePreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isDemo) {
      const data = readDemoData();
      setZones(DEMO_ZONES);
      setZoneId('demo-plateau-centre');
      if (data.application) {
        setApplication({ id: 'demo-application', ...data.application, latitude: Number(latitude) || 14.669, longitude: Number(longitude) || -17.438 });
      }
      return;
    }
    let active = true;
    apiGet<Zone[]>('/api/relays/catalog/zones')
      .then((items) => {
        if (!active) return;
        setZones(items);
        setZoneId(items.find((zone) => zone.level === 'quartier')?.id ?? items[0]?.id ?? '');
      })
      .catch((loadError: Error) => { if (active) setError(loadError.message); });
    apiGet<RelayApplication>('/api/relay-applications/me')
      .then((item) => {
        if (!active) return;
        setApplication(item);
      })
      .catch((loadError: Error) => {
        if (active && !(loadError instanceof ApiError && loadError.status === 404)) setError(loadError.message);
      });
    return () => { active = false; };
  }, [isDemo]);

  useEffect(() => {
    if (!frontPhoto) return;
    const url = URL.createObjectURL(frontPhoto);
    setFrontPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [frontPhoto]);
  useEffect(() => {
    if (!insidePhoto) return;
    const url = URL.createObjectURL(insidePhoto);
    setInsidePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [insidePhoto]);

  const locate = () => {
    if (!navigator.geolocation) {
      setError('La géolocalisation n’est pas disponible dans ce navigateur. Saisissez les coordonnées manuellement.');
      return;
    }
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(String(coords.latitude));
        setLongitude(String(coords.longitude));
      },
      () => setError('Position non accessible. Autorisez la localisation ou saisissez les coordonnées manuellement.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submit = async () => {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!name.trim() || !address.trim() || !zoneId || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 || !frontPhoto || !insidePhoto) return;
    if ([frontPhoto, insidePhoto].some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError('Les deux photos doivent être au format JPEG, PNG ou WebP et faire 5 Mo maximum chacune.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      let created: RelayApplication;
      if (isDemo) {
        const demoApplication = { name: name.trim(), address: address.trim(), status: 'en_validation' };
        saveDemoData({ ...readDemoData(), application: demoApplication });
        created = { id: 'demo-application', ...demoApplication, latitude: lat, longitude: lon };
      } else {
        const fileKeys = await Promise.all([
          uploadPrivateFile(frontPhoto, 'relay_application'),
          uploadPrivateFile(insidePhoto, 'relay_application'),
        ]);
        created = await apiPost<RelayApplication>('/api/relay-applications', {
          name: name.trim(),
          zone_id: zoneId,
          address: address.trim(),
          landmark: landmark.trim() || null,
          latitude: lat,
          longitude: lon,
          file_keys: fileKeys,
        });
      }
      setApplication(created);
      flash(isDemo ? 'Demande de démonstration enregistrée sur cet appareil.' : 'Demande de Point Relais enregistrée dans GISNA.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'La demande n’a pas pu être enregistrée.');
    } finally {
      setBusy(false);
    }
  };

  if (application && application.status !== 'suspendu' && application.status !== 'ferme') return (
    <Screen title="Ma demande de Point Relais" footer={<Btn v="outline" onClick={() => go('home')}>Retour à l’accueil</Btn>}>
      <Card className="space-y-3"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-baobab/10 text-baobab"><Store size={21} /></span><div><h1 className="font-extrabold">{application.name}</h1><p className="text-sm text-slate2">{STATUS_LABEL[application.status] ?? application.status}</p></div></div><p className="text-sm text-slate2">{application.address}</p>{application.latitude != null && application.longitude != null && <p className="text-xs text-slate2">Coordonnées : {application.latitude.toFixed(5)}, {application.longitude.toFixed(5)}</p>}</Card>
      {application.status === 'en_validation' && <Card className="text-sm text-slate2">L’équipe GISNA doit approuver ce relais. Après approbation, déconnectez-vous puis reconnectez-vous pour activer les opérations Responsable de Point Relais.</Card>}
      {application.status === 'actif' && <Card className="text-sm text-slate2">Votre rôle Responsable a été attribué. Déconnectez-vous puis reconnectez-vous pour charger les autorisations du relais.</Card>}
    </Screen>
  );

  return <Screen title="Devenir Point Relais" onBack={() => go('home')} footer={<Btn icon={Store} loading={busy} disabled={!name.trim() || !address.trim() || !zoneId || !latitude || !longitude || !frontPhoto || !insidePhoto} onClick={() => void submit()}>Envoyer la demande</Btn>}>
    <p className="text-sm text-slate2">La demande sera enregistrée en attente de validation. Les opérations du relais ne seront disponibles qu’après approbation.</p>
    <div><Label htmlFor="relay-name">Nom du Point Relais</Label><input id="relay-name" className="fld" autoComplete="organization" value={name} onChange={(event) => setName(event.target.value)} /></div>
    <div><Label htmlFor="relay-address">Adresse</Label><input id="relay-address" className="fld" autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} /></div>
    <div><Label htmlFor="relay-landmark">Repère (facultatif)</Label><input id="relay-landmark" className="fld" value={landmark} onChange={(event) => setLandmark(event.target.value)} /></div>
    <div><Label htmlFor="relay-zone">Zone</Label><select id="relay-zone" className="fld" value={zoneId} onChange={(event) => setZoneId(event.target.value)}><option value="">Sélectionner</option>{zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name} ({zone.level})</option>)}</select></div>
    <Btn v="outline" icon={LocateFixed} onClick={locate}>Utiliser ma position actuelle</Btn>
    <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="relay-latitude">Latitude</Label><input id="relay-latitude" className="fld" type="number" step="any" min="-90" max="90" value={latitude} onChange={(event) => setLatitude(event.target.value)} /></div><div><Label htmlFor="relay-longitude">Longitude</Label><input id="relay-longitude" className="fld" type="number" step="any" min="-180" max="180" value={longitude} onChange={(event) => setLongitude(event.target.value)} /></div></div>
    <div><Label htmlFor="relay-front-photo">Photo de la devanture</Label><label htmlFor="relay-front-photo" className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold"><ImagePlus size={18} />Choisir une photo</label><input id="relay-front-photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFrontPhoto(event.target.files?.[0] ?? null)} />{frontPhoto && <p className="mt-1 text-xs text-slate2">{frontPhoto.name}</p>}{frontPreview && <img src={frontPreview} alt="Aperçu de la devanture" className="max-h-44 rounded-xl object-contain" />}</div>
    <div><Label htmlFor="relay-inside-photo">Photo de l’intérieur</Label><label htmlFor="relay-inside-photo" className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold"><ImagePlus size={18} />Choisir une photo</label><input id="relay-inside-photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setInsidePhoto(event.target.files?.[0] ?? null)} />{insidePhoto && <p className="mt-1 text-xs text-slate2">{insidePhoto.name}</p>}{insidePreview && <img src={insidePreview} alt="Aperçu de l’intérieur du Point Relais" className="max-h-44 rounded-xl object-contain" />}</div>
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopApply;