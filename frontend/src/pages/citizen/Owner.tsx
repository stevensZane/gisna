import { useEffect, useState } from 'react';
import { Banknote, ChevronRight, Lock, Search, ShieldCheck, Smartphone, Waves } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiGet, apiPost } from '@/lib/api';
import { Btn, Card, Choice, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

type CatalogItem = { id: string; code?: string; label_fr?: string; name?: string; level?: string };
type SearchResponse = { search_id: string; result: 'none' | 'one' | 'several'; match: { found_report_id: string; relay_id: string; document_type_id: string; status: string } | null };
type ClaimResponse = { id: string; status: string };
type PaymentResponse = { id: string; claim_id: string; amount_xof: number; provider: string; reference: string; status: string };

export function Owner() {
  const { go, relays, addPayment, setRecovery } = useA();
  const [documents, setDocuments] = useState<CatalogItem[]>([]);
  const [zones, setZones] = useState<CatalogItem[]>([]);
  const [documentId, setDocumentId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [lostDate, setLostDate] = useState('');
  const [ninLast4, setNinLast4] = useState('');
  const [provider, setProvider] = useState<'wave' | 'orange_money' | null>(null);
  const [reference, setReference] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [claimId, setClaimId] = useState('');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
  useVk(`owner${step}`);

  const runSearch = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await apiPost<SearchResponse>('/api/claims/search', {
        document_type_id: documentId,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        birth_date: birthDate,
        zone_id: zoneId || null,
        lost_on: lostDate || null,
      });
      setSearchResult(result);
      if (result.result === 'one' && result.match) setStep(2);
      else if (result.result === 'several') setError('Plusieurs pièces correspondent. Précisez la zone de recherche.');
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'La recherche a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const verifyNin = async () => {
    if (!searchResult?.match) return;
    setBusy(true);
    setError('');
    try {
      const claim = await apiPost<ClaimResponse>('/api/claims', {
        lost_search_id: searchResult.search_id,
        found_report_id: searchResult.match.found_report_id,
      });
      setClaimId(claim.id);
      await apiPost<ClaimResponse>(`/api/claims/${claim.id}/verify-nin`, { nin_last4: ninLast4 });
      setStep(3);
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'La vérification du NIN a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const submitPayment = async () => {
    if (!claimId || !provider) return;
    setBusy(true);
    setError('');
    try {
      const payment = await apiPost<PaymentResponse>('/api/payments/submit', {
        claim_id: claimId,
        amount_xof: 2500,
        provider,
        reference: reference.trim(),
        idempotency_key: crypto.randomUUID(),
      });
      addPayment({
        id: payment.id,
        claimId: payment.claim_id,
        name: `${firstName} ${lastName}`.trim(),
        amount: payment.amount_xof,
        method: payment.provider === 'orange_money' ? 'Orange Money' : 'Wave',
        ref: payment.reference,
        when: new Date().toLocaleString('fr-FR'),
        status: 'pending',
      });
      setRecovery({ code: claimId, claimId, relayId: searchResult?.match?.relay_id, env: '', status: 'awaiting' });
      go('payWait');
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'La soumission du paiement a échoué.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Recherche privée" step={step} onBack={() => step === 1 ? go('home') : setStep(step - 1)}
      footer={step === 1 ? <Btn icon={Search} loading={busy} disabled={!documentId || !firstName.trim() || !lastName.trim() || !birthDate} onClick={() => void runSearch()}>Rechercher</Btn>
        : step === 2 ? <Btn icon={Lock} loading={busy} disabled={ninLast4.length !== 4 || !searchResult?.match} onClick={() => void verifyNin()}>Vérifier les 4 chiffres</Btn>
          : <Btn icon={ChevronRight} loading={busy} disabled={!provider || reference.trim().length < 3} onClick={() => void submitPayment()}>Soumettre la référence</Btn>}>
      {step === 1 ? <>
        <Card className="text-sm text-slate2">La recherche compare les critères avec les pièces sécurisées enregistrées sur GISNA.</Card>
        <div><Label htmlFor="owner-first">Prénom</Label><input id="owner-first" className="fld" autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
        <div><Label htmlFor="owner-last">Nom</Label><input id="owner-last" className="fld" autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="owner-birth">Date de naissance</Label><input id="owner-birth" type="date" className="fld" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} /></div><div><Label htmlFor="owner-lost">Date de perte (facultatif)</Label><input id="owner-lost" type="date" className="fld" value={lostDate} onChange={(event) => setLostDate(event.target.value)} /></div></div>
        <div><Label htmlFor="owner-document">Type de pièce</Label><select id="owner-document" className="fld" value={documentId} onChange={(event) => setDocumentId(event.target.value)}><option value="">Sélectionner</option>{documents.map((item) => <option key={item.id} value={item.id}>{item.label_fr}</option>)}</select></div>
        <div><Label htmlFor="owner-zone">Zone de perte</Label><select id="owner-zone" className="fld" value={zoneId} onChange={(event) => setZoneId(event.target.value)}><option value="">Toutes les zones</option>{zones.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.level})</option>)}</select></div>
        {searchResult && searchResult.result === 'none' && <Card className="text-sm text-slate2">Aucune correspondance pour ces critères dans les dossiers actuellement sécurisés.</Card>}
      </> : step === 2 ? <>
        <Card className="space-y-2 text-center"><ShieldCheck size={34} className="mx-auto text-baobab" /><h2 className="font-extrabold">Une correspondance a été trouvée</h2><p className="text-sm text-slate2">La pièce est sécurisée au point relais {relays.find((relay) => relay.id === searchResult?.match?.relay_id)?.name ?? ''}. Le NIN doit être vérifié avant toute demande de paiement.</p></Card>
        <div><Label htmlFor="owner-nin">4 derniers chiffres du NIN</Label><input id="owner-nin" className="fld text-center text-2xl tracking-[0.3em]" inputMode="numeric" maxLength={4} value={ninLast4} onChange={(event) => setNinLast4(event.target.value.replace(/\D/g, '').slice(0, 4))} /></div>
      </> : <>
        <Card className="space-y-2"><div className="flex items-center gap-2 font-bold"><Banknote size={20} />Montant demandé par le backend: 2 500 FCFA</div><p className="text-sm text-slate2">Soumettre une référence ne confirme pas le transfert. Un rôle Finance doit vérifier le paiement avant l’émission d’un Pass.</p></Card>
        <div className="grid grid-cols-2 gap-2"><Choice on={provider === 'wave'} onClick={() => setProvider('wave')} icon={Waves} title="Wave" /><Choice on={provider === 'orange_money'} onClick={() => setProvider('orange_money')} icon={Smartphone} title="Orange Money" /></div>
        <div><Label htmlFor="owner-payment-reference">Référence de transaction</Label><input id="owner-payment-reference" className="fld" autoComplete="off" value={reference} onChange={(event) => setReference(event.target.value.slice(0, 120))} /></div>
      </>}
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
    </Screen>
  );
}

export default Owner;