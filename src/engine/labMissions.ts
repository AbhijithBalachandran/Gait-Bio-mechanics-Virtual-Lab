import { detectPeaks, hysteresisCrossings, matchEvents } from './eventDetection';
import { generateGaitData, type Segment } from './syntheticGait';

export const MISSION_CASES = {
  impacts: {
    name: 'Extra impacts',
    detail: 'Knocks and cable movement add short bumps between true contacts.',
    caseFile: 'Case file 01 · A rehabilitation clinic reports that its wearable counts more steps than patients take.',
    hint: 'The extra bumps are brief and fall between contacts. A minimum spacing close to half a stride (about 500 ms) ignores them; a higher peak height also helps.',
    practiceSpeed: 1.15, testSpeed: 1.5,
  },
  weak: {
    name: 'Weak contacts',
    detail: 'Soft landings lower some contact peaks, and the insole slips so some heel loads rise slowly.',
    caseFile: 'Case file 02 · A study of older adults is missing steps: soft landings barely register.',
    hint: 'Weak contacts stay under a high threshold. Lower it in small steps while watching precision, and add hysteresis so a slow, noisy rise counts once.',
    practiceSpeed: 1.25, testSpeed: .95,
  },
  mixed: {
    name: 'Mixed interference',
    detail: 'Weak contacts, stray peaks, baseline drift and brief insole dropouts occur together.',
    caseFile: 'Case file 03 · Home-trial data arrive with knocks, soft landings, drift and dropouts all at once.',
    hint: 'Fix one problem at a time on the practice recording: spacing for stray peaks, a lower threshold for weak contacts, hysteresis for noisy rises. The test walk is at a different speed, so leave some margin.',
    practiceSpeed: 1.35, testSpeed: 1.8,
  },
} as const;

export type MissionCase = keyof typeof MISSION_CASES;
export type MissionPhase = 'practice' | 'check';
export type Sensor = Segment | 'pressure';

export const SENSOR_LABELS: Record<Sensor, string> = {
  foot: 'Foot IMU', shank: 'Shank IMU', thigh: 'Thigh IMU', pressure: 'Heel and toe FSR',
};

export const verticalUnit = (sensor: Sensor) => sensor === 'pressure' ? 'relative units' : 'm/s²';
export const MISSION_TOLERANCE_MS = 60;
/** Walking distance per mission trial; gives at least 20 left-foot contacts at every mission speed. */
export const MISSION_DISTANCE_M = 34;

export interface DetectorSettings {
  sensor: Sensor;
  method: 'crossing' | 'peak';
  threshold: number;
  /** For crossings: the signal must fall this far below the threshold before a new event can start. */
  hysteresis: number;
  smoothing: number;
  spacingMs: number;
}

export const DEFAULT_DETECTOR: DetectorSettings = {
  sensor: 'foot', method: 'crossing', threshold: 13, hysteresis: 0, smoothing: 1, spacingMs: 200,
};

export const defaultThreshold = (sensor: Sensor) => sensor === 'pressure' ? .24 : 13;

export function formatMissionCode(kind: MissionCase, seed: number): string {
  return `KL1-${kind.toUpperCase()}-${String(seed).padStart(4, '0')}`;
}

export function parseMissionCode(raw: string): { kind: MissionCase; seed: number; code: string } | null {
  const match = /^KL1-(IMPACTS|WEAK|MIXED)-(\d{4})$/i.exec(raw.trim());
  if (!match) return null;
  const kind = match[1].toLowerCase() as MissionCase;
  const seed = Number(match[2]);
  return { kind, seed, code: formatMissionCode(kind, seed) };
}

/** Small deterministic uniform noise source in [−1, 1]. */
const mulberry = (seed: number) => {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
};

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

