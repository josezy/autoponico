import Link from 'next/link';
import type { Metadata } from 'next';

import { DatabaseSetup } from '@/components/itineraries/DatabaseSetup';
import { DeleteItineraryButton } from '@/components/itineraries/ItineraryDanger';
import { formatQuantity } from '@/components/itineraries/format';
import { formatDisplay, todayISO } from '@/lib/itineraries/dates';
import { listItineraries } from '@/lib/itineraries/repository';

export const metadata: Metadata = { title: 'Itinerarios' };
export const dynamic = 'force-dynamic';

const statusLabel: Record<string, string> = {
  active: 'Activo',
  paused: 'En pausa',
  archived: 'Archivado',
};

export default async function ItinerariesPage() {
  try {
    const items = await listItineraries(todayISO());
    return (
      <div className="it-ui min-h-[calc(100vh-4rem)] bg-[#f6f7f4]">
        <div className="container mx-auto max-w-5xl p-4">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-leaf">Autoponico 🌱</p>
              <h1 className="text-3xl font-extrabold text-forest">Tus itinerarios</h1>
              <p className="text-sm text-[#616161]">El plan de cada cultivo, con tareas, bitácora y metas.</p>
            </div>
            <Link href="/itineraries/new" className="it-btn">+ Nuevo itinerario</Link>
          </div>
          {items.length === 0 ? (
            <div className="it-card p-8 text-center">
              <p className="text-lg font-bold text-forest">Todavía no hay un plan 🌱</p>
              <p className="mt-1 text-sm text-[#616161]">Elige una plantilla, pon la fecha y arranca.</p>
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <li key={item.id} className="it-card p-5">
                  <Link href={`/itineraries/${item.id}`} className="block hover:opacity-95">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-xl font-extrabold text-forest">{item.name}</h2>
                      <span className="rounded-full bg-mist px-2 py-1 text-xs font-bold text-forest">{statusLabel[item.status] ?? item.status}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#616161]">{item.templateName}</p>
                    <p className="mt-3 text-sm text-[#424242]">
                      {item.location || 'Sin lugar'} · {formatQuantity(item.quantity, item.quantityUnit)}
                    </p>
                    <p className="text-xs text-[#9e9e9e]">Desde {formatDisplay(item.startDate)}</p>
                    <p className="mt-3 text-sm">
                      {item.overdueCount > 0
                        ? <span className="font-bold text-amber-700">{item.overdueCount} atrasadas</span>
                        : <span className="font-semibold text-leaf">Al día 🌱</span>}
                      {item.nextTitle ? <span className="text-[#424242]"> · Siguiente: {item.nextTitle}</span> : null}
                    </p>
                  </Link>
                  <div className="mt-3 flex justify-end">
                    <DeleteItineraryButton id={item.id} name={item.name} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  } catch (error) {
    return <DatabaseSetup message={error instanceof Error ? error.message : 'Database error'} />;
  }
}
