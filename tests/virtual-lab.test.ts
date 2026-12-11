import test from 'node:test';
import assert from 'node:assert/strict';
import {
  firstStrideSamples, generateGaitData, getGaitParameters, walkSpeedLimit, WALK_FROUDE_LIMIT,
  type GaitInput, type Pathology,
} from '../src/engine/syntheticGait';
import { contactIntervals, extremeIndex, GAIT_PHASES, phaseAt } from '../src/engine/gaitPhysics';
import {
  comparisonDetections, detectPeaks, detectorRecording, hysteresisCrossings, matchEvents, summarizeStrideTime, thresholdCrossings,
} from '../src/engine/eventDetection';
import { adcCounts, detectGaitEvents, forceFromVoltage, fsrResistance, fsrVoltage, unloadingForce } from '../src/engine/fsrSimulator';
import { applyLowPassFilter, applyZeroLagLowPass, complementaryFilter, complementaryTimeConstant } from '../src/engine/imuSimulator';
import { createGaitCsv } from '../src/engine/gaitCsv';
import { MODULES, modulePrerequisite } from '../src/data/modules';
import { EXPERIMENTS } from '../src/data/experiments';
import {
  createMissionTrial, DEFAULT_DETECTOR, defaultThreshold, evaluateDetector, formatMissionCode, MISSION_CASES, parseMissionCode,
  type DetectorSettings, type MissionCase, type Sensor,
} from '../src/engine/labMissions';
import { demoStudyRows, exportDemoStudy } from '../src/engine/studyDemo';
import { labReport } from '../src/engine/labReport';
import { analyseRecording, signalBounds } from '../src/engine/importedRecording';
import { allocateArm, enrol, exportLogCsv, getEnrollment, getLog, logEvent, withdraw } from '../src/research/researchLog';
import { CONCEPT_TEST, susScore } from '../src/research/instruments';
import { measureRecording } from '../src/engine/realGait';
import { readFileSync } from 'node:fs';
import { exportProgress, getDefaultState, parseSavedState } from '../src/context/progress';
import {
  applyClockError, blandAltman, crossCorrelationLag, intraclassCorrelation, minimalDetectableChange, parseCsv, sampleRateFromTime,
  standardErrorOfMeasurement, symmetryMeasures,
} from '../src/engine/analysis';

const subject: GaitInput = { height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 20, seed: 42, noise: 0 };
const PATHOLOGIES: Pathology[] = ['normal', 'parkinsonian', 'hemiplegic', 'antalgic'];
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/* ── Time base and spatiotemporal consistency ── */

test('T14: every channel shares one time base and parameters agree with each other', () => {
  const data = generateGaitData({ ...subject, pathology: 'parkinsonian', speed_ms: 1.2 });
  const { params, nSamples, sampleRate, signals } = data;
  assert(Math.abs(params.speed - params.stepLength * params.cadence / 60) < 1e-9);
  assert(Math.abs(params.leftStepLength + params.rightStepLength - params.strideLength) < 1e-9);
  assert.equal(params.totalDistance, params.totalStrides * params.strideLength);
  assert.equal(params.duration, nSamples / sampleRate);
  for (const [name, channel] of Object.entries(signals)) assert.equal(channel.length, nSamples, name);
  assert.equal(data.events.leftIC.length, params.totalStrides);
  assert.equal(firstStrideSamples(data), data.events.leftIC[1]);
  assert.throws(() => generateGaitData({ ...subject, distance_m: 0 }), RangeError);
  assert.throws(() => generateGaitData({ ...subject, speed_ms: 0 }), RangeError);
  assert.throws(() => generateGaitData({ ...subject, distance_m: 10000 }), RangeError);
  assert.throws(() => generateGaitData({ ...subject, sampleRate: 5 }), RangeError);
});

test('older saved inputs that use gender are still read', () => {
  const legacy = getGaitParameters({ ...subject, sex: undefined, gender: 'female' });
  const current = getGaitParameters({ ...subject, sex: 'female' });
  assert.equal(legacy.cadence, current.cadence);
});

test('requested and simulated distance are both reported', () => {
  const params = getGaitParameters({ ...subject, distance_m: 10 });
  assert.equal(params.requestedDistance, 10);
  assert(params.totalDistance >= 10 && params.totalDistance < 10 + params.strideLength);
});

/* ── Kinetics ── */

test('T1: summed vertical force averages body weight over whole strides', () => {
  for (const pathology of PATHOLOGIES) {
    for (const speed of [0.6, 1.2, 1.9]) {
      for (const gravity of [9.81, 3.71]) {
        const data = generateGaitData({ ...subject, pathology, speed_ms: speed * Math.sqrt(gravity / 9.81), gravity });
        const { signals } = data;
        const weight = subject.weight_kg * gravity;
        const meanForce = mean(signals.grfVertical.map((force, i) => force + signals.rightGrfVertical[i]));
        assert(Math.abs(meanForce / weight - 1) < 0.01, `${pathology} ${speed} ${gravity}: ${meanForce / weight}`);
        assert(Math.abs(mean(signals.comAccZ)) < 0.01 * gravity);
      }
    }
  }
});

