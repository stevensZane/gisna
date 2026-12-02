import { LogOut, MapPin, Pencil, UserRound } from 'lucide-react';
import { RELAYS } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Card, Chip } from '@/components/ui/kit';
import { Preferences } from '@/components/layout/Preferences';
import { Screen } from '@/components/ui/Screen';

export function ShopOptions() {
  const { logout, displayName, phone, relays, go } = useA();
  useVk('shopOptions');
  const relay = relays.find((item) => item.ownerPhone
    ? item.ownerPhone.replace(/\D/g, '') === phone.replace(/\D/g, '')
    : item.mgr === displayName) || RELAYS[1];

  return (
    <Screen title="Paramètres">
      <div className="flex items-center gap-3 py-1">
        <span className="h-12 w-12 shrink-0 rounded-full bg-baobab/10 text-baobab grid place-items-center"><UserRound size={22} strokeWidth={1.8} /></span>
        <div className="min-w-0"><p className="font-semibold truncate">{displayName}</p><p className="text-sm text-slate2">+221 {phone}</p></div>
      </div>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Point Relais</h2>
        <Card className="space-y-3">
          <div className="flex items-start gap-3">
            <span className="h-10 w-10 shrink-0 rounded-xl bg-baobab/10 text-baobab grid place-items-center"><MapPin size={19} strokeWidth={1.8} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{relay.name}</p><Chip tone={relay.st === 'ok' ? 'green' : relay.st === 'rejected' ? 'red' : 'gold'}>{relay.st === 'ok' ? 'Actif' : relay.st === 'rejected' ? 'À compléter' : 'En attente'}</Chip></div>
              <p className="text-sm text-slate2 mt-0.5">{relay.addr}</p>
              {relay.hours && <p className="text-sm text-slate2 mt-1">{relay.hours}</p>}
            </div>
          </div>
          {relay.ownerPhone && <button onClick={() => go('shopApply')} className="w-full h-10 border-t border-line pt-2 flex items-center gap-2 text-sm font-semibold text-baobab"><Pencil size={16} />Modifier la demande</button>}
        </Card>
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Préférences</h2>
        <Preferences />
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Compte</h2>
        <Card className="py-1.5">
          <button onClick={logout} className="w-full h-11 flex items-center gap-3 px-1 text-sm font-medium text-coral"><LogOut size={18} strokeWidth={1.8} /><span>Se déconnecter</span></button>
        </Card>
      </section>
    </Screen>
  );
}

export default ShopOptions;
