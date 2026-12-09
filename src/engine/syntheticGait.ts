// src/engine/syntheticGait.ts
//
// Single source of truth for simulated walking. Every channel (contacts, joint
// angles, forces, insole and inertial signals) is derived from one bilateral
// time base. Model equations, parameter values and sources are documented in
// MODEL.md. The model is a teaching model: waveform templates are illustrative
// and must not be read as measured population data.

/* ═══════════════════════════════════════════════════════
   Seeded PRNG — Mulberry32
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

export type Sex = 'male' | 'female' | 'other';
/** @deprecated Use Sex. */
export type Gender = Sex;
export type Segment = 'foot' | 'shank' | 'thigh';
export type Pathology = 'normal' | 'parkinsonian' | 'hemiplegic' | 'antalgic';
export type Severity = 'mild' | 'moderate' | 'severe';
export type Side = 'left' | 'right';
/** Isolated ankle impairment applied to both limbs, for the ankle kinematics experiment. */
export type AnkleCondition = 'normal' | 'restricted-dorsiflexion' | 'plantarflexor-weakness' | 'foot-drop' | 'steppage';

/** Measurement imperfections applied to the simulated inertial sensor. */
export interface SensorModel {
  /** Rotation of the sensor on the segment about the mediolateral axis (degrees). */
  misalignmentDeg?: number;
  /** Rotation of the sensor about its own vertical axis (degrees); mixes the X and Y axes. */
  mountYawDeg?: number;
  /** Constant accelerometer offset on every axis (m/s²). */
  accBias?: number;
  /** Constant gyroscope offset on every axis (°/s). */
  gyroBias?: number;
  /** Gyroscope bias random walk (°/s per √s). */
  gyroBiasDrift?: number;
  /** Accelerometer full-scale range (g). */
  accRangeG?: number;
  /** Gyroscope full-scale range (°/s). */
  gyroRangeDps?: number;
  /** ADC resolution (bits) across each full-scale range. 0 disables quantisation. */
  resolutionBits?: number;
}

export interface GaitInput {
  height_cm: number;
  weight_kg: number;
  /** Sets default step length and cadence. */
  sex?: Sex;
  /** @deprecated Older saved inputs used this name; read as `sex`. */
  gender?: Sex;
  age: number;
  distance_m: number;
  speed_ms?: number;
  gravity?: number;
  /** Relative white-noise level, 0–1. */
  noise?: number;
  pathology?: Pathology;
  severity?: Severity;
  /** Affected limb for hemiparetic and antalgic patterns. */
  affectedSide?: Side;
  /** Biological stride-time coefficient of variation (%). Defaults by pathology. */
  strideCv?: number;
  seed?: number;
  /** Segment carrying the simulated IMU. */
  segment?: Segment;
  /** Samples per second. */
  sampleRate?: number;
  sensor?: SensorModel;
  /** Add a brief heel-strike impact transient to the vertical force. */
  heelImpact?: boolean;
  ankleCondition?: AnkleCondition;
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
  rightAccX: number[];
  rightAccZ: number[];
  rightGyroY: number[];
  fsrHeel: number[];
  fsrToe: number[];
  rightFsrHeel: number[];
  rightFsrToe: number[];
  hipAngle: number[];
  kneeAngle: number[];
  ankleAngle: number[];
  hipAngleRight: number[];
  kneeAngleRight: number[];
  ankleAngleRight: number[];
  footAngle: number[];
  /** Left internal ankle moment, plantarflexor positive (N·m/kg), from the GRF acting at the centre of pressure. */
  ankleMoment: number[];
  /** Left ankle power (W/kg): moment × plantarflexion angular velocity; positive = generation. */
  anklePower: number[];
  grfVertical: number[];
  grfAP: number[];
  grfML: number[];
  rightGrfVertical: number[];
  rightGrfAP: number[];
  rightGrfML: number[];
  /** Vertical centre-of-mass acceleration from the summed forces, (F_L + F_R)/m − g. */
  comAccZ: number[];
  leftContact: boolean[];
  rightContact: boolean[];
  /** Position in the current left stride, 0–1. */
  phase: number[];
  timeArray: number[];
}

export interface GaitEvents {
  leftIC: number[];
  leftTO: number[];
  rightIC: number[];
  rightTO: number[];
}

export interface SpatiotemporalParams {
  /** Mean of left and right step lengths (m). */
  stepLength: number;
  leftStepLength: number;
  rightStepLength: number;
  strideLength: number;
  /** Steps per minute, from the nominal stride time. */
  cadence: number;
  speed: number;
  /** Nominal stride time (s); individual strides vary by strideCv. */
  cycleTime: number;
  /** Left stance as a fraction of the stride. */
  stanceRatio: number;
  rightStanceRatio: number;
  swingRatio: number;
  /** Right initial contact as a fraction of the left stride. */
  rightOffset: number;
  /** Total double support as a fraction of the stride. */
  doubleSupport: number;
  totalDistance: number;
  requestedDistance: number;
  locomotion: 'walk';
  froude: number;
  legLength: number;
  strideCv: number;
  totalStrides: number;
  duration: number;
}

export interface GaitData {
  input: GaitInput;
  params: SpatiotemporalParams;
  signals: GaitSignals;
  events: GaitEvents;
  sampleRate: number;
  nSamples: number;
}

/* ═══════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════ */

export const SAMPLE_RATE = 100;
export const MAX_SAMPLES = 60_000;
export const STANDARD_GRAVITY = 9.81;
/** Froude number above which this lab stops modelling walking. */
export const WALK_FROUDE_LIMIT = 0.5;
const MIN_DOUBLE_SUPPORT = 0.03;
const SEVERITY: Record<Severity, number> = { mild: 0.5, moderate: 1, severe: 1.5 };

// Anthropometric ratios of standing height (Winter, Biomechanics and Motor Control of Human Movement).
const LEG = 0.53;
const THIGH = 0.245;
const SHANK = 0.246;
const FOOT = 0.152;
const ANKLE_HEIGHT = 0.039;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(value, maximum));
}