test('T2: braking and propulsive impulses cancel at steady speed', () => {
  for (const pathology of PATHOLOGIES) {
    const { signals } = generateGaitData({ ...subject, pathology });
    const net = signals.grfAP.reduce((sum, force, i) => sum + force + signals.rightGrfAP[i], 0);
    const braking = signals.grfAP.reduce((sum, force, i) => sum + Math.min(0, force) + Math.min(0, signals.rightGrfAP[i]), 0);
    assert(Math.abs(net / braking) < 0.01, pathology);
  }
});

test('vertical force is zero in swing and shows a double peak whose valley deepens with speed', () => {
  const shape = (speed: number) => {
    const data = generateGaitData({ ...subject, speed_ms: speed, strideCv: 0 });
    const force = data.signals.grfVertical;
    const stance = data.events.leftTO[0];
    const weight = subject.weight_kg * 9.81;
    return {
      first: Math.max(...force.slice(0, Math.round(stance * 0.45))) / weight,
      valley: Math.min(...force.slice(Math.round(stance * 0.35), Math.round(stance * 0.65))) / weight,
      data,
    };
  };
  const slow = shape(0.6);
  const normal = shape(1.2);
  const fast = shape(1.9);
  assert(normal.first > 1.05 && normal.first < 1.25);
  assert(normal.valley > 0.65 && normal.valley < 0.9);
  assert(slow.first < normal.first && normal.first < fast.first);
  assert(slow.valley > normal.valley && normal.valley > fast.valley);
  for (const pathology of PATHOLOGIES) {
    const { signals } = generateGaitData({ ...subject, pathology });
    assert(signals.leftContact.every((contact, i) => contact || signals.grfVertical[i] === 0));
    assert(signals.rightContact.every((contact, i) => contact || signals.rightGrfVertical[i] === 0));
  }
});

/* ── Timing ── */

test('T3: walking always has at least one foot on the ground', () => {
  for (const pathology of PATHOLOGIES) {
    for (const speed of [0.5, 1.2, 1.9, 2.0]) {
      const { signals, params } = generateGaitData({ ...subject, pathology, speed_ms: speed });
      assert.equal(params.locomotion, 'walk');
      assert(signals.leftContact.every((left, i) => left || signals.rightContact[i]), `${pathology} ${speed}`);
      assert(params.doubleSupport > 0);
    }
  }
});

test('T4: the walk–run limit follows the Froude number, not a fixed speed', () => {
  for (const gravity of [9.81, 3.71, 1.62]) {
    const limit = walkSpeedLimit(subject.height_cm, gravity);
    assert(Math.abs(limit ** 2 / (gravity * 0.53 * subject.height_cm / 100) - WALK_FROUDE_LIMIT) < 1e-9);
    assert.doesNotThrow(() => getGaitParameters({ ...subject, gravity, speed_ms: 0.95 * limit }));
    assert.throws(() => getGaitParameters({ ...subject, gravity, speed_ms: 1.05 * limit }), RangeError);
  }
  assert(walkSpeedLimit(170, 1.62) < 1 && walkSpeedLimit(170, 9.81) > 2);
  const earth = getGaitParameters(subject);
  const moon = getGaitParameters({ ...subject, gravity: 1.62 });
  assert(Math.abs(earth.froude - moon.froude) < 0.01, 'preferred walking keeps the Froude number');
  assert(Math.abs(earth.stepLength / moon.stepLength - 1) < 0.01 && moon.cadence < earth.cadence);
});

test('T7: stride-time variability is generated and can be switched off', () => {
  const cv = (input: GaitInput) => {
    const { events, sampleRate } = generateGaitData({ ...input, distance_m: 120 });
    return summarizeStrideTime(events.leftIC, sampleRate).cv!;
  };
  assert(cv({ ...subject, strideCv: 0 }) < 0.01);
  const normal = cv(subject);
  const parkinsonian = cv({ ...subject, pathology: 'parkinsonian', severity: 'severe' });
  assert(normal > 0.8 && normal < 2.5, `normal CV ${normal}`);
  assert(parkinsonian > normal, `PD CV ${parkinsonian}`);
  assert(Math.abs(cv({ ...subject, strideCv: 4 }) - 4) < 1.2);
});

test('stance shortens with speed at about 0.3 percentage points per 0.1 m/s', () => {
  const slope = (getGaitParameters({ ...subject, speed_ms: 1.0 }).stanceRatio - getGaitParameters({ ...subject, speed_ms: 1.4 }).stanceRatio) * 100 / 4;
  assert(slope > 0.2 && slope < 0.4, `slope ${slope}`);
});

test('all eight Rancho phases occur in one stride and double support happens twice', () => {
  const walk = generateGaitData({ ...subject, speed_ms: 1.2, strideCv: 0 });
  const count = firstStrideSamples(walk);
  const labels = new Set(walk.signals.phase.slice(0, count).map((phase) => phaseAt(phase, walk.params.stanceRatio)));
  assert.deepEqual([...labels], [...GAIT_PHASES]);
  assert.equal(contactIntervals(walk.signals.leftContact.slice(0, count).map((left, i) => left && walk.signals.rightContact[i])).length, 2);
  assert(getGaitParameters({ ...subject, speed_ms: 0.5 }).stanceRatio > walk.params.stanceRatio);
});

/* ── Kinematics and sensors ── */

