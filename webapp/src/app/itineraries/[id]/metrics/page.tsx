import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DatabaseSetup, isUuid, rethrowNavigation } from '@/components/itineraries/DatabaseSetup';
import { ItineraryNav } from '@/components/itineraries/ItineraryNav';
import { MetricEditor } from '@/components/itineraries/MetricEditor';
import { trimNum } from '@/components/itineraries/format';
import { todayISO } from '@/lib/itineraries/dates';
import { getItineraryDetail } from '@/lib/itineraries/repository';

export const dynamic = 'force-dynamic';

export default async function MetricsPage({ params }: { params: { id: string } }) {
  if (!isUuid(params.id)) notFound();
  try {
    const detail = await getItineraryDetail(params.id, todayISO());
    if (!detail) notFound();
    const { itinerary, cloneSummary } = detail;
    const clonesPerCut = detail.metrics.find((metric) => metric.metricKey === 'clones-per-cut');
    const rooting = detail.metrics.find((metric) => metric.metricKey === 'rooting-rate');
    const perMonth = detail.metrics.find((metric) => metric.metricKey === 'clones-per-month');
    const days = detail.metrics.find((metric) => metric.metricKey === 'days-to-root');
    return (
      <div className="it-ui min-h-[calc(100vh-4rem)] bg-[#f6f7f4]">
      <div className="container mx-auto max-w-3xl p-4">
        <p className="mb-1 text-sm"><Link href={`/itineraries/${itinerary.id}`} className="font-bold text-leaf">{itinerary.name}</Link></p>
        <h1 className="mb-1 text-3xl font-extrabold text-forest">Expectativa vs realidad 🌱</h1>
        <p className="mb-3 text-sm text-[#616161]">Compara lo que planeaste con lo que realmente pasó.</p>
        <ItineraryNav id={itinerary.id} current="metrics" clones={itinerary.features.clones} />
        {cloneSummary && cloneSummary.batchCount > 0 && (
          <section className="mb-4 grid gap-3 sm:grid-cols-3">
            <article className="it-card p-4">
              <p className="text-xs font-semibold text-[#757575]">Tasa de enraizamiento</p>
              <p className="text-4xl font-extrabold text-leaf">{trimNum(cloneSummary.rootingRate)}%</p>
              <p className="text-xs text-[#9e9e9e]">meta {rooting?.expectedValue ?? '—'}%</p>
            </article>
            <article className="it-card p-4">
              <p className="text-xs font-semibold text-[#757575]">Días promedio a raíz</p>
              <p className="text-4xl font-extrabold text-leaf">{trimNum(cloneSummary.avgDaysToRoot)}</p>
              <p className="text-xs text-[#9e9e9e]">meta {days?.expectedValue ?? '—'}</p>
            </article>
            <article className="it-card p-4">
              <p className="text-xs font-semibold text-[#757575]">Clones este mes</p>
              <p className="text-4xl font-extrabold text-leaf">{cloneSummary.rootedThisMonth}</p>
              <p className="text-xs text-[#9e9e9e]">meta {perMonth?.expectedValue ?? '—'} · {trimNum(cloneSummary.avgCuttings)} esquejes/corte (meta {clonesPerCut?.expectedValue ?? '—'})</p>
            </article>
          </section>
        )}
        <MetricEditor
          itineraryId={itinerary.id}
          metrics={detail.metrics}
          quantity={itinerary.quantity}
          quantityUnit={itinerary.quantityUnit}
        />
      </div>
      </div>
    );
  } catch (error) {
    rethrowNavigation(error);
    return <DatabaseSetup message={error instanceof Error ? error.message : 'Database error'} />;
  }
}
