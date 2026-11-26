import { Check, ChevronRight, ShieldCheck, Store, User } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function Roles() {
  const { t, chooseRole } = useA(); useVk('roles');
  const R = [
    ['cit', User, 'Citoyen', 'Cherche sa pièce ou dépose une pièce trouvée.', ['Recherche privée et double verrou', 'Preuve de paiement et Pass', 'Carte des Points Relais']],
    ['shop', Store, 'Boutiquier', 'Tient un Point Relais de quartier.', ['Reçoit et enregistre les enveloppes', 'Contrôle le visage au retrait', 'Gagne 500 FCFA par retrait']],
    ['admin', ShieldCheck, 'Administrateur', 'Pilote le service pour toute l\'équipe.', ['Valide paiements et justificatifs', 'Suit les Points Relais sur la carte', 'Prépare les versements de la semaine']],
  ] as const;
  return (
    <Screen>
      <div className="pt-2 text-center"><img src="/gisna-logo.png" width="88" height="88" className="mx-auto mb-3 object-contain" alt="GISNA" /><h1 className="text-[26px] font-extrabold tracking-tight leading-tight">Bienvenue sur GISNA</h1><p className="text-slate2 mt-1">Choisissez votre profil pour commencer.</p></div>
      {R.map(([m, I, n, d, l]) => (
        <button key={m} onClick={() => chooseRole(m)} className="w-full text-left rounded-2xl bg-white border border-line p-4 space-y-3 active:scale-[.98] transition">
          <div className="flex items-center gap-3"><span className="h-12 w-12 shrink-0 rounded-xl bg-baobab text-white grid place-items-center"><I size={24} /></span>
            <div className="flex-1"><p className="font-extrabold text-lg leading-tight">{n}</p><p className="text-sm text-slate2">{d}</p></div><ChevronRight className="text-slate2" /></div>
          <ul className="text-sm space-y-1.5">{l.map((x) => <li key={x} className="flex items-center gap-2"><Check size={16} className="text-baobab shrink-0" />{x}</li>)}</ul>
        </button>
      ))}
      <Card><h2 className="font-extrabold mb-2">{t('howT')}</h2><ol className="space-y-2 text-sm">{t('how').map((x: string, i: number) => <li key={x} className="flex gap-3"><span className="h-6 w-6 shrink-0 rounded-full bg-baobab text-white text-xs font-bold grid place-items-center">{i + 1}</span>{x}</li>)}</ol></Card>
    </Screen>
  );
}

export default Roles;