test('T5 and T13: joint angles stay physiological and match the stated teaching values', () => {
  for (const pathology of PATHOLOGIES) {
    for (const speed of [0.6, 1.2, 1.9]) {
      const { signals } = generateGaitData({ ...subject, pathology, speed_ms: speed });
      for (const [name, low, high] of [['hipAngle', -25, 45], ['kneeAngle', -5, 75], ['ankleAngle', -30, 20]] as const) {
        assert(Math.min(...signals[name]) >= low && Math.max(...signals[name]) <= high, `${pathology} ${speed} ${name}`);
      }
    }
  }
  const data = generateGaitData({ ...subject, speed_ms: 1.2, strideCv: 0 });
  const count = firstStrideSamples(data);
  const hip = data.signals.hipAngle.slice(0, count);
  const knee = data.signals.kneeAngle.slice(0, count);
  assert(hip[0] > 25 && hip[0] < 35, 'hip about 30° flexed at initial contact');
  const flexionAt = hip.indexOf(Math.max(...hip)) / count;
  const extensionAt = hip.indexOf(Math.min(...hip)) / count;
  assert(flexionAt > 0.8 && flexionAt < 0.95, `peak hip flexion in late swing (${flexionAt})`);
  assert(extensionAt > 0.4 && extensionAt < 0.6, `peak hip extension in terminal stance (${extensionAt})`);
  const first = extremeIndex(knee, 0, Math.floor(count / 2), 'max');
  const second = extremeIndex(knee, Math.floor(count / 2), count, 'max');
  assert(first / count < 0.2 && knee[first] > 12 && knee[first] < 25, 'knee loading-response peak');
  assert(second / count > 0.6 && second / count < 0.8 && knee[second] > 55 && knee[second] < 68, 'knee swing peak');
});

test('T6: the foot gyroscope integrates to the foot angle', () => {
  const data = generateGaitData({ ...subject, strideCv: 0, segment: 'foot' });
  const { gyroY, footAngle } = data.signals;
  let angle = footAngle[0];
  let worst = 0;
  for (let i = 1; i < data.nSamples; i++) {
    angle += (gyroY[i - 1] + gyroY[i]) / 2 / data.sampleRate;
    worst = Math.max(worst, Math.abs(angle - footAngle[i]));
  }
  assert(worst < 3, `largest integration mismatch ${worst}°`);
  const count = firstStrideSamples(data);
  assert(footAngle[0] > 15 && footAngle[0] < 30, 'heel-first contact with the toes up');
  assert(Math.abs(footAngle[Math.round(0.25 * count)]) < 3, 'foot flat in mid-stance');
  assert(Math.min(...footAngle.slice(0, count)) < -45, 'plantarflexed foot at toe-off');
  const swingPeak = Math.max(...gyroY.slice(Math.round(0.6 * count), count));
  assert(swingPeak > 300 && swingPeak < 600, `mid-swing foot angular velocity ${swingPeak}`);
});

test('a still accelerometer reads +1 g; placement, mounting and imperfections change the signal', () => {
  const foot = generateGaitData({ ...subject, strideCv: 0, segment: 'foot' });
  const count = firstStrideSamples(foot);
  const flat = foot.signals.accZ.slice(Math.round(0.22 * count), Math.round(0.3 * count));
  assert(flat.every((value) => Math.abs(value - 9.81) < 0.6), 'foot flat reads about 1 g');
  const contactPeak = (segment: 'foot' | 'shank' | 'thigh') => {
    const data = generateGaitData({ ...subject, strideCv: 0, segment });
    return Math.max(...data.events.leftIC.slice(1).map((ic) => data.signals.accZ[ic]));
  };
  assert(contactPeak('foot') > contactPeak('shank') && contactPeak('shank') > contactPeak('thigh'));
  const tilted = generateGaitData({ ...subject, strideCv: 0, sensor: { misalignmentDeg: 20 } });
  assert(Math.abs(tilted.signals.accX[Math.round(0.25 * count)]) > 2, 'misalignment moves gravity onto AccX');
  const turned = generateGaitData({ ...subject, strideCv: 0, sensor: { mountYawDeg: 90 } });
  assert(Math.max(...turned.signals.gyroX.map(Math.abs)) > 300, 'a sensor turned 90° shows sagittal rotation on GyroX');
  const biased = generateGaitData({ ...subject, strideCv: 0, sensor: { gyroBias: 5 } });
  assert(Math.abs(mean(biased.signals.gyroY) - mean(foot.signals.gyroY) - 5) < 1e-6);
  const saturated = generateGaitData({ ...subject, strideCv: 0, sensor: { accRangeG: 2 } });
  assert(Math.max(...saturated.signals.accZ) <= 2 * 9.81 + 1e-9);
});

test('T12: pathology follows the selected side and severity', () => {
  for (const pathology of ['hemiplegic', 'antalgic'] as const) {
    for (const affectedSide of ['left', 'right'] as const) {
      const { signals, params } = generateGaitData({ ...subject, pathology, affectedSide });
      const left = Math.max(...signals.grfVertical);
      const right = Math.max(...signals.rightGrfVertical);
      const affectedStance = affectedSide === 'left' ? params.stanceRatio : params.rightStanceRatio;
      const otherStance = affectedSide === 'left' ? params.rightStanceRatio : params.stanceRatio;
      assert(affectedSide === 'left' ? left < right : right < left, `${pathology} ${affectedSide} peak`);
      assert(affectedStance < otherStance, `${pathology} ${affectedSide} stance`);
    }
  }
  const cadence = (severity: 'mild' | 'moderate' | 'severe') => getGaitParameters({ ...subject, pathology: 'hemiplegic', severity }).cadence;
  assert(cadence('mild') > cadence('moderate') && cadence('moderate') > cadence('severe'));
  const hemi = generateGaitData({ ...subject, pathology: 'hemiplegic', strideCv: 0 });
  const count = firstStrideSamples(hemi);
  assert(Math.max(...hemi.signals.kneeAngleRight.slice(0, count)) < Math.max(...hemi.signals.kneeAngle.slice(0, count)) - 10, 'stiff-knee swing on the paretic side');
  const swingStart = hemi.events.rightTO[0];
  const swingEnd = hemi.events.rightIC.find((ic) => ic > swingStart)!;
  assert(Math.max(...hemi.signals.ankleAngleRight.slice(swingStart + Math.round(0.3 * (swingEnd - swingStart)), swingEnd)) < 0,
    'foot drop: no dorsiflexion in mid- and terminal swing');
});

