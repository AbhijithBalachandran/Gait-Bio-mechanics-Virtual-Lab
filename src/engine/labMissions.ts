import { detectPeaks, matchEvents, thresholdCrossings } from './eventDetection';
import { contactIntervals } from './gaitPhysics';
import { generateGaitData, type Segment } from './syntheticGait';

export const MISSION_CASES = {
  impacts: { name: 'Extra impacts', detail: 'Short bumps appear between true contacts.', practiceSpeed: 1.15, testSpeed: 1.5 },
  weak: { name: 'Weak contacts', detail: 'Some true impacts have lower amplitude.', practiceSpeed: 1.25, testSpeed: .95 },
  mixed: { name: 'Mixed interference', detail: 'Weak contacts, stray peaks and baseline drift occur together.', practiceSpeed: 1.35, testSpeed: 1.8 },
} as const;

export type MissionCase = keyof typeof MISSION_CASES;
export type MissionPhase = 'practice' | 'check';
export type Sensor = Segment | 'pressure';

export const SENSOR_LABELS: Record<Sensor, string> = {
  foot: 'Foot IMU', shank: 'Shank IMU', thigh: 'Thigh IMU', pressure: 'Heel and toe FSR',
};

export const verticalUnit = (sensor: Sensor) => sensor === 'pressure' ? 'relative units' : 'm/s²';
export const MISSION_TOLERANCE_MS = 60;

export interface DetectorSettings {
  sensor: Sensor;
  method: 'crossing' | 'peak';
  threshold: number;
  smoothing: number;
  spacingMs: number;
}

export const DEFAULT_DETECTOR: DetectorSettings = {
  sensor: 'foot', method: 'crossing', threshold: 13, smoothing: 1, spacingMs: 200,
};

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

export function createMissionTrial(kind: MissionCase, seed: number, phase: MissionPhase, sensor: Sensor) {
  const caseSpec = MISSION_CASES[kind];
  const check = phase === 'check';
  const signalSeed = seed * 29 + (check ? 2647 : 1519);
  const gait = generateGaitData({
    height_cm: 170, weight_kg: 70, gender: 'other', age: 25, distance_m: 9,
    speed_ms: check ? caseSpec.testSpeed : caseSpec.practiceSpeed,
    noise: .52, seed: signalSeed, segment: sensor === 'pressure' ? 'foot' : sensor,
  });
  const intervals = contactIntervals(gait.signals.leftContact);
  // The file opens in stance, so the contact at sample zero would have no preceding observations.
  const reference = intervals.map(({ start }) => start).filter((start) => start > 0);
  const samplesPerStride = Math.round(gait.params.cycleTime * gait.sampleRate);
  const source = sensor === 'pressure'
    ? gait.signals.fsrHeel.map((heel, i) => heel + gait.signals.fsrToe[i])
    : gait.signals.accZ;
  const signal = [...source];
  const pulse = (center: number, magnitude: number, width: number) => {
    const start = Math.max(0, center - width);
    const end = Math.min(signal.length - 1, center + width);
    for (let i = start; i <= end; i++) signal[i] += magnitude * (1 - Math.abs(i - center) / (width + 1));
  };

  if (sensor !== 'pressure') {
    if (kind === 'mixed') {
      for (let i = 0; i < signal.length; i++) signal[i] += 1.1 * Math.sin(i / 100 + signalSeed);
    }
    reference.forEach((contact, i) => {
      const variation = (signalSeed + i * 7) % 5;
      if (kind === 'weak' && (i + signalSeed) % 3 !== 0) {
        pulse(contact + 1, sensor === 'foot' ? -6.8 : -1.6, 5);
      }
      if (kind === 'mixed' && (i + signalSeed) % 3 === 0) {
        pulse(contact + 1, sensor === 'foot' ? -5 : -1.3, 4);
      }
      if (kind === 'impacts' || (kind === 'mixed' && variation % 2 === 0)) {
        pulse(contact - Math.round(samplesPerStride * (.19 + .055 * variation)), 4.5 + variation * .5, 2);
      }
      if (kind === 'weak' && i % 2 === 0) {
        pulse(contact - Math.round(samplesPerStride * .38), 2.4, 2);
      }
    });
  } else if (kind === 'mixed') {
    reference.forEach((contact, i) => {
      if ((signalSeed + i) % 2 === 0) pulse(contact - Math.round(samplesPerStride * .24), .22, 2);
    });
  }

  return { gait, signal, reference };
}

export function evaluateDetector(trial: ReturnType<typeof createMissionTrial>, settings: DetectorSettings) {
  const { gait, signal, reference } = trial;
  const width = settings.smoothing;
  let sum = 0;
  const filtered = signal.map((value, index) => {
    sum += value - (index >= width ? signal[index - width] : 0);
    return sum / Math.min(index + 1, width);
  });
  const gap = Math.round(settings.spacingMs * gait.sampleRate / 1000);
  const tolerance = Math.round(MISSION_TOLERANCE_MS * gait.sampleRate / 1000);
  const crossings = thresholdCrossings(filtered, settings.threshold).rising;
  const candidates = settings.method === 'peak' ? detectPeaks(filtered, settings.threshold, gap) : crossings;
  const detections: number[] = [];
  for (const sample of candidates) {
    if (sample <= tolerance || sample >= filtered.length - tolerance) continue;
    if (sample - (detections[detections.length - 1] ?? -Infinity) >= gap) detections.push(sample);
  }
  return { filtered, detections, ...matchEvents(reference, detections, tolerance) };
}