export function createMissionTrial(kind: MissionCase, seed: number, phase: MissionPhase, sensor: Sensor) {
  const caseSpec = MISSION_CASES[kind];
  const check = phase === 'check';
  const signalSeed = seed * 29 + (check ? 2647 : 1519);
  const gait = generateGaitData({
    height_cm: 170, weight_kg: 70, sex: 'other', age: 25, distance_m: MISSION_DISTANCE_M,
    speed_ms: check ? caseSpec.testSpeed : caseSpec.practiceSpeed,
    noise: .52, seed: signalSeed, segment: sensor === 'pressure' ? 'foot' : sensor,
  });
  // The file opens in stance, so the contact at sample zero would have no preceding observations.
  const reference = gait.events.leftIC.filter((start) => start > 0);
  const stride = Math.round(gait.params.cycleTime * gait.sampleRate);
  const source = sensor === 'pressure'
    ? gait.signals.fsrHeel.map((heel, i) => heel + gait.signals.fsrToe[i])
    : gait.signals.accZ;
  const signal = [...source];
  const pulse = (center: number, magnitude: number, width: number) => {
    const start = Math.max(0, center - width);
    const end = Math.min(signal.length - 1, center + width);
    for (let i = start; i <= end; i++) signal[i] += magnitude * (1 - Math.abs(i - center) / (width + 1));
  };
  // Artifact sizes are scaled to this sensor's own contact peak, so every placement gets the same challenge.
  const baseline = median(source);
  const contactPeak = median(reference.map((contact) => Math.max(...source.slice(contact - 1, contact + 3))));
  const span = Math.max(contactPeak - baseline, 1e-6);
  const varied = (i: number) => (signalSeed + i * 7) % 5;

  if (sensor !== 'pressure') {
    if (kind === 'mixed') {
      for (let i = 0; i < signal.length; i++) signal[i] += .12 * span * Math.sin(i / 100 + signalSeed);
    }
    reference.forEach((contact, i) => {
      if (kind === 'weak' && (i + signalSeed) % 3 !== 0) pulse(contact + 1, -.3 * span, 3);
      if (kind === 'mixed' && (i + signalSeed) % 3 === 0) pulse(contact + 1, -.25 * span, 3);
      if (kind === 'impacts' || (kind === 'mixed' && varied(i) % 2 === 0)) {
        pulse(contact - Math.round(stride * (.24 + .05 * varied(i))), (.55 + .04 * varied(i)) * span, 1);
      }
      if (kind === 'weak' && i % 2 === 0) pulse(contact - Math.round(stride * .3), .3 * span, 2);
    });
  } else {
    // A real insole never reads exactly zero: offset and electrical noise remain in swing.
    const offsetNoise = mulberry(signalSeed);
    for (let i = 0; i < signal.length; i++) signal[i] += .03 + .015 * offsetNoise();
    reference.forEach((contact, i) => {
      // Cable flex in swing: brief spikes on an otherwise silent insole.
      if (kind === 'impacts' || (kind === 'mixed' && varied(i) % 2 === 0)) {
        pulse(contact - Math.round(stride * (.2 + .05 * varied(i))), .3 + .03 * varied(i), 1);
      }
      // Insole slip: the heel sensor sits off the heel, so some contacts load slowly.
      if ((kind === 'weak' || kind === 'mixed') && (i + signalSeed) % 3 !== 1) {
        for (let k = 0; k < 12; k++) signal[contact + k] *= .12 + .075 * k;
      }
      // Dropout: a connector briefly loses contact in mid-stance.
      if (kind === 'mixed' && (i + signalSeed) % 4 === 0) {
        const at = contact + Math.round(stride * .25);
        for (let k = 0; k < 3; k++) signal[at + k] = 0;
      }
    });
    if (kind === 'mixed') {
      // Creep and warming raise the baseline slowly across the recording.
      for (let i = 0; i < signal.length; i++) signal[i] += .18 * i / signal.length;
    }
  }

  return { gait, signal, reference };
}

export function evaluateDetector(trial: ReturnType<typeof createMissionTrial>, settings: DetectorSettings) {
  const { gait, signal, reference } = trial;
  const width = Math.max(1, Math.round(settings.smoothing));
  let sum = 0;
  // Trailing (causal) moving average, as a real-time device would use; it delays events by (width − 1)/2 samples.
  const filtered = signal.map((value, index) => {
    sum += value - (index >= width ? signal[index - width] : 0);
    return sum / Math.min(index + 1, width);
  });
  const gap = Math.round(settings.spacingMs * gait.sampleRate / 1000);
  const tolerance = Math.round(MISSION_TOLERANCE_MS * gait.sampleRate / 1000);
  const candidates = settings.method === 'peak'
    ? detectPeaks(filtered, settings.threshold, gap)
    : hysteresisCrossings(filtered, settings.threshold, settings.threshold - Math.max(0, settings.hysteresis ?? 0)).rising;
  const detections: number[] = [];
  for (const sample of candidates) {
    if (sample <= tolerance || sample >= filtered.length - tolerance) continue;
    if (sample - (detections[detections.length - 1] ?? -Infinity) >= gap) detections.push(sample);
  }
  const result = matchEvents(reference, detections, tolerance);
  const ms = 1000 / gait.sampleRate;
  const meanAbsoluteMs = result.meanAbsoluteOffset === null ? null : result.meanAbsoluteOffset * ms;
  return {
    filtered, detections, ...result,
    meanAbsoluteMs,
    biasMs: result.bias === null ? null : result.bias * ms,
    filterDelayMs: (width - 1) / 2 * ms,
    score: missionScore(result.f1, meanAbsoluteMs),
  };
}

/** Mission score (0–100): F1 reduced by up to 40% as the mean timing error grows to the matching window. */
export function missionScore(f1: number, meanAbsoluteMs: number | null): number {
  const timing = meanAbsoluteMs === null ? 1 : 1 - .4 * Math.min(1, meanAbsoluteMs / MISSION_TOLERANCE_MS);
  return Math.round(100 * f1 * timing);
}
