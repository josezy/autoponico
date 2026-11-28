import Link from 'next/link';
import { notFound } from 'next/navigation';

import { CloneBoard } from '@/components/itineraries/CloneBoard';
import { DatabaseSetup, isUuid, rethrowNavigation } from '@/components/itineraries/DatabaseSetup';
import { ItineraryNav } from '@/components/itineraries/ItineraryNav';
import { todayISO } from '@/lib/itineraries/dates';
import { getItineraryDetail, listCloneBatches } from '@/lib/itineraries/repository';

export const dynamic = 'force-dynamic';

export default async function ClonesPage({ params }: { params: { id: string } }) {
  if (!isUuid(params.id)) notFound();
  try {
    const detail = await getItineraryDetail(params.id, todayISO());
    if (!detail) notFound();
    if (!detail.itinerary.features.clones) {
      return (
        <div className="it-ui container mx-auto max-w-3xl p-4">
          <p className="text-sm text-[#424242]">Este plan no lleva lotes de clones.</p>
          <Link href={`/itineraries/${detail.itinerary.id}`} className="text-sm font-bold text-leaf">Volver al plan</Link>
        </div>
      );
    }
    const batches = await listCloneBatches(params.id);
    const count = detail.metrics.find((metric) => metric.metricKey === 'clones-per-cut')?.expectedValue ?? null;
    const rate = detail.metrics.find((metric) => metric.metricKey === 'rooting-rate')?.expectedValue ?? null;
    return (
      <div className="it-ui min-h-[calc(100vh-4rem)] bg-[#f6f7f4]">
      <div className="container mx-auto max-w-5xl p-4">
        <p className="mb-1 text-sm"><Link href={`/itineraries/${detail.itinerary.id}`} className="font-bold text-leaf">{detail.itinerary.name}</Link></p>
        <h1 className="mb-3 text-3xl font-extrabold text-forest">Lotes de clones 🌱</h1>
        <ItineraryNav id={detail.itinerary.id} current="clones" clones />
        <CloneBoard itineraryId={detail.itinerary.id} batches={batches} defaultCount={count} defaultRate={rate} />
      </div>
      </div>
    );
  } catch (error) {
    rethrowNavigation(error);
    return <DatabaseSetup message={error instanceof Error ? error.message : 'Database error'} />;
  }
}
