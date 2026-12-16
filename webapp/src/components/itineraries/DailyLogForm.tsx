'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

import { todayISO } from '@/lib/itineraries/dates';
import type { LogField } from '@/lib/itineraries/types';

const labels: Record<LogField, string> = {
  photo: 'Foto',
  notes: 'Notas',
  actions: 'Acciones realizadas',
  issues: 'Observaciones',
  heightCm: 'Altura',
  nodes: 'Nudos',
  wateringMl: 'Riego',
  ph: 'pH del agua',
  ec: 'EC',
  tempC: 'Temperatura',
  humidityPct: 'Humedad',
};

const icons: Partial<Record<LogField, string>> = {
  heightCm: '📏',
  nodes: '🌿',
  wateringMl: '💧',
  ph: '🧪',
  ec: '〰️',
  tempC: '🌡️',
  humidityPct: '💦',
};

const units: Partial<Record<LogField, string>> = {
  heightCm: 'cm',
  nodes: '',
  wateringMl: 'ml',
  ph: '',
  ec: '',
  tempC: '°C',
  humidityPct: '%',
};

const numericFields: LogField[] = ['heightCm', 'nodes', 'wateringMl', 'ph', 'ec', 'tempC', 'humidityPct'];

export function DailyLogForm({
  itineraryId,
  logFields,
  actions,
  issues,
}: {
  itineraryId: string;
  logFields: LogField[];
  actions: string[];
  issues: string[];
}) {
  const router = useRouter();
  const [logDate, setLogDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [selectedActions, setSelectedActions] = useState<string[]>([]);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  function toggle(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  async function uploadPhoto(): Promise<string | null> {
    if (!file) return null;
    const form = new FormData();
    form.set('file', file);
    const response = await fetch(`/api/itineraries/${itineraryId}/photos`, { method: 'POST', body: form });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'Could not store the photo');
    return body.key as string;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const photoKey = await uploadPhoto();
      const payload: Record<string, unknown> = {
        logDate,
        notes,
        actions: selectedActions,
        issues: selectedIssues,
        photoKey,
      };
      for (const field of numericFields) {
        if (!logFields.includes(field)) continue;
        payload[field] = numbers[field] ?? '';
      }
      const response = await fetch(`/api/itineraries/${itineraryId}/logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Could not save the log');
      toast('Registro guardado 🌱', { autoClose: 1600 });
      setNotes('');
      setSelectedActions([]);
      setSelectedIssues([]);
      setNumbers({});
      setFile(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  }

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);

  return (
    <form onSubmit={submit} className="it-card overflow-hidden">
      {logFields.includes('photo') && (
        <label className="relative block h-52 cursor-pointer bg-mist">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center text-sm text-forest/70">Toca para cambiar la foto</span>
          )}
          <span className="absolute bottom-3 right-3 flex h-12 w-12 items-center justify-center rounded-full bg-leaf text-xl text-white shadow-card">📷</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
      )}
      <div className="space-y-4 p-4">
        <label className="block text-sm font-semibold text-forest">
          Fecha
          <input type="date" value={logDate} onChange={(event) => setLogDate(event.target.value)} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          {numericFields.filter((field) => logFields.includes(field)).map((field) => (
            <label key={field} className="it-card p-3 text-sm">
              <span className="flex items-center gap-2 text-[#616161]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-mist">{icons[field]}</span>
                {labels[field]}
              </span>
              <span className="mt-2 flex items-baseline gap-1">
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={numbers[field] ?? ''}
                  onChange={(event) => setNumbers((current) => ({ ...current, [field]: event.target.value }))}
                  className="!border-0 !p-0 !shadow-none !ring-0 text-2xl font-extrabold text-leaf"
                  placeholder="—"
                />
                <span className="text-xs text-[#9e9e9e]">{units[field]}</span>
              </span>
            </label>
          ))}
        </div>
        {logFields.includes('actions') && (
          <fieldset>
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-[#757575]">{labels.actions}</legend>
            <div className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => toggle(selectedActions, action, setSelectedActions)}
                  className={`min-h-[44px] rounded-full border px-3 text-sm font-semibold ${selectedActions.includes(action) ? 'border-leaf bg-leaf text-white' : 'border-[#d5e0d5] bg-white text-[#424242]'}`}
                >
                  {action}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {logFields.includes('issues') && (
          <fieldset>
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-[#757575]">{labels.issues}</legend>
            <div className="flex flex-wrap gap-2">
              {issues.map((issue) => {
                const alert = /amarill|plaga|phyt|heil|stenoma|antracn/i.test(issue);
                const on = selectedIssues.includes(issue);
                return (
                  <button
                    key={issue}
                    type="button"
                    onClick={() => toggle(selectedIssues, issue, setSelectedIssues)}
                    className={`min-h-[44px] rounded-full border px-3 text-sm font-semibold ${on ? (alert ? 'border-amber-500 bg-amber-500 text-white' : 'border-leaf bg-mist text-forest') : 'border-[#d5e0d5] bg-white text-[#424242]'}`}
                  >
                    {issue}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        {logFields.includes('notes') && (
          <label className="block text-sm font-semibold text-forest">
            Notas
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Qué pasó hoy" />
          </label>
        )}
        <button type="submit" className="it-btn w-full text-base" disabled={saving}>{saving ? 'Guardando…' : '✓ Guardar registro'}</button>
      </div>
    </form>
  );
}
