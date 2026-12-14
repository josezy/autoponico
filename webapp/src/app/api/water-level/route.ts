import { InfluxDB } from '@influxdata/influxdb-client';
import { NextRequest, NextResponse } from 'next/server';

import { OnInterval, powerSamplesToOnIntervals, PowerSample } from '@/lib/pump-intervals';
import { parseTimeRangeMs } from '@/lib/time-range';

export interface DataPoint {
  time: string;
  value: number;
  _time: Date;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const timeRange = searchParams.get('timeRange') || '-1h';
    // Validated: timeRange is interpolated into Flux below
    const rangeMs = parseTimeRangeMs(timeRange);
    if (rangeMs === null) {
      return NextResponse.json(
        { error: 'Invalid timeRange (expected e.g. -1h, -30m, -7d)' },
        { status: 400 }
      );
    }
    const rangeEnd = new Date();
    const rangeStart = new Date(rangeEnd.getTime() - rangeMs);

    const dataConfig = {
      url: process.env.INFLUXDB_DATA_URL || 'https://influxdb.tucanorobotics.co',
      org: process.env.INFLUXDB_DATA_ORG || '',
      bucket: process.env.INFLUXDB_DATA_BUCKET || '',
      token: process.env.INFLUXDB_DATA_TOKEN || '',
    };

    if (!dataConfig.org || !dataConfig.bucket || !dataConfig.token) {
      return NextResponse.json(
        { error: 'InfluxDB configuration missing. Please check environment variables.' },
        { status: 500 }
      );
    }

    const influxClient = new InfluxDB({
      url: dataConfig.url,
      token: dataConfig.token,
    });

    const minDistance = 35.0;
    const maxDistance = 105.0;

    const waterFlux = `
      minDistance = float(v: ${minDistance})
      maxDistance = float(v: ${maxDistance})

      from(bucket: "${dataConfig.bucket}")
        |> range(start: ${timeRange})
        |> filter(fn: (r) =>
          r._measurement == "cultivo" and
          r._field == "distance" and
          r._value > 0.0 and
          r._value <= maxDistance
        )
        |> map(fn: (r) => ({
          r with
          _value: (1.0 - (float(v: r._value) - minDistance) / (maxDistance - minDistance)) * 100.0
        }))
        |> sort(columns: ["_time"])
    `;

    const pumpFilter = `
        |> filter(fn: (r) =>
          r._measurement == "tasmota_event" and
          r._field == "state" and
          r.device == "main-pump" and
          r.event == "power"
        )`;

    const pumpFlux = `
      from(bucket: "${dataConfig.bucket}")
        |> range(start: ${timeRange})${pumpFilter}
        |> sort(columns: ["_time"])
    `;

    // Last state before the range, so a pump already ON at range start is drawn
    const pumpPriorFlux = `
      from(bucket: "${dataConfig.bucket}")
        |> range(start: 0, stop: ${timeRange})${pumpFilter}
        |> last()
    `;

    const queryApi = influxClient.getQueryApi(dataConfig.org);

    const queryRows = <T>(flux: string, mapRow: (record: Record<string, unknown>) => T) =>
      new Promise<T[]>((resolve, reject) => {
        const rows: T[] = [];
        queryApi.queryRows(flux, {
          next: (row, tableMeta) => {
            rows.push(mapRow(tableMeta.toObject(row)));
          },
          error: (error) => {
            console.error('InfluxDB query error:', error);
            reject(error);
          },
          complete: () => resolve(rows),
        });
      });

    const toPowerSample = (record: Record<string, unknown>): PowerSample => ({
      time: new Date(record._time as string),
      state: Number(record._value) === 1 ? 1 : 0,
    });
    // Bucket may not have tasmota_event yet; water level still works
    const emptyOnPumpError = (err: unknown) => {
      console.warn('Pump event query failed (returning empty intervals):', err);
      return [] as PowerSample[];
    };

    const [data, pumpSamples, pumpPrior] = await Promise.all([
      queryRows(waterFlux, (record) => ({
        time: new Date(record._time as string).toISOString(),
        value: parseFloat(String(record._value)) || 0,
        _time: new Date(record._time as string),
      })),
      queryRows(pumpFlux, toPowerSample).catch(emptyOnPumpError),
      queryRows(pumpPriorFlux, toPowerSample).catch(emptyOnPumpError),
    ]);

    const pumpOnIntervals: OnInterval[] = powerSamplesToOnIntervals(
      pumpSamples,
      rangeEnd,
      pumpPrior.length > 0 ? { state: pumpPrior[0].state, rangeStart } : undefined
    );

    return NextResponse.json({ data, pumpOnIntervals });
  } catch (error) {
    console.error('Water level API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch water level data' },
      { status: 500 }
    );
  }
}
