// Study A (partial): compare simulator joint angles and vertical GRF with the OpenSim example walking trial
// (gait2354 pipeline, subject01_walk1: marker-based inverse kinematics and force-plate data).
// The trial is downloaded at run time into node_modules/.tmp and is not redistributed; only summary statistics
// are written to docs/validation/opensim-example.md.
import { createHash } from 'node:crypto';
import manifest from './opensim-inputs.json';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { generateGaitData, getGaitParameters } from '../../src/engine/syntheticGait';

const root = new URL('../../', import.meta.url);
const cache = new URL('node_modules/.tmp/opensim-example/', root);
const SOURCE = `https://raw.githubusercontent.com/opensim-org/opensim-models/${manifest.revision}/`;
const MASS = 72.6; // subject01_Setup_Scale.xml
const HEIGHT_CM = 175; // not given in the example files; assumed
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

async function file(name: keyof typeof manifest.files): Promise<string> {
  const path = new URL(name, cache);
  const input = manifest.files[name];
  let bytes: Buffer;
  if (existsSync(path)) bytes = readFileSync(path);
  else {
    mkdirSync(cache, { recursive: true });
    const response = await fetch(SOURCE + input.path);
    if (!response.ok) throw new Error(`Download failed: ${name}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(bytes).digest('hex') !== input.sha256) throw new Error(`Checksum mismatch: ${name}`);
  if (!existsSync(path)) writeFileSync(path, bytes);
  return bytes.toString('utf8');
}

function parseMot(text: string) {
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line) => line.trim() === 'endheader');
  const header = lines[end + 1].trim().split(/\s+/);
  const rows = lines.slice(end + 2).filter((line) => line.trim()).map((line) => line.trim().split(/\s+/).map(Number));
  const column = (name: string) => rows.map((row) => row[header.indexOf(name)]);
  return { column, time: column('time') };
}

/** Linear interpolation of y(t) at time x. */
const at = (t: number[], y: number[], x: number) => {
  if (x <= t[0]) return y[0];
  if (x >= t[t.length - 1]) return y[y.length - 1];
  const i = t.findIndex((value) => value >= x);
  const f = (x - t[i - 1]) / (t[i] - t[i - 1]);
  return y[i - 1] + (y[i] - y[i - 1]) * f;
};
const rmse = (a: number[], b: number[]) => Math.sqrt(mean(a.map((x, i) => (x - b[i]) ** 2)));
const correlation = (a: number[], b: number[]) => {
  const ma = mean(a); const mb = mean(b);
  return a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) /
    Math.sqrt(a.reduce((s, x) => s + (x - ma) ** 2, 0) * b.reduce((s, y) => s + (y - mb) ** 2, 0));
};

const ik = parseMot(await file('subject01_walk1_ik.mot'));
const grf = parseMot(await file('subject01_walk1_grf.mot'));

// Right-foot events from the force plate (vertical force above 20 N).
const vy = grf.column('ground_force_vy');
const events: { type: 'IC' | 'TO'; time: number }[] = [];
let loaded = false;
vy.forEach((force, i) => {
  if (force > 20 && !loaded) events.push({ type: 'IC', time: grf.time[i] });
  if (force <= 20 && loaded) events.push({ type: 'TO', time: grf.time[i] });
  loaded = force > 20;
});
const ic = events.find((e) => e.type === 'IC' && e.time > 0.4)!.time;
const toeOff = events.find((e) => e.type === 'TO' && e.time > ic)!.time;
const nextIc = events.find((e) => e.type === 'IC' && e.time > toeOff)!.time;
const stride = nextIc - ic;
const measuredStance = (toeOff - ic) / stride;
const covered = Math.min(1, (ik.time[ik.time.length - 1] - ic) / stride);
const measuredCadence = 120 / stride;

// Simulated adult matched on cadence (the example trial is treadmill walking, so speed is not recorded).
let speed = 0.6;
while (speed < 1.9 && getGaitParameters({ height_cm: HEIGHT_CM, weight_kg: MASS, sex: 'male', age: 30, distance_m: 10, speed_ms: speed + .01 }).cadence <= measuredCadence) speed += .01;
const model = generateGaitData({ height_cm: HEIGHT_CM, weight_kg: MASS, sex: 'male', age: 30, distance_m: 10, speed_ms: speed, noise: 0, strideCv: 0 });
const modelStride = model.events.leftIC[1] - model.events.leftIC[0];
const modelAt = (signal: number[], fraction: number) => signal[Math.min(signal.length - 1, Math.round(fraction * modelStride))];

const POINTS = 61;
const cycle = Array.from({ length: POINTS }, (_, k) => k / (POINTS - 1) * covered);
const joints = [
  { name: 'Hip flexion', measured: ik.column('hip_flexion_r'), model: model.signals.hipAngle, sign: 1 },
  { name: 'Knee flexion', measured: ik.column('knee_angle_r'), model: model.signals.kneeAngle, sign: -1 },
  { name: 'Ankle dorsiflexion', measured: ik.column('ankle_angle_r'), model: model.signals.ankleAngle, sign: 1 },
].map(({ name, measured, model: simulated, sign }) => {
  const m = cycle.map((f) => sign * at(ik.time, measured, ic + f * stride));
  const s = cycle.map((f) => modelAt(simulated, f));
  return { name, rmse: rmse(m, s), r: correlation(m, s), rangeMeasured: Math.max(...m) - Math.min(...m), rangeModel: Math.max(...s) - Math.min(...s) };
});

const STANCE_POINTS = 51;
const weight = MASS * 9.81;
const measuredForce = Array.from({ length: STANCE_POINTS }, (_, k) => at(grf.time, vy, ic + (toeOff - ic) * k / (STANCE_POINTS - 1)) / weight);
const modelStance = model.events.leftTO[0];
const modelForce = Array.from({ length: STANCE_POINTS }, (_, k) => model.signals.grfVertical[Math.round(modelStance * k / (STANCE_POINTS - 1))] / weight);
const peaks = (curve: number[]) => ({
  first: Math.max(...curve.slice(5, 25)), valley: Math.min(...curve.slice(15, 36)), second: Math.max(...curve.slice(25, 46)),
});
const mp = peaks(measuredForce); const sp = peaks(modelForce);

// Inertial sensors: OpenSim virtual IMU (tools/opensim-pipeline/virtual_imu.py), if it has been generated.
const imuPath = new URL('virtual_imu.json', cache);
let imuSection = 'Not run: generate the virtual IMU with `conda run -n opensim python tools/opensim-pipeline/virtual_imu.py`, then rerun `npm run validate`.';
if (existsSync(imuPath)) {
  const imu = JSON.parse(readFileSync(imuPath, 'utf8')) as { time: number[]; sensors: Record<string, { gyro_deg_s: number[][] }> };
  const rows = (['foot', 'shank', 'thigh'] as const).map((segment) => {
    const measured = imu.sensors[segment].gyro_deg_s.map((g) => g[2]);
    const simulated = generateGaitData({ height_cm: HEIGHT_CM, weight_kg: MASS, sex: 'male', age: 30, distance_m: 10, speed_ms: speed, noise: 0, strideCv: 0, segment }).signals.gyroY;
    const imuCovered = Math.min(covered, (imu.time[imu.time.length - 1] - ic) / stride);
    const fractions = cycle.filter((f) => f <= imuCovered);
    const m = fractions.map((f) => at(imu.time, measured, ic + f * stride));
    const s = fractions.map((f) => modelAt(simulated, f));
    return `| ${segment} | ${correlation(m, s).toFixed(3)} | ${rmse(m, s).toFixed(0)} | ${Math.min(...m).toFixed(0)} to ${Math.max(...m).toFixed(0)} | ${Math.min(...s).toFixed(0)} to ${Math.max(...s).toFixed(0)} |`;
  });
  imuSection = `Sagittal angular velocity of sensors on the right foot, shank and thigh: OpenSim virtual IMU from the measured kinematics
(finite differences of segment orientation in the scaled subject model) versus the simulator, over 0–${(100 * covered).toFixed(0)}% of the stride.

| Sensor | r | RMSE (°/s) | Range measured (°/s) | Range simulated (°/s) |
|---|---|---|---|---|
${rows.join('\n')}`;
}

const report = `# Validation against the OpenSim example walking trial (Study A, part 2)

Generated by \`npm run validate\` (tools/validation/opensimExample.ts). Do not edit by hand.

**Data.** One adult (72.6 kg) walking on a treadmill: joint angles from marker-based inverse kinematics and vertical
ground reaction force from a force plate, from the OpenSim gait2354 example pipeline (subject01_walk1,
https://github.com/opensim-org/opensim-models). The files carry no licence statement, so they are downloaded at run time
for this comparison and not redistributed; only summary statistics appear here.

**Method.** Right-foot initial contact (${ic.toFixed(3)} s), toe-off and the next contact were found from the force plate
(threshold 20 N). The joint angles cover the first ${(100 * covered).toFixed(0)}% of that stride. The simulator was run for a
${HEIGHT_CM} cm, ${MASS} kg adult at the speed whose cadence matches the trial (${speed.toFixed(2)} m/s; height is assumed because
it is not in the files). Curves were compared at the same stride fractions (joint angles) or stance fractions (force).
OpenSim reports knee flexion as negative; its sign was reversed.

**Timing.** Measured stance ${(100 * measuredStance).toFixed(1)}% of the stride vs simulated ${(100 * model.params.stanceRatio).toFixed(1)}%;
cadence ${measuredCadence.toFixed(0)} vs ${model.params.cadence.toFixed(0)} steps/min.

**Joint angles (0–${(100 * covered).toFixed(0)}% of the stride).**

| Joint | r | RMSE (°) | Range measured (°) | Range simulated (°) |
|---|---|---|---|---|
${joints.map((j) => `| ${j.name} | ${j.r.toFixed(3)} | ${j.rmse.toFixed(1)} | ${j.rangeMeasured.toFixed(1)} | ${j.rangeModel.toFixed(1)} |`).join('\n')}

**Vertical ground reaction force during stance (body weights).**

| Measure | Measured | Simulated |
|---|---|---|
| First peak | ${mp.first.toFixed(2)} | ${sp.first.toFixed(2)} |
| Mid-stance valley | ${mp.valley.toFixed(2)} | ${sp.valley.toFixed(2)} |
| Second peak | ${mp.second.toFixed(2)} | ${sp.second.toFixed(2)} |
| Shape r | ${correlation(measuredForce, modelForce).toFixed(3)} | |
| RMSE (BW) | ${rmse(measuredForce, modelForce).toFixed(3)} | |

**Version note.** Version 1.4.0 simulated stance about 3.5 percentage points shorter than this trial (and about 4 points shorter than the insole data); version 2.0.0 raised baseline stance from 60% to Perry and Burnfield's 62%, prompted by these comparisons.

**Inertial sensors.**

${imuSection}

**Limitations.** A single participant and a single stride; treadmill walking; assumed height. This tests whether the
templates are in a realistic range, not whether they represent a population. A multi-participant validation against an
open dataset with motion capture and inertial sensors is still needed.
`;
writeFileSync(new URL('docs/validation/opensim-example.md', root), report);
console.log(report);
