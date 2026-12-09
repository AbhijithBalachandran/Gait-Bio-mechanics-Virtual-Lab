import { useMemo, useState } from 'react';
import SignalPlot from '../SignalPlot';
import { generateGaitData } from '../../engine/syntheticGait';

const RATES = [25, 50, 100, 200, 500];
const REFERENCE_RATE = 1000;
const SUBJECT = { height_cm: 170, weight_kg: 70, sex: 'other' as const, age: 30, distance_m: 6, noise: 0, strideCv: 0, seed: 5 };
const QUESTION_RATE = 50;

export default function SamplingLab({ onComplete }: { onComplete?: (score: number) => void }) {
  const reference = useMemo(() => generateGaitData({ ...SUBJECT, sampleRate: REFERENCE_RATE }), []);
  const [rate, setRate] = useState(100);
  // The sensor's sample instants are independent of when the foot lands: phase is the fraction of a sample interval between them.
  const [phase, setPhase] = useState(.4);
  // Show 0.15 s either side of the second left contact.
  const contact = reference.events.leftIC[1] / REFERENCE_RATE;
  const start = Math.round((contact - .15) * REFERENCE_RATE);
  const end = Math.round((contact + .15) * REFERENCE_RATE);
  const sampledPoints = useMemo(() => {
    const step = REFERENCE_RATE / rate;
    const offset = Math.round(phase * step);
    return reference.signals.accZ.slice(start, end).map((value, i) => ((start + i) - offset) % step === 0 ? value : Number.NaN);
  }, [rate, phase, start, end, reference]);
  const truePeak = Math.max(...reference.signals.accZ.slice(start, end));
  const capturedPeak = Math.max(...sampledPoints.filter(Number.isFinite));
  const [delayAnswer, setDelayAnswer] = useState('');
  const [rateAnswer, setRateAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  // Worst case over sample timing: the peak each rate is guaranteed to capture.
  const guaranteedFraction = (r: number) => {
    const step = REFERENCE_RATE / r;
    let worst = Infinity;
    for (let offset = 0; offset < step; offset++) {
      const values = reference.signals.accZ.slice(start, end).filter((_, i) => ((start + i) - offset) % step === 0);
      worst = Math.min(worst, Math.max(...values));
    }
    return worst / truePeak;
  };
  const firstRate90 = RATES.find((r) => guaranteedFraction(r) >= .9) ?? RATES[RATES.length - 1];

  return (
    <section className="studio-panel lab-stack">
      <h2>Sampling rate and timing resolution</h2>
      <p>
        A sensor only sees the signal at its sample instants. A detector cannot mark an event between samples, so the timing
        resolution is one sample interval, 1/fs. Short impact transients can fall between samples and be missed or shrunk, and
        anything faster than half the sample rate (the Nyquist frequency) is aliased unless it is filtered before sampling.
      </p>
      <label>Sample rate
        <select value={rate} onChange={(event) => setRate(Number(event.target.value))}>
          {RATES.map((r) => <option key={r} value={r}>{r} Hz (sample every {(1000 / r).toFixed(r >= 200 ? 1 : 0)} ms)</option>)}
        </select>
      </label>
      <label>Sample timing relative to the contact · {Math.round(phase * 100)}% of a sample interval
        <input type="range" min={0} max={.95} step={.05} value={phase} onChange={(event) => setPhase(Number(event.target.value))} />
      </label>
      <SignalPlot sampleRate={REFERENCE_RATE} windowSeconds={(end - start) / REFERENCE_RATE} height={220}
        plotLabel="Foot vertical acceleration around one contact" xAxisTitle="Time around the contact (s)" channels={[
          { id: 'reference', label: 'Continuous signal (1000 Hz reference, m/s²)', data: reference.signals.accZ.slice(start, end), color: '#8892b0', visible: true, dashed: true },
          { id: 'samples', label: `Samples at ${rate} Hz (m/s²)`, data: sampledPoints, color: '#4f8cff', visible: true, markersOnly: true },
        ]} />
      <p>
        Peak seen at {rate} Hz: {capturedPeak.toFixed(1)} m/s² of a true {truePeak.toFixed(1)} m/s²
        ({Math.round(100 * capturedPeak / truePeak)}%). Timing resolution: {(1000 / rate).toFixed(1)} ms.
      </p>
      <div className="studio-control-grid">
        <label>Largest possible event-timing error at {QUESTION_RATE} Hz (ms)
          <input type="number" step="any" value={delayAnswer} disabled={checked} onChange={(event) => setDelayAnswer(event.target.value)} />
        </label>
        <label>Lowest listed rate that captures at least 90% of the impact peak whatever the sample timing (Hz)
          <select value={rateAnswer} disabled={checked} onChange={(event) => setRateAnswer(event.target.value)}>
            <option value="">Choose</option>
            {RATES.map((r) => <option key={r} value={r}>{r} Hz</option>)}
          </select>
        </label>
      </div>
      {!checked && <button type="button" className="btn-primary" disabled={!delayAnswer.trim() || !rateAnswer} onClick={() => {
        setChecked(true);
        const delayOk = Math.abs(Number(delayAnswer) - 1000 / QUESTION_RATE) <= 1;
        const rateOk = Number(rateAnswer) === firstRate90;
        onComplete?.((delayOk ? 50 : 0) + (rateOk ? 50 : 0));
      }}>Check</button>}
      {checked && <p role="status">
        At {QUESTION_RATE} Hz an event can fall just after a sample, so it is marked up to {1000 / QUESTION_RATE} ms late.
        {' '}{firstRate90} Hz is the lowest listed rate that keeps at least 90% of this impact peak for every sample timing; try the timing slider at lower rates to see the peak shrink. Gait IMUs commonly sample at 100–200 Hz;
        impact studies use higher rates.
      </p>}
    </section>
  );
}