/* ── Event detection ── */

test('one-to-one scoring penalizes missed and duplicate detections and reports timing', () => {
  const result = matchEvents([30, 70, 110], [33, 110, 112], 4);
  assert.deepEqual([result.tp, result.fp, result.fn], [2, 1, 1]);
  assert.equal(result.f1, 2 / 3);
  assert.equal(result.precision, 2 / 3);
  assert.equal(result.recall, 2 / 3);
  assert.equal(result.bias, 1.5);
  assert.equal(result.meanAbsoluteOffset, 1.5);
  assert.deepEqual(result.pairs, [{ reference: 30, detected: 33 }, { reference: 110, detected: 110 }]);
  assert.deepEqual(result.missed, [70]);
  assert.deepEqual(result.extra, [112]);
  assert.equal(matchEvents([20, 60], [19, 59], 2).f1, 1);
  assert.deepEqual(thresholdCrossings([0, 1, 1, 0], .5), { rising: [1], falling: [3] });
  assert.deepEqual(detectPeaks([4, 0, 4, 0, 6, 0], 3, 3), [0, 4]);
});

test('T8: empty and single-event inputs return explicit missing values', () => {
  for (const events of [[], [5]]) {
    const summary = summarizeStrideTime(events, 100);
    assert.equal(summary.mean, null);
    assert.equal(summary.cv, null);
    assert.notEqual(summary.status, 'ok');
  }
  assert.equal(summarizeStrideTime([0, 100], 100).cv, null);
  const summary = summarizeStrideTime([0, 90, 190, 300], 100);
  assert(Math.abs(summary.mean! - 1) < 1e-9);
  assert(Math.abs(summary.cv! - 10) < 1e-9);
  const none = matchEvents([], [], 3);
  assert.deepEqual([none.f1, none.precision, none.recall, none.bias], [0, null, null, null]);
});

test('T11: hysteresis gives one event per contact on a chattering signal', () => {
  const chatter = Array.from({ length: 60 }, (_, i) => i < 10 || i > 50 ? 0 : i % 2 ? 0.16 : 0.14);
  assert(thresholdCrossings(chatter, 0.15).rising.length > 10);
  assert.equal(hysteresisCrossings(chatter, 0.15, 0.05).rising.length, 1);
  const heel = Array.from({ length: 100 }, (_, i) => i < 40 ? 0.5 : 0);
  const toe = Array.from({ length: 100 }, (_, i) => i > 20 && i < 70 ? (i % 2 ? 0.16 : 0.14) : 0);
  const events = detectGaitEvents(heel, toe, { on: 0.15, off: 0.08, minStance: 0.2 });
  assert.deepEqual(events.map((event) => event.type), ['initial-contact', 'foot-flat', 'heel-off', 'toe-off']);
  const forefoot = detectGaitEvents(Array(50).fill(0), Array.from({ length: 50 }, (_, i) => i > 5 && i < 40 ? 0.6 : 0));
  assert.equal(forefoot[0].type, 'initial-contact', 'forefoot contact is not missed');
});

test('each detector exercise has an achievable passing setting on the shipped dataset', () => {
  for (const mode of ['pressure', 'threshold', 'peaks'] as const) {
    const recording = detectorRecording(1.2, mode === 'peaks' ? .5 : .3, 503);
    let best = 0;
    if (mode === 'pressure') {
      for (let i = 5; i <= 110; i++) {
        const result = thresholdCrossings(recording.pressure, i / 100);
        best = Math.max(best, (matchEvents(recording.initialContacts, result.rising.filter((sample) => sample > 0), 6).f1 +
          matchEvents(recording.toeOffs, result.falling, 6).f1) / 2);
      }
    } else {
      for (let i = 80; i <= 800; i += 5) {
        const result = mode === 'peaks' ? detectPeaks(recording.data.signals.accZ, i / 10, 35) :
          thresholdCrossings(recording.data.signals.accZ, i / 10).rising;
        best = Math.max(best, matchEvents(recording.initialContacts, result.filter((sample) => sample > 0), 6).f1);
      }
    }
    assert(best >= .95, `${mode} best F1: ${best}`);
  }
  const recording = detectorRecording(1.2, .3, 503);
  const showdown = comparisonDetections(recording.data);
  assert.equal(showdown.length, 3);
  assert(Math.max(...showdown.map((method) => matchEvents(recording.initialContacts, method.events, 6).f1)) >= .9);
});

/* ── Missions ── */

