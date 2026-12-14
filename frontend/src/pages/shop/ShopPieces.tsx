import { PackageCheck, Clock3 } from 'lucide-react';
import { Card, Chip } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { formatActivityDate, maskDepositCode, useRelayInventory } from './useRelayInventory';

export function ShopPieces() {
  const { relay, inventory, stockEnvelopes, pendingReports, isDemo, error } = useRelayInventory();
  if (!relay) return <Screen title="Pièces"><Card className="text-sm text-slate2">Aucun Point Relais n’est associé à ce compte.</Card></Screen>;

  const reportsById = new Map(inventory.reports.map((report) => [report.id, report]));
  return <Screen title="Gestion des pièces">
    <section className="space-y-2.5">
      <div className="flex items-center justify-between"><div><h2 className="font-extrabold">Pièces actuellement en stock</h2><p className="text-xs text-slate2 mt-1">Réception physique confirmée, restitution en attente.</p></div><Chip>{stockEnvelopes.length}</Chip></div>
      {stockEnvelopes.length ? stockEnvelopes.map((envelope) => {
        const report = envelope.found_report_id ? reportsById.get(envelope.found_report_id) : undefined;
        return <Card key={envelope.id} className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-baobab/10 text-baobab"><PackageCheck size={20} /></span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><strong className="text-sm">Enveloppe {envelope.number}</strong><Chip tone={envelope.status === 'reservee' ? 'gold' : 'green'}>{envelope.status === 'reservee' ? 'Réservée' : 'En stock'}</Chip></div><p className="mt-1 text-xs text-slate2">Référence dépôt : {report ? maskDepositCode(report.deposit_code) : 'Non disponible'}</p></div></Card>;
      }) : <Card className="text-sm text-slate2">Aucune pièce réceptionnée n’est actuellement conservée au relais.</Card>}
    </section>

    <section className="space-y-2.5">
      <div className="flex items-center justify-between"><div><h2 className="font-extrabold">Déclarations à réceptionner</h2><p className="text-xs text-slate2 mt-1">Le dépôt physique n’a pas encore été confirmé.</p></div><Chip tone="gold">{pendingReports.length}</Chip></div>
      {pendingReports.length ? pendingReports.map((report) => <Card key={report.id} className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teranga/15 text-teranga"><Clock3 size={20} /></span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><strong className="text-sm">Document {report.document_type_id}</strong><Chip tone="gold">À réceptionner</Chip></div><p className="mt-1 text-xs text-slate2">Code de dépôt : {maskDepositCode(report.deposit_code)}</p>{report.secured_at && <p className="mt-1 text-xs text-slate2">Déclarée le {formatActivityDate(report.secured_at)}</p>}</div></Card>) : <Card className="text-sm text-slate2">Aucune déclaration en attente de réception.</Card>}
    </section>
    {isDemo && <p className="text-center text-xs text-slate2">Données de démonstration locales.</p>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
  </Screen>;
}

export default ShopPieces;
