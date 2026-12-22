import { useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Card, Chip, Wrap } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

type DocumentIdentifier = {
  key: string;
  name: string;
  label: string;
  placeholder: string;
  charset: 'digits' | 'alnum';
  length: number;
};

type DocumentType = {
  id: string;
  code: string;
  label_fr: string;
  label_wo: string | null;
  active: boolean;
  country_code: string;
  requires_nin: boolean;
  has_identifier: boolean;
  identifier: DocumentIdentifier | null;
};

type IdentifierDraft = {
  id: string;
  enabled: boolean;
  name: string;
  charset: 'digits' | 'alnum';
};

export function ADocuments() {
  const { roleCodes, isDemo } = useA();
  useVk('a_docs');
  const canEdit = roleCodes.includes('admin_support');
  const [items, setItems] = useState<DocumentType[]>([]);
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [hasIdentifier, setHasIdentifier] = useState(false);
  const [identifierName, setIdentifierName] = useState('');
  const [charset, setCharset] = useState<'digits' | 'alnum'>('digits');
  const [editing, setEditing] = useState<IdentifierDraft | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (isDemo) return;
    apiGet<DocumentType[]>('/api/admin/document-types')
      .then(setItems)
      .catch((loadError: Error) => setError(loadError.message));
  };

  useEffect(() => { load(); }, [isDemo]);

  const identifierReady = !hasIdentifier || identifierName.trim().length >= 2;

  const createType = async () => {
    setBusy(true);
    setError('');
    try {
      await apiPost('/api/admin/document-types', {
        code: code.trim(),
        label_fr: label.trim(),
        active: true,
        country_code: 'SN',
        has_identifier: hasIdentifier,
        identifier_label: hasIdentifier ? identifierName.trim() : null,
        identifier_charset: hasIdentifier ? charset : null,
      });
      setCode('');
      setLabel('');
      setHasIdentifier(false);
      setIdentifierName('');
      setCharset('digits');
      load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Le type n’a pas pu être créé.');
    } finally {
      setBusy(false);
    }
  };

  const setActive = async (item: DocumentType, active: boolean) => {
    setError('');
    try {
      if (active) await apiPatch(`/api/admin/document-types/${item.id}`, { active: true });
      else await apiDelete(`/api/admin/document-types/${item.id}`);
      load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La mise à jour a échoué.');
    }
  };

  const saveIdentifier = async () => {
    if (!editing || (editing.enabled && editing.name.trim().length < 2)) return;
    setBusy(true);
    setError('');
    try {
      await apiPatch(`/api/admin/document-types/${editing.id}`, {
        has_identifier: editing.enabled,
        identifier_label: editing.enabled ? editing.name.trim() : null,
        identifier_charset: editing.enabled ? editing.charset : null,
      });
      setEditing(null);
      load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'L’identifiant n’a pas pu être enregistré.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item: DocumentType) => {
    setEditing({
      id: item.id,
      enabled: item.has_identifier,
      name: item.identifier?.name ?? '',
      charset: item.identifier?.charset ?? 'alnum',
    });
  };

  return <Screen title="Types de documents"><Wrap>
    <p className="text-sm text-slate2">Ces types servent aux déclarations et aux recherches. Seul le support peut les créer ou les désactiver.</p>
    {isDemo && <Card className="text-sm text-slate2">Les types de démonstration sont déjà proposés dans les formulaires citoyens de cet appareil.</Card>}
    {canEdit && !isDemo && <Card className="grid gap-3 md:grid-cols-[140px_1fr_auto] md:items-end">
      <label className="block text-sm"><span className="mb-1.5 block font-semibold">Code</span><input className="fld" value={code} maxLength={32} placeholder="CNI" onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
      <label className="block text-sm"><span className="mb-1.5 block font-semibold">Nom affiché</span><input className="fld" value={label} maxLength={100} placeholder="Carte nationale d’identité" onChange={(event) => setLabel(event.target.value)} /></label>
      <Btn className="md:w-auto md:px-5" loading={busy} disabled={code.trim().length < 2 || label.trim().length < 2 || !identifierReady} onClick={() => void createType()}>Ajouter</Btn>
      <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" className="h-4 w-4 accent-baobab" checked={hasIdentifier} onChange={(event) => setHasIdentifier(event.target.checked)} />Cette pièce possède-t-elle un identifiant spécifique ?</label>
      {hasIdentifier && <>
        <label className="block text-sm md:col-span-2"><span className="mb-1.5 block font-semibold">Nom de l’identifiant</span><input className="fld" value={identifierName} maxLength={80} placeholder="NIN, numéro de passeport, numéro de permis…" onChange={(event) => setIdentifierName(event.target.value)} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Caractères</span><select className="fld" value={charset} onChange={(event) => setCharset(event.target.value as 'digits' | 'alnum')}><option value="digits">Chiffres uniquement</option><option value="alnum">Lettres et chiffres</option></select></label>
      </>}
    </Card>}
    {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
    {!isDemo && <div className="grid gap-3">
      {items.map((item) => <Card key={item.id} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">{item.label_fr}</p>
            <p className="mt-1 text-sm text-slate2">{item.code} · {item.country_code}{item.label_wo ? ` · ${item.label_wo}` : ''}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={item.has_identifier ? 'gold' : 'gray'}>{item.identifier?.name ?? 'Sans identifiant'}</Chip>
            <Chip tone={item.active ? 'green' : 'gray'}>{item.active ? 'Proposé' : 'Masqué'}</Chip>
            {canEdit && <button type="button" className="h-10 rounded-lg border border-line bg-white px-3 text-sm font-semibold" onClick={() => editing?.id === item.id ? setEditing(null) : startEdit(item)}>{editing?.id === item.id ? 'Fermer' : 'Identifiant'}</button>}
            {canEdit && <button type="button" className="h-10 rounded-lg border border-line bg-white px-3 text-sm font-semibold" onClick={() => void setActive(item, !item.active)}>{item.active ? 'Masquer' : 'Proposer'}</button>}
          </div>
        </div>
        {editing?.id === item.id && <div className="grid gap-3 border-t border-line pt-3 md:grid-cols-[1fr_220px_auto] md:items-end">
          <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" className="h-4 w-4 accent-baobab" checked={editing.enabled} onChange={(event) => setEditing({ ...editing, enabled: event.target.checked })} />Cette pièce possède-t-elle un identifiant spécifique ?</label>
          {editing.enabled && <>
            <label className="block text-sm"><span className="mb-1.5 block font-semibold">Nom de l’identifiant</span><input className="fld" value={editing.name} maxLength={80} placeholder="NIN, numéro de passeport…" onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-semibold">Caractères</span><select className="fld" value={editing.charset} onChange={(event) => setEditing({ ...editing, charset: event.target.value as 'digits' | 'alnum' })}><option value="digits">Chiffres uniquement</option><option value="alnum">Lettres et chiffres</option></select></label>
          </>}
          <Btn className="md:w-auto md:px-5" loading={busy} disabled={editing.enabled && editing.name.trim().length < 2} onClick={() => void saveIdentifier()}>Enregistrer</Btn>
        </div>}
      </Card>)}
      {!items.length && !error && <Card className="py-10 text-center text-sm font-semibold text-slate2">Aucun type de document n’est encore enregistré.</Card>}
    </div>}
  </Wrap></Screen>;
}

export default ADocuments;