test('classroom codes reproduce signals and keep practice separate from transfer', () => {
  const code = formatMissionCode('mixed', 71);
  const parsed = parseMissionCode(' kl1-mixed-0071 ');
  assert.deepEqual(parsed, { kind: 'mixed', seed: 71, code });
  assert.equal(parseMissionCode('KL1-MIXED-0071/script'), null);
  assert.equal(parseMissionCode('KL0-MIXED-0071'), null);
  assert(parsed);
  const first = createMissionTrial(parsed.kind, parsed.seed, 'practice', 'foot');
  const second = createMissionTrial('mixed', 71, 'practice', 'foot');
  const transfer = createMissionTrial('mixed', 71, 'check', 'foot');
  assert.deepEqual(first.signal, second.signal);
  assert.deepEqual(first.reference, second.reference);
  assert.notDeepEqual(first.signal, transfer.signal);
  assert.notEqual(first.gait.params.speed, transfer.gait.params.speed);
  assert(first.reference.every((sample) => sample > 0 && first.gait.signals.leftContact[sample] && !first.gait.signals.leftContact[sample - 1]));
});

test('T10: every mission trial has at least 20 reference contacts', () => {
  for (const kind of Object.keys(MISSION_CASES) as MissionCase[]) {
    for (const phase of ['practice', 'check'] as const) {
      assert(createMissionTrial(kind, 71, phase, 'foot').reference.length >= 20, `${kind} ${phase}`);
    }
  }
});

const SENSORS: Sensor[] = ['foot', 'shank', 'thigh', 'pressure'];

function bestLockedSetting(kind: MissionCase, seed: number, sensor: Sensor) {
  const practice = createMissionTrial(kind, seed, 'practice', sensor);
  const check = createMissionTrial(kind, seed, 'check', sensor);
  const low = Math.min(...check.signal);
  const high = Math.max(...check.signal);
  const best = { f1: 0, score: 0 };
  for (let i = 0; i <= 40; i++) {
    for (const method of ['crossing', 'peak'] as const) {
      for (const spacingMs of [200, 400, 600]) {
        for (const smoothing of [1, 3, 5]) {
          for (const hysteresis of method === 'crossing' ? [0, .15 * (high - low)] : [0]) {
            const settings: DetectorSettings = { sensor, method, threshold: low + (high - low) * i / 40, hysteresis, smoothing, spacingMs };
            const a = evaluateDetector(practice, settings);
            const b = evaluateDetector(check, settings);
            best.f1 = Math.max(best.f1, Math.min(a.f1, b.f1));
            best.score = Math.max(best.score, Math.min(a.score, b.score));
          }
        }
      }
    }
  }
  return best;
}

test('T9: defaults lose points, a locked setup can transfer, and the FSR default cannot pass the capstone', () => {
  for (const kind of Object.keys(MISSION_CASES) as MissionCase[]) {
    const unadjusted = evaluateDetector(createMissionTrial(kind, 71, 'check', 'foot'), DEFAULT_DETECTOR);
    assert(unadjusted.f1 < .9, `${kind}: default F1 ${unadjusted.f1}`);
    assert(Math.max(...SENSORS.map((sensor) => bestLockedSetting(kind, 71, sensor).f1)) >= .95, `${kind}: no transferable setting`);
  }
  for (const seed of [703, 71, 1234]) {
    const capstone = createMissionTrial('mixed', seed, 'check', 'pressure');
    const fsrDefault = evaluateDetector(capstone, { ...DEFAULT_DETECTOR, sensor: 'pressure', threshold: defaultThreshold('pressure') });
    assert(fsrDefault.score < 75, `seed ${seed}: FSR default scores ${fsrDefault.score}`);
  }
  assert(bestLockedSetting('mixed', 703, 'shank').score >= 75 || bestLockedSetting('mixed', 703, 'foot').score >= 75,
    'the capstone can be passed with a tuned inertial sensor');
});

/* ── FSR, filters and exports ── */

test('FSR measurement chain is monotone, saturates, and shows hysteresis', () => {
  const forces = [0, 1, 5, 20, 100, 1000, 1e6];
  const resistances = forces.map((force) => fsrResistance(force));
  const voltages = forces.map((force) => fsrVoltage(force));
  assert(resistances.every((value, i) => i === 0 || value <= resistances[i - 1]));
  assert(voltages.every((value, i) => i === 0 || value >= voltages[i - 1]));
  assert.equal(resistances.at(-1), 200);
  assert(Math.abs(forceFromVoltage(fsrVoltage(20)) - 20) < 1e-6);
  assert.equal(adcCounts(5), 1023);
  assert.equal(adcCounts(-1), 0);
  assert(unloadingForce(50, 100, .1) > 50 && unloadingForce(100, 100, .1) === 100);
});

test('Butterworth gain at cutoff, zero-lag filtering, and complementary filter endpoints', () => {
  const signal = Array.from({ length: 3000 }, (_, i) => Math.sin(2 * Math.PI * 10 * i / 100));
  const steady = applyLowPassFilter(signal, 10, 100).slice(1000);
  const gain = Math.sqrt(2 * steady.reduce((sum, sample) => sum + sample * sample, 0) / steady.length);
  assert(Math.abs(gain - Math.SQRT1_2) < 1e-5);
  const slow = Array.from({ length: 2000 }, (_, i) => Math.sin(2 * Math.PI * i / 200));
  const zeroLag = applyZeroLagLowPass(slow, 10, 100);
  const causal = applyLowPassFilter(slow, 10, 100);
  const lagError = (values: number[]) => mean(values.slice(500, 1500).map((value, i) => Math.abs(value - slow[i + 500])));
  assert(lagError(zeroLag) < lagError(causal) / 5);
  assert.deepEqual(complementaryFilter([3, 4, 5], [0, 0, 0], 0), [3, 4, 5]);
  assert(Math.abs(complementaryTimeConstant(.98, 100) - .49) < 1e-9);
});

