'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

import { formatDisplay } from '@/lib/itineraries/dates';

type TaskItem = {
  id: string;
  title: string;
  details: string;
  dueDate: string;
  scheduleLabel: string;
  status: 'pending' | 'done' | 'skipped';
  notes: string | null;
};

export function TaskBoard({
  itineraryId,
  tasks,
  empty,
}: {
  itineraryId: string;
  tasks: TaskItem[];
  empty: string;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function save(task: TaskItem, status: TaskItem['status']) {
    setPendingId(task.id);
    try {
      const response = await fetch(`/api/itineraries/${itineraryId}/tasks/${task.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes: notes[task.id] ?? task.notes ?? '' }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Could not update the task');
      toast(status === 'done' ? 'Listo 🌱' : status === 'skipped' ? 'Tarea omitida' : 'Tarea reabierta', { autoClose: 1600 });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar');
    } finally {
      setPendingId(null);
    }
  }

  if (!tasks.length) {
    return <p className="text-sm text-gray-500">{empty}</p>;
  }

  return (
    <ul className="space-y-3">
      {tasks.map((task) => {
        const busy = pendingId === task.id;
        const closed = task.status !== 'pending';
        return (
          <li key={task.id} className={`it-card p-4 ${task.status === 'pending' ? 'border-l-4 border-l-amber-500' : ''}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold text-forest">{task.title}</p>
              <p className="text-xs text-[#757575]">{formatDisplay(task.dueDate)} · {task.scheduleLabel}</p>
            </div>
            {task.details ? <p className="mt-1 whitespace-pre-wrap text-sm text-[#616161]">{task.details}</p> : null}
            {closed ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-bold uppercase text-forest">{task.status === 'done' ? 'Hecho' : 'Omitida'}</span>
                {task.notes ? <span className="text-sm text-[#424242]">{task.notes}</span> : null}
                <button type="button" className="min-h-[44px] px-2 text-sm font-semibold text-leaf underline" disabled={busy} onClick={() => save(task, 'pending')}>
                  Reabrir
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <label className="block text-sm font-semibold text-forest">
                  Notas
                  <textarea
                    value={notes[task.id] ?? task.notes ?? ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [task.id]: event.target.value }))}
                    placeholder="Qué hiciste, dosis o lo que quieras recordar"
                  />
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" className="it-btn" disabled={busy} onClick={() => save(task, 'done')}>Hecho</button>
                  <button type="button" className="it-btn-ghost" disabled={busy} onClick={() => save(task, 'skipped')}>Omitir</button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
