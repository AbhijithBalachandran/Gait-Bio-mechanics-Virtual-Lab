// src/engine/syntheticGait.ts

/* ═══════════════════════════════════════════════════════
   Seeded PRNG — Mulberry32
   Deterministic pseudo-random number generator
   ═══════════════════════════════════════════════════════ */

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return (): number => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededGaussian(rng: () => number): number {
  const u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
}

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

export type Gender = 'male' | 'female' | 'other';
export type Segment = 'foot' | 'shank' | 'thigh';
export type Pathology = 'normal' | 'parkinsonian' | 'hemiplegic' | 'antalgic';

export interface GaitInput {
  height_cm: number;
  weight_kg: number;
  gender: Gender;
  age: number;
  distance_m: number;
  speed_ms?: number;
  gravity?: number;
  noise?: number;
  pathology?: Pathology;
  seed?: number;
  segment?: Segment;
}

export interface GaitDataPoint {
  time: number;
  value: number;
}

export interface GaitSignals {
  accX: number[];
  accY: number[];
  accZ: number[];
  gyroX: number[];
  gyroY: number[];
  gyroZ: number[];
  fsrHeel: number[];
  fsrToe: number[];
  hipAngle: number[];
  kneeAngle: number[];
  ankleAngle: number[];
  grfVertical: number[];
  grfAP: number[];
  grfML: number[];
  rightGrfVertical: number[];
  leftContact: boolean[];
  rightContact: boolean[];
  phase: number[];
  hipAngleRight: number[];
  kneeAngleRight: number[];
  ankleAngleRight: number[];
  timeArray: number[];
}

export interface SpatiotemporalParams {
  stepLength: number;
  strideLength: number;
  cadence: number;
  speed: number;
  cycleTime: number;
  stanceRatio: number;
  rightStanceRatio: number;
  totalDistance: number;
  locomotion: 'walk' | 'run';
  swingRatio: number;
  totalStrides: number;
  duration: number;
}

export interface GaitData {
  input: GaitInput;
  params: SpatiotemporalParams;
  signals: GaitSignals;
  sampleRate: number;
  nSamples: number;
}

export const SAMPLE_RATE = 100;
export const MAX_SAMPLES = 60_000;
const STANDARD_GRAVITY = 9.81;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(value, maximum));
}

/** A periodic, dimensionless teaching template, interpolated between landmarks. */
function curve(points: readonly (readonly [number, number])[], x: number): number {
  for (let i = 1; i < points.length; i++) {
    const [rightX, rightY] = points[i];
    if (x <= rightX) {
      const [leftX, leftY] = points[i - 1];
      const t = (x - leftX) / (rightX - leftX);
      return leftY + (rightY - leftY) * t * t * (3 - 2 * t);
    }
  }
  return points[points.length - 1][1];
}

// Qualitative sagittal-plane walking landmarks. Degrees, flexion/dorsiflexion positive.
const HIP = [[0, 30], [.1, 27], [.49, -14], [.62, -7], [.88, 32], [1, 30]] as const;
const KNEE = [[0, 5], [.14, 18], [.42, 5], [.60, 37], [.74, 61], [.95, 8], [1, 5]] as const;
const ANKLE = [[0, 0], [.09, -7], [.47, 10], [.60, -18], [.78, 2], [1, 0]] as const;
const FOOT_ORIENTATION = [[0, 12], [.13, 0], [.43, 0], [.63, -27], [.82, 17], [1, 12]] as const;
const WALK_VERTICAL = [[0, 0], [.25, 1.15], [.50, .78], [.8, 1.10], [1, 0]] as const;
const WALK_AP = [[0, 0], [.20, -.19], [.5, 0], [.78, .20], [1, 0]] as const;

