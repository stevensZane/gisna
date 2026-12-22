import { useEffect, useState } from 'react';
import { findShopRelay } from '@/lib/relay';
import { apiGet } from '@/lib/api';
import { readDemoData, readHandoverHistory, type DemoHandover } from '@/lib/demo';
import { useA } from '@/context/AppContext';

export type RelayReport = {
  id: string;
  deposit_code: string;
  status: string;
  document_type_id: string;
  secured_at?: string | null;
};

export type RelayEnvelope = {
  id: string;
  number: string;
  status: string;
  found_report_id?: string | null;
};

export type RelayInventory = { reports: RelayReport[]; envelopes: RelayEnvelope[] };

export type RelayActivity = {
  id: string;
  label: string;
  reference: string;
  at: string;
  status: string;
  local?: boolean;
};

const emptyInventory: RelayInventory = { reports: [], envelopes: [] };

export function useRelayInventory() {
  const { relays, userId, isDemo } = useA();
  const relay = findShopRelay(relays, userId);
  const [inventory, setInventory] = useState<RelayInventory>(emptyInventory);
  const [handovers, setHandovers] = useState<DemoHandover[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!relay?.id) {
      setInventory(emptyInventory);
      setHandovers([]);
      return;
    }
    setHandovers(readHandoverHistory(relay.id));
    if (isDemo) {
      const deposit = readDemoData().deposit;
      const reports: RelayReport[] = deposit?.relayId === relay.id ? [{
        id: deposit.id ?? 'demo-report',
        deposit_code: deposit.code,
        status: deposit.status === 'secured' ? 'securise' : 'en_attente_depot',
        document_type_id: deposit.doc,
        secured_at: deposit.status === 'secured' ? deposit.receivedAt : null,
      }] : [];
      setInventory({
        reports,
        envelopes: deposit?.relayId === relay.id && deposit.status === 'secured'
          ? [{ id: 'demo-envelope', found_report_id: deposit.id, number: deposit.envelopeNumber ?? 'ENV-DEMO', status: 'en_stock' }]
          : [],
      });
      setError('');
      return;
    }

    let active = true;
    setError('');
    apiGet<RelayInventory>('/api/relay/me/inventory')
      .then((result) => { if (active) setInventory(result); })
      .catch((loadError: Error) => { if (active) setError(loadError.message); });
    return () => { active = false; };
  }, [isDemo, relay?.id]);

  const received: RelayActivity[] = inventory.reports
    .filter((report) => report.secured_at && ['securise', 'reserve'].includes(report.status))
    .map((report) => ({
      id: `received-${report.id}`,
      label: 'Réception d’une pièce',
      reference: `Dépôt ••••${report.deposit_code.slice(-4)}`,
      at: report.secured_at!,
      status: report.status === 'reserve' ? 'Réservée' : 'En stock',
    }));
  const returned: RelayActivity[] = handovers.map((handover) => ({
    id: `handover-${handover.id}`,
    label: 'Restitution d’une pièce',
    reference: `Remise ${handover.id.slice(-8)}`,
    at: handover.handedAt,
    status: 'Effectuée',
    local: true,
  }));
  const activities = [...received, ...returned].sort((a, b) => b.at.localeCompare(a.at));

  return {
    relay,
    inventory,
    activities,
    recentActivities: activities.slice(0, 5),
    pendingReports: inventory.reports.filter((report) => report.status === 'en_attente_depot'),
    stockEnvelopes: inventory.envelopes.filter((envelope) => ['en_stock', 'reservee'].includes(envelope.status)),
    returnedCount: inventory.envelopes.filter((envelope) => envelope.status === 'remise').length,
    isDemo,
    error,
  };
}

export function formatActivityDate(value: string): string {
  return new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

export function maskDepositCode(value: string): string {
  return `••••${value.slice(-4)}`;
}

export function documentCaption(value: string): string {
  const known: Record<string, string> = {
    CNI: 'CNI',
    PASSEPORT: 'Passeport',
    PERMIS: 'Permis de conduire',
    CARTE_ETRANGER: 'Carte d’étranger',
    AUTRE: 'Autre document',
  };
  if (known[value]) return known[value];
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value)) return 'Document déclaré';
  return value || 'Document déclaré';
}

export function depositStatusCaption(status: string): string {
  const labels: Record<string, string> = {
    en_attente_depot: 'À réceptionner',
    pending: 'À réceptionner',
    securise: 'Sécurisée au relais',
    secured: 'Sécurisée au relais',
    reserve: 'Réservée pour un retrait',
    reservee: 'Réservée pour un retrait',
    remise: 'Restituée',
    retiree: 'Restituée',
    returned: 'Restituée',
  };
  return labels[status] ?? 'En cours';
}
