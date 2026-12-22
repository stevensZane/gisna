import { useEffect, useMemo, useState } from 'react';
import { Banknote, Copy, Gift, LocateFixed, MapPin, PackageCheck, Store } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiGet, apiPost } from '@/lib/api';
import { DEMO_DOCUMENTS, DEMO_ZONES, demoId, distanceKm, readDemoData, saveDemoData } from '@/lib/demo';
import { identifierForDocument, sanitizeDocumentSuffix, type DocumentCatalogItem } from '@/lib/documentIdentifier';
import { Btn, Card, Choice, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { RelayMap } from '@/components/map/RelayMap';
import type { Relay } from '@/types';

type CatalogItem = DocumentCatalogItem & { name?: string; level?: string };
type DepositResponse = { id: string; deposit_code: string; status: string; reward_choice: string };

export function Finder() {
  const { go, relays, setDeposit, deposit, isDemo } = useA();
  const [documents, setDocuments] = useState<CatalogItem[]>([]);
  const [zones, setZones] = useState<CatalogItem[]>([]);
  const [relayId, setRelayId] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [documentSuffix, setDocumentSuffix] = useState('');
  const [locationText, setLocationText] = useState('');
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [reward, setReward] = useState<'prime' | 'don'>('prime');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isDemo) {
      setDocuments(DEMO_DOCUMENTS);
      setDocumentId(DEMO_DOCUMENTS[0].id);
      setZones(DEMO_ZONES);
      setZoneId('demo-plateau-centre');
      return;
    }
    let active = true;
    Promise.all([
      apiGet<CatalogItem[]>('/api/relays/catalog/document-types'),
      apiGet<CatalogItem[]>('/api/relays/catalog/zones'),
    ]).then(([documentItems, zoneItems]) => {
      if (!active) return;
      setDocuments(documentItems);
      setDocumentId(documentItems[0]?.id ?? '');
      setZones(zoneItems);
      setZoneId(zoneItems.find((zone) => zone.level === 'quartier')?.id ?? zoneItems[0]?.id ?? '');
    }).catch((loadError: Error) => { if (active) setError(loadError.message); });
    return () => { active = false; };
  }, [isDemo]);

  const activeRelays = useMemo(() => {
    const active = relays.filter((relay) => relay.st === 'ok' && relay.id);
    if (!coordinates) return active.slice(0, 5);
    return active
      .map((relay) => ({ relay, distance: distanceKm(coordinates, relay) }))
      .sort((a, b) => (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY))
      .slice(0, 5)
      .map(({ relay }) => relay);
  }, [coordinates, relays]);
  const selectedRelay = activeRelays.find((relay) => relay.id === relayId);
  const selectedIndex = Math.max(0, activeRelays.findIndex((relay) => relay.id === relayId));
  const selectedDocument = documents.find((item) => item.id === documentId);
  const identifier = identifierForDocument(selectedDocument);
  const suffixReady = !identifier || documentSuffix.length === identifier.length;
  useEffect(() => { if (!activeRelays.some((relay) => relay.id === relayId)) setRelayId(activeRelays[0]?.id ?? ''); }, [activeRelays, relayId]);
  useVk('finder');

  const locate = () => {
    if (!navigator.geolocation) {
      setError('La géolocalisation n’est pas disponible. Indiquez la zone manuellement.');
      return;
    }
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords: point }) => {
        setCoordinates({ latitude: point.latitude, longitude: point.longitude });
        setLocationText('Position actuelle');
      },
      () => setError('Position inaccessible. Autorisez la localisation ou indiquez la zone manuellement.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submit = async () => {
    if (!selectedRelay || !documentId || !firstName.trim() || !lastName.trim() || !birthDate || !suffixReady) return;
    setBusy(true);
    setError('');
    try {
      const selectedZone = zones.find((zone) => zone.id === zoneId);
      if (isDemo) {
        const code = `DEP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
        const demoDeposit = {
          id: demoId('report'),
          relayId: selectedRelay.id,
          relay: selectedRelay.name,
          reward,
          code,
          doc: selectedDocument?.code ?? '',
          status: 'pending' as const,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        };
        saveDemoData({ ...readDemoData(), deposit: demoDeposit });
        setDeposit(demoDeposit);
      } else {
        const result = await apiPost<DepositResponse>('/api/deposits', {
          relay_id: selectedRelay.id,
          document_type_id: documentId,
          zone_found_id: zoneId || null,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          birth_date: birthDate,
          nin_last4: identifier?.charset === 'digits' ? documentSuffix : null,
          document_suffix: identifier ? documentSuffix : null,
          attributes: {
            expiration_date: expiryDate || null,
            found_location: locationText || selectedZone?.name || null,
            coordinates,
          },
          reward_choice: reward,
        });
        setDeposit({
          id: result.id,
          relayId: selectedRelay.id,
          relay: selectedRelay.name,
          reward: result.reward_choice,
          code: result.deposit_code,
          doc: selectedDocument?.code ?? '',
          status: 'pending',
        });
      }
      setStep(4);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Le dépôt n’a pas pu être enregistré.');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!deposit) return;
    try {
      await navigator.clipboard.writeText(deposit.code);
      setCopied(true);
    } catch {
      setError('Copie indisponible : sélectionnez le code et copiez-le manuellement.');
    }
  };

  if (step === 4 && deposit) return (
    <Screen title="Déclaration confirmée" footer={<><Btn icon={Copy} v="outline" onClick={() => void copyCode()}>{copied ? 'Code copié' : 'Copier le code'}</Btn><Btn onClick={() => go('pieces')}>Voir mes suivis</Btn></>}>
      <Card className="space-y-3 text-center"><PackageCheck size={38} className="mx-auto text-baobab" /><h2 className="text-xl font-extrabold">Code de dépôt</h2><p className="select-text break-all text-3xl font-black tracking-[0.12em]">{deposit.code}</p><p className="text-sm text-slate2">Présentez ce code et la pièce au responsable du Point Relais sélectionné.</p></Card>
      <Card className="space-y-1"><h3 className="mb-2 font-extrabold">Récapitulatif de la déclaration</h3><p className="text-sm"><strong>Document :</strong> {selectedDocument?.label_fr ?? deposit.doc}</p><p className="text-sm"><strong>Nom :</strong> {firstName} {lastName}</p><p className="text-sm"><strong>Point Relais :</strong> {selectedRelay?.name ?? deposit.relay}</p><p className="text-sm"><strong>Adresse :</strong> {selectedRelay?.addr ?? 'Adresse non disponible'}</p><p className="text-sm"><strong>Lieu de découverte :</strong> {locationText || zones.find((zone) => zone.id === zoneId)?.name || 'Non précisé'}</p>{expiryDate && <p className="text-sm"><strong>Expiration :</strong> {expiryDate}</p>}<p className="text-sm"><strong>Gratification :</strong> {reward === 'prime' ? 'Prime' : 'Points Teranga'}</p></Card>
      {isDemo && <p className="text-center text-xs font-semibold text-slate2">Simulation locale uniquement : ce code ne correspond à aucun dépôt sur le serveur.</p>}
    </Screen>
  );

  return (
    <Screen title="Déclarer une pièce trouvée" step={step} onBack={() => step === 1 ? go('home') : setStep(step - 1)}
      footer={step < 3
        ? <Btn disabled={step === 1 ? !documentId || !firstName.trim() || !lastName.trim() || !birthDate || !suffixReady : !selectedRelay} onClick={() => setStep(step + 1)}>Continuer</Btn>
        : <Btn icon={PackageCheck} loading={busy} disabled={!selectedRelay} onClick={() => void submit()}>Confirmer la déclaration</Btn>}>
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
      {step === 1 && <>
        <p className="text-sm text-slate2">Indiquez ce qui est lisible sur la pièce. Les 4 derniers caractères du numéro et la date d’expiration aident à retrouver le bon propriétaire.</p>
        <div><Label htmlFor="found-document">Type de document</Label><select id="found-document" className="fld" value={documentId} onChange={(event) => { setDocumentId(event.target.value); setDocumentSuffix(''); }}><option value="">Sélectionner</option>{documents.map((item) => <option key={item.id} value={item.id}>{item.label_fr}</option>)}</select></div>
        <div><Label htmlFor="found-first">Prénom indiqué sur la pièce</Label><input id="found-first" className="fld" autoComplete="off" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
        <div><Label htmlFor="found-last">Nom indiqué sur la pièce</Label><input id="found-last" className="fld" autoComplete="off" value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="found-birth">Date de naissance</Label><input id="found-birth" type="date" className="fld" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} /></div><div><Label htmlFor="found-expiry">Expiration, si lisible</Label><input id="found-expiry" type="date" className="fld" value={expiryDate} onChange={(event) => setExpiryDate(event.target.value)} /></div></div>
        {identifier
          ? <div><Label htmlFor="found-suffix">{identifier.label}</Label><input id="found-suffix" className="fld" inputMode={identifier.charset === 'digits' ? 'numeric' : 'text'} maxLength={identifier.length} placeholder={identifier.placeholder} value={documentSuffix} onChange={(event) => setDocumentSuffix(sanitizeDocumentSuffix(event.target.value, identifier))} /><p className="mt-1 text-xs text-slate2">Saisissez uniquement les 4 derniers caractères. Le numéro complet n’est pas demandé.</p></div>
          : <p className="text-sm text-slate2">Le nom, la date de naissance et la zone suffisent pour ce type de pièce.</p>}
      </>}
      {step === 2 && <>
        <div><Label htmlFor="found-location">Lieu de découverte</Label><input id="found-location" className="fld" placeholder="Adresse ou repère" value={locationText} onChange={(event) => setLocationText(event.target.value)} /></div>
        <Btn v="outline" icon={LocateFixed} onClick={locate}>Utiliser ma position actuelle</Btn>
        <div><Label htmlFor="found-zone">Zone de découverte</Label><select id="found-zone" className="fld" value={zoneId} onChange={(event) => setZoneId(event.target.value)}><option value="">Zone inconnue</option>{zones.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.level})</option>)}</select>{!zoneId && <p className="mt-1 text-xs text-slate2">Sans zone, le propriétaire aura plus de mal à retrouver cette pièce.</p>}</div>
        <h2 className="font-extrabold">Les 5 Points Relais les plus proches</h2>
        {activeRelays.length ? <>
          <RelayMap list={activeRelays} sel={selectedIndex} onSel={(index) => setRelayId(activeRelays[index]?.id ?? '')} />
          <div className="grid gap-2">{activeRelays.map((relay: Relay) => {
            const distance = coordinates ? distanceKm(coordinates, relay) : null;
            return <Choice key={relay.id} on={relay.id === relayId} onClick={() => setRelayId(relay.id ?? '')} icon={Store} title={relay.name} sub={<span className="inline-flex items-center gap-1"><MapPin size={13} />{relay.addr}</span>} right={distance == null ? 'Distance indisponible' : distance < 1 ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(1)} km`} />;
          })}</div>
          {!coordinates && <p className="text-xs text-slate2">Autorisez la position pour trier les relais par distance. Certains relais peuvent ne pas exposer leurs coordonnées.</p>}
        </> : <Card className="text-sm text-slate2">Aucun Point Relais actif n’est disponible. Réessayez plus tard.</Card>}
      </>}
      {step === 3 && <>
        <h2 className="font-extrabold">Choix de gratification</h2>
        <Choice on={reward === 'prime'} onClick={() => setReward('prime')} icon={Banknote} title="Prime" sub="Recevoir une gratification financière selon les règles GISNA." />
        <Choice on={reward === 'don'} onClick={() => setReward('don')} icon={Gift} title="Points Teranga" sub="Convertir la part du trouveur en points de fidélité GISNA." />
        <Card className="space-y-1"><h3 className="mb-2 font-extrabold">Vérifiez votre déclaration</h3><p className="text-sm">{selectedDocument?.label_fr} · {firstName} {lastName}</p><p className="text-sm text-slate2">Naissance : {birthDate}{expiryDate ? ` · Expiration : ${expiryDate}` : ''}</p><p className="text-sm text-slate2">{locationText || zones.find((zone) => zone.id === zoneId)?.name || 'Lieu non précisé'}</p><p className="text-sm text-slate2">{selectedRelay?.name} — {selectedRelay?.addr}</p></Card>
      </>}
    </Screen>
  );
}

export default Finder;
