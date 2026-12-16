'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

export function RoutineToggle({
  itineraryId,
  routineKey,
  title,
  schedule,
  enabled,
  featured,
}: {
  itineraryId: string;
  routineKey: string;
  title: string;
  schedule: string;
  enabled: boolean;
  featured?: boolean;
}) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const next = !on;
    setOn(next);
    setBusy(true);
    try {
      const response = await fetch(`/api/itineraries/${itineraryId}/routines/${routineKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'No se pudo cambiar la rutina');
      router.refresh();
    } catch (error) {
      setOn(!next);
      toast.error(error instanceof Error ? error.message : 'No se pudo cambiar la rutina');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`it-card flex items-center justify-between gap-3 p-4 ${featured ? '' : ''}`}>
      <div>
        <p className="font-bold text-forest">{featured ? '💡 ' : ''}{title}</p>
        <p className="text-sm text-[#616161]">{schedule}</p>
        {featured ? <p className="mt-2 text-xs text-[#9e9e9e]">Horario de luz extra. El enchufe Tasmota se conecta después.</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={toggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-leaf' : 'bg-[#e0e0e0]'}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${on ? 'left-5' : 'left-0.5'}`} />
        <span className="sr-only">{on ? 'Activado' : 'Apagado'}</span>
      </button>
    </div>
  );
}
