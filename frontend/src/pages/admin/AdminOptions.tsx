import { LogOut } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card, Chip } from '@/components/ui/kit';
import { Preferences } from '@/components/layout/Preferences';
import { Screen } from '@/components/ui/Screen';

const ROLE_LABELS: Record<string, string> = {
  admin_support: 'Support',
  admin_finance: 'Finance',
  admin_viewer: 'Consultation',
  citizen: 'Citoyen',
};

export function AdminOptions() {
  const { logout, displayName, roleCodes } = useA();
  useVk('a_options');
  const roles = roleCodes.filter((code) => code.startsWith('admin_') || code === 'citizen');

  return (
    <Screen title="Options">
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Compte administrateur</h2>
        <Card className="space-y-3 py-4">
          <div>
            <p className="font-semibold">{displayName || 'Administrateur'}</p>
            <p className="mt-1 text-sm text-slate2">Session administrateur GISNA</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {roles.map((code) => <Chip key={code} tone={code.startsWith('admin_') ? 'green' : 'gray'}>{ROLE_LABELS[code] ?? code}</Chip>)}
          </div>
        </Card>
      </section>
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Préférences</h2>
        <Preferences />
      </section>
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Compte</h2>
        <Card className="py-1.5"><button onClick={logout} className="flex h-11 w-full items-center gap-3 px-1 text-sm font-medium text-coral"><LogOut size={18} /><span>Se déconnecter</span></button></Card>
      </section>
    </Screen>
  );
}

export default AdminOptions;