export function getGaitParameters(input: GaitInput): SpatiotemporalParams {
  const { height_cm, weight_kg, age, distance_m, gravity = STANDARD_GRAVITY, pathology = 'normal' } = input;
  const values = [height_cm, weight_kg, age, distance_m, gravity, input.speed_ms ?? 1];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError('Height, mass, age, distance, gravity, and walking speed must be positive finite values.');
  }

  const ageScale = clamp(1 - Math.max(0, age - 60) * .003, .75, 1);
  const anthropometricScale = input.gender === 'female' ? .94 : input.gender === 'male' ? 1 : .97;
  const normalStep = .413 * (height_cm / 100) * ageScale * anthropometricScale;
  const normalCadence = (input.gender === 'female' ? 121 : input.gender === 'male' ? 117 : 119);
  const referenceSpeed = normalStep * normalCadence / 60;
  const sizeFactor = pathology === 'parkinsonian' ? .65 : pathology === 'normal' ? 1 : .85;
  const cadenceFactor = pathology === 'parkinsonian' ? 1.3 : 1;
  const gravityFactor = Math.sqrt(gravity / STANDARD_GRAVITY);
  const requestedSpeed = input.speed_ms;
  const cadenceEstimate = normalCadence * cadenceFactor * gravityFactor *
    (requestedSpeed === undefined ? 1 : Math.sqrt(requestedSpeed / referenceSpeed));
  const samplesPerStride = Math.round(120 * SAMPLE_RATE / cadenceEstimate);
  if (samplesPerStride < 16 || samplesPerStride > MAX_SAMPLES) {
    throw new RangeError('This speed and gravity are outside the simulator\'s supported recording range.');
  }

  const cycleTime = samplesPerStride / SAMPLE_RATE;
  const cadence = 120 / cycleTime;
  const stepLength = requestedSpeed === undefined ? normalStep * sizeFactor : requestedSpeed * 60 / cadence;
  const strideLength = 2 * stepLength;
  const speed = stepLength * cadence / 60;
  const locomotion = speed >= 3 ? 'run' : 'walk';
  const walkingStance = clamp(.60 - .065 * (speed - 1.20), .50, .69);
  const baseStance = locomotion === 'run' ? clamp(.45 - .03 * (speed - 3), .29, .45) : walkingStance;
  const stanceRatio = clamp(baseStance + (pathology === 'parkinsonian' ? .035 : pathology === 'antalgic' ? .035 : 0), .27, .76);
  const rightStanceRatio = clamp(stanceRatio - (pathology === 'hemiplegic' ? .085 : pathology === 'antalgic' ? .13 : 0), .25, .76);
  const totalStrides = Math.ceil(distance_m / strideLength);
  if (totalStrides * samplesPerStride > MAX_SAMPLES) {
    throw new RangeError('Choose a shorter distance. This lab allows up to ten minutes of simulated data per recording.');
  }
  return {
    stepLength, strideLength, cadence, speed, cycleTime, stanceRatio, rightStanceRatio,
    swingRatio: 1 - stanceRatio, totalDistance: totalStrides * strideLength,
    totalStrides, duration: totalStrides * cycleTime, locomotion,
  };
}

function walkingPhase(phase: number, stance: number): number {
  return phase < stance ? .6 * phase / stance : .6 + .4 * (phase - stance) / (1 - stance);
}

function segmentAngle(phase: number, stance: number, segment: Segment): number {
  const x = walkingPhase(phase, stance);
  if (segment === 'thigh') return curve(HIP, x);
  if (segment === 'shank') return curve(HIP, x) - curve(KNEE, x);
  return curve(FOOT_ORIENTATION, x);
}

