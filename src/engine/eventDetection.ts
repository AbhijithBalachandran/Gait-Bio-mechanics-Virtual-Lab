import { extremeIndex } from './gaitPhysics';
import { generateGaitData, type Pathology } from './syntheticGait';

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

/**
 * Threshold crossings with hysteresis and debounce: the signal must rise above `on` to switch on,
 * fall below `off` to switch off, and stay in each state for at least `minSamples`.
 */
export function hysteresisCrossings(signal: readonly number[], on: number, off = on, minSamples = 1) {
  const rising: number[] = [];
  const falling: number[] = [];
  let active = false;
  let lastChange = -Infinity;
  for (let i = 0; i < signal.length; i++) {
    if (i - lastChange < minSamples) continue;
    if (!active && signal[i] >= on) {
      active = true;
      lastChange = i;
      rising.push(i);
    } else if (active && signal[i] < off) {
      active = false;
      lastChange = i;
      falling.push(i);
    }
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

/**
 * Pair reference and detected events one-to-one within a fixed tolerance (samples).
 * Both lists must be sorted. Matching is greedy in time order; each event is used at most once.
 */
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
  const mean = tp ? offsets.reduce((sum, offset) => sum + offset, 0) / tp : null;
  const sd = tp > 1 && mean !== null
    ? Math.sqrt(offsets.reduce((sum, offset) => sum + (offset - mean) ** 2, 0) / (tp - 1)) : null;
  return {
    tp, fp, fn, offsets, pairs,
    missed: missed.concat(reference.slice(r)),
    extra: extra.concat(detected.slice(d)),
    f1: denominator ? 2 * tp / denominator : 0,
    precision: detected.length ? tp / detected.length : null,
    recall: reference.length ? tp / reference.length : null,
    /** Mean absolute timing error of matched events (samples). */
    meanAbsoluteOffset: tp ? offsets.reduce((sum, offset) => sum + Math.abs(offset), 0) / tp : null,
    /** Signed bias of matched events (samples); positive means detections are late. */
    bias: mean,
    /** Sample standard deviation of matched offsets (samples). */
    offsetSd: sd,
  };
}

export function detectorRecording(speed = 1.2, noise = .24, seed = 500, distance = 9, pathology: Pathology = 'normal') {
  const data = generateGaitData({
    height_cm: 170, weight_kg: 70, sex: 'other', age: 25, distance_m: distance, speed_ms: speed, noise, seed, pathology,
  });
  return {
    data,
    // The recording opens in stance, so the contact at sample zero has no preceding observations.
    initialContacts: data.events.leftIC.filter((sample) => sample > 0),
    toeOffs: data.events.leftTO,
    pressure: data.signals.fsrHeel.map((heel, i) => heel + data.signals.fsrToe[i]),
  };
}

/** Stride times from successive same-foot contacts. Mean and CV are null when there are too few events. */
export function summarizeStrideTime(events: readonly number[], sampleRate: number) {
  const seconds = events.slice(1).map((event, index) => (event - events[index]) / sampleRate);
  return summarizeIntervals(seconds);
}

export function summarizeIntervals(seconds: number[]) {
  if (!seconds.length) return { seconds, mean: null, cv: null, status: 'Need at least two contacts of the same foot.' };
  const mean = seconds.reduce((sum, time) => sum + time, 0) / seconds.length;
  const sd = seconds.length > 1
    ? Math.sqrt(seconds.reduce((sum, time) => sum + (time - mean) ** 2, 0) / (seconds.length - 1))
    : 0;
  return {
    seconds, mean,
    cv: seconds.length > 1 && mean > 0 ? sd / mean * 100 : null,
    status: seconds.length > 1 ? 'ok' : 'Need at least three contacts to estimate variability.',
  };
}

export function comparisonDetections(data: ReturnType<typeof detectorRecording>['data']) {
  const signal = data.signals.accZ;
  const gyro = data.signals.gyroY;
  const minGap = Math.round(.35 * data.sampleRate);
  // Foot gyroscope rule: after each mid-swing peak, the next negative-going zero crossing approximates initial contact.
  const zeroes = thresholdCrossings(gyro, 0).falling.filter((sample) => {
    const radius = Math.round(.15 * data.sampleRate);
    return gyro[extremeIndex(gyro, Math.max(0, sample - radius), sample + 1, 'max')] >= 100;
  });
  // Events at the first sample only reflect where the recording starts.
  const afterStart = (events: number[]) => events.filter((sample) => sample > 0);
  return [
    { id: 'threshold', label: 'Acceleration threshold', events: afterStart(hysteresisCrossings(signal, 50, 25, minGap).rising) },
    { id: 'peak', label: 'Acceleration peaks', events: afterStart(detectPeaks(signal, 50, minGap)) },
    { id: 'zero', label: 'Gyroscope zero crossings', events: afterStart(zeroes) },
  ];
}
