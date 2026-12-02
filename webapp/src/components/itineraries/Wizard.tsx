'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

import { todayISO } from '@/lib/itineraries/dates';
import { expandTemplate } from '@/lib/itineraries/expand';
import { getTemplate, listTemplates } from '@/lib/itineraries/templates';
import type { CropPlanTemplate } from '@/lib/itineraries/types';

type MetricDraft = { expectedValue: string; expectedMin: string; expectedMax: string };

function blankParameters(template: CropPlanTemplate): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = {};
  for (const parameter of template.parameters) {
    values[parameter.key] = parameter.type === 'boolean'
      ? Boolean(parameter.defaultValue)
      : String(parameter.defaultValue ?? '');
  }
  return values;
}

function metricDrafts(template: CropPlanTemplate): Record<string, MetricDraft> {
  return Object.fromEntries(template.metrics.map((metric) => [metric.key, {
    expectedValue: metric.expectedValue == null ? '' : String(metric.expectedValue),
    expectedMin: metric.expectedMin == null ? '' : String(metric.expectedMin),
    expectedMax: metric.expectedMax == null ? '' : String(metric.expectedMax),
  }]));
}

function routineDefaults(template: CropPlanTemplate): Record<string, boolean> {
  return Object.fromEntries(template.routines.map((routine) => [routine.key, routine.enabledByDefault]));
}

function parameterPayload(template: CropPlanTemplate, values: Record<string, string | boolean>) {
  const payload: Record<string, unknown> = {};
  for (const parameter of template.parameters) {
    const value = values[parameter.key];
    if (parameter.type === 'boolean') payload[parameter.key] = value === true;
    else if (parameter.type === 'number') payload[parameter.key] = value === '' ? null : Number(value);
    else payload[parameter.key] = value ?? '';
  }
  return payload;
}

function numberOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const steps = ['Planta', 'Calendario', 'Metas'];

const cardCopy: Record<string, { title: string; body: string; duration: string }> = {
  'cannabis-mother': {
    title: 'Planta madre',
    body: 'Se queda en vegetativo para siempre y produce esquejes. En el ecuador, luz extra de 18:00 a 00:00.',
    duration: 'En curso, sin fecha de cierre',
  },
  'hass-avocado': {
    title: 'Aguacate Hass',
    body: 'El año del cultivo: lluvias, traviesa y cosecha principal en San Vicente Ferrer.',
    duration: '12 meses del calendario',
  },
};

