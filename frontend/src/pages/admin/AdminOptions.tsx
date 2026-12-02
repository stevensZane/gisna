import { LogOut } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Preferences } from '@/components/layout/Preferences';
import { Screen } from '@/components/ui/Screen';

export function AdminOptions() {
  const { logout, displayName } = useA();
  useVk('a_options');

  return (
    <Screen title="Options">
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Compte administrateur</h2>
        <Card className="py-3"><p className="font-semibold">{displayName}</p><p className="text-xs text-slate2 mt-1">Compte de démonstration sur cet appareil</p></Card>
      </section>
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Préférences</h2>
        <Preferences />
      </section>
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Compte</h2>
        <Card className="py-1.5"><button onClick={logout} className="w-full h-11 flex items-center gap-3 px-1 text-sm font-medium text-coral"><LogOut size={18} /><span>Se déconnecter</span></button></Card>
      </section>
    </Screen>
  );
}

export default AdminOptions;