test('CSV values round-trip, including both feet contact references', async () => {
  for (const pathology of PATHOLOGIES) {
    const data = generateGaitData({ ...subject, distance_m: 6, pathology });
    const [header, ...rows] = (await createGaitCsv(data).text()).trimEnd().split('\r\n');
    const columns = header.split(',');
    const left = columns.indexOf('left_contact');
    const right = columns.indexOf('right_contact');
    assert(columns.includes('com_acc_z_m_s2') && columns.includes('right_gyro_y_deg_s'));
    assert.equal(rows.length, data.nSamples);
    for (const [i, row] of rows.entries()) {
      const fields = row.split(',').map(Number);
      assert(fields.every(Number.isFinite));
      assert.equal(fields[0], i);
      assert.equal(fields[1], data.signals.timeArray[i]);
      assert.equal(fields[left], Number(data.signals.leftContact[i]));
      assert.equal(fields[right], Number(data.signals.rightContact[i]));
    }
  }
});

test('study demo exports only synthetic rows with missing values for interrupted or expired trials', async () => {
  const rows = demoStudyRows('touch', 'replay');
  assert(rows.every((row) => row.dataset === 'SYNTHETIC_DEMO' && row.input_method === 'touch' && row.condition === 'replay'));
  assert(rows.some((row) => row.status === 'timeout'));
  assert(rows.filter((row) => row.status !== 'answered').every((row) => row.response_ms === null && row.correct === null));
  const csv = await exportDemoStudy('touch', 'replay').text();
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, rows.length + 1);
  assert(lines.at(-1)?.endsWith('touch,,,timeout'));
});

test('exported HTML includes a safe chart and escapes report values', async () => {
  const html = await labReport('Test', 'Demo', [['Setting', '<script>alert(1)</script>']], [
    'data:image/png;base64,ABC=',
    'unexpected-file://not-embedded',
  ]).text();
  assert(html.includes('src="data:image/png;base64,ABC="'));
  assert(html.includes('&lt;script&gt;'));
  assert(!html.includes('<script>'));
  assert(!html.includes('unexpected-file:'));
});

test('31 unique experiments retain the eight-module sequence', () => {
  const ids = EXPERIMENTS.map(({ id }) => id);
  assert.equal(new Set(ids).size, 31);
  assert.deepEqual(MODULES.flatMap(module => module.experimentIds), ids);
  assert.equal(modulePrerequisite('m8', new Set()), 'Pathological Gait');
  assert.equal(modulePrerequisite('m8', new Set(ids)), null);
});

/* ── Measurement analysis (1.4.0) ── */

test('ICC reproduces the Shrout and Fleiss (1979) worked example; SEM and MDC follow', () => {
  const ratings = [[9, 2, 5, 8], [6, 1, 3, 2], [8, 4, 6, 8], [7, 1, 2, 6], [10, 5, 6, 9], [6, 2, 4, 7]];
  const { icc21, icc31 } = intraclassCorrelation(ratings);
  assert(Math.abs(icc21 - 0.29) < 0.01, `ICC(2,1) ${icc21}`);
  assert(Math.abs(icc31 - 0.71) < 0.01, `ICC(3,1) ${icc31}`);
  const sem = standardErrorOfMeasurement(10, 0.91);
  assert(Math.abs(sem - 3) < 1e-9);
  assert(Math.abs(minimalDetectableChange(sem) - 1.96 * Math.SQRT2 * 3) < 1e-9);
  assert.throws(() => intraclassCorrelation([[1, 2]]), RangeError);
});

test('Bland–Altman bias and limits of agreement', () => {
  const reference = [100, 110, 120, 130, 140];
  const method = [102, 111, 123, 131, 143];
  const result = blandAltman(reference, method);
  assert.equal(result.bias, 2);
  assert(Math.abs(result.sd - 1) < 1e-9);
  assert(Math.abs(result.upper - 3.96) < 1e-9 && Math.abs(result.lower - 0.04) < 1e-9);
  assert.throws(() => blandAltman([1], [1]), RangeError);
});

test('clock offset is recovered by cross-correlation', () => {
  const { signals, sampleRate } = generateGaitData({ ...subject, distance_m: 8, strideCv: 0 });
  const late = applyClockError(signals.rightGyroY, sampleRate, 0.25);
  assert.equal(crossCorrelationLag(signals.rightGyroY, late, 60), -25);
  const drifting = applyClockError(signals.gyroY, sampleRate, 0, 20000);
  assert.notDeepEqual(drifting.slice(-50), signals.gyroY.slice(-50));
});