export function Wizard() {
  const router = useRouter();
  const templates = listTemplates();
  const initial = templates[0];
  const [step, setStep] = useState(0);
  const [templateId, setTemplateId] = useState(initial.id);
  const [name, setName] = useState(initial.name);
  const [startDate, setStartDate] = useState(todayISO());
  const [location, setLocation] = useState(initial.defaultLocation);
  const [quantity, setQuantity] = useState(String(initial.defaultQuantity));
  const [parameters, setParameters] = useState(blankParameters(initial));
  const [metrics, setMetrics] = useState(metricDrafts(initial));
  const [routines, setRoutines] = useState(routineDefaults(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const template = getTemplate(templateId) ?? initial;

  function chooseTemplate(id: string) {
    const next = getTemplate(id);
    if (!next) return;
    setTemplateId(id);
    setName(next.name);
    setLocation(next.defaultLocation);
    setQuantity(String(next.defaultQuantity));
    setParameters(blankParameters(next));
    setMetrics(metricDrafts(next));
    setRoutines(routineDefaults(next));
    setError(null);
  }

  function continueFromDetails() {
    if (!name.trim()) {
      setError('Ponle un nombre al itinerario.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setError('Elige la fecha de inicio.');
      return;
    }
    if (quantity.trim() !== '' && !Number.isFinite(Number(quantity))) {
      setError('La cantidad tiene que ser un número.');
      return;
    }
    setError(null);
    setStep(1);
  }

  async function create() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch('/api/itineraries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          name,
          startDate,
          location,
          quantity: quantity.trim() === '' ? null : Number(quantity),
          parameters: parameterPayload(template, parameters),
          metricOverrides: Object.fromEntries(template.metrics.map((metric) => [metric.key, {
            expectedValue: numberOrNull(metrics[metric.key]?.expectedValue ?? ''),
            expectedMin: numberOrNull(metrics[metric.key]?.expectedMin ?? ''),
            expectedMax: numberOrNull(metrics[metric.key]?.expectedMax ?? ''),
          }])),
          routineEnabled: routines,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Could not create the itinerary');
      toast('Itinerario creado 🌱', { autoClose: 1600 });
      router.push(`/itineraries/${body.id}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear el itinerario');
      setSaving(false);
    }
  }

  const preview = step >= 1
    ? expandTemplate(template, {
      startDate,
      parameters: parameterPayload(template, parameters),
      metricOverrides: Object.fromEntries(template.metrics.map((metric) => [metric.key, {
        expectedValue: numberOrNull(metrics[metric.key]?.expectedValue ?? ''),
        expectedMin: numberOrNull(metrics[metric.key]?.expectedMin ?? ''),
        expectedMax: numberOrNull(metrics[metric.key]?.expectedMax ?? ''),
      }])),
      routineEnabled: routines,
    })
    : null;

  const crumbs = ['Planta', 'Plantilla', 'Metas'];

  return (
    <div className="it-ui min-h-[calc(100vh-4rem)] bg-[#f6f7f4]">
      <div className="container mx-auto max-w-5xl p-4">
      <p className="text-sm font-extrabold text-forest">Autoponico 🌱 — Nuevo itinerario</p>
      <div className="mt-2 mb-4 flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-forest px-3 py-1 text-xs font-extrabold tracking-wide text-white">PASO {step + 1} DE 3</span>
        <p className="font-bold text-forest">{crumbs.join(' → ')}</p>
      </div>
      <ol className="mb-4 flex gap-2 text-sm">
        {steps.map((label, index) => (
          <li key={label} className={`rounded-full px-3 py-1 font-bold ${index === step ? 'bg-leaf text-white' : index < step ? 'bg-forest text-white' : 'border border-[#d5e0d5] bg-white text-[#757575]'}`}>{label}</li>
        ))}
      </ol>

      {error ? <p className="mb-4 rounded bg-red-50 text-red-800 px-3 py-2 text-sm">{error}</p> : null}

      {step === 0 && (
        <div className="it-card p-4 md:p-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-lg font-extrabold text-forest">Información de la planta</h2>
              <p className="text-sm text-[#757575]">Los datos básicos y la plantilla que guiará el itinerario.</p>
              <label className="block text-sm font-semibold text-forest">Nombre
                <input value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <label className="block text-sm font-semibold text-forest">{template.quantityLabel}
                <input type="number" min="0" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              </label>
              <label className="block text-sm font-semibold text-forest">Ubicación
                <input value={location} onChange={(event) => setLocation(event.target.value)} />
              </label>
              <label className="block text-sm font-semibold text-forest">Fecha de inicio
                <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
              </label>
              {template.parameters.filter((parameter) => !parameter.when || parameters[parameter.when.parameter] === parameter.when.equals).map((parameter) => (
                <label key={parameter.key} className="block text-sm font-semibold text-forest">
                  {parameter.type === 'boolean' ? (
                    <span className="flex items-start gap-2 font-normal">
                      <input type="checkbox" className="mt-1" checked={parameters[parameter.key] === true} onChange={(event) => setParameters((current) => ({ ...current, [parameter.key]: event.target.checked }))} />
                      <span>
                        <span className="font-semibold">{parameter.label}</span>
                        {parameter.help ? <span className="block text-xs font-normal text-[#757575]">{parameter.help}</span> : null}
                      </span>
                    </span>
                  ) : (
                    <>
                      {parameter.label}
                      {parameter.type === 'select' ? (
                        <select value={String(parameters[parameter.key] ?? '')} onChange={(event) => setParameters((current) => ({ ...current, [parameter.key]: event.target.value }))}>
                          {parameter.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      ) : parameter.type === 'textarea' ? (
                        <textarea
                          maxLength={parameter.maxLength ?? 2000}
                          rows={5}
                          value={String(parameters[parameter.key] ?? '')}
                          onChange={(event) => setParameters((current) => ({ ...current, [parameter.key]: event.target.value }))}
                        />
                      ) : (
                        <input type={parameter.type === 'number' ? 'number' : 'text'} value={String(parameters[parameter.key] ?? '')} onChange={(event) => setParameters((current) => ({ ...current, [parameter.key]: event.target.value }))} />
                      )}
                      {parameter.help ? <span className="text-xs font-normal text-[#757575]">{parameter.help}</span> : null}
                    </>
                  )}
                </label>
              ))}
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-forest">Elige una plantilla</h2>
              <p className="mb-3 text-sm text-[#757575]">La que mejor se ajuste a tu objetivo.</p>
              <div className="space-y-3">
                {templates.map((item) => {
                  const copy = cardCopy[item.id] ?? { title: item.name, body: item.summary, duration: '' };
                  const selected = item.id === templateId;
                  return (
                    <button key={item.id} type="button" onClick={() => chooseTemplate(item.id)} className={`w-full rounded-2xl border-2 p-4 text-left ${selected ? 'border-leaf bg-mist' : 'border-[#e7efe7] bg-white'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-extrabold text-forest">{copy.title}</p>
                        {selected ? <span className="flex h-6 w-6 items-center justify-center rounded-full bg-leaf text-xs text-white">✓</span> : null}
                      </div>
                      <p className="mt-1 text-sm text-[#424242]">{copy.body}</p>
                      <p className="mt-2 text-xs font-semibold text-leaf">🌱 {copy.duration}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <button type="button" className="it-btn" onClick={continueFromDetails}>Siguiente →</button>
          </div>
        </div>
      )}

      {step === 1 && preview && (
        <div className="it-card p-5">
          <h2 className="text-xl font-extrabold text-forest">Así queda el calendario 🌱</h2>
          <p className="mt-1 text-sm text-[#616161]">
            {preview.tasks.length} tareas con fecha hasta {preview.horizonEnd}. {preview.phases.length} fases.
            {template.horizonKind === 'generation_window' ? ' La madre sigue abierta: este año es solo la lista de tareas, y luego se puede extender.' : ' Es un año del calendario. Las fechas se corren un poco según el clima.'}
          </p>
          <ul className="mt-4 space-y-2">
            {preview.phases.slice(0, 8).map((phase) => (
              <li key={phase.phaseKey} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mist text-xs">🌱</span>
                <span>
                  <span className="font-bold text-forest">{phase.name}</span>
                  {phase.tag ? <span className="text-[#757575]"> · {phase.tag}</span> : null}
                  {phase.goal ? <span className="block text-[#616161]">{phase.goal}</span> : null}
                </span>
              </li>
            ))}
            {preview.phases.length > 8 ? <li className="text-xs text-[#9e9e9e]">+ {preview.phases.length - 8} fases más</li> : null}
          </ul>
          <div className="mt-6 flex justify-between">
            <button type="button" className="it-btn-ghost" onClick={() => setStep(0)}>← Atrás</button>
            <button type="button" className="it-btn" onClick={() => setStep(2)}>Siguiente →</button>
          </div>
        </div>
      )}

      {step === 2 && preview && (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
          <div className="it-card p-5">
            <h2 className="text-xl font-extrabold text-forest">Define las metas</h2>
            <p className="text-sm text-[#757575]">Puedes cambiar los números de ejemplo antes de crear el plan.</p>
            <div className="mt-4 space-y-4">
              {template.metrics.map((metric) => {
                const draft = metrics[metric.key];
                const ranged = metric.expectedMin != null || metric.expectedMax != null;
                return (
                  <fieldset key={metric.key} className="border-t border-[#e7efe7] pt-3">
                    <legend className="text-sm font-bold text-forest">{metric.name}{metric.unit ? ` (${metric.unit})` : ''}</legend>
                    {metric.notes ? <p className="mb-2 text-xs text-[#757575]">{metric.notes}</p> : null}
                    {ranged ? (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-sm text-[#616161]">Mín
                          <input type="number" value={draft?.expectedMin ?? ''} onChange={(event) => setMetrics((current) => ({ ...current, [metric.key]: { ...current[metric.key], expectedMin: event.target.value } }))} />
                        </label>
                        <label className="text-sm text-[#616161]">Máx
                          <input type="number" value={draft?.expectedMax ?? ''} onChange={(event) => setMetrics((current) => ({ ...current, [metric.key]: { ...current[metric.key], expectedMax: event.target.value } }))} />
                        </label>
                      </div>
                    ) : (
                      <label className="text-sm text-[#616161]">Meta
                        <input type="number" value={draft?.expectedValue ?? ''} onChange={(event) => setMetrics((current) => ({ ...current, [metric.key]: { ...current[metric.key], expectedValue: event.target.value } }))} />
                      </label>
                    )}
                  </fieldset>
                );
              })}
            </div>
            <button type="button" className="it-btn mt-5 w-full" disabled={saving} onClick={create}>{saving ? 'Creando…' : 'Crear itinerario →'}</button>
          </div>
          <div className="it-card h-fit p-5">
            <h2 className="text-lg font-extrabold text-forest">Rutinas automáticas</h2>
            <p className="mb-3 text-sm text-[#757575]">Se quedan prendidas como recordatorio.</p>
            <div className="space-y-3">
              {template.routines.map((routine) => {
                const on = routines[routine.key] !== false;
                return (
                  <div key={routine.key} className="flex items-center justify-between gap-3">
                    <span>
                      <span className="block text-sm font-bold text-forest">{routine.title}</span>
                      <span className="block text-xs text-[#757575]">{routine.schedule}</span>
                    </span>
                    <button type="button" role="switch" aria-checked={on} onClick={() => setRoutines((current) => ({ ...current, [routine.key]: !on }))} className={`relative h-7 w-12 shrink-0 rounded-full ${on ? 'bg-leaf' : 'bg-[#e0e0e0]'}`}>
                      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow ${on ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>
                );
              })}
            </div>
            <button type="button" className="it-btn-ghost mt-6" onClick={() => setStep(1)}>← Atrás</button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