export function generateGaitData(input: GaitInput): GaitData {
  const params = getGaitParameters(input);
  const sampleRate = SAMPLE_RATE;
  const samplesPerStride = Math.round(params.cycleTime * sampleRate);
  const nSamples = samplesPerStride * params.totalStrides;
  const rng = mulberry32(input.seed ?? 42);
  const noise = clamp(Number.isFinite(input.noise) ? input.noise! : .2, 0, 1);
  const gravity = input.gravity ?? STANDARD_GRAVITY;
  const bodyWeight = input.weight_kg * gravity;
  const segment = input.segment ?? 'foot';
  const pathology = input.pathology ?? 'normal';
  const amplitude = pathology === 'parkinsonian' ? .65 : 1;
  const rightAmplitude = pathology === 'hemiplegic' ? .56 : pathology === 'antalgic' ? .84 : amplitude;
  const speedScale = clamp(1 + .16 * (params.speed - 1.2), .82, 1.45);
  const running = params.locomotion === 'run';
  const signals: GaitSignals = {
    accX: [], accY: [], accZ: [], gyroX: [], gyroY: [], gyroZ: [], fsrHeel: [], fsrToe: [],
    hipAngle: [], kneeAngle: [], ankleAngle: [], hipAngleRight: [], kneeAngleRight: [], ankleAngleRight: [],
    grfVertical: [], grfAP: [], grfML: [], rightGrfVertical: [],
    leftContact: [], rightContact: [], phase: [], timeArray: [],
  };

  const randn = () => seededGaussian(rng);
  const vertical = (contactPhase: number) => running
    ? Math.sin(Math.PI * contactPhase) * 2
    : curve(WALK_VERTICAL, contactPhase);

  for (let i = 0; i < nSamples; i++) {
    const phase = (i % samplesPerStride) / samplesPerStride;
    const rightPhase = (phase + .5) % 1;
    const contact = phase < params.stanceRatio;
    const rightContact = rightPhase < params.rightStanceRatio;
    const u = phase / params.stanceRatio;
    const rightU = rightPhase / params.rightStanceRatio;
    const x = walkingPhase(phase, params.stanceRatio);
    const r = walkingPhase(rightPhase, params.rightStanceRatio);
    const angle = segmentAngle(phase, params.stanceRatio, segment);
    const previousPhase = ((i + samplesPerStride - 1) % samplesPerStride) / samplesPerStride;
    const previousAngle = segmentAngle(previousPhase, params.stanceRatio, segment);
    const angleRad = angle * Math.PI / 180;
    const impactGain = segment === 'foot' ? 8 : segment === 'shank' ? 3 : 1;
    const impactWidth = segment === 'foot' ? .018 : segment === 'shank' ? .036 : .065;
    const impact = contact ? impactGain * Math.exp(-((u / impactWidth) ** 2)) : 0;
    const oscillation = Math.sin(2 * Math.PI * phase);
    const affectedWeight = pathology === 'antalgic' ? .72 : pathology === 'hemiplegic' ? .82 : 1;
    const verticalForce = contact ? bodyWeight * speedScale * vertical(u) : 0;
    const ap = contact ? bodyWeight * speedScale * curve(WALK_AP, u) : 0;

    signals.phase.push(phase);
    signals.timeArray.push(i / sampleRate);
    signals.leftContact.push(contact);
    signals.rightContact.push(rightContact);
    signals.hipAngle.push(curve(HIP, x) * amplitude);
    signals.kneeAngle.push(curve(KNEE, x) * amplitude);
    signals.ankleAngle.push(curve(ANKLE, x) * amplitude);
    signals.hipAngleRight.push(curve(HIP, r) * rightAmplitude);
    signals.kneeAngleRight.push(curve(KNEE, r) * rightAmplitude);
    signals.ankleAngleRight.push(curve(ANKLE, r) * rightAmplitude);
    signals.accX.push(gravity * Math.sin(angleRad) + .8 * oscillation * amplitude + noise * randn() * .25);
    signals.accY.push(.30 * Math.sin(4 * Math.PI * phase) * amplitude + noise * randn() * .12);
    signals.accZ.push(gravity * Math.cos(angleRad) + impact + .9 * oscillation * amplitude + noise * randn() * .4);
    signals.gyroY.push((angle - previousAngle) * sampleRate * amplitude + noise * randn() * 5);
    signals.gyroX.push(15 * oscillation * amplitude + noise * randn() * 1.5);
    signals.gyroZ.push(8 * Math.sin(4 * Math.PI * phase) * amplitude + noise * randn() * 1.5);
    signals.fsrHeel.push(contact ? clamp(curve([[0, .18], [.2, 1], [.62, .32], [.82, 0], [1, 0]], u) + noise * randn() * .035, 0, 1.1) : 0);
    signals.fsrToe.push(contact ? clamp(curve([[0, 0], [.3, .06], [.54, .32], [.87, 1], [1, .12]], u) + noise * randn() * .035, 0, 1.1) : 0);
    signals.grfVertical.push(verticalForce);
    signals.grfAP.push(ap);
    signals.grfML.push(contact ? bodyWeight * .03 * Math.sin(Math.PI * u) * Math.cos(Math.PI * u) : 0);
    signals.rightGrfVertical.push(rightContact ? bodyWeight * speedScale * affectedWeight * vertical(rightU) : 0);
  }

  return { input, params, signals, sampleRate, nSamples };
}
