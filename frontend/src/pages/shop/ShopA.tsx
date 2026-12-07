import { useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiPost } from '@/lib/api';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

type SecureEnvelopeResponse = { envelope_number: string; envelope_status: string; found_report_status: string };

export function ShopA() {
  const { go } = useA();
  useVk('shopA');
  const [depositCode, setDepositCode] = useState('');
  const [envelopeNumber, setEnvelopeNumber] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const secure = async () => {
    setBusy(true);
    setError('');
    try {
      await apiPost<SecureEnvelopeResponse>('/api/deposits/secure-envelope', {
        deposit_code: depositCode.trim(),
        envelope_number: envelopeNumber.trim(),
      });
      setDone(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La sécurisation a échoué.');
    } finally {
      setBusy(false);
    }
  };

  if (done) return <Screen title="Enveloppe enregistrée" footer={<Btn onClick={() => go('shopHome')}>Retour à l’accueil</Btn>}><Card className="space-y-2 text-center"><PackageCheck size={38} className="mx-auto text-baobab" /><h1 className="font-extrabold">Sécurisation confirmée par le serveur</h1><p className="text-sm text-slate2">Le dépôt et le numéro d’enveloppe ont été enregistrés dans GISNA.</p></Card></Screen>;

  return <Screen title="Sécuriser une enveloppe" onBack={() => go('shopScan')} footer={<Btn icon={PackageCheck} loading={busy} disabled={depositCode.trim().length < 3 || envelopeNumber.trim().length < 2} onClick={() => void secure()}>Confirmer la mise en enveloppe</Btn>}>
    <p className="text-sm text-slate2">Cette action vérifie le code auprès du backend. Le compte doit avoir le rôle Responsable de Point Relais.</p>
    <Card className="space-y-3"><div><Label htmlFor="shop-deposit-code">Code de dépôt</Label><input id="shop-deposit-code" className="fld" autoComplete="off" value={depositCode} onChange={(event) => setDepositCode(event.target.value.trim().slice(0, 64))} /></div><div><Label htmlFor="shop-envelope-number">Numéro d’enveloppe</Label><input id="shop-envelope-number" className="fld" autoComplete="off" value={envelopeNumber} onChange={(event) => setEnvelopeNumber(event.target.value.trim().slice(0, 64))} /></div></Card>
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopA;