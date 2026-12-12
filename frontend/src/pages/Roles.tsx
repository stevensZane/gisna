import { ArrowRight, UserRound } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Roles() {
  const { continueWelcome, authed } = useA();
  useVk('roles');
  return <Screen>
    <div className="pt-6 text-center"><img src="/gisna-logo.png" width="88" height="88" className="mx-auto mb-4 object-contain" alt="GISNA" /><h1 className="text-[26px] font-extrabold leading-tight">Bienvenue sur GISNA</h1><p className="mt-2 text-sm text-slate2">Connectez-vous pour accéder aux services disponibles pour votre compte.</p></div>
    <Btn icon={UserRound} onClick={continueWelcome}>{authed ? 'Continuer vers mon espace' : 'Continuer'}</Btn>
    <a className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-slate2" href="/admin/connexion">Accès administrateur <ArrowRight size={16} /></a>
  </Screen>;
}

export default Roles;