import { useMemo, useState } from 'react';
import SignalPlot from '../SignalPlot';
import { firstStrideSamples, generateGaitData } from '../../engine/syntheticGait';

const SUBJECT = { height_cm: 172, weight_kg: 70, sex: 'other' as const, age: 30, distance_m: 6, noise: .1, strideCv: 0 };
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const DEG = 180 / Math.PI;

/** Mean specific force over the foot-flat window of the first stride (25–32% of the cycle). */
function footFlatReading(accX: number[], accZ: number[], stride: number) {
  const window = [Math.round(.25 * stride), Math.round(.32 * stride)];
  return { x: mean(accX.slice(...window)), z: mean(accZ.slice(...window)), window };
}

export default function SensorMounting({ onComplete }: { onComplete?: (score: number) => void }) {
  const [pitch, setPitch] = useState(0);
  const [yaw, setYaw] = useState(0);
  const explore = useMemo(() => generateGaitData({ ...SUBJECT, seed: 21, sensor: { misalignmentDeg: pitch, mountYawDeg: yaw } }), [pitch, yaw]);
  const window = Math.round(3 * explore.sampleRate);

  const [hidden] = useState(() => Math.round((6 + Math.random() * 18) * (Math.random() < .5 ? -1 : 1)));
  const mystery = useMemo(() => generateGaitData({ ...SUBJECT, seed: 37, sensor: { misalignmentDeg: hidden } }), [hidden]);
  const stride = firstStrideSamples(mystery);
  const reading = footFlatReading(mystery.signals.accX, mystery.signals.accZ, stride);
  const trueEstimate = Math.atan2(reading.x, reading.z) * DEG;
  const [estimate, setEstimate] = useState('');
  const [checked, setChecked] = useState(false);
  const correction = checked ? trueEstimate : Number(estimate) || 0;
  const corrected = useMemo(() => {
    const c = Math.cos(-correction / DEG);
    const s = Math.sin(-correction / DEG);
    return {
      x: mystery.signals.accX.map((x, i) => c * x + s * mystery.signals.accZ[i]),
      z: mystery.signals.accZ.map((z, i) => -s * mystery.signals.accX[i] + c * z),
    };
  }, [mystery, correction]);

  return (
    <section className="studio-panel lab-stack">
      <h2>Sensor mounting and misalignment</h2>
      <p>
        A foot IMU strapped on at an angle mixes its axes. Tilting it about the mediolateral axis moves part of the 1 g reading
        from AccZ to AccX but leaves GyroY unchanged, because the rotation axis is the same. Turning it about its own vertical
        axis moves sagittal rotation from GyroY to GyroX.
      </p>
      <div className="studio-control-grid">
        <label>Mounting tilt · {pitch}°
          <input type="range" min={-30} max={30} value={pitch} onChange={(event) => setPitch(Number(event.target.value))} />
        </label>
        <label>Mounting turn about the vertical axis · {yaw}°
          <input type="range" min={0} max={90} step={5} value={yaw} onChange={(event) => setYaw(Number(event.target.value))} />
        </label>
      </div>
      <SignalPlot sampleRate={explore.sampleRate} windowSeconds={3} height={180} plotLabel="Foot accelerometer with the chosen mounting" channels={[
        { id: 'accZ', label: 'AccZ (m/s²)', data: explore.signals.accZ.slice(0, window), color: '#4f8cff', visible: true },
        { id: 'accX', label: 'AccX (m/s²)', data: explore.signals.accX.slice(0, window), color: '#ffa940', visible: true, dashed: true },
      ]} />
      <SignalPlot sampleRate={explore.sampleRate} windowSeconds={3} height={180} plotLabel="Foot gyroscope with the chosen mounting" channels={[
        { id: 'gyroY', label: 'GyroY (°/s)', data: explore.signals.gyroY.slice(0, window), color: '#52e5a0', visible: true },
        { id: 'gyroX', label: 'GyroX (°/s)', data: explore.signals.gyroX.slice(0, window), color: '#b986ff', visible: true, dashed: true },
      ]} />

      <h3>Find the hidden tilt</h3>
      <p>
        A second sensor was strapped on with an unknown tilt. While the foot is flat the sensor is still, so it reads only the
        1 g support force. Over the foot-flat window ({(reading.window[0] / mystery.sampleRate).toFixed(2)}–{(reading.window[1] / mystery.sampleRate).toFixed(2)} s)
        it reads AccX = <strong>{reading.x.toFixed(2)}</strong> m/s² and AccZ = <strong>{reading.z.toFixed(2)}</strong> m/s².
        Estimate the tilt with θ = atan2(AccX, AccZ).
      </p>
      <label>Estimated tilt (°)
        <input type="number" step="any" value={estimate} disabled={checked} onChange={(event) => setEstimate(event.target.value)} />
      </label>
      {!checked && <button type="button" className="btn-primary" disabled={!estimate.trim() || !Number.isFinite(Number(estimate))} onClick={() => {
        setChecked(true);
        const error = Math.abs(Number(estimate) - trueEstimate);
        onComplete?.(Math.max(0, Math.round(100 - 10 * Math.max(0, error - 1))));
      }}>Check and correct</button>}
      {checked && <p role="status">
        Tilt from the reading: {trueEstimate.toFixed(1)}° (the sensor was mounted at {hidden}°; noise explains the small difference).
        Your estimate was {Math.abs(Number(estimate) - trueEstimate).toFixed(1)}° away. The corrected trace below rotates the axes back.
      </p>}
      <SignalPlot sampleRate={mystery.sampleRate} windowSeconds={3} height={180} plotLabel="Hidden-tilt sensor after correction" channels={[
        { id: 'corrected', label: `AccX after removing ${correction.toFixed(1)}° (m/s²)`, data: corrected.x.slice(0, window), color: '#ffa940', visible: true },
        { id: 'raw', label: 'AccX as recorded (m/s²)', data: mystery.signals.accX.slice(0, window), color: '#8892b0', visible: true, dashed: true },
      ]} />
    </section>
  );
}
