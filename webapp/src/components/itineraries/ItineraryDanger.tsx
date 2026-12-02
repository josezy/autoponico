'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

import { todayISO } from '@/lib/itineraries/dates';

export function DeleteItineraryButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const response = await fetch(`/api/itineraries/${id}`, { method: 'DELETE' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'No se pudo borrar');
      toast('Itinerario borrado', { autoClose: 1600 });
      router.push('/itineraries');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo borrar');
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="text-sm font-bold text-amber-700 underline" onClick={() => setOpen(true)}>
        Borrar
      </button>
      {open ? (
        <ConfirmCard
          title={`¿Seguro que borras “${name}”?`}
          body="Se borran tareas, bitácora y fotos. No hay vuelta atrás."
          confirmLabel={busy ? 'Borrando…' : 'Sí, borrar'}
          busy={busy}
          onCancel={() => setOpen(false)}
          onConfirm={confirm}
        />
      ) : null}
    </>
  );
}

export function RestartItineraryButton({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const response = await fetch(`/api/itineraries/${id}/restart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'No se pudo reiniciar');
      toast('Itinerario reiniciado 🌱', { autoClose: 1600 });
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo reiniciar');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="it-btn-ghost" onClick={() => { setStartDate(todayISO()); setOpen(true); }}>
        Reiniciar
      </button>
      {open ? (
        <ConfirmCard
          title="¿Reiniciar este itinerario?"
          body="Se regeneran las tareas desde la plantilla. Se borra la bitácora, los reales, los lotes de clones y las fotos. El nombre y la plantilla se quedan."
          confirmLabel={busy ? 'Reiniciando…' : 'Sí, reiniciar'}
          busy={busy}
          onCancel={() => setOpen(false)}
          onConfirm={confirm}
        >
          <label className="mt-3 block text-sm font-semibold text-forest">
            Nueva fecha de inicio
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
        </ConfirmCard>
      ) : null}
    </>
  );
}

function ConfirmCard({
  title,
  body,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
  children,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="it-card w-full max-w-md p-5" role="dialog" aria-modal="true">
        <h2 className="text-xl font-extrabold text-forest">{title}</h2>
        <p className="mt-2 text-sm text-[#424242]">{body}</p>
        {children}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="it-btn-ghost" disabled={busy} onClick={onCancel}>Cancelar</button>
          <button type="button" className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-amber-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
