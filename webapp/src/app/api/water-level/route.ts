import { InfluxDB } from '@influxdata/influxdb-client';
import { NextRequest, NextResponse } from 'next/server';

import { OnInterval, powerSamplesToOnIntervals, PowerSample } from '@/lib/pump-intervals';
import { parseTimeRangeMs } from '@/lib/time-range';

interface DevicePowerSample extends PowerSample {
  device: string;
}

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

    const powerFilter = `
        |> filter(fn: (r) =>
          r._measurement == "tasmota_event" and
          r._field == "state" and
          r.event == "power"
        )`;

    // One table per device tag
    const powerFlux = `
      from(bucket: "${dataConfig.bucket}")
        |> range(start: ${timeRange})${powerFilter}
        |> sort(columns: ["_time"])
    `;

    // Last state per device before the range, so a device already ON at range start is drawn
    const powerPriorFlux = `
      from(bucket: "${dataConfig.bucket}")
        |> range(start: 0, stop: ${timeRange})${powerFilter}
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

    const toDeviceSample = (record: Record<string, unknown>): DevicePowerSample => ({
      device: String(record.device),
      time: new Date(record._time as string),
      state: Number(record._value) === 1 ? 1 : 0,
    });
    // Bucket may not have tasmota_event yet; water level still works
    const emptyOnPowerError = (err: unknown) => {
      console.warn('Device power query failed (returning empty intervals):', err);
      return [] as DevicePowerSample[];
    };

    const [data, powerSamples, powerPrior] = await Promise.all([
      queryRows(waterFlux, (record) => ({
        time: new Date(record._time as string).toISOString(),
        value: parseFloat(String(record._value)) || 0,
        _time: new Date(record._time as string),
      })),
      queryRows(powerFlux, toDeviceSample).catch(emptyOnPowerError),
      queryRows(powerPriorFlux, toDeviceSample).catch(emptyOnPowerError),
    ]);

    const samplesByDevice = new Map<string, PowerSample[]>();
    for (const { device, ...sample } of powerSamples) {
      samplesByDevice.set(device, [...(samplesByDevice.get(device) ?? []), sample]);
    }
    const priorByDevice = new Map(powerPrior.map((sample) => [sample.device, sample.state]));

    const deviceOnIntervals: Record<string, OnInterval[]> = {};
    const devices = new Set([...samplesByDevice.keys(), ...priorByDevice.keys()]);
    devices.forEach((device) => {
      const prior = priorByDevice.get(device);
      const intervals = powerSamplesToOnIntervals(
        samplesByDevice.get(device) ?? [],
        rangeEnd,
        prior === undefined ? undefined : { state: prior, rangeStart }
      );
      if (intervals.length > 0) deviceOnIntervals[device] = intervals;
    });

    return NextResponse.json({ data, deviceOnIntervals });
  } catch (error) {
    console.error('Water level API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch water level data' },
      { status: 500 }
    );
  }
}
