import { detectPeaks, hysteresisCrossings, summarizeIntervals } from './eventDetection';

export function signalBounds(signal: readonly number[]) {
  let min = Infinity, max = -Infinity, missing = 0;
  for (const value of signal) {
    if (!Number.isFinite(value)) { missing++; continue; }
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return { min, max, missing };
}

export function analyseRecording(signal: readonly number[], time: readonly number[] | undefined, range: number,
  sampleRate: number | null, level: number | null, method: 'crossing' | 'peak', spacingMs: number) {
  const events: number[] = [], intervals: number[] = [];
  if (sampleRate && level !== null && Number.isFinite(level)) {
    const spacing = Math.max(1, Math.round(spacingMs * sampleRate / 1000));
    let start = 0;
    while (start < signal.length) {
      if (!Number.isFinite(signal[start])) { start++; continue; }
      let end = start + 1;
      while (end < signal.length && Number.isFinite(signal[end]) &&
        (!time || time[end] - time[end - 1] <= 1.5 / sampleRate)) end++;
      const segment = signal.slice(start, end);
      const found = method === 'peak' ? detectPeaks(segment, level, spacing)
        : hysteresisCrossings(segment, level, level - .2 * range, spacing).rising;
      let previous: number | undefined;
      for (const index of found) {
        if (index === 0 || (method === 'peak' && index === segment.length - 1)) continue;
        const sample = start + index;
        const seconds = time ? time[sample] : sample / sampleRate;
        if (previous !== undefined) intervals.push(seconds - previous);
        previous = seconds;
        events.push(sample);
      }
      start = end;
    }
  }
  return { events, strides: summarizeIntervals(intervals) };
}
