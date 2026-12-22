import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, ChevronRight, Copy, ImagePlus, Lock, Search, Smartphone, Waves } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiGet, apiPost, uploadPrivateFile } from '@/lib/api';
import { DEMO_DOCUMENTS, DEMO_RELAYS, DEMO_ZONES, demoId, readDemoData, saveDemoData } from '@/lib/demo';
import { identifierForDocument, sanitizeDocumentSuffix, type DocumentCatalogItem } from '@/lib/documentIdentifier';
import { Btn, Card, Choice, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import type { Payment } from '@/types';

type CatalogItem = DocumentCatalogItem & { name?: string; level?: string };
type SearchResponse = { search_id: string; result: 'none' | 'one' | 'several'; message?: string; match_level?: 'none' | 'possible' | 'strong'; match: { found_report_id: string; relay_id: string; document_type_id: string; status: string; requires_nin?: boolean; requires_suffix?: boolean } | null };
type ClaimResponse = { id: string; status: string };
type PaymentResponse = { id: string; claim_id: string; amount_xof: number; provider: string; reference: string; status: string };
const PAYMENT_PHONE = import.meta.env.VITE_GISNA_PAYMENT_PHONE as string | undefined;

export function Owner() {
  const { go, relays, addPayment, setRecovery, isDemo } = useA();
  const [documents, setDocuments] = useState<CatalogItem[]>([]);
  const [zones, setZones] = useState<CatalogItem[]>([]);
  const [documentId, setDocumentId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [lostDate, setLostDate] = useState('');
  const [documentSuffix, setDocumentSuffix] = useState('');
  const [provider, setProvider] = useState<'wave' | 'orange_money' | null>(null);
  const [reference, setReference] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [claimId, setClaimId] = useState('');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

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

  useEffect(() => {
    if (!proof) return;
    const url = URL.createObjectURL(proof);
    setProofPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [proof]);

  useVk(`owner${step}`);

  const runSearch = async () => {
    setBusy(true);
    setError('');
    try {
      let result: SearchResponse;
      if (isDemo) {
        const fixtureMatches = documentId === 'demo-cni'
          && firstName.trim().toLocaleLowerCase('fr') === 'cheikh'
          && lastName.trim().toLocaleLowerCase('fr') === 'diop'
          && birthDate === '1996-05-14'
          && expiryDate === '2031-05-14'
          && documentSuffix === '4821';
        result = {
          search_id: demoId('search'),
          result: fixtureMatches ? 'one' : 'none',
          match_level: fixtureMatches ? 'strong' : 'none',
          message: fixtureMatches
            ? 'Nous avons identifié une pièce correspondant aux informations renseignées.'
            : 'Aucune pièce correspondante pour le moment. Vérifiez les informations saisies et réessayez.',
          match: fixtureMatches ? {
            found_report_id: 'demo-seed-report',
            relay_id: DEMO_RELAYS[0].id ?? '',
            document_type_id: 'demo-cni',
            status: 'securise',
            requires_nin: false,
            requires_suffix: false,
          } : null,
        };
      } else {
        result = await apiPost<SearchResponse>('/api/claims/search', {
          document_type_id: documentId,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          birth_date: birthDate,
          expiration_date: expiryDate,
          document_suffix: documentSuffix,
          nin_last4: identifierForDocument(documents.find((item) => item.id === documentId))?.charset === 'digits' ? documentSuffix : null,
          zone_id: zoneId || null,
          lost_on: lostDate || null,
          attributes: { expiration_date: expiryDate },
        });
      }
      setSearchResult(result);
      setStep(2);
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
      if (isDemo) {
        setClaimId(demoId('claim'));
      } else {
        const claim = await apiPost<ClaimResponse>('/api/claims', {
          lost_search_id: searchResult.search_id,
          found_report_id: searchResult.match.found_report_id,
        });
        setClaimId(claim.id);
      }
      setStep(3);
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'La demande n’a pas pu être ouverte.');
    } finally {
      setBusy(false);
    }
  };

  const submitPayment = async () => {
    if (!claimId || !provider || !proof) return;
    setBusy(true);
    setError('');
    try {
      let payment: Payment;
      if (isDemo) {
        const id = demoId('payment');
        payment = {
          id,
          claimId,
          name: `${firstName} ${lastName}`.trim(),
          amount: 2500,
          method: provider === 'orange_money' ? 'Orange Money' : 'Wave',
          ref: reference.trim(),
          when: new Date().toLocaleString('fr-FR'),
          status: 'pending',
        };
        saveDemoData({
          ...readDemoData(),
          recovery: { code: claimId, claimId, relayId: searchResult?.match?.relay_id, env: '', status: 'awaiting' },
          payments: [payment, ...readDemoData().payments],
        });
      } else {
        const paymentProofKey = await uploadPrivateFile(proof, 'claim_proof');
        await apiPost(`/api/claims/${claimId}/proofs`, { type: 'preuve_paiement', file_key: paymentProofKey });
        const response = await apiPost<PaymentResponse>('/api/payments/submit', {
          claim_id: claimId,
          amount_xof: 2500,
          provider,
          reference: reference.trim(),
          idempotency_key: idempotencyKey,
        });
        payment = {
          id: response.id,
          claimId: response.claim_id,
          name: `${firstName} ${lastName}`.trim(),
          amount: response.amount_xof,
          method: response.provider === 'orange_money' ? 'Orange Money' : 'Wave',
          ref: response.reference,
          when: new Date().toLocaleString('fr-FR'),
          status: 'pending',
        };
      }
      addPayment(payment);
      setRecovery({ code: claimId, claimId, relayId: searchResult?.match?.relay_id, env: '', status: 'awaiting' });
      go('payWait');
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'La demande de paiement n’a pas pu être soumise.');
    } finally {
      setBusy(false);
    }
  };

  const copyPaymentPhone = async () => {
    if (!PAYMENT_PHONE) return;
    try {
      await navigator.clipboard.writeText(PAYMENT_PHONE);
      setCopied(true);
    } catch {
      setError('Copie indisponible : sélectionnez le numéro et copiez-le manuellement.');
    }
  };

  const canAttachProof = (file: File) =>
    ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) && file.size <= 5 * 1024 * 1024;
  const relayName = relays.find((relay) => relay.id === searchResult?.match?.relay_id)?.name ?? 'Point Relais GISNA';
  const selectedDoc = documents.find((item) => item.id === documentId);
  const identifier = identifierForDocument(selectedDoc);
  const suffixReady = !identifier || documentSuffix.length === identifier.length;
  const reliableMatch = searchResult?.result === 'one' && searchResult.match_level !== 'possible';

  return (
    <Screen title="Rechercher une pièce perdue" step={step} onBack={() => step === 1 ? go('home') : setStep(step - 1)}
      footer={step === 1
        ? <Btn icon={Search} loading={busy} disabled={!documentId || !firstName.trim() || !lastName.trim() || !birthDate || !expiryDate || !suffixReady} onClick={() => void runSearch()}>Rechercher</Btn>
        : step === 2 && reliableMatch
          ? <Btn icon={Lock} loading={busy} onClick={() => void verifyNin()}>Continuer</Btn>
          : step === 2 ? <Btn v="outline" onClick={() => setStep(1)}>Modifier les critères</Btn>
            : <Btn icon={ChevronRight} loading={busy} disabled={!provider || reference.trim().length < 3 || !proof} onClick={() => void submitPayment()}>Soumettre la demande</Btn>}>
      {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
      {step === 1 && <>
        <Card className="text-sm text-slate2">La recherche compare le type de document, le nom, la date de naissance, la date d’expiration et les 4 derniers caractères du numéro. La zone et la date de perte restent facultatives.</Card>
        {isDemo && <Card className="text-sm text-slate2"><strong>Cas test :</strong> Cheikh Diop · CNI · né le 14/05/1996 · expire le 14/05/2031 · NIN 4821.</Card>}
        <div><Label htmlFor="owner-document">Type de document</Label><select id="owner-document" className="fld" value={documentId} onChange={(event) => { setDocumentId(event.target.value); setDocumentSuffix(''); }}><option value="">Sélectionner</option>{documents.map((item) => <option key={item.id} value={item.id}>{item.label_fr}</option>)}</select></div>
        <div><Label htmlFor="owner-first">Prénom</Label><input id="owner-first" className="fld" autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} /></div>
        <div><Label htmlFor="owner-last">Nom</Label><input id="owner-last" className="fld" autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="owner-birth">Date de naissance</Label><input id="owner-birth" type="date" className="fld" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} /></div><div><Label htmlFor="owner-expiry">Date d’expiration</Label><input id="owner-expiry" type="date" className="fld" value={expiryDate} onChange={(event) => setExpiryDate(event.target.value)} /></div></div>
        {identifier && <div><Label htmlFor="owner-suffix">{identifier.label}</Label><input id="owner-suffix" className="fld" inputMode={identifier.charset === 'digits' ? 'numeric' : 'text'} maxLength={identifier.length} placeholder={identifier.placeholder} value={documentSuffix} onChange={(event) => setDocumentSuffix(sanitizeDocumentSuffix(event.target.value, identifier))} /></div>}
        <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="owner-lost">Date de perte, facultative</Label><input id="owner-lost" type="date" className="fld" value={lostDate} onChange={(event) => setLostDate(event.target.value)} /></div><div><Label htmlFor="owner-zone">Zone de perte</Label><select id="owner-zone" className="fld" value={zoneId} onChange={(event) => setZoneId(event.target.value)}><option value="">Toutes les zones</option>{zones.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.level})</option>)}</select></div></div>
      </>}
      {step === 2 && reliableMatch && <>
        <Card className="space-y-2 text-center"><CheckCircle2 size={34} className="mx-auto text-baobab" /><h2 className="font-extrabold">Correspondance fiable</h2><p className="text-sm text-slate2">{searchResult?.message ?? 'Nous avons identifié une pièce correspondant aux informations renseignées.'}</p><p className="text-sm text-slate2">La pièce est sécurisée à {relayName}. Les informations du trouveur ne sont pas communiquées.</p></Card>
      </>}
      {step === 2 && searchResult?.result === 'none' && <Card className="space-y-3 text-center"><Search size={30} className="mx-auto text-slate2" /><h2 className="font-extrabold">Aucune correspondance fiable</h2><p className="text-sm text-slate2">{searchResult?.message ?? 'Aucune pièce correspondante pour le moment. Vérifiez les informations saisies et réessayez.'}</p><Btn v="outline" onClick={() => go('pieces')}>Consulter mes demandes</Btn></Card>}
      {step === 2 && (searchResult?.result === 'several' || searchResult?.match_level === 'possible') && <Card className="space-y-2 text-center"><h2 className="font-extrabold">Correspondance possible</h2><p className="text-sm text-slate2">{searchResult?.message ?? 'Nous avons trouvé une correspondance possible. Certaines informations nécessitent une vérification supplémentaire.'}</p></Card>}
      {step === 3 && <>
        <Card className="space-y-2"><div className="flex items-center gap-2 font-bold"><Banknote size={20} />Frais de récupération : 2 500 FCFA</div><p className="text-sm text-slate2">Après le paiement, joignez une capture d’écran et envoyez la demande au support. L’équipe GISNA vérifie le transfert avant l’émission du Pass.</p></Card>
        <Card className="space-y-2"><h2 className="font-extrabold">Où envoyer les 2 500 FCFA</h2>{PAYMENT_PHONE
          ? <><p className="text-sm text-slate2">Transférez le montant vers le numéro GISNA, puis indiquez la référence affichée par Wave ou Orange Money.</p><p className="select-text text-lg font-extrabold tracking-wide">{PAYMENT_PHONE}</p><Btn v="outline" icon={Copy} onClick={() => void copyPaymentPhone()}>{copied ? 'Numéro copié' : 'Copier le numéro'}</Btn></>
          : <p className="text-sm text-slate2">Le numéro de réception GISNA n’est pas encore affiché. Demandez-le à GISNA avant d’envoyer de l’argent.</p>}</Card>
        <div className="grid grid-cols-2 gap-2"><Choice on={provider === 'wave'} onClick={() => setProvider('wave')} icon={Waves} title="Wave" /><Choice on={provider === 'orange_money'} onClick={() => setProvider('orange_money')} icon={Smartphone} title="Orange Money" /></div>
        <div><Label htmlFor="owner-payment-reference">Référence de transaction</Label><input id="owner-payment-reference" className="fld" autoComplete="off" value={reference} onChange={(event) => setReference(event.target.value.slice(0, 120))} /></div>
        <div><Label htmlFor="owner-payment-proof">Capture du paiement (image ou PDF, 5 Mo max.)</Label><label htmlFor="owner-payment-proof" className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold"><ImagePlus size={18} />Joindre une capture</label><input id="owner-payment-proof" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          if (file && !canAttachProof(file)) {
            setProof(null);
            setError('Choisissez une image JPEG, PNG, WebP ou un PDF de 5 Mo maximum.');
            return;
          }
          setError('');
          setProof(file);
        }} />{proof && <p className="mt-2 text-sm text-slate2">{proof.name}</p>}{proofPreview && proof?.type.startsWith('image/') && <img src={proofPreview} alt="Aperçu de la capture jointe" className="max-h-48 rounded-xl object-contain" />}</div>
      </>}
      {isDemo && step === 3 && <p className="text-xs font-semibold text-slate2">La recherche et la demande de démo restent dans ce navigateur. Aucun transfert, fichier ou paiement n’est envoyé.</p>}
      {selectedDoc && step === 2 && searchResult?.result === 'one' && <p className="text-center text-xs text-slate2">Type de document : {selectedDoc.label_fr}</p>}
    </Screen>
  );
}

export default Owner;
