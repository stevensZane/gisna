import { Clock3, LogOut, XCircle } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { findShopRelay } from '@/lib/relay';
import { Btn, Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopPending() {
  const { phone, userId, relays, logout } = useA();
  useVk('shopPending');
  const application = findShopRelay(relays, userId);
  const rejected = application?.st === 'rejected';

  return (
    <Screen title="Demande de Point Relais" footer={<>
      <Btn v="outline" icon={LogOut} onClick={logout}>Se déconnecter / changer de profil</Btn>
    </>}>
      <div className="pt-4 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-teranga/10 text-teranga">
          {rejected ? <XCircle size={27} strokeWidth={1.8} /> : <Clock3 size={27} strokeWidth={1.8} />}
        </span>
        <h1 className="mt-4 text-xl font-semibold">{rejected ? 'Point Relais suspendu' : 'Vérification en cours'}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate2">
          {!application
            ? 'Aucune demande de Point Relais n’est associée à ce compte. Revenez à l’accueil pour soumettre une demande.'
            : rejected
            ? 'Ce Point Relais est suspendu. Contactez l’équipe GISNA pour connaître la suite à donner.'
            : 'Votre compte est associé à un Point Relais en attente de validation administrative.'}
        </p>
      </div>
      {application && (
        <Card className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div><p className="font-semibold">{application.name}</p><p className="mt-1 text-sm text-slate2">{application.addr}</p><p className="mt-1 text-xs text-slate2">Compte : +221 {phone}</p><p className="text-xs text-slate2">ID responsable : {application.managerUserId}</p></div>
            <Chip tone={rejected ? 'red' : 'gold'}>{rejected ? 'Refusée' : 'En attente'}</Chip>
          </div>
        </Card>
      )}
    </Screen>
  );
}

export default ShopPending;
