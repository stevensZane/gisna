import { useEffect, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { Camera, CameraOff, PackageCheck, ShieldCheck } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { apiPost } from '@/lib/api';
import { demoId, readDemoData, recordHandover, saveDemoData } from '@/lib/demo';
import { Btn, Card, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

const claimIdFromPass = (value: string): string | null => {
  if (value.startsWith('GISNA-DEMO:')) return value.split(':')[1] || null;
  const passPayload = /^GISNA:PASS:([^:]+):([^:]+)$/.exec(value);
  if (passPayload) return passPayload[1];
  try {
    const payloadPart = value.split('.')[1];
    if (!payloadPart) return null;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as { sub?: unknown; typ?: unknown };
    return payload.typ === 'claim_pass' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
};

export function ShopB() {
  const { go, isDemo, setRecovery, relays, userId } = useA();
  useVk('shopB');
  const [claimId, setClaimId] = useState('');
  const [passCode, setPassCode] = useState('');
  const [faceChecked, setFaceChecked] = useState(false);
  const [error, setError] = useState('');
  const [scanMessage, setScanMessage] = useState('');
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerControlsRef = useRef<IScannerControls | null>(null);
  const scanRequestedRef = useRef(false);

  useEffect(() => () => {
    scanRequestedRef.current = false;
    scannerControlsRef.current?.stop();
  }, []);

  const stopScan = () => {
    scanRequestedRef.current = false;
    scannerControlsRef.current?.stop();
    scannerControlsRef.current = null;
    setScanning(false);
  };

  const startScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('La caméra nécessite un navigateur compatible et une connexion sécurisée HTTPS.');
      return;
    }
    if (!videoRef.current) return;

    setError('');
    setScanMessage('Autorisez l’accès à la caméra et présentez le QR du Pass.');
    setScanning(true);
    scanRequestedRef.current = true;
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const controls = await new BrowserQRCodeReader().decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } } },
        videoRef.current,
        (result, _decodeError, activeControls) => {
          if (!result) return;
          const pass = result.getText().trim();
          const scannedClaimId = claimIdFromPass(pass);
          activeControls.stop();
          scanRequestedRef.current = false;
          scannerControlsRef.current = null;
          setScanning(false);
          if (!scannedClaimId) {
            setError('Ce QR ne contient pas un Pass GISNA valide. Vous pouvez saisir les informations manuellement.');
            setScanMessage('');
            return;
          }
          setPassCode(pass);
          setClaimId(scannedClaimId);
          setError('');
          setScanMessage('Pass lu. Vérifiez l’identité sur la pièce originale avant de confirmer.');
        },
      );
      scannerControlsRef.current = controls;
      if (!scanRequestedRef.current) {
        controls.stop();
        scannerControlsRef.current = null;
      }
    } catch (scanError) {
      scanRequestedRef.current = false;
      setScanning(false);
      setScanMessage('');
      setError(scanError instanceof Error ? `Impossible de démarrer la caméra : ${scanError.message}` : 'Impossible de démarrer la caméra. Vérifiez ses autorisations.');
    }
  };

  const complete = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemo) {
        const demoRecovery = readDemoData().recovery;
        if (!demoRecovery || demoRecovery.status !== 'ready' || demoRecovery.claimId !== claimId.trim() || ![demoRecovery.passCode, demoRecovery.qrPayload].includes(passCode.trim())) {
          throw new Error('Ce Pass ne correspond pas au Pass de démonstration disponible.');
        }
        const data = readDemoData();
        const handoverId = demoId('handover');
        saveDemoData({
          ...data,
          recovery: { ...demoRecovery, status: 'done' },
          handovers: [{ id: handoverId, handedAt: new Date().toISOString() }, ...data.handovers],
        });
        setRecovery({ ...demoRecovery, status: 'done' });
        recordHandover(relays.find((item) => item.managerUserId === userId)?.id ?? 'demo-relay', handoverId);
      } else {
        const result = await apiPost<{ handover_id: string }>('/api/relays/handovers/complete', {
          claim_id: claimId.trim(),
          pass_code: passCode.trim(),
          face_check: faceChecked ? 'ok' : 'ko',
        });
        recordHandover(relays.find((item) => item.managerUserId === userId)?.id ?? 'relay', result.handover_id);
      }
      setDone(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La remise a été refusée.');
    } finally {
      setBusy(false);
    }
  };
  if (done) return <Screen title="Pièce restituée" footer={<Btn onClick={() => go('shopHome')}>Voir mes opérations</Btn>}><Card className="space-y-2 text-center"><PackageCheck size={38} className="mx-auto text-baobab" /><h1 className="font-extrabold">Remise confirmée</h1><p className="text-sm text-slate2">{isDemo ? 'Restitution simulée localement.' : 'La transaction a été clôturée dans GISNA.'}</p></Card></Screen>;
  const useDemoPass = () => {
    const pass = readDemoData().recovery;
    if (!isDemo || !pass?.passCode || !pass.claimId) return;
    setClaimId(pass.claimId);
    setPassCode(pass.qrPayload ?? pass.passCode);
    setError('');
    setScanMessage('Pass local chargé. Vérifiez l’identité avant de continuer.');
  };
  return <Screen title="Restituer une pièce" step={confirming ? 2 : 1} onBack={() => confirming ? setConfirming(false) : go('shopScan')} footer={!confirming
    ? <Btn icon={ShieldCheck} disabled={!claimId.trim() || !passCode.trim() || !faceChecked} onClick={() => setConfirming(true)}>Vérifier la restitution</Btn>
    : <><Card className="text-sm text-slate2">Confirmez uniquement après avoir comparé l’identité du demandeur avec la pièce originale.</Card><Btn icon={PackageCheck} loading={busy} onClick={() => void complete()}>Confirmer la restitution</Btn><Btn v="outline" onClick={() => setConfirming(false)}>Revenir aux informations</Btn></>}>
    <p className="text-sm text-slate2">Le serveur vérifie que le Pass signé correspond à une réclamation payée et à un relais autorisé. Vérifiez l’identité sur la pièce originale avant de confirmer.</p>
    <Card className="space-y-3">
      {isDemo && <Btn v="outline" onClick={useDemoPass}>Charger le Pass démo disponible</Btn>}
      {confirming && <Card className="space-y-2 bg-baobab/5"><h2 className="font-extrabold">Confirmation de restitution</h2><p className="break-all text-sm">Réclamation : {claimId}</p><p className="text-sm">Pass présenté : {passCode ? 'Oui' : 'Non'}</p><p className="text-sm">Vérification visuelle de l’identité : confirmée</p></Card>}
      <div className="flex flex-wrap gap-2">
        {!scanning ? <Btn v="outline" icon={Camera} onClick={() => void startScan()}>Scanner le QR du Pass</Btn> : <Btn v="outline" icon={CameraOff} onClick={stopScan}>Arrêter le scan</Btn>}
      </div>
      <video ref={videoRef} className={`${scanning ? 'block' : 'hidden'} aspect-video w-full rounded-lg bg-ink object-cover`} autoPlay muted playsInline aria-label="Aperçu de la caméra pour scanner le Pass" />
      {scanMessage && <p role="status" className="text-sm text-slate2">{scanMessage}</p>}
      <div><Label htmlFor="handover-claim-id">Identifiant de réclamation</Label><input id="handover-claim-id" className="fld" autoComplete="off" value={claimId} onChange={(event) => setClaimId(event.target.value)} /></div>
      <div><Label htmlFor="handover-pass">Contenu du QR Pass</Label><textarea id="handover-pass" className="fld min-h-28 resize-y" autoComplete="off" value={passCode} onChange={(event) => setPassCode(event.target.value)} /></div>
      <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-baobab" checked={faceChecked} onChange={(event) => setFaceChecked(event.target.checked)} /><span>Identité comparée à la pièce originale et concordante.</span></label>
    </Card>
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopB;