'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

import { daysBetween, formatDisplay, todayISO } from '@/lib/itineraries/dates';

type CloneItem = {
  id: string;
  label: string;
  status: 'pending' | 'rooted' | 'no_root' | 'wilted';
  rootedDay: number | null;
  notes: string | null;
  photoUrl: string | null;
};

type BatchItem = {
  id: string;
  cutDate: string;
  cuttingsCount: number;
  rootingAgent: string | null;
  method: string | null;
  domeHumidity: number | null;
  goalCount: number | null;
  goalRootingPct: number | null;
  goalDays: number | null;
  notes: string | null;
  clones: CloneItem[];
};

export function CloneBoard({
  itineraryId,
  batches,
  defaultCount,
  defaultRate,
}: {
  itineraryId: string;
  batches: BatchItem[];
  defaultCount: number | null;
  defaultRate: number | null;
}) {
  const router = useRouter();
  const [cutDate, setCutDate] = useState(todayISO());
  const [count, setCount] = useState(String(defaultCount ?? 6));
  const [agent, setAgent] = useState('');
  const [method, setMethod] = useState('');
  const [humidity, setHumidity] = useState('');
  const [goalDays, setGoalDays] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function createBatch(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`/api/itineraries/${itineraryId}/clone-batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cutDate,
          cuttingsCount: Number(count),
          rootingAgent: agent,
          method,
          domeHumidity: humidity,
          goalCount: defaultCount,
          goalRootingPct: defaultRate,
          goalDays,
          notes,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Could not open the batch');
      toast('Lote abierto 🌱', { autoClose: 1600 });
      setNotes('');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo abrir el lote');
    } finally {
      setSaving(false);
    }
  }

  async function uploadClonePhoto(clone: CloneItem, cutDateValue: string, file: File) {
    const form = new FormData();
    form.set('file', file);
    const uploaded = await fetch(`/api/itineraries/${itineraryId}/photos`, { method: 'POST', body: form });
    const stored = await uploaded.json().catch(() => ({}));
    if (!uploaded.ok) {
      toast.error(stored.error || 'No se pudo guardar la foto');
      return;
    }
    const rootedDay = clone.status === 'rooted' ? (clone.rootedDay ?? Math.max(0, daysBetween(cutDateValue, todayISO()))) : clone.rootedDay;
    const response = await fetch(`/api/itineraries/${itineraryId}/clones/${clone.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: clone.status, rootedDay, notes: clone.notes ?? '', photoKey: stored.key }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(body.error || 'No se pudo adjuntar la foto');
      return;
    }
    router.refresh();
  }

  async function updateClone(clone: CloneItem, cutDateValue: string, status: CloneItem['status']) {
    const rootedDay = status === 'rooted' ? (clone.rootedDay ?? Math.max(0, daysBetween(cutDateValue, todayISO()))) : null;
    const response = await fetch(`/api/itineraries/${itineraryId}/clones/${clone.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, rootedDay, notes: clone.notes ?? '' }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(body.error || 'No se pudo actualizar el esqueje');
      return;
    }
    router.refresh();
  }

  const statusLabel = {
    pending: 'Pendiente',
    rooted: 'Enraizado',
    no_root: 'Sin raíz',
    wilted: 'Marchito',
  } as const;

  return (
    <div className="space-y-4">
      <form onSubmit={createBatch} className="it-card space-y-3 p-4">
        <h2 className="font-extrabold text-forest">Nuevo lote de clones</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-forest">Fecha de corte
            <input type="date" value={cutDate} onChange={(event) => setCutDate(event.target.value)} required />
          </label>
          <label className="text-sm font-semibold text-forest">Esquejes
            <input type="number" min="1" max="200" value={count} onChange={(event) => setCount(event.target.value)} required />
          </label>
          <label className="text-sm font-semibold text-forest">Enraizante
            <input value={agent} onChange={(event) => setAgent(event.target.value)} />
          </label>
          <label className="text-sm font-semibold text-forest">Método
            <input value={method} onChange={(event) => setMethod(event.target.value)} placeholder="Domo, aero, agua" />
          </label>
          <label className="text-sm font-semibold text-forest">Humedad del domo %
            <input type="number" step="any" value={humidity} onChange={(event) => setHumidity(event.target.value)} />
          </label>
          <label className="text-sm font-semibold text-forest">Meta de días a raíz
            <input type="number" min="0" value={goalDays} onChange={(event) => setGoalDays(event.target.value)} />
          </label>
        </div>
        <label className="block text-sm font-semibold text-forest">Notas
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <button type="submit" className="it-btn" disabled={saving}>{saving ? 'Guardando…' : 'Abrir lote'}</button>
      </form>

      {batches.map((batch) => {
        const rooted = batch.clones.filter((clone) => clone.status === 'rooted').length;
        const scored = batch.clones.filter((clone) => clone.status !== 'pending').length;
        const rate = batch.cuttingsCount ? Math.round((rooted / batch.cuttingsCount) * 1000) / 10 : 0;
        const daysLeft = batch.goalDays == null ? null : Math.max(0, batch.goalDays - Math.max(0, daysBetween(batch.cutDate, todayISO())));
        return (
          <section key={batch.id} className="it-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-extrabold text-forest">{formatDisplay(batch.cutDate)} · {batch.cuttingsCount} esquejes</h2>
              <p className="text-sm text-[#616161]">{rooted} enraizados · {rate}%</p>
            </div>
            <p className="mt-1 text-xs text-[#757575]">
              {batch.rootingAgent ? `Enraizante: ${batch.rootingAgent} · ` : ''}
              {batch.method ? `Método: ${batch.method} · ` : ''}
              {batch.domeHumidity != null ? `Domo ${batch.domeHumidity}% · ` : ''}
              Meta {batch.goalCount ?? '—'} esquejes · {batch.goalRootingPct ?? '—'}%
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {batch.clones.map((clone) => (
                <article key={clone.id} className="rounded-2xl border border-[#e7efe7] p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-extrabold text-forest">{clone.label}</p>
                  </div>
                  {clone.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={clone.photoUrl} alt={clone.label} className="mt-2 h-24 w-full rounded-xl object-cover" />
                  ) : null}
                  <p className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-bold ${clone.status === 'rooted' ? 'bg-leaf text-white' : clone.status === 'wilted' ? 'bg-amber-500 text-white' : 'bg-[#eeeeee] text-[#616161]'}`}>
                    {clone.status === 'rooted' && clone.rootedDay != null ? `Enraizado día ${clone.rootedDay}` : statusLabel[clone.status]}
                  </p>
                  <label className="mt-2 block text-xs text-[#9e9e9e]">
                    Foto
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="block w-full text-xs" onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadClonePhoto(clone, batch.cutDate, file);
                    }} />
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    <button type="button" className="min-h-[44px] rounded-full bg-leaf text-xs font-bold text-white" onClick={() => updateClone(clone, batch.cutDate, 'rooted')}>Enraizado</button>
                    <button type="button" className="min-h-[44px] rounded-full border text-xs font-bold" onClick={() => updateClone(clone, batch.cutDate, 'no_root')}>Sin raíz</button>
                    <button type="button" className="min-h-[44px] rounded-full border text-xs font-bold text-amber-700" onClick={() => updateClone(clone, batch.cutDate, 'wilted')}>Marchito</button>
                    <button type="button" className="min-h-[44px] rounded-full border text-xs" onClick={() => updateClone(clone, batch.cutDate, 'pending')}>Reiniciar</button>
                  </div>
                </article>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-mist p-3 text-center text-sm">
              <div><p className="text-xs text-[#757575]">Esperado</p><p className="text-xl font-extrabold text-forest">{batch.goalCount ?? '—'}</p></div>
              <div><p className="text-xs text-[#757575]">Real</p><p className="text-xl font-extrabold text-leaf">{rooted}</p></div>
              <div><p className="text-xs text-[#757575]">{daysLeft == null ? 'Anotados' : 'Faltan'}</p><p className="text-xl font-extrabold text-forest">{daysLeft == null ? scored : `${daysLeft} días`}</p></div>
            </div>
          </section>
        );
      })}
      {!batches.length ? <p className="text-sm text-[#757575]">Todavía no hay lotes. Abre uno cuando cortes esquejes.</p> : null}
    </div>
  );
}
