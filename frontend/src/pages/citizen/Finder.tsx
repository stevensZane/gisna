import { useEffect, useState } from 'react';
import { Banknote, Gift, MapPin, PackageCheck, Store } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiGet, apiPost } from '@/lib/api';
import { Btn, Card, Choice, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { RelayMap } from '@/components/map/RelayMap';

type CatalogItem = { id: string; code?: string; label_fr?: string; name?: string; level?: string };
type DepositResponse = { deposit_code: string; status: string; reward_choice: string };

export function Finder() {
  const { go, relays, setDeposit, deposit } = useA();
  const [documents, setDocuments] = useState<CatalogItem[]>([]);
  const [zones, setZones] = useState<CatalogItem[]>([]);
  const [relayId, setRelayId] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [ninLast4, setNinLast4] = useState('');
  const [reward, setReward] = useState<'prime' | 'don'>('prime');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeRelays = relays.filter((relay) => relay.st === 'ok' && relay.id);
  const selectedRelay = activeRelays.find((relay) => relay.id === relayId);
  const selectedIndex = Math.max(0, activeRelays.findIndex((relay) => relay.id === relayId));

  useEffect(() => {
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
  }, []);
  useEffect(() => { if (!relayId && activeRelays[0]?.id) setRelayId(activeRelays[0].id); }, [activeRelays, relayId]);
  useVk('finder');

  const submit = async () => {
    if (!selectedRelay || !documentId || !firstName.trim() || !lastName.trim() || !birthDate || ninLast4.length !== 4) return;
    setBusy(true);
    setError('');
    try {
      const result = await apiPost<DepositResponse>('/api/deposits', {
        relay_id: selectedRelay.id,
        document_type_id: documentId,
        zone_found_id: zoneId || null,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        birth_date: birthDate,
        nin_last4: ninLast4,
        attributes: {},
        reward_choice: reward,
      });
      setDeposit({
        relay: selectedRelay.name,
        reward: result.reward_choice,
        code: result.deposit_code,
        doc: documents.find((item) => item.id === documentId)?.code ?? '',
        status: 'pending',
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Le dépôt n’a pas pu être enregistré.');
    } finally {
      setBusy(false);
    }
  };

  if (deposit && (deposit.status === 'pending' || deposit.status === 'secured')) return (
    <Screen title="Dépôt enregistré" footer={<Btn onClick={() => go('pieces')}>Voir le suivi</Btn>}>
      <Card className="space-y-3 text-center"><PackageCheck size={38} className="mx-auto text-baobab" /><h1 className="text-xl font-extrabold">Code de dépôt</h1><p className="text-3xl font-black tracking-[0.16em]">{deposit.code}</p><p className="text-sm text-slate2">Présentez ce code et la pièce au responsable de {deposit.relay}. Le dépôt reste en attente jusqu’à sa prise en charge.</p></Card>
    </Screen>
  );

  return (
    <Screen title="Déclarer une pièce trouvée" onBack={() => go('home')} footer={<Btn icon={PackageCheck} loading={busy} disabled={!selectedRelay || !documentId || !firstName.trim() || !lastName.trim() || !birthDate || ninLast4.length !== 4} onClick={() => void submit()}>Enregistrer le dépôt</Btn>}>
      <p className="text-sm text-slate2">Les informations servent à sécuriser la recherche du propriétaire. Ne transmettez que les quatre derniers chiffres du NIN.</p>
      <div><Label htmlFor="found-first">Prénom indiqué sur la pièce</Label><input id="found-first" className="fld" autoComplete="off" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
      <div><Label htmlFor="found-last">Nom indiqué sur la pièce</Label><input id="found-last" className="fld" autoComplete="off" value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="found-birth">Date de naissance</Label><input id="found-birth" type="date" className="fld" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} /></div><div><Label htmlFor="found-nin">4 derniers chiffres du NIN</Label><input id="found-nin" className="fld" inputMode="numeric" maxLength={4} value={ninLast4} onChange={(event) => setNinLast4(event.target.value.replace(/\D/g, '').slice(0, 4))} /></div></div>
      <div><Label htmlFor="found-document">Type de pièce</Label><select id="found-document" className="fld" value={documentId} onChange={(event) => setDocumentId(event.target.value)}><option value="">Sélectionner</option>{documents.map((item) => <option key={item.id} value={item.id}>{item.label_fr}</option>)}</select></div>
      <div><Label htmlFor="found-zone">Zone de découverte</Label><select id="found-zone" className="fld" value={zoneId} onChange={(event) => setZoneId(event.target.value)}><option value="">Sélectionner</option>{zones.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.level})</option>)}</select></div>
      <h2 className="font-extrabold">Point Relais actif</h2>
      {activeRelays.length ? <><RelayMap list={activeRelays} sel={selectedIndex} onSel={(index) => setRelayId(activeRelays[index]?.id ?? '')} /><div className="grid gap-2">{activeRelays.map((relay) => <Choice key={relay.id} on={relay.id === relayId} onClick={() => setRelayId(relay.id ?? '')} icon={Store} title={relay.name} sub={<span className="inline-flex items-center gap-1"><MapPin size={13} />{relay.addr}</span>} />)}</div></> : <Card className="text-sm text-slate2">Aucun Point Relais actif n’est retourné par le serveur.</Card>}
      <h2 className="font-extrabold">Choix de gratification</h2>
      <Choice on={reward === 'prime'} onClick={() => setReward('prime')} icon={Banknote} title="Prime" sub="Selon les règles de rémunération GISNA" />
      <Choice on={reward === 'don'} onClick={() => setReward('don')} icon={Gift} title="Don citoyen" sub="La part du trouveur est convertie en points selon les règles GISNA" />
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
    </Screen>
  );
}

export default Finder;