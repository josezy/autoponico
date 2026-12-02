import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DatabaseSetup, isUuid, rethrowNavigation } from '@/components/itineraries/DatabaseSetup';
import { expectedLabel, formatQuantity, latestActual, trimNum } from '@/components/itineraries/format';
import { DeleteItineraryButton, RestartItineraryButton } from '@/components/itineraries/ItineraryDanger';
import { ItineraryNav } from '@/components/itineraries/ItineraryNav';
import { PhaseStepper } from '@/components/itineraries/PhaseStepper';
import { RoutineToggle } from '@/components/itineraries/RoutineToggle';
import { StatusActions } from '@/components/itineraries/StatusActions';
import { TaskBoard } from '@/components/itineraries/TaskBoard';
import { daysBetween, formatDisplay, todayISO } from '@/lib/itineraries/dates';
import { getItineraryDetail } from '@/lib/itineraries/repository';

export const metadata: Metadata = { title: 'Itinerario' };
export const dynamic = 'force-dynamic';

const parameterLabels: Record<string, string> = {
  genetics: 'Genética',
  plantType: 'Tipo',
  pot: 'Matera',
  substrate: 'Sustrato',
  planted: 'Siembra',
  age: 'Edad',
  altitude: 'Altitud',
};

export default async function ItineraryPage({ params }: { params: { id: string } }) {
  if (!isUuid(params.id)) notFound();
  const today = todayISO();
  try {
    const detail = await getItineraryDetail(params.id, today);
    if (!detail) notFound();
    const { itinerary } = detail;
    const day = daysBetween(itinerary.startDate, today) + 1;
    const span = Math.max(1, daysBetween(itinerary.startDate, itinerary.horizonEnd));
    const openEnded = itinerary.horizonKind === 'generation_window';
    const progress = day < 1 ? 0 : openEnded ? 100 : Math.min(100, Math.round((day / span) * 100));
    const behind = detail.counts.overdue > 3;
    const cheer = day < 1
      ? `Arranca el ${formatDisplay(itinerary.startDate)} 🌱`
      : behind
        ? 'Hay tareas atrasadas. Un pase corto hoy ya ayuda 🌱'
        : openEnded
          ? 'Sigue así, estás construyendo una madre productiva 🌱'
          : 'Vas bien, mantén el ritmo 🌱';
    const dayLine = day < 1
      ? 'Todavía no empieza'
      : openEnded
        ? `Día ${day}`
        : `Día ${day} de ${span}`;
    const facts = Object.entries(itinerary.parameters).filter(([, value]) => typeof value === 'string' && value);
    const light = detail.routines.find((routine) => routine.kind === 'extra_light');
    const otherRoutines = detail.routines.filter((routine) => routine.kind !== 'extra_light');
    const missionTasks = [...detail.overdue, ...detail.upcoming].slice(0, 4);
    const phase = detail.currentPhase;
    const missionTitle = phase
      ? (itinerary.templateId === 'hass-avocado' ? `Misión de ${phase.name.toLowerCase()}: ${phase.goal || phase.summary}` : `Misión actual: ${phase.goal || phase.name}`)
      : 'Misión actual';

    return (
      <div className="it-ui min-h-[calc(100vh-4rem)] bg-[#f6f7f4]">
        <div className="container mx-auto max-w-5xl p-4">
          <div className="it-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-forest">Autoponico 🌱 — Itinerarios</p>
                <h1 className="mt-1 text-3xl font-extrabold text-forest">{itinerary.name}</h1>
                <span className="mt-2 inline-flex rounded-full bg-mist px-3 py-1 text-xs font-bold text-forest">
                  {itinerary.templateName}{facts.find(([key]) => key === 'genetics') ? ` · ${facts.find(([key]) => key === 'genetics')?.[1]}` : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusActions id={itinerary.id} status={itinerary.status} horizonKind={itinerary.horizonKind} />
                <RestartItineraryButton id={itinerary.id} />
                <DeleteItineraryButton id={itinerary.id} name={itinerary.name} />
              </div>
            </div>
            <p className="mt-3 text-sm text-[#616161]">
              {itinerary.location || 'Sin lugar'} · {formatQuantity(itinerary.quantity, itinerary.quantityUnit)}
              {facts.filter(([key]) => key !== 'genetics').map(([key, value]) => ` · ${parameterLabels[key] ?? key}: ${value}`).join('')}
            </p>

            <div className="mt-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-2xl font-extrabold text-forest">{dayLine}</p>
                  <p className={`text-sm ${behind ? 'font-semibold text-amber-700' : 'text-[#616161]'}`}>{cheer}</p>
                </div>
                {!openEnded ? <p className="text-xs text-[#9e9e9e]">hasta {formatDisplay(itinerary.horizonEnd)}</p> : <p className="text-xs text-[#9e9e9e]">madre en curso</p>}
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#eceff1]">
                <div className="h-full rounded-full bg-leaf" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>

          <div className="mt-4">
            <ItineraryNav id={itinerary.id} current="plan" clones={itinerary.features.clones} />
          </div>

          <section className="it-card mb-4 p-4">
            <PhaseStepper phases={detail.phases} />
          </section>

          <div className="mb-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
            <section className="it-card p-5">
              <p className="text-lg font-extrabold text-forest">🎯 {missionTitle}</p>
              {phase?.summary ? <p className="mt-1 text-sm text-[#616161]">{phase.summary}</p> : null}
              <ul className="mt-3 space-y-2">
                {missionTasks.length === 0 ? <li className="text-sm text-[#616161]">Nada pendiente en esta misión. Buen ritmo 🌱</li> : missionTasks.map((task) => (
                  <li key={task.id} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#c8e6c9] text-xs text-leaf">○</span>
                    <span>
                      <span className="font-semibold text-[#212121]">{task.title}</span>
                      <span className="block text-xs text-[#9e9e9e]">{formatDisplay(task.dueDate)}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 rounded-xl bg-mist px-3 py-2 text-sm font-semibold text-forest">{cheer}</p>
            </section>
            <div className="space-y-3">
              {light ? (
                <RoutineToggle itineraryId={itinerary.id} routineKey={light.routineKey} title={light.title} schedule={light.schedule} enabled={light.enabled} featured />
              ) : null}
              {otherRoutines.slice(0, 3).map((routine) => (
                <RoutineToggle key={routine.routineKey} itineraryId={itinerary.id} routineKey={routine.routineKey} title={routine.title} schedule={routine.schedule} enabled={routine.enabled} />
              ))}
            </div>
          </div>

          <section className="mb-4">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold text-amber-700">Atrasadas ({detail.counts.overdue})</h2>
              <Link href={`/itineraries/${itinerary.id}/tasks?view=overdue`} className="text-sm font-bold text-leaf">Ver todas</Link>
            </div>
            {detail.counts.overdue > detail.overdue.length ? (
              <p className="mb-2 text-xs text-[#757575]">Las {detail.overdue.length} más recientes de {detail.counts.overdue}.</p>
            ) : null}
            <TaskBoard itineraryId={itinerary.id} tasks={detail.overdue} empty="Nada atrasado. Vas al día 🌱" />
          </section>

          <section className="mb-4">
            <h2 className="mb-2 text-lg font-extrabold text-forest">Próximos 7 días ({detail.counts.upcoming})</h2>
            <TaskBoard itineraryId={itinerary.id} tasks={detail.upcoming} empty="Esta semana está libre." />
          </section>

          <section className="mb-4">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold text-forest">Esperado vs real</h2>
              <Link href={`/itineraries/${itinerary.id}/metrics`} className="text-sm font-bold text-leaf">Anotar reales</Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {detail.metrics.slice(0, 6).map((metric) => {
                const latest = latestActual(metric.actuals);
                return (
                  <div key={metric.metricKey} className="it-card p-4">
                    <p className="text-xs font-semibold text-[#757575]">{metric.name}</p>
                    <p className="text-2xl font-extrabold text-leaf">{latest == null ? '—' : trimNum(latest)}</p>
                    <p className="text-xs text-[#9e9e9e]">meta {expectedLabel(metric)}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {detail.cloneSummary && (
            <section className="it-card mb-4 p-4">
              <div className="flex items-baseline justify-between">
                <h2 className="font-extrabold text-forest">Lotes de clones</h2>
                <Link href={`/itineraries/${itinerary.id}/clones`} className="text-sm font-bold text-leaf">Abrir lotes</Link>
              </div>
              <p className="mt-2 text-sm text-[#424242]">
                {detail.cloneSummary.batchCount} lotes · {detail.cloneSummary.rooted}/{detail.cloneSummary.cuttings} enraizados
                {detail.cloneSummary.rootingRate != null ? ` (${trimNum(detail.cloneSummary.rootingRate)}%)` : ''}
              </p>
            </section>
          )}

          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold text-forest">Bitácora reciente</h2>
              <Link href={`/itineraries/${itinerary.id}/log`} className="text-sm font-bold text-leaf">Registro del día</Link>
            </div>
            {detail.recentLogs.length === 0 ? <p className="text-sm text-[#757575]">Aún no hay registros.</p> : (
              <ul className="space-y-2">
                {detail.recentLogs.map((log) => (
                  <li key={log.id} className="it-card p-3 text-sm">
                    <p className="font-bold text-forest">{formatDisplay(log.logDate)}</p>
                    {log.notes ? <p className="text-[#424242]">{log.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    );
  } catch (error) {
    rethrowNavigation(error);
    return <DatabaseSetup message={error instanceof Error ? error.message : 'Database error'} />;
  }
}
