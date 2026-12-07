import { useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiPost } from '@/lib/api';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopB() {
  const { go } = useA();
  useVk('shopB');
  const [claimId, setClaimId] = useState('');
  const [passCode, setPassCode] = useState('');
  const [faceChecked, setFaceChecked] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const complete = async () => {
    setBusy(true);
    setError('');
    try {
      await apiPost('/api/relays/handovers/complete', {
        claim_id: claimId.trim(),
        pass_code: passCode.trim(),
        face_check: faceChecked ? 'ok' : 'ko',
      });
      setDone(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La remise a été refusée.');
    } finally {
      setBusy(false);
    }
  };
  if (done) return <Screen title="Remise enregistrée" footer={<Btn onClick={() => go('shopHome')}>Retour à l’accueil</Btn>}><Card className="space-y-2 text-center"><PackageCheck size={38} className="mx-auto text-baobab" /><h1 className="font-extrabold">Remise confirmée par le backend</h1><p className="text-sm text-slate2">La transaction a été clôturée dans GISNA.</p></Card></Screen>;
  return <Screen title="Remettre une pièce" onBack={() => go('shopScan')} footer={<Btn icon={PackageCheck} loading={busy} disabled={!claimId.trim() || !passCode.trim() || !faceChecked} onClick={() => void complete()}>Confirmer la remise</Btn>}>
    <p className="text-sm text-slate2">Le serveur vérifie que le Pass signé correspond à une réclamation payée et à un relais autorisé. Vérifiez l’identité sur la pièce originale avant de confirmer.</p>
    <Card className="space-y-3"><div><Label htmlFor="handover-claim-id">Identifiant de réclamation</Label><input id="handover-claim-id" className="fld" autoComplete="off" value={claimId} onChange={(event) => setClaimId(event.target.value)} /></div><div><Label htmlFor="handover-pass">Contenu du QR Pass</Label><textarea id="handover-pass" className="fld min-h-28 resize-y" autoComplete="off" value={passCode} onChange={(event) => setPassCode(event.target.value)} /></div><label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-baobab" checked={faceChecked} onChange={(event) => setFaceChecked(event.target.checked)} /><span>Identité comparée à la pièce originale et concordante.</span></label></Card>
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopB;