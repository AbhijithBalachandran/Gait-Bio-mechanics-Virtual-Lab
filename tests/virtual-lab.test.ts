import test from 'node:test';
import assert from 'node:assert/strict';
import { generateGaitData, getGaitParameters } from '../src/engine/syntheticGait';
import { contactIntervals, extremeIndex, GAIT_PHASES, phaseAt } from '../src/engine/gaitPhysics';
import { comparisonDetections, detectPeaks, detectorRecording, matchEvents, summarizeStrideTime, thresholdCrossings } from '../src/engine/eventDetection';
import { calibrateFSR, detectGaitEvents } from '../src/engine/fsrSimulator';
import { applyLowPassFilter, complementaryFilter } from '../src/engine/imuSimulator';
import { createGaitCsv } from '../src/engine/gaitCsv';
import { MODULES, modulePrerequisite } from '../src/data/modules';
import { EXPERIMENTS } from '../src/data/experiments';
import { createMissionTrial, DEFAULT_DETECTOR, evaluateDetector, formatMissionCode, parseMissionCode } from '../src/engine/labMissions';
import { demoStudyRows, exportDemoStudy } from '../src/engine/studyDemo';
import { labReport } from '../src/engine/labReport';

const subject = { height_cm: 170, weight_kg: 70, gender: 'male' as const, age: 25, distance_m: 10, seed: 42, noise: 0 };

test('step length, cadence, duration, and waveform use a single time base', () => {
  const data = generateGaitData({ ...subject, pathology: 'parkinsonian', speed_ms: 1.2 });
  const { params, nSamples, sampleRate, signals } = data;
  assert(Math.abs(params.speed - params.stepLength * params.cadence / 60) < 1e-9);
  assert.equal(params.totalDistance, params.totalStrides * params.strideLength);
  assert.equal(params.duration, nSamples / sampleRate);
  assert.equal(signals.phase.findIndex((phase, i) => i > 0 && phase === 0), params.cycleTime * sampleRate);
  assert.throws(() => generateGaitData({ ...subject, distance_m: 0 }), RangeError);
  assert.throws(() => generateGaitData({ ...subject, speed_ms: 0 }), RangeError);
  assert.throws(() => generateGaitData({ ...subject, distance_m: 10000 }), RangeError);
});

test('walking phases, contact, swing and running flight are consistent', () => {
  const walk = generateGaitData({ ...subject, speed_ms: 1.2 });
  const run = generateGaitData({ ...subject, speed_ms: 3.5 });
  const slow = getGaitParameters({ ...subject, speed_ms: .5 });
  const count = Math.round(walk.params.cycleTime * walk.sampleRate);
  const labels = new Set(walk.signals.phase.slice(0, count).map((phase) => phaseAt(phase, walk.params.stanceRatio)));
  assert.deepEqual([...labels], [...GAIT_PHASES]);
  assert(slow.stanceRatio > walk.params.stanceRatio);
  assert.equal(contactIntervals(walk.signals.leftContact.slice(0, count).map((left, i) => left && walk.signals.rightContact[i])).length, 2);
  assert(run.signals.leftContact.every((left, i) => !left || !run.signals.rightContact[i]));
  assert(run.signals.leftContact.some((left, i) => !left && !run.signals.rightContact[i]));
});

test('GRF vanishes in swing and traces distinguish affected limb cases', () => {
  for (const pathology of ['normal', 'parkinsonian', 'hemiplegic', 'antalgic'] as const) {
    const { signals } = generateGaitData({ ...subject, pathology });
    assert(signals.leftContact.every((contact, i) => contact || signals.grfVertical[i] === 0));
    assert(signals.rightContact.every((contact, i) => contact || signals.rightGrfVertical[i] === 0));
    if (pathology === 'hemiplegic' || pathology === 'antalgic') {
      assert(Math.max(...signals.grfVertical) > Math.max(...signals.rightGrfVertical));
      assert(Math.max(...signals.hipAngle) > Math.max(...signals.hipAngleRight));
    }
  }
  const slow = generateGaitData({ ...subject, speed_ms: .5 });
  const fast = generateGaitData({ ...subject, speed_ms: 2.5 });
  assert(Math.max(...slow.signals.grfVertical) < Math.max(...fast.signals.grfVertical));
});

test('knee has separate early and swing peaks in selectable ranges', () => {
  const { params, signals, sampleRate } = generateGaitData(subject);
  const count = Math.round(params.cycleTime * sampleRate);
  const first = extremeIndex(signals.kneeAngle, 0, Math.floor(count / 2), 'max');
  const second = extremeIndex(signals.kneeAngle, Math.floor(count / 2), count, 'max');
  assert(first / count < .45);
  assert(second / count > .55 && second / count < .95);
  assert(signals.kneeAngle[second] > signals.kneeAngle[first]);
  assert(signals.kneeAngle[second] > signals.kneeAngle[second + 2]);
});

