import { ArrowRight, BriefcaseBusiness, UserRound } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Roles() {
  const { continueWelcome, authed, roleCodes, selectWorkspace, isDemo } = useA();
  useVk('roles');
  const mixed = authed && roleCodes.includes('citizen') && (roleCodes.includes('relay_manager') || roleCodes.includes('relay_staff'));
  if (mixed) return <Screen title="Choisissez votre espace">
    <div className="pt-3 text-center"><h1 className="text-xl font-extrabold">Comment souhaitez-vous utiliser GISNA aujourd’hui ?</h1><p className="mt-2 text-sm text-slate2">{isDemo ? 'Mode démonstration local : aucune donnée ne sera envoyée au backend.' : 'Votre compte possède les deux espaces.'}</p></div>
    <button type="button" onClick={() => selectWorkspace('cit')} className="w-full text-left"><Card className="flex items-start gap-3 border-2 border-line hover:border-baobab"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-baobab/10 text-baobab"><UserRound size={22} /></span><span><strong className="block">Espace citoyen</strong><span className="mt-1 block text-sm text-slate2">Déclarer ou rechercher une pièce, suivre vos demandes et consulter vos Points Teranga.</span></span></Card></button>
    <button type="button" onClick={() => selectWorkspace('shop')} className="w-full text-left"><Card className="flex items-start gap-3 border-2 border-line hover:border-baobab"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teranga/15 text-teranga"><BriefcaseBusiness size={22} /></span><span><strong className="block">Espace Point Relais</strong><span className="mt-1 block text-sm text-slate2">Enregistrer une pièce reçue, gérer le stock et restituer une pièce.</span></span></Card></button>
  </Screen>;
  return <Screen>
    <div className="pt-6 text-center"><img src="/gisna-logo.png" width="88" height="88" className="mx-auto mb-4 object-contain" alt="GISNA" /><h1 className="text-[26px] font-extrabold leading-tight">Bienvenue sur GISNA</h1><p className="mt-2 text-sm text-slate2">Connectez-vous pour accéder aux services disponibles pour votre compte.</p></div>
    <Btn icon={UserRound} onClick={continueWelcome}>{authed ? 'Continuer vers mon espace' : 'Continuer'}</Btn>
    <a className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-slate2" href="/admin/connexion">Accès administrateur <ArrowRight size={16} /></a>
  </Screen>;
}

export default Roles;