/* ═══════════════════════════════════════════════════════
   Shape-preserving cubic interpolation (Fritsch–Carlson)
   ═══════════════════════════════════════════════════════ */

type Landmarks = readonly (readonly [number, number])[];

/** Monotone piecewise-cubic curve through landmarks. Extremes occur only at landmarks. */
export function pchip(points: Landmarks, periodic = false): (x: number) => number {
  const n = points.length;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const h = xs.slice(1).map((x, i) => x - xs[i]);
  const d = h.map((width, i) => (ys[i + 1] - ys[i]) / width);
  const interior = (hPrev: number, dPrev: number, hNext: number, dNext: number) => {
    if (dPrev * dNext <= 0) return 0;
    const w1 = 2 * hNext + hPrev;
    const w2 = hNext + 2 * hPrev;
    return (w1 + w2) / (w1 / dPrev + w2 / dNext);
  };
  const m = new Array<number>(n);
  for (let i = 1; i < n - 1; i++) m[i] = interior(h[i - 1], d[i - 1], h[i], d[i]);
  if (periodic) {
    m[0] = m[n - 1] = interior(h[n - 2], d[n - 2], h[0], d[0]);
  } else {
    m[0] = d[0];
    m[n - 1] = d[n - 2];
  }
  return (x: number) => {
    if (periodic) x = ((x % 1) + 1) % 1;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let k = 0;
    while (x > xs[k + 1]) k++;
    const t = (x - xs[k]) / h[k];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * m[k] +
      (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * m[k + 1];
  };
}

/* ═══════════════════════════════════════════════════════
   Joint-angle templates (degrees; flexion and dorsiflexion positive)
   Landmarks are in template coordinates where stance occupies 0–0.6.
   ═══════════════════════════════════════════════════════ */

interface LimbPattern {
  ankleDorsiflexionPeak?: number;
  hipOffset: number;
  hipRange: number;
  kneeOffset: number;
  kneeLoading: number;
  kneeSwing: number;
  ankleContact: number;
  anklePushOff: number;
  ankleSwing: number;
}

const NORMAL_LIMB: LimbPattern = {
  hipOffset: 0, hipRange: 1, kneeOffset: 0, kneeLoading: 18, kneeSwing: 61, ankleContact: 0, anklePushOff: -18, ankleSwing: 2,
};

function limbCurves(limb: LimbPattern) {
  const hipMean = 8.5;
  const hip = (value: number) => hipMean + (value - hipMean) * limb.hipRange + limb.hipOffset;
  const swingScale = (limb.kneeSwing - 5) / 56;
  const knee = (value: number) => value + limb.kneeOffset;
  const ankleLoading = -7 + 0.5 * Math.min(0, limb.ankleContact);
  return {
    hip: pchip([[0, hip(30)], [0.1, hip(27)], [0.49, hip(-14)], [0.62, hip(-7)], [0.88, hip(32)], [1, hip(30)]], true),
    knee: pchip([[0, knee(5)], [0.14, knee(limb.kneeLoading)], [0.42, knee(5)], [0.6, knee(5 + 32 * swingScale)],
      [0.74, knee(limb.kneeSwing)], [0.95, knee(8)], [1, knee(5)]], true),
    ankle: pchip([[0, limb.ankleContact], [0.09, Math.min(ankleLoading, limb.ankleContact - 1)], [0.47, limb.ankleDorsiflexionPeak ?? 10],
      [0.6, limb.anklePushOff], [0.78, limb.ankleSwing], [1, limb.ankleContact]], true),
  };
}

/** Maps a stride fraction to template coordinates so that toe-off falls at 0.6. */
export function walkingPhase(phase: number, stance: number): number {
  return phase < stance ? 0.6 * phase / stance : 0.6 + 0.4 * (phase - stance) / (1 - stance);
}

/* ═══════════════════════════════════════════════════════
   Ground reaction force and insole templates (fraction of stance)
   ═══════════════════════════════════════════════════════ */

interface LoadPattern {
  firstPeak: number;
  valley: number;
  secondPeak: number;
  braking: number;
  propulsion: number;
  heelLoadAtContact: number;
}

/**
 * Vertical force over one stance (fraction of body weight before stride normalisation).
 * Loading and unloading ramps span the double-support intervals at the start (a) and end (b)
 * of stance, so that the two feet share body weight while both are on the ground.
 */
function verticalCurve(load: LoadPattern, a: number, b: number) {
  const firstPeakAt = clamp(a + 0.05, 0.12, 0.32);
  const secondPeakAt = 1 - clamp(b + 0.05, 0.12, 0.32);
  return pchip([[0, 0], [a / 2, 0.5 * load.firstPeak], [firstPeakAt, load.firstPeak],
    [(firstPeakAt + secondPeakAt) / 2, load.valley], [secondPeakAt, load.secondPeak],
    [1 - b / 2, 0.5 * load.secondPeak], [1, 0]]);
}

function apCurve(load: LoadPattern) {
  return pchip([[0, 0], [0.2, -load.braking], [0.5, 0], [0.8, load.propulsion], [1, 0]]);
}

const ML_CURVE = pchip([[0, 0], [0.04, -0.03], [0.12, 0.03], [0.25, 0.06], [0.5, 0.045], [0.8, 0.065], [0.95, 0.02], [1, 0]]);

function heelShare(load: LoadPattern) {
  return pchip([[0, load.heelLoadAtContact], [0.15, 0.95 * load.heelLoadAtContact + 0.05 * (1 - load.heelLoadAtContact)],
    [0.4, 0.55], [0.6, 0.12], [0.68, 0], [1, 0]]);
}

function toeShare(load: LoadPattern) {
  const early = 1 - load.heelLoadAtContact;
  return pchip([[0, early * 0.6], [0.12, Math.max(early * 0.6, 0.02)], [0.35, 0.2], [0.65, 0.65], [0.88, 0.95], [1, 1]]);
}

/* ═══════════════════════════════════════════════════════
   Pathology description
   ═══════════════════════════════════════════════════════ */

interface PatternSpec {
  sizeFactor: number;
  cadenceFactor: number;
  stance: { affected: number; other: number };
  /** Right initial contact as a fraction of the left stride when the right limb is affected. */
  offsetIfRightAffected: number;
  /** Step length of the affected limb relative to the mean step. */
  affectedStepScale: number;
  strideCv: number;
  affectedLimb: LimbPattern;
  otherLimb: LimbPattern;
  affectedLoad: (load: LoadPattern) => LoadPattern;
  otherLoad: (load: LoadPattern) => LoadPattern;
  affectedWeight: number;
}

function patternSpec(pathology: Pathology, severity: Severity): PatternSpec {
  const s = SEVERITY[severity];
  const same = (load: LoadPattern) => load;
  const base: PatternSpec = {
    sizeFactor: 1, cadenceFactor: 1, stance: { affected: 0, other: 0 }, offsetIfRightAffected: 0.5,
    affectedStepScale: 1, strideCv: 1.5, affectedLimb: NORMAL_LIMB, otherLimb: NORMAL_LIMB,
    affectedLoad: same, otherLoad: same, affectedWeight: 1,
  };
  switch (pathology) {
    case 'parkinsonian': {
      const limb: LimbPattern = {
        hipOffset: 5 * s, hipRange: 1 - 0.25 * s, kneeOffset: 5 * s, kneeLoading: 18 - 4 * s, kneeSwing: 61 - 8 * s,
        ankleContact: -6 * s, anklePushOff: -18 * (1 - 0.4 * s), ankleSwing: 2 - 2 * s,
      };
      const load = (l: LoadPattern): LoadPattern => ({
        ...l,
        firstPeak: 1 + (l.firstPeak - 1) * (1 - 0.5 * s),
        secondPeak: 1 + (l.secondPeak - 1) * (1 - 0.5 * s),
        valley: 1 - (1 - l.valley) * (1 - 0.5 * s),
        braking: l.braking * (1 - 0.3 * s),
        propulsion: l.propulsion * (1 - 0.3 * s),
        heelLoadAtContact: 1 - 0.5 * s,
      });
      return {
        ...base, sizeFactor: 1 - 0.3 * s, cadenceFactor: 1 + 0.05 * s, stance: { affected: 0.03 * s, other: 0.03 * s },
        strideCv: 1.5 + 1.5 * s, affectedLimb: limb, otherLimb: limb, affectedLoad: load, otherLoad: load,
      };
    }
    case 'hemiplegic':
      return {
        ...base, sizeFactor: 1 - 0.2 * s, cadenceFactor: 1 - 0.25 * s, stance: { affected: -0.06 * s, other: 0.04 * s },
        offsetIfRightAffected: 0.5 + 0.04 * s, affectedStepScale: 1 + 0.1 * s, strideCv: 2 + 1.5 * s,
        affectedLimb: {
          hipOffset: 0, hipRange: 1 - 0.2 * s, kneeOffset: 0, kneeLoading: 18 - 4 * s, kneeSwing: 61 - 17 * s,
          ankleContact: -6 * s, anklePushOff: -18 * (1 - 0.5 * s), ankleSwing: 2 - 10 * s,
        },
        affectedLoad: (l) => ({
          ...l, secondPeak: 1 + (l.secondPeak - 1) * (1 - 0.6 * s) - 0.05 * s, propulsion: l.propulsion * (1 - 0.5 * s),
          heelLoadAtContact: 1 - 0.55 * s,
        }),
        affectedWeight: 1 - 0.1 * s,
      };
    case 'antalgic':
      return {
        ...base, sizeFactor: 1 - 0.15 * s, cadenceFactor: 1 - 0.05 * s, stance: { affected: -0.1 * s, other: 0.03 * s },
        offsetIfRightAffected: 0.5 + 0.04 * s, affectedStepScale: 1 + 0.12 * s, strideCv: 2,
        affectedLimb: { ...NORMAL_LIMB, hipRange: 1 - 0.1 * s, kneeLoading: 18 - 4 * s, anklePushOff: -18 * (1 - 0.3 * s) },
        affectedLoad: (l) => ({ ...l, firstPeak: l.firstPeak - 0.08 * s, propulsion: l.propulsion * (1 - 0.3 * s) }),
        affectedWeight: 1 - 0.2 * s,
      };
    default:
      return base;
  }
}

/* ═══════════════════════════════════════════════════════
   Spatiotemporal parameters
   ═══════════════════════════════════════════════════════ */

/** Leg length (m) used for the Froude number. */
export function legLength(height_cm: number): number {
  return LEG * height_cm / 100;
}

/** Fr = v² / (g·L). */
export function froudeNumber(speed: number, gravity: number, leg: number): number {
  return speed * speed / (gravity * leg);
}

/** Highest walking speed this lab models (Fr = WALK_FROUDE_LIMIT). */
export function walkSpeedLimit(height_cm: number, gravity = STANDARD_GRAVITY): number {
  return Math.sqrt(WALK_FROUDE_LIMIT * gravity * legLength(height_cm));
}

function inputSex(input: GaitInput): Sex {
  return input.sex ?? input.gender ?? 'other';
}

interface Derived {
  params: SpatiotemporalParams;
  spec: PatternSpec;
  earthSpeed: number;
  affected: Side;
  samplesPerStride: number;
  sampleRate: number;
}

function derive(input: GaitInput): Derived {
  const { height_cm, weight_kg, age, distance_m, gravity = STANDARD_GRAVITY, pathology = 'normal' } = input;
  const sampleRate = input.sampleRate ?? SAMPLE_RATE;
  const values = [height_cm, weight_kg, age, distance_m, gravity, input.speed_ms ?? 1, sampleRate];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError('Height, mass, age, distance, gravity, walking speed and sample rate must be positive finite values.');
  }
  if (sampleRate < 20 || sampleRate > 1000) throw new RangeError('Choose a sample rate between 20 and 1000 Hz.');

  const sex = inputSex(input);
  const severity = input.severity ?? 'moderate';
  const affected = input.affectedSide ?? 'right';
  const spec = patternSpec(pathology, severity);
  const leg = legLength(height_cm);
  // Walking speed falls ~12–16% per decade after ~62 years, through step length rather than cadence (Himann 1988; Oberg 1993).
  const ageScale = clamp(1 - Math.max(0, age - 62) * 0.014, 0.6, 1);
  const normalStep = 0.413 * (height_cm / 100) * ageScale;
  const normalCadence = sex === 'female' ? 121 : sex === 'male' ? 117 : 119;
  const preferredStep = normalStep * spec.sizeFactor;
  const preferredCadence = normalCadence * spec.cadenceFactor;
  const preferredEarthSpeed = preferredStep * preferredCadence / 60;
  const gravityScale = Math.sqrt(gravity / STANDARD_GRAVITY);

  // Dynamic similarity: compute gait at the Earth speed with the same Froude number, then rescale time.
  const requestedSpeed = input.speed_ms;
  const earthSpeed = requestedSpeed === undefined ? preferredEarthSpeed : requestedSpeed / gravityScale;
  const froude = froudeNumber(earthSpeed, STANDARD_GRAVITY, leg);
  if (froude > WALK_FROUDE_LIMIT + 1e-9) {
    throw new RangeError(`This speed is above the walk–run transition (Froude number ${froude.toFixed(2)} > ${WALK_FROUDE_LIMIT}) for this leg length and gravity. The lab models walking only.`);
  }
  // Step frequency does not change with age (Oberg 1993), so a requested speed is split between step length and
  // cadence relative to a young adult of the same height; age only shortens the preferred step.
  const youngReferenceSpeed = 0.413 * (height_cm / 100) * spec.sizeFactor * preferredCadence / 60;
  const cadenceEstimate = preferredCadence * gravityScale *
    (requestedSpeed === undefined ? 1 : Math.sqrt(earthSpeed / youngReferenceSpeed));
  const samplesPerStride = Math.round(120 * sampleRate / cadenceEstimate);
  if (samplesPerStride < 16 || samplesPerStride > MAX_SAMPLES) {
    throw new RangeError('This speed and gravity are outside the simulator\'s supported recording range.');
  }
  const cycleTime = samplesPerStride / sampleRate;
  const cadence = 120 / cycleTime;
  const speed = requestedSpeed ?? preferredEarthSpeed * gravityScale;
  const stepLength = speed * 60 / cadence;
  const strideLength = 2 * stepLength;

  // Stance is ~62% of the stride (Perry and Burnfield) and shortens by ~0.3 percentage points per 0.1 m/s
  // across 0.6–1.7 m/s (Hebenstreit et al. 2015).
  const walkingStance = clamp(0.62 - 0.03 * (earthSpeed - 1.2), 0.56, 0.70);
  const stanceOf = (side: Side) => clamp(walkingStance + (side === affected ? spec.stance.affected : spec.stance.other), 0.45, 0.78);
  let leftStance = stanceOf('left');
  let rightStance = stanceOf('right');
  const rightOffset = affected === 'right' ? spec.offsetIfRightAffected : 1 - spec.offsetIfRightAffected;
  // Walking keeps at least one foot on the ground: both double-support intervals stay positive.
  rightStance = Math.max(rightStance, 1 + MIN_DOUBLE_SUPPORT - rightOffset);
  leftStance = Math.max(leftStance, rightOffset + MIN_DOUBLE_SUPPORT);
  const doubleSupport = (rightOffset + rightStance - 1) + (leftStance - rightOffset);

  const affectedStep = stepLength * spec.affectedStepScale;
  const otherStep = 2 * stepLength - affectedStep;
  const rightStepLength = affected === 'right' ? affectedStep : otherStep;
  const leftStepLength = affected === 'right' ? otherStep : affectedStep;

  const totalStrides = Math.ceil(distance_m / strideLength);
  if (totalStrides * samplesPerStride > MAX_SAMPLES) {
    throw new RangeError(`Choose a shorter distance. This lab allows up to ${MAX_SAMPLES.toLocaleString('en')} samples per recording.`);
  }
  const strideCv = clamp(input.strideCv ?? spec.strideCv, 0, 10);

  return {
    spec, earthSpeed, affected, samplesPerStride, sampleRate,
    params: {
      stepLength, leftStepLength, rightStepLength, strideLength, cadence, speed, cycleTime,
      stanceRatio: leftStance, rightStanceRatio: rightStance, swingRatio: 1 - leftStance, rightOffset, doubleSupport,
      totalDistance: totalStrides * strideLength, requestedDistance: distance_m, locomotion: 'walk',
      froude: froudeNumber(speed, gravity, leg), legLength: leg, strideCv, totalStrides,
      duration: totalStrides * cycleTime,
    },
  };
}

