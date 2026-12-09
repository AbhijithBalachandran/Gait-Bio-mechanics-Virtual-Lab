import { useMemo, useState } from 'react';
import { Scatter } from 'react-chartjs-2';
import { Chart as ChartJS, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { generateGaitData } from '../../engine/syntheticGait';
import { hysteresisCrossings } from '../../engine/eventDetection';
import {
  betweenSubjectSd, blandAltman, intraclassCorrelation, minimalDetectableChange, standardErrorOfMeasurement,
} from '../../engine/analysis';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

const PARTICIPANTS = 10;
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Mean stride time (ms) from successive contacts. */
const meanStride = (events: number[], sampleRate: number) =>
  mean(events.slice(1).map((event, i) => (event - events[i]) * 1000 / sampleRate));

function measure(height: number, speed: number, seed: number) {
  const data = generateGaitData({ height_cm: height, weight_kg: 70, sex: 'other', age: 40, distance_m: 15, speed_ms: speed, noise: .6, seed });
  const minGap = Math.round(.35 * data.sampleRate);
  // An impact-threshold detector set at 60% of the largest acceleration in the recording; it can miss a soft contact.
  const peak = Math.max(...data.signals.accZ);
  const detected = hysteresisCrossings(data.signals.accZ, .6 * peak, .3 * peak, minGap).rising.filter((sample) => sample > 0);
  return {
    reference: meanStride(data.events.leftIC, data.sampleRate),
    detector: meanStride(detected, data.sampleRate),
  };
}

export default function AgreementLab({ onComplete }: { onComplete?: (score: number) => void }) {
  const [seed] = useState(() => Math.floor(Math.random() * 1000));
  const study = useMemo(() => Array.from({ length: PARTICIPANTS }, (_, i) => {
    const height = 155 + ((seed + i * 37) % 40);
    const speed = .85 + ((seed + i * 53) % 70) / 100;
    return {
      id: `P${String(i + 1).padStart(2, '0')}`,
      first: measure(height, speed, seed * 10 + i),
      second: measure(height, speed + .04 * (((seed + i) % 3) - 1), seed * 10 + i + 500),
    };
  }), [seed]);
  const agreement = blandAltman(study.map((p) => p.first.reference), study.map((p) => p.first.detector));
  const sessions = study.map((p) => [p.first.detector, p.second.detector]);
  const { icc21 } = intraclassCorrelation(sessions);
  const sem = standardErrorOfMeasurement(betweenSubjectSd(sessions), icc21);
  const mdc = minimalDetectableChange(sem);
  const change = Math.round(mdc * (seed % 2 ? 0.6 : 1.6));
  const [bias, setBias] = useState('');
  const [upper, setUpper] = useState('');
  const [beyond, setBeyond] = useState('');
  const [checked, setChecked] = useState(false);

  return (
    <section className="studio-panel lab-stack">
      <h2>Is the detector good enough? Agreement and reliability</h2>
      <p>
        Ten simulated participants walk twice. A simple impact-threshold detector on a foot IMU estimates mean stride time,
        and the reference contact times give the true value. Agreement asks how close the detector is to the reference
        (Bland–Altman bias and 95% limits of agreement). Reliability asks how repeatable it is between sessions (ICC), and the
        SEM and minimal detectable change (MDC) say how big a change must be before it is more than measurement error.
      </p>
      <div className="studio-table-scroll" tabIndex={0} aria-label="Session 1 stride times">
        <table>
          <thead><tr><th scope="col">Participant</th><th scope="col">Reference (ms)</th><th scope="col">Detector (ms)</th><th scope="col">Difference (ms)</th></tr></thead>
          <tbody>{study.map((p) => (
            <tr key={p.id}><th scope="row">{p.id}</th><td>{p.first.reference.toFixed(1)}</td><td>{p.first.detector.toFixed(1)}</td>
              <td>{(p.first.detector - p.first.reference).toFixed(1)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="studio-control-grid">
        <label>Bias: mean difference (ms)
          <input type="number" step="any" value={bias} disabled={checked} onChange={(event) => setBias(event.target.value)} />
        </label>
        <label>Upper limit of agreement: bias + 1.96 × SD (ms)
          <input type="number" step="any" value={upper} disabled={checked} onChange={(event) => setUpper(event.target.value)} />
        </label>
      </div>
      <p>
        Between sessions the detector's stride times give ICC(2,1) = {icc21.toFixed(3)}, SEM = {sem.toFixed(1)} ms and
        MDC₉₅ = 1.96 × √2 × SEM = {mdc.toFixed(1)} ms.
      </p>
      <label>A participant's stride time changes by {change} ms after training. Is that more than measurement error?
        <select value={beyond} disabled={checked} onChange={(event) => setBeyond(event.target.value)}>
          <option value="">Choose</option><option value="yes">Yes, it exceeds the MDC</option><option value="no">No, it is within the MDC</option>
        </select>
      </label>
      {!checked && <button type="button" className="btn-primary" disabled={!bias.trim() || !upper.trim() || !beyond} onClick={() => {
        setChecked(true);
        const ok = [
          Math.abs(Number(bias) - agreement.bias) <= Math.max(1, .05 * Math.abs(agreement.bias)),
          Math.abs(Number(upper) - agreement.upper) <= Math.max(2, .05 * Math.abs(agreement.upper)),
          (beyond === 'yes') === change > mdc,
        ];
        onComplete?.(Math.round(100 * ok.filter(Boolean).length / ok.length));
      }}>Check</button>}
      {checked && <p role="status">
        Bias {agreement.bias.toFixed(1)} ms; 95% limits of agreement {agreement.lower.toFixed(1)} to {agreement.upper.toFixed(1)} ms.
        {' '}A {change} ms change is {change > mdc ? 'larger' : 'smaller'} than the MDC of {mdc.toFixed(1)} ms.
        {' '}Wide limits usually come from a few missed or extra detections, which double or halve a stride; look for outliers in the plot.
      </p>}
      <div style={{ height: 260 }}>
        <Scatter
          aria-label="Bland–Altman plot of detector minus reference stride time"
          data={{ datasets: [
            { label: 'Participants', data: agreement.averages.map((x, i) => ({ x, y: agreement.differences[i] })), backgroundColor: '#4f8cff' },
            ...(checked ? [
              { label: 'Bias', data: [{ x: Math.min(...agreement.averages), y: agreement.bias }, { x: Math.max(...agreement.averages), y: agreement.bias }], borderColor: '#52e5a0', showLine: true, pointRadius: 0 },
              { label: '95% limits', data: [{ x: Math.min(...agreement.averages), y: agreement.upper }, { x: Math.max(...agreement.averages), y: agreement.upper }], borderColor: '#ffa940', borderDash: [6, 4], showLine: true, pointRadius: 0 },
              { label: '95% limits (lower)', data: [{ x: Math.min(...agreement.averages), y: agreement.lower }, { x: Math.max(...agreement.averages), y: agreement.lower }], borderColor: '#ffa940', borderDash: [6, 4], showLine: true, pointRadius: 0 },
            ] : []),
          ] }}
          options={{ maintainAspectRatio: false, animation: false, scales: {
            x: { title: { display: true, text: 'Mean of the two methods (ms)' } },
            y: { title: { display: true, text: 'Detector − reference (ms)' } },
          } }} />
      </div>
    </section>
  );
}
