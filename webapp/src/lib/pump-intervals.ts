/** Convert Tasmota power state samples (0/1) into ON intervals. */
export interface PowerSample {
  time: Date;
  state: number;
}

export interface OnInterval {
  start: string;
  end: string;
}

/** Last known state before the queried range, so a pump already ON at range start is drawn. */
export interface InitialPowerState {
  state: number;
  rangeStart: Date;
}

/**
 * Pair rising/falling edges into [start, end] ISO intervals.
 * If ON before the range (per `initial`), open an interval at rangeStart.
 * If still ON at rangeEnd, close the interval at rangeEnd.
 */
export function powerSamplesToOnIntervals(
  samples: PowerSample[],
  rangeEnd: Date = new Date(),
  initial?: InitialPowerState
): OnInterval[] {
  const sorted = [...samples].sort((a, b) => a.time.getTime() - b.time.getTime());
  const intervals: OnInterval[] = [];
  let openStart: Date | null = initial?.state === 1 ? initial.rangeStart : null;

  for (const sample of sorted) {
    const on = sample.state === 1;
    if (on && openStart === null) {
      openStart = sample.time;
    } else if (!on && openStart !== null) {
      intervals.push({
        start: openStart.toISOString(),
        end: sample.time.toISOString(),
      });
      openStart = null;
    }
  }

  if (openStart !== null) {
    intervals.push({
      start: openStart.toISOString(),
      end: rangeEnd.toISOString(),
    });
  }

  return intervals;
}
