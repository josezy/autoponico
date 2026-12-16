'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

export function StatusActions({
  id,
  status,
  horizonKind,
}: {
  id: string;
  status: 'active' | 'paused' | 'archived';
  horizonKind: 'plan_length' | 'generation_window';
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run(path: string, body: unknown, ok: string) {
    setBusy(true);
    try {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Request failed');
      toast(ok, { autoClose: 1600 });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'active' && (
        <button type="button" className="it-btn" disabled={busy} onClick={() => run(`/api/itineraries/${id}`, { status: 'active' }, 'Itinerario reanudado')}>Reanudar</button>
      )}
      {status === 'active' && (
        <button type="button" className="it-btn-ghost" disabled={busy} onClick={() => run(`/api/itineraries/${id}`, { status: 'paused' }, 'Itinerario en pausa')}>Pausar</button>
      )}
      {status !== 'archived' && (
        <button type="button" className="it-btn-ghost" disabled={busy} onClick={() => run(`/api/itineraries/${id}`, { status: 'archived' }, 'Itinerario archivado')}>Archivar</button>
      )}
      <button
        type="button"
        className="it-btn-ghost"
        disabled={busy}
        title={horizonKind === 'generation_window' ? 'La madre sigue abierta' : 'Un año más de labores'}
        onClick={() => run(`/api/itineraries/${id}/extend`, {}, 'Sumé otro año de tareas 🌱')}
      >
        Extender un año
      </button>
    </div>
  );
}
