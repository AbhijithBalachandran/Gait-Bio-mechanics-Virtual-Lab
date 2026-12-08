import { contactIntervals, extremeIndex } from './gaitPhysics';
import { generateGaitData } from './syntheticGait';

export function thresholdCrossings(signal: readonly number[], threshold: number) {
  const rising: number[] = [];
  const falling: number[] = [];
  let contact = false;
  for (let i = 0; i < signal.length; i++) {
    const above = signal[i] >= threshold;
    if (above && !contact) rising.push(i);
    if (!above && contact) falling.push(i);
    contact = above;
  }
  return { rising, falling };
}

export function detectPeaks(signal: readonly number[], minHeight: number, minDistance: number): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < signal.length; i++) {
    if (signal[i] < minHeight || signal[i] <= (signal[i - 1] ?? -Infinity) || signal[i] < (signal[i + 1] ?? -Infinity)) continue;
    const previous = peaks[peaks.length - 1];
    if (previous === undefined || i - previous >= minDistance) peaks.push(i);
    else if (signal[i] > signal[previous]) peaks[peaks.length - 1] = i;
  }
  return peaks;
}

/** Pair consecutive events within a fixed tolerance. Each event can be used only once. */
export function matchEvents(reference: readonly number[], detected: readonly number[], tolerance: number) {
  let r = 0;
  let d = 0;
  const offsets: number[] = [];
  const pairs: { reference: number; detected: number }[] = [];
  const missed: number[] = [];
  const extra: number[] = [];
  while (r < reference.length && d < detected.length) {
    const offset = detected[d] - reference[r];
    if (offset < -tolerance) extra.push(detected[d++]);
    else if (offset > tolerance) missed.push(reference[r++]);
    else {
      offsets.push(offset);
      pairs.push({ reference: reference[r], detected: detected[d] });
      r++;
      d++;
    }
  }
  const tp = offsets.length;
  const fp = detected.length - tp;
  const fn = reference.length - tp;
  const denominator = 2 * tp + fp + fn;
  return {
    tp, fp, fn, offsets, pairs,
    missed: missed.concat(reference.slice(r)),
    extra: extra.concat(detected.slice(d)),
    f1: denominator ? 2 * tp / denominator : 0,
  };
}

export function detectorRecording(speed = 1.2, noise = .24, seed = 500) {
  const data = generateGaitData({
    height_cm: 170, weight_kg: 70, gender: 'other', age: 25, distance_m: 6, speed_ms: speed, noise, seed,
  });
  const contact = contactIntervals(data.signals.leftContact);
  return {
    data,
    initialContacts: contact.map(({ start }) => start),
    toeOffs: contact.map(({ end }) => end).filter((end) => end < data.nSamples),
    pressure: data.signals.fsrHeel.map((heel, i) => heel + data.signals.fsrToe[i]),
  };
}

export function summarizeStrideTime(events: readonly number[], sampleRate: number) {
  const seconds = events.slice(1).map((event, index) => (event - events[index]) / sampleRate);
  const mean = seconds.reduce((sum, time) => sum + time, 0) / seconds.length;
  const sd = seconds.length > 1
    ? Math.sqrt(seconds.reduce((sum, time) => sum + (time - mean) ** 2, 0) / (seconds.length - 1))
    : 0;
  return { seconds, mean, cv: seconds.length > 1 && mean > 0 ? sd / mean * 100 : null };
}

export function comparisonDetections(data: ReturnType<typeof detectorRecording>['data']) {
  const signal = data.signals.accZ;
  const gyro = data.signals.gyroY;
  const minGap = Math.round(.35 * data.sampleRate);
  const zeroes = thresholdCrossings(gyro, 0).falling.filter((sample) => {
    const radius = Math.round(.12 * data.sampleRate);
    return gyro[extremeIndex(gyro, Math.max(0, sample - radius), sample + 1, 'max')] >= 35;
  });
  return [
    { id: 'threshold', label: 'Acceleration threshold', events: thresholdCrossings(signal, 13).rising },
    { id: 'peak', label: 'Acceleration peaks', events: detectPeaks(signal, 12, minGap) },
    { id: 'zero', label: 'Gyroscope zero crossings', events: zeroes },
  ];
}
