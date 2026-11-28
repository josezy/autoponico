import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DatabaseSetup, isUuid, rethrowNavigation } from '@/components/itineraries/DatabaseSetup';
import { ItineraryNav } from '@/components/itineraries/ItineraryNav';
import { TaskBoard } from '@/components/itineraries/TaskBoard';
import { todayISO } from '@/lib/itineraries/dates';
import { getItinerary, listTasks } from '@/lib/itineraries/repository';

export const dynamic = 'force-dynamic';

const views = ['overdue', 'upcoming', 'done', 'all'] as const;
type View = (typeof views)[number];

const labels: Record<View, string> = {
  overdue: 'Atrasadas',
  upcoming: 'Próximos 30 días',
  done: 'Hechas u omitidas',
  all: 'Todas',
};

export default async function TasksPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { view?: string };
}) {
  if (!isUuid(params.id)) notFound();
  const view: View = views.includes(searchParams.view as View) ? searchParams.view as View : 'upcoming';
  try {
    const itinerary = await getItinerary(params.id);
    if (!itinerary) notFound();
    const tasks = await listTasks(params.id, view, todayISO());
    return (
      <div className="it-ui min-h-[calc(100vh-4rem)] bg-[#f6f7f4]">
      <div className="container mx-auto max-w-5xl p-4">
        <p className="mb-1 text-sm"><Link href={`/itineraries/${itinerary.id}`} className="font-bold text-leaf">{itinerary.name}</Link></p>
        <h1 className="mb-3 text-3xl font-extrabold text-forest">Tareas</h1>
        <ItineraryNav id={itinerary.id} current="tasks" clones={itinerary.features.clones} />
        <div className="flex gap-2 overflow-x-auto mb-4">
          {views.map((item) => (
            <Link
              key={item}
              href={`/itineraries/${itinerary.id}/tasks?view=${item}`}
              className={`shrink-0 inline-flex min-h-[44px] items-center rounded-full border px-3 text-sm font-bold ${item === view ? 'border-forest bg-forest text-white' : 'border-[#d5e0d5] bg-white text-forest'}`}
            >
              {labels[item]}
            </Link>
          ))}
        </div>
        <TaskBoard itineraryId={itinerary.id} tasks={tasks} empty={`Nada en ${labels[view].toLowerCase()}.`} />
      </div>
      </div>
    );
  } catch (error) {
    rethrowNavigation(error);
    return <DatabaseSetup message={error instanceof Error ? error.message : 'Database error'} />;
  }
}
