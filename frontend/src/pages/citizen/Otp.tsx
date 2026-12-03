import type { ClipboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, LoaderCircle, MessageCircle, Pencil, Store, Smartphone, User } from 'lucide-react';
import { cx, fmtPhone } from '@/lib/format';
import { findShopRelay } from '@/lib/relay';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Otp() {
  const { t, go, phone, displayName, role, scr, relays, authed, setPhone, setDisplayName, onAuth, logout, createShopApplication } = useA(); useVk('otp');
  const savedApplication = findShopRelay(relays, phone);
  const editingShopApplication = scr === 'shopApply';
  const [step, setStep] = useState<'phone' | 'code' | 'name' | 'shopProof'>(editingShopApplication ? 'shopProof' : 'phone');
  const [ch, setCh] = useState('WhatsApp');
  const [d, setD] = useState(['', '', '', '']);
  const [err, setErr] = useState(false);
  const [sec, setSec] = useState(60);
  const [shopName, setShopName] = useState(editingShopApplication ? savedApplication?.name || '' : '');
  const [shopAddress, setShopAddress] = useState(editingShopApplication ? savedApplication?.addr || '' : '');
  const [selfie, setSelfie] = useState(editingShopApplication ? savedApplication?.selfie || '' : '');
  const [shopPhoto, setShopPhoto] = useState(editingShopApplication ? savedApplication?.shopPhoto || '' : '');
  const [photoError, setPhotoError] = useState('');
  const [photoLoading, setPhotoLoading] = useState<'selfie' | 'shop' | null>(null);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  useEffect(() => {
    if (!editingShopApplication) return;
    setStep('shopProof');
    setShopName(savedApplication?.name || '');
    setShopAddress(savedApplication?.addr || '');
    setSelfie(savedApplication?.selfie || '');
    setShopPhoto(savedApplication?.shopPhoto || '');
  }, [editingShopApplication, savedApplication]);
  useEffect(() => { if (step !== 'code' || sec <= 0) return; const i = setTimeout(() => setSec((s) => s - 1), 1000); return () => clearTimeout(i); }, [step, sec]);
  const valid = phone.replace(/\s/g, '').length === 9;
  const send = (c: string) => { setCh(c); setStep('code'); setSec(60); setD(['', '', '', '']); setErr(false); setTimeout(() => refs[0].current?.focus(), 60); };
  const verify = (c: string) => { if (c === '1234') setStep('name'); else setErr(true); };
  const compressPhoto = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('La photo n’a pas pu être lue.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Le fichier sélectionné ne peut pas être utilisé comme image.'));
      image.onload = () => {
        const scale = Math.min(1, 720 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('La photo ne peut pas être préparée sur cet appareil.'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', 0.62);
        if (data.length > 400_000) return reject(new Error('Photo trop volumineuse après compression. Choisissez une image plus légère.'));
        resolve(data);
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
  const selectPhoto = async (file: File | undefined, target: 'selfie' | 'shop') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Choisissez un fichier image valide.');
      return;
    }
    setPhotoError('');
    setPhotoLoading(target);
    try {
      const image = await compressPhoto(file);
      if (target === 'selfie') setSelfie(image);
      else setShopPhoto(image);
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'La photo n’a pas pu être chargée.');
    } finally {
      setPhotoLoading(null);
    }
  };
  const submitShopApplication = () => {
    if (!shopName.trim() || !shopAddress.trim() || !selfie || !shopPhoto) return;
    createShopApplication({ name: shopName, address: shopAddress, selfie, shopPhoto });
  };
  const continueFromName = () => {
    if (role === 'shop' && savedApplication) {
      go('shopApply');
      return;
    }
    if (role === 'shop') {
      setStep('shopProof');
      return;
    }
    onAuth();
  };
  const setDigit = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, '').slice(-1); const n = [...d]; n[i] = v; setD(n); setErr(false);
    if (v && i < 3) refs[i + 1].current?.focus();
    if (n.every(Boolean)) verify(n.join(''));
  };
  const paste = (e: ClipboardEvent) => { const s = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4); if (s.length === 4) { e.preventDefault(); setD(s.split('')); verify(s); } };
  return (
    <Screen title={step === 'shopProof' ? editingShopApplication ? 'Modifier ma demande' : 'Vérification du Point Relais' : t('otpTitle')} onBack={() => (editingShopApplication ? (authed ? go('shopPending') : (go('otp'), setStep('name'))) : step === 'phone' ? logout() : setStep(step === 'shopProof' ? 'name' : step === 'name' ? 'code' : 'phone'))}
      footer={step === 'phone' ? (<>
        <Btn icon={MessageCircle} disabled={!valid} onClick={() => send('WhatsApp')}>{t('viaWa')}</Btn>
        <Btn v="outline" icon={Smartphone} disabled={!valid} onClick={() => send('SMS')}>{t('viaSms')}</Btn>
      </>) : step === 'name' ? (
        role === 'shop' && savedApplication ? <>
          <Btn icon={User} disabled={displayName.trim().length < 2} onClick={onAuth}>Accéder à mon compte</Btn>
          <Btn v="outline" icon={Pencil} disabled={displayName.trim().length < 2} onClick={() => go('shopApply')}>Modifier ma demande</Btn>
        </> : <Btn icon={User} disabled={displayName.trim().length < 2} onClick={continueFromName}>{role === 'shop' ? 'Continuer' : 'Créer mon compte'}</Btn>
      ) : step === 'shopProof' ? (
        <Btn icon={Store} disabled={!shopName.trim() || !shopAddress.trim() || !selfie || !shopPhoto || photoLoading !== null} onClick={submitShopApplication}>{editingShopApplication ? 'Enregistrer et renvoyer' : 'Envoyer ma demande'}</Btn>
      ) : undefined}>
      {step === 'phone' ? (
        <>
          <p className="text-slate2">{t('otpSub')}</p>
          <div><Label>{t('phoneLbl')}</Label>
            <div className="flex gap-2">
              <div className="h-14 px-4 rounded-xl bg-white border border-line flex items-center gap-2 font-bold"><span className="text-xs bg-baobab text-white rounded px-1.5 py-0.5">SN</span>+221</div>
              <input className="fld flex-1 tracking-wide" inputMode="tel" placeholder="77 000 00 00" value={phone} onChange={(e) => setPhone(fmtPhone(e.target.value))} />
            </div>
          </div>
        </>
      ) : step === 'code' ? (
        <>
          <div><h2 className="text-lg font-extrabold">{t('codeTitle')}</h2><p className="text-slate2 text-sm mt-1">{t('codeSent', ch, phone)} <button className="text-baobab font-bold underline" onClick={() => setStep('phone')}>{t('edit')}</button></p><p className="mt-2 text-sm font-bold text-baobab">{t('demoCode')}</p></div>
          <div className="flex justify-between gap-3" onPaste={paste}>
            {d.map((v, i) => (
              <input key={i} ref={refs[i]} value={v} inputMode="numeric" maxLength={1} aria-label={`Chiffre ${i + 1}`}
                onChange={(e) => setDigit(i, e.target.value)} onKeyDown={(e) => e.key === 'Backspace' && !d[i] && i > 0 && refs[i - 1].current?.focus()}
                className={cx('h-[72px] w-full min-w-0 text-center text-3xl font-extrabold rounded-2xl bg-white border-2 outline-none transition focus:ring-4 focus:ring-teranga/30', err ? 'border-coral' : v ? 'border-baobab' : 'border-line focus:border-teranga')} />
            ))}
          </div>
          {err && <p className="text-coral font-semibold text-sm flex items-center gap-1.5"><AlertTriangle size={16} />{t('wrong')}</p>}
          <button disabled={sec > 0} onClick={() => send(ch)} className="h-12 text-sm font-bold text-baobab disabled:text-slate2">{sec > 0 ? t('resend', sec) : t('resendNow')}</button>
        </>
      ) : step === 'name' ? (
        <>
          <div className="text-center py-2">
            <span className="mx-auto h-16 w-16 rounded-full bg-baobab/10 text-baobab grid place-items-center"><User size={30} /></span>
            <h2 className="text-xl font-extrabold mt-3">Comment vous appeler ?</h2>
            <p className="text-sm text-slate2 mt-1">Votre nom sera utilisé sur votre profil GISNA.</p>
          </div>
          <div><Label>Nom complet</Label><input className="fld" autoComplete="name" placeholder="Ex. Fatou Sarr" value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>
        </>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-slate2">{editingShopApplication ? 'Modifiez les informations ou remplacez les photos, puis renvoyez la demande pour vérification.' : 'Pour demander l’agrément, indiquez votre boutique et ajoutez un selfie ainsi qu’une photo de sa façade. Un administrateur vérifiera ces éléments avant l’activation du Point Relais.'}</p>
          <div><Label htmlFor="shop-name">Nom de la boutique</Label><input id="shop-name" className="fld" value={shopName} onChange={(event) => setShopName(event.target.value)} autoComplete="organization" /></div>
          <div><Label htmlFor="shop-address">Adresse de la boutique</Label><input id="shop-address" className="fld" value={shopAddress} onChange={(event) => setShopAddress(event.target.value)} autoComplete="street-address" /></div>
          <div className="space-y-2">
            <Label htmlFor="shop-manager-selfie">Selfie du responsable</Label>
            <input id="shop-manager-selfie" className="sr-only" type="file" accept="image/*" capture="user" onChange={(event) => { void selectPhoto(event.target.files?.[0], 'selfie'); event.currentTarget.value = ''; }} />
            <label htmlFor="shop-manager-selfie" aria-disabled={photoLoading !== null} className={cx('flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium text-baobab', photoLoading !== null && 'pointer-events-none opacity-60')}>{photoLoading === 'selfie' ? <LoaderCircle size={18} className="animate-spin" /> : <Camera size={18} strokeWidth={1.8} />}{photoLoading === 'selfie' ? 'Préparation du selfie…' : selfie ? 'Remplacer le selfie' : 'Ajouter un selfie'}</label>
            {selfie && <img src={selfie} alt="Aperçu du selfie du responsable" className="h-40 w-full rounded-xl border border-line object-cover" />}
          </div>
          <div className="space-y-2">
            <Label htmlFor="shop-front-photo">Photo de la boutique</Label>
            <input id="shop-front-photo" className="sr-only" type="file" accept="image/*" capture="environment" onChange={(event) => { void selectPhoto(event.target.files?.[0], 'shop'); event.currentTarget.value = ''; }} />
            <label htmlFor="shop-front-photo" aria-disabled={photoLoading !== null} className={cx('flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium text-baobab', photoLoading !== null && 'pointer-events-none opacity-60')}>{photoLoading === 'shop' ? <LoaderCircle size={18} className="animate-spin" /> : <Camera size={18} strokeWidth={1.8} />}{photoLoading === 'shop' ? 'Préparation de la photo…' : shopPhoto ? 'Remplacer la photo' : 'Ajouter une photo de la façade'}</label>
            {shopPhoto && <img src={shopPhoto} alt="Aperçu de la façade de la boutique" className="h-40 w-full rounded-xl border border-line object-cover" />}
          </div>
          {photoError && <p role="alert" className="text-sm font-medium text-coral">{photoError}</p>}
          <p className="text-xs leading-relaxed text-slate2">Utilisez des images de test : elles sont conservées sans chiffrement dans le navigateur et ne sont pas envoyées à un serveur.</p>
        </>
      )}
    </Screen>
  );
}

export default Otp;