test('one-to-one scoring penalizes both missed and duplicate detections', () => {
  const result = matchEvents([30, 70, 110], [33, 110, 112], 4);
  assert.deepEqual([result.tp, result.fp, result.fn], [2, 1, 1]);
  assert.equal(result.f1, 2 / 3);
  assert.deepEqual(result.pairs, [{ reference: 30, detected: 33 }, { reference: 110, detected: 110 }]);
  assert.deepEqual(result.missed, [70]);
  assert.deepEqual(result.extra, [112]);
  assert.equal(matchEvents([20, 60], [19, 59], 2).f1, 1);
  assert.deepEqual(thresholdCrossings([0, 1, 1, 0], .5), { rising: [1], falling: [3] });
  assert.deepEqual(detectPeaks([4, 0, 4, 0, 6, 0], 3, 3), [0, 4]);
});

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

test('default detector loses points on every mission and a locked setup can transfer', () => {
  for (const [kind, threshold] of [['impacts', 15], ['weak', 11.3], ['mixed', .23]] as const) {
    const defaultTrial = createMissionTrial(kind, 71, 'check', 'foot');
    const unadjusted = evaluateDetector(defaultTrial, DEFAULT_DETECTOR);
    assert(unadjusted.f1 < .9, `${kind}: default F1 ${unadjusted.f1}`);
    assert(unadjusted.extra.length + unadjusted.missed.length > 0);
    const settings = { ...DEFAULT_DETECTOR, threshold, sensor: kind === 'mixed' ? 'pressure' as const : 'foot' as const };
    for (const phase of ['practice', 'check'] as const) {
      const trial = createMissionTrial(kind, 71, phase, settings.sensor);
      assert(evaluateDetector(trial, settings).f1 >= .95, `${kind} ${phase}`);
    }
  }
  const capstone = createMissionTrial('mixed', 703, 'check', 'pressure');
  assert(evaluateDetector(capstone, { ...DEFAULT_DETECTOR, sensor: 'pressure', threshold: .23 }).f1 >= .75);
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

test('each detector exercise has an achievable passing setting on the shipped dataset', () => {
  for (const mode of ['pressure', 'threshold', 'peaks'] as const) {
    const recording = detectorRecording(1.2, mode === 'peaks' ? .5 : .3, 503);
    let best = 0;
    if (mode === 'pressure') {
      for (let i = 5; i <= 110; i++) {
        const result = thresholdCrossings(recording.pressure, i / 100);
        best = Math.max(best, (matchEvents(recording.initialContacts, result.rising, 6).f1 +
          matchEvents(recording.toeOffs, result.falling, 6).f1) / 2);
      }
    } else {
      for (let i = 80; i <= 190; i++) {
        const result = mode === 'peaks' ? detectPeaks(recording.data.signals.accZ, i / 10, 35) :
          thresholdCrossings(recording.data.signals.accZ, i / 10).rising;
        best = Math.max(best, matchEvents(recording.initialContacts, result, 6).f1);
      }
    }
    assert(best >= .95, `${mode} best F1: ${best}`);
    assert.equal(comparisonDetections(recording.data).length, 3);
  }
});

test('stride variability is measured from timestamps, with undefined single-stride CV', () => {
  assert.equal(summarizeStrideTime([0, 100], 100).cv, null);
  const summary = summarizeStrideTime([0, 90, 190, 300], 100);
  assert(Math.abs(summary.mean - 1) < 1e-9);
  assert(Math.abs(summary.cv! - 10) < 1e-9);
});

test('FSR helpers stay monotone at saturation and mark sustained contact once', () => {
  const samples = Array(95).fill(1);
  const values = calibrateFSR([0, 4.99, 5]);
  assert.equal(values[0], 0);
  assert(values[1] <= values[2]);
  assert.equal(values[2], 1);
  assert.deepEqual(detectGaitEvents(samples, samples).map((event) => event.type), ['heel-strike', 'foot-flat']);
});

test('Butterworth gain at cutoff and complementary filter endpoints', () => {
  const signal = Array.from({ length: 3000 }, (_, i) => Math.sin(2 * Math.PI * 10 * i / 100));
  const steady = applyLowPassFilter(signal, 10, 100).slice(1000);
  const gain = Math.sqrt(2 * steady.reduce((sum, sample) => sum + sample * sample, 0) / steady.length);
  assert(Math.abs(gain - Math.SQRT1_2) < 1e-5);
  assert.deepEqual(complementaryFilter([3, 4, 5], [0, 0, 0], 0), [3, 4, 5]);
});

test('CSV values round-trip, including both feet contact references', async () => {
  for (const pathology of ['normal', 'parkinsonian', 'hemiplegic', 'antalgic'] as const) {
    const data = generateGaitData({ ...subject, pathology });
    const [header, ...rows] = (await createGaitCsv(data).text()).trimEnd().split('\r\n');
    const left = header.split(',').indexOf('left_contact');
    const right = header.split(',').indexOf('right_contact');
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

test('31 unique experiments retain the eight-module sequence', () => {
  const ids = EXPERIMENTS.map(({ id }) => id);
  assert.equal(new Set(ids).size, 31);
  assert.deepEqual(MODULES.flatMap(module => module.experimentIds), ids);
  assert.equal(modulePrerequisite('m8', new Set()), 'Pathological Gait');
  assert.equal(modulePrerequisite('m8', new Set(ids)), null);
});
