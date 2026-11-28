import { NextResponse } from 'next/server';

import { apiError, assertUuid, readBody, ValidationError } from '@/lib/itineraries/api';
import { setRoutineEnabled } from '@/lib/itineraries/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: { id: string; routineKey: string } }) {
  try {
    assertUuid(params.id, 'Itinerary');
    if (!/^[a-z0-9-]{1,80}$/.test(params.routineKey)) throw new ValidationError('Unknown routine');
    const body = await readBody(request);
    if (typeof body.enabled !== 'boolean') throw new ValidationError('Enabled must be true or false');
    await setRoutineEnabled(params.id, params.routineKey, body.enabled);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