export function getGaitParameters(input: GaitInput): SpatiotemporalParams {
  return derive(input).params;
}

/* ═══════════════════════════════════════════════════════
   Planar kinematics helpers
   ═══════════════════════════════════════════════════════ */

type Vec = [number, number];
const DEG = Math.PI / 180;
const rotate = ([x, y]: Vec, angleDeg: number): Vec => {
  const c = Math.cos(angleDeg * DEG);
  const s = Math.sin(angleDeg * DEG);
  return [c * x - s * y, s * x + c * y];
};
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
/** Smooth version of max(0, x) with a 3° transition, so the foot settles onto the ground without a jump. */
const softPositive = (x: number) => 0.5 * (x + Math.sqrt(x * x + 9));
const HEEL_RISE = 0.4;
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];

/* ═══════════════════════════════════════════════════════
   Generator
   ═══════════════════════════════════════════════════════ */

export function generateGaitData(input: GaitInput): GaitData {
  const { params, spec, earthSpeed, affected, samplesPerStride, sampleRate } = derive(input);
  const pathology = input.pathology ?? 'normal';
  const gravity = input.gravity ?? STANDARD_GRAVITY;
  const mass = input.weight_kg;
  const bodyWeight = mass * gravity;
  const height = input.height_cm / 100;
  const segment = input.segment ?? 'foot';
  const noise = clamp(Number.isFinite(input.noise) ? input.noise! : 0.2, 0, 1);
  const seed = input.seed ?? 42;
  const rng = mulberry32(seed);
  const randn = () => seededGaussian(rng);
  const strideRng = mulberry32(seed ^ 0x5bd1e995);
  const sensorRng = mulberry32(seed ^ 0x27d4eb2f);

  /* ── Stride timing with biological variability ── */
  const strideSamples: number[] = [];
  for (let k = 0; k < params.totalStrides; k++) {
    const z = clamp(seededGaussian(strideRng), -2.5, 2.5);
    strideSamples.push(Math.max(16, Math.round(samplesPerStride * (1 + params.strideCv / 100 * z))));
  }
  const strideStart = [0];
  for (const n of strideSamples) strideStart.push(strideStart[strideStart.length - 1] + n);
  const nSamples = strideStart[strideStart.length - 1];
  if (nSamples > MAX_SAMPLES) {
    throw new RangeError(`Choose a shorter distance. This lab allows up to ${MAX_SAMPLES.toLocaleString('en')} samples per recording.`);
  }
  params.duration = nSamples / sampleRate;

  /** Left stride index and fraction at continuous time t (s); extends periodically past both ends. */
  const strideAt = (t: number): { k: number; phase: number; period: number } => {
    // The small offset keeps t = i / sampleRate from landing just before a stride boundary through rounding.
    const sample = t * sampleRate + 1e-7;
    if (sample < 0) {
      const n = strideSamples[0];
      const k = Math.floor(sample / n);
      return { k, phase: (sample - k * n) / n, period: n / sampleRate };
    }
    if (sample >= nSamples) {
      const n = strideSamples[strideSamples.length - 1];
      const extra = Math.floor((sample - nSamples) / n);
      return { k: strideSamples.length + extra, phase: (sample - nSamples - extra * n) / n, period: n / sampleRate };
    }
    let lo = 0;
    let hi = strideSamples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (strideStart[mid] <= sample) lo = mid; else hi = mid - 1;
    }
    return { k: lo, phase: (sample - strideStart[lo]) / strideSamples[lo], period: strideSamples[lo] / sampleRate };
  };

  /* ── Side descriptions ── */
  const speedLoad: LoadPattern = {
    firstPeak: clamp(1 + 0.25 * (earthSpeed - 0.6), 1, 1.35),
    valley: clamp(0.95 - 0.3 * (earthSpeed - 0.6), 0.55, 0.95),
    secondPeak: clamp(0.97 + 0.25 * (earthSpeed - 0.6), 0.97, 1.32),
    braking: clamp(0.15 * earthSpeed, 0.06, 0.3),
    propulsion: clamp(0.15 * earthSpeed, 0.06, 0.3),
    heelLoadAtContact: 1,
  };
  const speedLimb = (limb: LimbPattern): LimbPattern => ({
    ...limb,
    hipRange: limb.hipRange * clamp(1 + 0.12 * (earthSpeed - 1.2), 0.85, 1.15),
    kneeLoading: limb.kneeLoading + clamp(8 * (earthSpeed - 1.2), -8, 8),
    kneeSwing: limb.kneeSwing + clamp(4 * (earthSpeed - 1.2), -4, 4),
    anklePushOff: limb.anklePushOff - clamp(4 * (earthSpeed - 1.2), -4, 4),
  });
  /** Initial and terminal double support of one side, as fractions of that side's stance. */
  const doubleSupportShares = (side: Side): [number, number] => {
    const initial = params.rightOffset + params.rightStanceRatio - 1;
    const terminal = params.stanceRatio - params.rightOffset;
    return side === 'left'
      ? [initial / params.stanceRatio, terminal / params.stanceRatio]
      : [terminal / params.rightStanceRatio, initial / params.rightStanceRatio];
  };
  const ankleCondition = (limb: LimbPattern): LimbPattern => {
    switch (input.ankleCondition) {
      // A stiff ankle cannot let the shank rotate forward over the foot in terminal stance.
      case 'restricted-dorsiflexion': return { ...limb, ankleDorsiflexionPeak: 2 };
      // Weak calf muscles allow excessive dorsiflexion and give little push-off.
      case 'plantarflexor-weakness': return { ...limb, ankleDorsiflexionPeak: 16, anklePushOff: -5 };
      // Weak dorsiflexors: the foot is plantarflexed in swing and lands flat or toe-first.
      case 'foot-drop': return { ...limb, ankleSwing: -12, ankleContact: -10 };
      // Steppage: the same foot drop, compensated by extra hip and knee flexion in swing to lift the toes clear.
      case 'steppage': return { ...limb, ankleSwing: -12, ankleContact: -10, kneeSwing: limb.kneeSwing + 15, hipRange: limb.hipRange * 1.25 };
      default: return limb;
    }
  };
  const makeSide = (side: Side) => {
    const isAffected = side === affected;
    const limb = ankleCondition(speedLimb(isAffected ? spec.affectedLimb : spec.otherLimb));
    const baseLoad = (isAffected ? spec.affectedLoad : spec.otherLoad)(speedLoad);
    const load: LoadPattern = input.ankleCondition === 'plantarflexor-weakness'
      // At steady speed braking must shrink with propulsion, because the stride's net AP impulse is zero.
      ? { ...baseLoad, propulsion: baseLoad.propulsion * 0.5, braking: baseLoad.braking * 0.5, secondPeak: 1 + (baseLoad.secondPeak - 1) * 0.4 }
      : input.ankleCondition === 'foot-drop' || input.ankleCondition === 'steppage' ? { ...baseLoad, heelLoadAtContact: 0.3 } : baseLoad;
    const curves = limbCurves(limb);
    return {
      /** Joint-chain foot angle when the heel starts to rise (template coordinate 0.40). */
      heelRiseAngle: curves.hip(HEEL_RISE) - curves.knee(HEEL_RISE) + curves.ankle(HEEL_RISE),
      offset: side === 'left' ? 0 : params.rightOffset,
      stance: side === 'left' ? params.stanceRatio : params.rightStanceRatio,
      heelStart: side === 'left' ? 0 : params.rightStepLength,
      ...curves,
      vertical: verticalCurve(load, ...doubleSupportShares(side)),
      ap: apCurve(load),
      heel: heelShare(load),
      toe: toeShare(load),
      weight: isAffected ? spec.affectedWeight : 1,
      impact: (input.heelImpact ? 0.22 : 0) * load.heelLoadAtContact,
    };
  };
  const sides = { left: makeSide('left'), right: makeSide('right') };
  type SideModel = typeof sides.left;

  /** Phase of a side within its own stride and the index of that stride. */
  const sidePhase = (t: number, model: SideModel) => {
    const { k, phase, period } = strideAt(t);
    const shifted = phase - model.offset;
    return shifted < 0 ? { j: k - 1, phase: shifted + 1, period } : { j: k, phase: shifted, period };
  };
  /**
   * Segment angles from the joint chain (pelvis upright): thigh = hip, shank = hip − knee,
   * foot = hip − knee + ankle. In stance the foot also obeys the ground: it rolls over the heel
   * until flat, stays flat, then rolls over the forefoot after heel rise. The smooth correction
   * is reported in MODEL.md and fades out over the first half of swing.
   */
  const anglesAt = (t: number, model: SideModel) => {
    const { phase } = sidePhase(t, model);
    const x = walkingPhase(phase, model.stance);
    const hip = model.hip(x);
    const knee = model.knee(x);
    const ankle = model.ankle(x);
    const chain = hip - knee + ankle;
    let foot: number;
    if (phase < model.stance) {
      foot = softPositive(chain) - softPositive(model.heelRiseAngle - chain);
    } else {
      const s = (phase - model.stance) / (1 - model.stance);
      foot = chain - model.heelRiseAngle * (s < 0.5 ? 0.5 * (1 + Math.cos(2 * Math.PI * s)) : 0);
    }
    return { hip, knee, ankle, thigh: hip, shank: hip - knee, foot };
  };

  /* ── Foot geometry (foot frame: x forward along the sole, y up, origin at the ankle joint) ── */
  const footLength = FOOT * height;
  const ankleHeight = ANKLE_HEIGHT * height;
  const heelPoint: Vec = [-0.2 * footLength, -ankleHeight];
  const toePoint: Vec = [0.55 * footLength, -ankleHeight];
  const footSensor: Vec = [0.3 * footLength, -0.2 * ankleHeight];

  /** Ankle position during stance: rolling over the heel, flat, then rolling over the forefoot. */
  const stanceAnkle = (heelX: number, footAngle: number): Vec => {
    if (footAngle >= 0) return sub([heelX, 0], rotate(heelPoint, footAngle));
    return sub([heelX + toePoint[0] - heelPoint[0], 0], rotate(toePoint, footAngle));
  };
  /** Time of initial contact that starts stride j of a side. */
  const contactTimeOf = (j: number, model: SideModel) => {
    const index = clamp(j, 0, strideSamples.length - 1);
    const start = (j < 0 ? j * strideSamples[0] : j >= strideSamples.length
      ? nSamples + (j - strideSamples.length) * strideSamples[strideSamples.length - 1]
      : strideStart[j]) / sampleRate;
    return start + model.offset * strideSamples[index] / sampleRate;
  };
  const ankleAt = (t: number, model: SideModel): Vec => {
    const { j, phase, period } = sidePhase(t, model);
    const heelX = model.heelStart + j * params.strideLength;
    const { foot } = anglesAt(t, model);
    if (phase < model.stance) return stanceAnkle(heelX, foot);
    // Swing lies within one left stride. Cubic Hermite from toe-off to the next contact, matching ankle velocity.
    const t1 = contactTimeOf(j + 1, model);
    const t0 = t1 - (1 - model.stance) * period;
    const h = 1e-3;
    const footAt = (time: number) => anglesAt(time, model).foot;
    const p0 = stanceAnkle(heelX, footAt(t0 - 1e-6));
    const p0b = stanceAnkle(heelX, footAt(t0 - h));
    const nextHeel = heelX + params.strideLength;
    const p1 = stanceAnkle(nextHeel, footAt(t1 + 1e-6));
    const p1b = stanceAnkle(nextHeel, footAt(t1 + h));
    const v0: Vec = [(p0[0] - p0b[0]) / h, (p0[1] - p0b[1]) / h];
    const v1: Vec = [(p1b[0] - p1[0]) / h, (p1b[1] - p1[1]) / h];
    const span = t1 - t0;
    const s = clamp((t - t0) / span, 0, 1);
    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;
    return [
      h00 * p0[0] + h10 * span * v0[0] + h01 * p1[0] + h11 * span * v1[0],
      h00 * p0[1] + h10 * span * v0[1] + h01 * p1[1] + h11 * span * v1[1],
    ];
  };
  /** Hip joint centre: steady progression of one stride length per stride, with a vertical rise at each mid-stance. */
  const verticalExcursion = clamp(0.012 + 0.012 * earthSpeed, 0.015, 0.04);
  const hipAt = (t: number): Vec => {
    const { k, phase } = strideAt(t);
    const midStance = 0.5 * params.stanceRatio;
    return [
      params.strideLength * (k + phase),
      LEG * height - 0.5 * verticalExcursion * (1 - Math.cos(4 * Math.PI * (phase - midStance))),
    ];
  };
  // The foot is anchored to the ground through its stance pivots; the shank and thigh hang from the hip.
  const sensorAt = (t: number, model: SideModel): { position: Vec; angle: number } => {
    const angles = anglesAt(t, model);
    if (segment === 'foot') return { position: add(ankleAt(t, model), rotate(footSensor, angles.foot)), angle: angles.foot };
    const hip = hipAt(t);
    if (segment === 'thigh') return { position: add(hip, rotate([0.06, -0.5 * THIGH * height], angles.thigh)), angle: angles.thigh };
    const knee = add(hip, rotate([0, -THIGH * height], angles.thigh));
    return { position: add(knee, rotate([0.04, -0.5 * SHANK * height], angles.shank)), angle: angles.shank };
  };

  /* ── Sensor model ── */
  const sensor = input.sensor ?? {};
  const misalignment = sensor.misalignmentDeg ?? 0;
  const yaw = (sensor.mountYawDeg ?? 0) * DEG;
  const accRange = (sensor.accRangeG ?? 16) * STANDARD_GRAVITY;
  const gyroRange = sensor.gyroRangeDps ?? 2000;
  const bits = sensor.resolutionBits ?? 0;
  const quantise = (value: number, range: number) => {
    const limited = clamp(value, -range, range);
    if (!bits) return limited;
    const step = 2 * range / 2 ** bits;
    return Math.round(limited / step) * step;
  };
  const impactGain = segment === 'foot' ? 70 : segment === 'shank' ? 25 : 3;
  const impactWidth = segment === 'foot' ? 0.006 : segment === 'shank' ? 0.01 : 0.018;
  const impactScale = clamp(earthSpeed / 1.2, 0.5, 1.5);

  const imuSample = (t: number, model: SideModel) => {
    const h = 0.002;
    const now = sensorAt(t, model);
    const before = sensorAt(t - h, model);
    const after = sensorAt(t + h, model);
    const a: Vec = [
      (after.position[0] - 2 * now.position[0] + before.position[0]) / (h * h),
      (after.position[1] - 2 * now.position[1] + before.position[1]) / (h * h),
    ];
    const specific: Vec = [a[0], a[1] + gravity];
    const [fx, fz] = rotate(specific, -(now.angle + misalignment));
    const omega = (after.angle - before.angle) / (2 * h);
    // Initial-contact transient: a brief upward deceleration of the descending limb.
    const { j, phase } = sidePhase(t, model);
    const sinceContact = t - contactTimeOf(phase < 0.5 ? j : j + 1, model);
    const transient = sinceContact < -1e-9 ? 0 : impactGain * impactScale * (model.heel(0) * 0.8 + 0.2) * Math.exp(-((sinceContact / impactWidth) ** 2));
    return { fx, fz: fz + transient, omega };
  };

  /* ── Output arrays ── */
  const signals: GaitSignals = {
    accX: [], accY: [], accZ: [], gyroX: [], gyroY: [], gyroZ: [], rightAccX: [], rightAccZ: [], rightGyroY: [],
    fsrHeel: [], fsrToe: [], rightFsrHeel: [], rightFsrToe: [],
    hipAngle: [], kneeAngle: [], ankleAngle: [], hipAngleRight: [], kneeAngleRight: [], ankleAngleRight: [], footAngle: [],
    ankleMoment: [], anklePower: [],
    grfVertical: [], grfAP: [], grfML: [], rightGrfVertical: [], rightGrfAP: [], rightGrfML: [], comAccZ: [],
    leftContact: [], rightContact: [], phase: [], timeArray: [],
  };
  const events: GaitEvents = { leftIC: [], leftTO: [], rightIC: [], rightTO: [] };

  /* ── Forces: shape per side, then scale each stride so that mean(F_L + F_R) = m·g ── */
  const rawLoad = (t: number, model: SideModel) => {
    const { phase } = sidePhase(t, model);
    if (phase >= model.stance) return null;
    const u = phase / model.stance;
    const impact = model.impact * Math.exp(-(((u - 0.025) / 0.015) ** 2));
    return { u, vertical: model.weight * model.vertical(u) + impact, ap: model.ap(u), ml: ML_CURVE(u) };
  };
  const loads = Array.from({ length: nSamples }, (_, i) => {
    const t = i / sampleRate;
    return { left: rawLoad(t, sides.left), right: rawLoad(t, sides.right) };
  });
  const verticalScale = new Array<number>(nSamples);
  const propulsionScale = new Array<number>(nSamples);
  for (let k = 0; k < strideSamples.length; k++) {
    let vertical = 0;
    let braking = 0;
    let propulsion = 0;
    for (let i = strideStart[k]; i < strideStart[k + 1]; i++) {
      for (const load of [loads[i].left, loads[i].right]) {
        if (!load) continue;
        vertical += load.vertical;
        if (load.ap < 0) braking -= load.ap; else propulsion += load.ap;
      }
    }
    const scale = vertical > 0 ? strideSamples[k] / vertical : 0;
    const balance = propulsion > 0 ? braking / propulsion : 1;
    for (let i = strideStart[k]; i < strideStart[k + 1]; i++) {
      verticalScale[i] = scale;
      propulsionScale[i] = balance;
    }
  }

  /* ── Sample loop ── */
  const driftRate = sensor.gyroBiasDrift ?? 0;
  let gyroDrift = 0;
  for (let i = 0; i < nSamples; i++) {
    const t = i / sampleRate;
    const { phase } = strideAt(t);
    const left = anglesAt(t, sides.left);
    const right = anglesAt(t, sides.right);
    const leftLoad = loads[i].left;
    const rightLoad = loads[i].right;
    const leftContact = leftLoad !== null;
    const rightContact = rightLoad !== null;

    signals.timeArray.push(t);
    signals.phase.push(phase);
    signals.leftContact.push(leftContact);
    signals.rightContact.push(rightContact);
    signals.hipAngle.push(left.hip);
    signals.kneeAngle.push(left.knee);
    signals.ankleAngle.push(left.ankle);
    signals.footAngle.push(left.foot);
    signals.hipAngleRight.push(right.hip);
    signals.kneeAngleRight.push(right.knee);
    signals.ankleAngleRight.push(right.ankle);

    // Mediolateral force is reported as medial-positive for each foot.
    const force = (load: typeof leftLoad, model: SideModel) => {
      if (!load) return { vertical: 0, ap: 0, ml: 0, heel: 0, toe: 0 };
      const vertical = bodyWeight * verticalScale[i] * load.vertical;
      const ap = bodyWeight * verticalScale[i] * (load.ap > 0 ? load.ap * propulsionScale[i] : load.ap);
      return {
        vertical, ap, ml: bodyWeight * load.ml,
        heel: vertical * clamp(model.heel(load.u), 0, 1), toe: vertical * clamp(model.toe(load.u), 0, 1),
      };
    };
    const l = force(leftLoad, sides.left);
    const r = force(rightLoad, sides.right);
    signals.grfVertical.push(l.vertical);
    signals.grfAP.push(l.ap);
    signals.grfML.push(l.ml);
    signals.rightGrfVertical.push(r.vertical);
    signals.rightGrfAP.push(r.ap);
    signals.rightGrfML.push(r.ml);
    signals.comAccZ.push((l.vertical + r.vertical) / mass - gravity);

    // Planar inverse dynamics at the left ankle (foot mass and inertia neglected): the GRF acts at the centre of
    // pressure, which moves from the heel to the metatarsal heads with the heel/toe load shares.
    if (leftLoad) {
      const { j } = sidePhase(t, sides.left);
      const heelX = sides.left.heelStart + j * params.strideLength;
      const heelShare = clamp(sides.left.heel(leftLoad.u), 0, 1);
      const toeShare = clamp(sides.left.toe(leftLoad.u), 0, 1);
      // Weak plantarflexors cannot hold the body over the forefoot, so the centre of pressure progresses less far.
      const forefoot = toeShare / Math.max(1e-6, heelShare + toeShare) * (input.ankleCondition === 'plantarflexor-weakness' ? 0.6 : 1);
      const copX = heelX + forefoot * (toePoint[0] - heelPoint[0]);
      const ankle = ankleAt(t, sides.left);
      const moment = ((copX - ankle[0]) * l.vertical - (0 - ankle[1]) * l.ap) / mass;
      const h = 0.002;
      const plantarflexionRate = -(anglesAt(t + h, sides.left).ankle - anglesAt(t - h, sides.left).ankle) / (2 * h) * DEG;
      signals.ankleMoment.push(moment);
      signals.anklePower.push(moment * plantarflexionRate);
    } else {
      signals.ankleMoment.push(0);
      signals.anklePower.push(0);
    }

    // Insole response in relative units (load on the sensor area divided by body weight), with saturation.
    const insole = (load: number, contact: boolean) => contact
      ? clamp(load / bodyWeight + noise * randn() * 0.03, 0, 1.2) : 0;
    signals.fsrHeel.push(insole(l.heel, leftContact));
    signals.fsrToe.push(insole(l.toe, leftContact));
    signals.rightFsrHeel.push(insole(r.heel, rightContact));
    signals.rightFsrToe.push(insole(r.toe, rightContact));

    // Inertial sensors (sagittal plane), then mounting rotation, bias, noise, range and resolution.
    const imu = imuSample(t, sides.left);
    const imuRight = imuSample(t, sides.right);
    const stride = (2 * Math.PI) / (strideSamples[strideAt(t).k] ?? samplesPerStride) * sampleRate;
    const lateral = -0.025 * stride * stride * Math.sin(2 * Math.PI * phase) / 2;
    const roll = 15 * Math.sin(2 * Math.PI * phase) * (pathology === 'parkinsonian' ? 0.65 : 1);
    const yawRate = 8 * Math.sin(4 * Math.PI * phase);
    gyroDrift += driftRate * Math.sqrt(1 / sampleRate) * seededGaussian(sensorRng);
    const accBias = sensor.accBias ?? 0;
    const gyroBias = (sensor.gyroBias ?? 0) + gyroDrift;
    const mountedX = imu.fx * Math.cos(yaw) + lateral * Math.sin(yaw);
    const mountedY = -imu.fx * Math.sin(yaw) + lateral * Math.cos(yaw);
    const mountedGyroX = roll * Math.cos(yaw) + imu.omega * Math.sin(yaw);
    const mountedGyroY = -roll * Math.sin(yaw) + imu.omega * Math.cos(yaw);
    signals.accX.push(quantise(mountedX + accBias + noise * randn() * 0.25, accRange));
    signals.accY.push(quantise(mountedY + accBias + noise * randn() * 0.12, accRange));
    signals.accZ.push(quantise(imu.fz + accBias + noise * randn() * 0.4, accRange));
    signals.gyroX.push(quantise(mountedGyroX + gyroBias + noise * randn() * 1.5, gyroRange));
    signals.gyroY.push(quantise(mountedGyroY + gyroBias + noise * randn() * 5, gyroRange));
    signals.gyroZ.push(quantise(yawRate + gyroBias + noise * randn() * 1.5, gyroRange));
    signals.rightAccX.push(quantise(imuRight.fx + accBias + noise * randn() * 0.25, accRange));
    signals.rightAccZ.push(quantise(imuRight.fz + accBias + noise * randn() * 0.4, accRange));
    signals.rightGyroY.push(quantise(imuRight.omega + gyroBias + noise * randn() * 5, gyroRange));

    if (leftContact && (i === 0 || !signals.leftContact[i - 1])) events.leftIC.push(i);
    if (!leftContact && i > 0 && signals.leftContact[i - 1]) events.leftTO.push(i);
    // The recording starts at a left contact; the right foot is then already in stance, which is not a contact event.
    if (rightContact && i > 0 && !signals.rightContact[i - 1]) events.rightIC.push(i);
    if (!rightContact && i > 0 && signals.rightContact[i - 1]) events.rightTO.push(i);
  }

  return { input, params, signals, events, sampleRate, nSamples };
}

/** Samples in the first left stride (strides vary in length when strideCv > 0). */
export function firstStrideSamples(data: GaitData): number {
  return data.events.leftIC[1] ?? Math.round(data.params.cycleTime * data.sampleRate);
}
