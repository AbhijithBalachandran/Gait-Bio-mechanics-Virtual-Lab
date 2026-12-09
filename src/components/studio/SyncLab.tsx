import { useMemo, useState } from 'react';
import SignalPlot from '../SignalPlot';
import { generateGaitData } from '../../engine/syntheticGait';
import { applyClockError } from '../../engine/analysis';

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Mean step times between alternating contacts: left→right and right→left (s). */
function stepTimes(left: number[], right: number[], sampleRate: number) {
  const leftToRight = left.map((l) => right.find((r) => r > l)).map((r, i) => r === undefined ? NaN : (r - left[i]) / sampleRate).filter(Number.isFinite);
  const rightToLeft = right.map((r) => left.find((l) => l > r)).map((l, i) => l === undefined ? NaN : (l - right[i]) / sampleRate).filter(Number.isFinite);
  return { leftToRight: mean(leftToRight), rightToLeft: mean(rightToLeft) };
}

export default function SyncLab({ onComplete }: { onComplete?: (score: number) => void }) {
  const data = useMemo(() => generateGaitData({ height_cm: 170, weight_kg: 70, sex: 'other', age: 30, distance_m: 20, noise: .1, seed: 64 }), []);
  const { sampleRate } = data;
  const [offset] = useState(() => Math.round(8 + Math.random() * 22) / 100);
  const lateSamples = Math.round(offset * sampleRate);
  // The right sensor's clock runs behind, so every right-side event is labelled late.
  const recordedRightIC = data.events.rightIC.map((ic) => ic + lateSamples);
  const recordedRight = useMemo(() => applyClockError(data.signals.rightGyroY, sampleRate, -offset), [data, sampleRate, offset]);
  const apparent = stepTimes(data.events.leftIC, recordedRightIC, sampleRate);
  const apparentSi = Math.abs(apparent.leftToRight - apparent.rightToLeft) / (0.5 * (apparent.leftToRight + apparent.rightToLeft)) * 100;
  const [shift, setShift] = useState(0);
  const aligned = stepTimes(data.events.leftIC, recordedRightIC.map((ic) => ic - Math.round(shift * sampleRate)), sampleRate);
  const [siAnswer, setSiAnswer] = useState('');
  const [offsetAnswer, setOffsetAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  const window = Math.round(4 * sampleRate);

  return (
    <section className="studio-panel lab-stack">
      <h2>Two sensors, two clocks</h2>
      <p>
        Each foot carries its own sensor with its own clock. In this recording the person walks symmetrically, but the right
        sensor's clock is behind by an unknown amount, so every right-foot event appears late. The step times then look
        asymmetric even though the gait is not.
      </p>
      <SignalPlot sampleRate={sampleRate} windowSeconds={4} height={200} plotLabel="Left and right foot angular velocity as recorded" channels={[
        { id: 'left', label: 'Left foot GyroY (°/s)', data: data.signals.gyroY.slice(0, window), color: '#4f8cff', visible: true },
        { id: 'right', label: 'Right foot GyroY as recorded (°/s)', data: recordedRight.slice(0, window), color: '#ffa940', visible: true, dashed: true },
      ]} />
      <div className="studio-table-scroll" tabIndex={0} aria-label="Apparent step times">
        <table><tbody>
          <tr><th scope="row">Mean left → right step time</th><td>{apparent.leftToRight.toFixed(3)} s</td></tr>
          <tr><th scope="row">Mean right → left step time</th><td>{apparent.rightToLeft.toFixed(3)} s</td></tr>
        </tbody></table>
      </div>
      <div className="studio-control-grid">
        <label>Step-time symmetry index (%)
          <input type="number" step="any" value={siAnswer} disabled={checked} onChange={(event) => setSiAnswer(event.target.value)} />
        </label>
        <label>Clock offset of the right sensor (s)
          <input type="number" step="any" value={offsetAnswer} disabled={checked} onChange={(event) => setOffsetAnswer(event.target.value)} />
        </label>
      </div>
      <p>Hint: if the true steps are equal, a late right clock lengthens left → right by the offset and shortens right → left by the same amount.</p>
      {!checked && <button type="button" className="btn-primary" disabled={!siAnswer.trim() || !offsetAnswer.trim()} onClick={() => {
        setChecked(true);
        const siOk = Math.abs(Number(siAnswer) - apparentSi) <= 2;
        const offsetOk = Math.abs(Number(offsetAnswer) - offset) <= .015;
        onComplete?.((siOk ? 50 : 0) + (offsetOk ? 50 : 0));
      }}>Check</button>}
      {checked && <p role="status">
        Apparent symmetry index {apparentSi.toFixed(1)}%. The right clock was {offset.toFixed(2)} s behind:
        ({apparent.leftToRight.toFixed(3)} − {apparent.rightToLeft.toFixed(3)}) / 2 = {((apparent.leftToRight - apparent.rightToLeft) / 2).toFixed(3)} s.
        Real systems avoid this with a shared start trigger, a wireless time-synchronisation protocol, or a common event such as a stamp or jump recorded by both sensors.
      </p>}
      <label>Shift the right sensor earlier to correct it · {shift.toFixed(2)} s
        <input type="range" min={0} max={.4} step={.01} value={shift} onChange={(event) => setShift(Number(event.target.value))} />
      </label>
      <p>After the shift: left → right {aligned.leftToRight.toFixed(3)} s, right → left {aligned.rightToLeft.toFixed(3)} s
        {Math.abs(aligned.leftToRight - aligned.rightToLeft) < .015 ? ' · steps are symmetric again.' : '.'}</p>
      <p>
        Clock drift adds to this: a clock running 100 parts per million fast gains 6 ms per minute, so long recordings
        need periodic re-synchronisation.
      </p>
    </section>
  );
}