test('T15: CSV import handles delimiters, headers, missing cells and sample rate', () => {
  const comma = parseCsv('time_s,acc_z\n0,9.8\n0.01,10.2\n0.02,\n');
  assert.deepEqual(comma.headers, ['time_s', 'acc_z']);
  assert.equal(comma.rowCount, 3);
  assert(Number.isNaN(comma.columns[1][2]));
  assert(Math.abs(sampleRateFromTime(comma.columns[0])! - 100) < 1e-6);
  const semicolon = parseCsv('"t";"heel"\n0;0,5\n0,01;0,75\n');
  assert.equal(semicolon.delimiter, ';');
  assert.deepEqual(semicolon.columns[1], [0.5, 0.75]);
  const tab = parseCsv('t\tx\n0\t1\n');
  assert.equal(tab.delimiter, '\t');
  assert.throws(() => parseCsv('only_header\n'), RangeError);
  assert.throws(() => parseCsv('a\n1\n2\n'), RangeError);
});

test('import analysis handles the row limit, clock resets, and discontinuous signals', () => {
  const { columns } = parseCsv('time,force\n' + '0,1\n'.repeat(200_000));
  assert.deepEqual(signalBounds(columns[1]), { min: 1, max: 1, missing: 0 });
  assert.deepEqual(analyseRecording(columns[1], undefined, 0, 100, 0.5, 'crossing', 100).events, []);
  assert.equal(sampleRateFromTime([0, .01, .02, 0, .01]), null);
  assert.equal(sampleRateFromTime([0, .01, .01, .02]), null);
  const signal = [0, 1, 0, 1, NaN, 1, 0, 1, 0, 1];
  const time = [0, .1, .2, .32, .4, .5, .6, .7, 10, 10.1];
  const result = analyseRecording(signal, time, 1, 10, .6, 'crossing', 100);
  assert.deepEqual(result.events, [1, 3, 7, 9]);
  assert.equal(result.strides.seconds.length, 1);
  assert(Math.abs(result.strides.seconds[0] - .22) < 1e-9);
});

test('portable restore validates identity and nested state before replacement', () => {
  const state = getDefaultState();
  const backup = JSON.parse(exportProgress(state));
  for (const invalid of [{}, { ...backup, app: 'Other' }, { ...backup, schema: 2 },
    { ...backup, completedSteps: { a: {} } }, { ...backup, simulationInputs: { a: { age: '10' } } }]) {
    assert.equal(parseSavedState(JSON.stringify(invalid), true), null);
  }
  assert.deepEqual(parseSavedState(exportProgress(state), true), state);
  assert.equal(parseSavedState('{"xp":100,"completedExperiments":["gait-cycle"]}', true)?.xp, 100);
});

test('T16: saved progress survives corruption, old formats and round trips through a file', () => {
  assert.equal(parseSavedState(null), null);
  assert.equal(parseSavedState('{not json'), null);
  assert.equal(parseSavedState('[1,2,3]'), null);
  const legacy = parseSavedState(JSON.stringify({ xp: 1250, completedExperiments: ['gait-cycle'], level: 99, junk: true }))!;
  assert.equal(legacy.level, 4, 'level is recomputed from XP');
  assert.deepEqual(legacy.completedExperiments, ['gait-cycle']);
  assert.deepEqual(legacy.missionBest, {});
  assert.equal(legacy.openAllModules, false);
  const hostile = parseSavedState(JSON.stringify({ xp: -5, completedExperiments: 'all', earnedBadges: [1, 2], missionBest: 'x' }))!;
  assert.equal(hostile.xp, 0);
  assert.deepEqual(hostile.completedExperiments, []);
  assert.deepEqual(hostile.earnedBadges, []);
  assert.deepEqual(hostile.missionBest, {});
  const state = { ...getDefaultState(), xp: 2600, earnedBadges: ['gait-watcher'], openAllModules: true };
  const restored = parseSavedState(exportProgress(state))!;
  assert.equal(restored.xp, 2600);
  assert.equal(restored.level, 6);
  assert.deepEqual(restored.earnedBadges, ['gait-watcher']);
  assert.equal(restored.openAllModules, true);
});

test('measured insole recordings give plausible gait measures and stride-duration outliers are excluded', () => {
  const read = (id: string) => JSON.parse(readFileSync(new URL(`../public/data/gaitpdb/${id}.json`, `file://${process.cwd()}/tests/`), 'utf8'));
  const index = JSON.parse(readFileSync(new URL('../public/data/gaitpdb/index.json', `file://${process.cwd()}/tests/`), 'utf8'));
  assert.equal(index.recordings.length, 16);
  assert.equal(index.license, 'Open Data Commons Attribution License v1.0');
  for (const entry of index.recordings) {
    const measures = measureRecording(read(entry.id));
    assert(measures.strides >= 10, entry.id);
    assert(measures.cadence > 70 && measures.cadence < 140, `${entry.id} cadence ${measures.cadence}`);
    assert(measures.strideCv > 0 && measures.strideCv < 15, `${entry.id} CV ${measures.strideCv}`);
    assert(measures.heelOffToToeOff > 0.05 && measures.heelOffToToeOff < 0.5, `${entry.id} heel-off`);
  }
});

test('cadence at a given speed does not depend on age; preferred step shortens with age', () => {
  const young = getGaitParameters({ ...subject, age: 25, speed_ms: 1.1 });
  const old = getGaitParameters({ ...subject, age: 80, speed_ms: 1.1 });
  assert(Math.abs(young.cadence - old.cadence) < 1);
  assert(getGaitParameters({ ...subject, age: 80 }).stepLength < getGaitParameters({ ...subject, age: 25 }).stepLength);
  assert(Math.abs(getGaitParameters({ ...subject, age: 80 }).cadence - getGaitParameters({ ...subject, age: 25 }).cadence) < 1);
});

