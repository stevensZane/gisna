import { Clock3, LogOut, Pencil, ShieldCheck, XCircle } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { findShopRelay } from '@/lib/relay';
import { Btn, Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopPending() {
  const { phone, relays, logout, go, reviewShop } = useA();
  useVk('shopPending');
  const application = findShopRelay(relays, phone);
  const applicationIndex = application ? relays.indexOf(application) : -1;
  const rejected = application?.st === 'rejected';

  return (
    <Screen title="Demande de Point Relais" footer={<>
      {application && <Btn icon={Pencil} onClick={() => go('shopApply')}>Modifier ma demande</Btn>}
      <Btn v="outline" icon={LogOut} onClick={logout}>Se déconnecter / changer de profil</Btn>
    </>}>
      <div className="pt-4 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-teranga/10 text-teranga">
          {rejected ? <XCircle size={27} strokeWidth={1.8} /> : <Clock3 size={27} strokeWidth={1.8} />}
        </span>
        <h1 className="mt-4 text-xl font-semibold">{rejected ? 'Demande à compléter' : 'Vérification en cours'}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate2">
          {!application
            ? 'Aucune demande de Point Relais n’est associée à ce compte. Déconnectez-vous puis reprenez la création du compte responsable.'
            : rejected
            ? 'La demande n’a pas été approuvée. Modifiez les informations à corriger, puis renvoyez-la pour examen.'
            : 'Votre compte responsable est créé. L’accès aux opérations sera activé après vérification de votre selfie et de la photo de votre boutique.'}
        </p>
      </div>
      {application && (
        <Card className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div><p className="font-semibold">{application.name}</p><p className="mt-1 text-sm text-slate2">{application.addr}</p><p className="mt-1 text-sm text-slate2">{application.mgr} · +221 {phone}</p></div>
            <Chip tone={rejected ? 'red' : 'gold'}>{rejected ? 'Refusée' : 'En attente'}</Chip>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {application.selfie && <img src={application.selfie} alt="Selfie soumis avec la demande" className="h-32 w-full rounded-lg object-cover" />}
            {application.shopPhoto && <img src={application.shopPhoto} alt="Photo de la boutique soumise à vérification" className="h-32 w-full rounded-lg object-cover" />}
          </div>
        </Card>
      )}
      <Card className="flex items-start gap-3 bg-baobab/5">
        <ShieldCheck size={19} className="mt-0.5 shrink-0 text-baobab" />
        <p className="text-sm leading-relaxed text-slate2">La validation confirme que la boutique existe et que la personne inscrite en est bien la responsable. Cette vérification est simulée et gérée localement dans cette version.</p>
      </Card>
      {application && application.st !== 'ok' && (
        <Card className="space-y-3 border-dashed border-teranga/60 bg-teranga/5">
          <div><p className="font-semibold">Tester le profil sans administrateur</p><p className="mt-1 text-sm leading-relaxed text-slate2">Cette action simule l’approbation sur cet appareil pour te laisser essayer les opérations. Elle ne vérifie pas réellement la boutique et n’envoie aucune donnée à un serveur.</p></div>
          <Btn v="outline" icon={ShieldCheck} onClick={() => { reviewShop(applicationIndex, true); go('shopHome'); }}>Simuler l’approbation et ouvrir le profil</Btn>
        </Card>
      )}
    </Screen>
  );
}

export default ShopPending;
