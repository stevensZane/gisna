import { useState } from 'react';
import { PackageCheck, Search } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiPost } from '@/lib/api';
import { readDemoData } from '@/lib/demo';
import { depositStatusCaption, documentCaption } from './useRelayInventory';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

type DepositResponse = {
  id: string;
  deposit_code: string;
  first_name_norm: string;
  last_name_norm: string;
  document_type_id: string;
  status: string;
  relay_id: string;
};
type ReceiveResponse = { envelope_number: string; envelope_status: string; found_report_status: string };

export function ShopA() {
  const { go, isDemo, deposit, setDeposit } = useA();
  useVk('shopA');
  const [depositCode, setDepositCode] = useState('');
  const [envelopeNumber, setEnvelopeNumber] = useState('');
  const [matchedDeposit, setMatchedDeposit] = useState<DepositResponse | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const lookup = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemo) {
        const demoDeposit = readDemoData().deposit;
        if (!demoDeposit || demoDeposit.code.toLowerCase() !== depositCode.trim().toLowerCase()) {
          throw new Error('Code inconnu dans la démonstration. Créez d’abord un dépôt dans l’espace citoyen.');
        }
        setMatchedDeposit({
          id: demoDeposit.id ?? 'demo-report',
          deposit_code: demoDeposit.code,
          first_name_norm: demoDeposit.firstName ?? '',
          last_name_norm: demoDeposit.lastName ?? '',
          document_type_id: demoDeposit.doc,
          status: demoDeposit.status === 'secured' ? 'securise' : 'en_attente_depot',
          relay_id: demoDeposit.relayId ?? '',
        });
      } else {
        const result = await apiPost<DepositResponse>('/api/relay/deposits/lookup', { deposit_code: depositCode.trim() });
        setMatchedDeposit(result);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Aucun dépôt ne correspond à ce code.');
    } finally {
      setBusy(false);
    }
  };

  const secure = async () => {
    if (!matchedDeposit) return;
    setBusy(true);
    setError('');
    try {
      if (isDemo) {
        if (!deposit) throw new Error('Dépôt de démonstration introuvable.');
        setDeposit((current) => current ? { ...current, status: 'secured', envelopeNumber: envelopeNumber.trim(), receivedAt: new Date().toISOString() } : current);
      } else {
        await apiPost<ReceiveResponse>(`/api/relay/deposits/${matchedDeposit.id}/receive`, {
          envelope_number: envelopeNumber.trim(),
        });
      }
      setDone(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La réception n’a pas pu être enregistrée.');
    } finally {
      setBusy(false);
    }
  };

  if (done) return <Screen title="Pièce réceptionnée" footer={<Btn onClick={() => go('shopHome')}>Voir le stock du relais</Btn>}>
    <Card className="space-y-2 text-center"><PackageCheck size={38} className="mx-auto text-baobab" /><h1 className="font-extrabold">Pièce enregistrée et conservée</h1><p className="text-sm text-slate2">Enveloppe {envelopeNumber.trim()} · Code {matchedDeposit?.deposit_code}</p><p className="text-xs text-slate2">{isDemo ? 'Opération simulée sur cet appareil.' : 'Réception enregistrée par le backend.'}</p></Card>
  </Screen>;

  return <Screen title="Enregistrer une pièce reçue" step={matchedDeposit ? 2 : 1} onBack={() => matchedDeposit ? setMatchedDeposit(null) : go('shopScan')}
    footer={matchedDeposit
      ? <Btn icon={PackageCheck} loading={busy} disabled={envelopeNumber.trim().length < 2} onClick={() => void secure()}>Confirmer la réception</Btn>
      : <Btn icon={Search} loading={busy} disabled={depositCode.trim().length < 3} onClick={() => void lookup()}>Rechercher le dépôt</Btn>}>
    <p className="text-sm text-slate2">Saisissez le code communiqué par le trouveur. Vérifiez la déclaration avant de placer la pièce dans une enveloppe.</p>
    {!matchedDeposit && <Card><Label htmlFor="shop-deposit-code">Code de dépôt</Label><input id="shop-deposit-code" className="fld" autoComplete="off" value={depositCode} onChange={(event) => setDepositCode(event.target.value.trim().slice(0, 64))} /></Card>}
    {matchedDeposit && <Card className="space-y-3">
      <div><p className="text-xs font-semibold uppercase text-slate2">Déclaration retrouvée</p><p className="mt-1 break-all font-extrabold">{matchedDeposit.deposit_code}</p></div>
      <p className="text-sm"><strong>Nom enregistré :</strong> {matchedDeposit.first_name_norm} {matchedDeposit.last_name_norm}</p>
      <p className="text-sm"><strong>Type de document :</strong> {documentCaption(matchedDeposit.document_type_id)}</p>
      <p className="text-sm"><strong>État :</strong> {depositStatusCaption(matchedDeposit.status)}</p>
      <p className="text-xs text-slate2">Comparez ces informations avec la pièce physique. Placez la pièce nue dans l’enveloppe GISNA.</p>
      <div><Label htmlFor="shop-envelope-number">Numéro d’enveloppe</Label><input id="shop-envelope-number" className="fld" autoComplete="off" value={envelopeNumber} onChange={(event) => setEnvelopeNumber(event.target.value.trim().slice(0, 64))} /></div>
    </Card>}
    {isDemo && <p className="text-center text-xs font-semibold text-slate2">Simulation locale uniquement : aucune réception n’est enregistrée dans le backend.</p>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopA;