test('ankle moment and power show a push-off burst that weak plantarflexors reduce', () => {
  const run = (ankleCondition?: 'plantarflexor-weakness') => {
    const data = generateGaitData({ ...subject, speed_ms: 1.2, strideCv: 0, ankleCondition });
    const count = firstStrideSamples(data);
    const moment = data.signals.ankleMoment.slice(0, count);
    const power = data.signals.anklePower.slice(0, count);
    return { moment, power, count, toeOff: data.events.leftTO[0] };
  };
  const typical = run();
  const peakMoment = Math.max(...typical.moment);
  assert(peakMoment > 1.2 && peakMoment < 2, `peak plantarflexor moment ${peakMoment}`);
  const burst = typical.power.indexOf(Math.max(...typical.power));
  assert(burst > 0.75 * typical.toeOff && burst < typical.toeOff, 'push-off burst in late stance, before toe-off');
  assert(Math.min(...typical.power.slice(Math.round(0.15 * typical.count), Math.round(0.4 * typical.count))) < 0, 'absorption in mid-stance');
  assert(typical.moment.slice(typical.toeOff + 2).every((value) => value === 0), 'no moment in swing');
  const weak = run('plantarflexor-weakness');
  assert(Math.max(...weak.power) < 0.5 * Math.max(...typical.power));
});

/* ── Research mode (Phase 4) ── */

test('research mode logs only after consented enrolment, exports CSV and deletes on withdrawal', async () => {
  const store = new Map<string, string>();
  const previous = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  try {
    await logEvent({ type: 'question', context: 'gait-cycle', item: 'q1', score: 100 });
    assert.equal(getLog().length, 0, 'nothing is logged before enrolment');
    await assert.rejects(() => enrol('p1', false), RangeError);
    await assert.rejects(() => enrol('x', true), RangeError);
    const enrollment = await enrol('kl-007', true, 'replay');
    assert.equal(enrollment.participant, 'KL-007');
    assert.equal(getEnrollment()?.arm, 'replay');
    await logEvent({ type: 'mission', context: 'KL1-MIXED-0703', item: 'transfer', score: 81, detail: JSON.stringify({ threshold: 1.5, note: 'a "quoted", value' }) });
    const csv = exportLogCsv(enrollment);
    const lines = csv.trim().split('\r\n');
    assert.equal(lines.length, 3, 'header, enrolment and mission rows');
    assert(lines[0].startsWith('schema_version,participant_code,arm'));
    assert(lines[2].includes('"{""threshold"":1.5,""note"":""a \\""quoted\\"", value""}"'));
    await withdraw(enrollment);
    const second = await enrol('KL-008', true, 'summary');
    assert.throws(() => exportLogCsv(enrollment));
    await assert.rejects(() => withdraw(enrollment));
    assert.equal(getEnrollment()?.id, second.id);
    const logKey = [...store.keys()].find(key => key.endsWith(second.id))!;
    const event = getLog()[0];
    store.set(logKey, JSON.stringify(Array(20_000).fill(event)));
    assert.equal(await logEvent({ type: 'question', context: 'limit' }), false);
    store.set(logKey, JSON.stringify([event]));
    const originalWrite = localStorage.setItem;
    localStorage.setItem = () => { throw new Error('Quota exceeded'); };
    assert.equal(await logEvent({ type: 'assessment', context: 'post', item: 'total' }), false);
    assert.equal(getLog().length, 1);
    localStorage.setItem = originalWrite;
    await withdraw(second);
    assert.equal(getEnrollment(), null);
    assert.equal(getLog().length, 0);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = previous;
  }
});

test('random arm allocation is balanced and SUS is scored by the standard rule', () => {
  let state = 1;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const arms = Array.from({ length: 2000 }, () => allocateArm(random));
  const replay = arms.filter((arm) => arm === 'replay').length;
  assert(replay > 900 && replay < 1100);
  assert.equal(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  assert.equal(susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
  assert.equal(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
  assert.throws(() => susScore([1, 2, 3]), RangeError);
  assert.equal(new Set(CONCEPT_TEST.map((item) => item.id)).size, CONCEPT_TEST.length);
  assert(CONCEPT_TEST.every((item) => item.correctIndex >= 0 && item.correctIndex < item.options.length));
});

test('symmetry measures agree on symmetric steps and do not depend on side order', () => {
  const symmetric = symmetryMeasures(0.6, 0.6);
  assert.deepEqual([symmetric.index, symmetric.ratio, symmetric.logAsymmetry], [0, 1, 0]);
  const a = symmetryMeasures(0.7, 0.5);
  const b = symmetryMeasures(0.5, 0.7);
  assert.equal(a.index, b.index);
  assert.equal(a.ratio, 1.4);
  assert(Math.abs(a.logAsymmetry - b.logAsymmetry) < 1e-12 && Math.abs(a.logAsymmetry - 100 * Math.log(1.4)) < 1e-9);
  const steppage = generateGaitData({ ...subject, ankleCondition: 'steppage', strideCv: 0 });
  const footDrop = generateGaitData({ ...subject, ankleCondition: 'foot-drop', strideCv: 0 });
  assert(Math.max(...steppage.signals.kneeAngle) > Math.max(...footDrop.signals.kneeAngle) + 10, 'steppage lifts the knee higher');
});
