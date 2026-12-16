import { NextResponse } from 'next/server';

import { apiError, assertDate, assertUuid, readBody } from '@/lib/itineraries/api';
import { restartItinerary } from '@/lib/itineraries/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    assertUuid(params.id, 'Itinerary');
    const body = await readBody(request);
    const startDate = assertDate(body.startDate, 'Start date');
    const result = await restartItinerary(params.id, startDate);
    return NextResponse.json({ ok: true, horizonEnd: result.horizonEnd, startDate });
  } catch (error) {
    return apiError(error);
  }
}
