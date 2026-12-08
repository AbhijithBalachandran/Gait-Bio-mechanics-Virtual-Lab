import { useMemo, useState } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SignalPlot from '../../components/SignalPlot';
import SummaryCard from '../../components/SummaryCard';
import PredictionsStep from '../../steps/PredictionsStep';
import { detectorRecording, summarizeStrideTime } from '../../engine/eventDetection';

const PREDICTIONS = [
  { id: 'stride-boundaries', question: 'Which two events bound one stride?',
    options: ['Contact then toe-off', 'Successive contacts of the same foot', 'Successive contacts of opposite feet'],
    correctIndex: 1, explanation: 'One stride is one full cycle of the same limb.', hint: 'A cycle returns to the same foot and event.' },
  { id: 'stride-cv', question: 'What does stride-time CV express?',
    options: ['Number of gait events', 'Standard deviation relative to mean duration', 'Sensor range'],
    correctIndex: 1, explanation: 'CV expresses the standard deviation relative to the mean, multiplied by 100.', hint: 'Compare variation with the typical stride time.' },
];

function SegmentLab({ onComplete }: { onComplete: (score: number) => void }) {
  const [variation, setVariation] = useState(9);
  const [estimate, setEstimate] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const sampleRate = 100;
  const model = useMemo(() => detectorRecording(), []);
  const result = useMemo(() => {
    const stride = model.data.signals.gyroY.slice(0, Math.round(sampleRate * model.data.params.cycleTime));
    const trace: number[] = [];
    const starts = [0];
    const lengths = [-1.2, -.6, 0, .55, 1.25].map((deviation) => Math.round(sampleRate * (1 + deviation * variation / 100)));
    for (const length of lengths) {
      for (let i = 0; i < length; i++) trace.push(stride[Math.floor(i * stride.length / length)]);
      starts.push(trace.length);
    }
    const segmented = starts.slice(1).map((end, i) => trace.slice(starts[i], end));
    const normalized = segmented.map((samples) => Array.from({ length: 101 }, (_, i) =>
      samples[Math.round(i * (samples.length - 1) / 100)]));
    return { trace, starts, normalized, ...summarizeStrideTime(starts, sampleRate) };
  }, [model, variation]);
  const valid = estimate.trim() !== '' && Number.isFinite(Number(estimate)) && Number(estimate) >= 0;
  const offsets = new Set(result.starts);
  return (
    <div className="lab-stack">
      <h2>Calculate variability from segmented strides</h2>
      <p>Each dot marks a simulated same-foot contact. The code cuts the continuous signal at those boundaries, then rescales each segment to 0–100% for the overlay.</p>
      <label>Timing-variation setting {variation}%
        <input type="range" min={2} max={15} value={variation} disabled={submitted} onChange={(event) => setVariation(Number(event.target.value))} />
      </label>
      <SignalPlot channels={[
        { id: 'trace', label: 'Continuous GyroY (°/s)', data: result.trace, color: '#4f8cff', visible: true },
        { id: 'contacts', label: 'Same-foot contact', data: result.trace.map((value, i) => offsets.has(i) ? value : Number.NaN), color: '#ffa940', visible: true, markersOnly: true },
      ]} sampleRate={sampleRate} windowSeconds={result.trace.length / sampleRate} height={200} />
      <SignalPlot channels={result.normalized.map((trace, i) => ({ id: String(i), label: `Stride ${i + 1}`, color: ['#4f8cff', '#52e5a0', '#ffa940', '#b986ff', '#ff7a45'][i], data: trace, visible: true }))}
        sampleRate={100} windowSeconds={1.01} xAxisTitle="Fraction of gait cycle" height={200} />
      <p>Stride times (s): {result.seconds.map((value) => value.toFixed(2)).join(', ')}. Compute sample SD ÷ mean × 100.</p>
      <label>Stride-time CV (%)
        <input type="number" min={0} step={.01} value={estimate} disabled={submitted} onChange={(event) => setEstimate(event.target.value)} />
      </label>
      {!submitted && <button type="button" className="btn-primary" disabled={!valid} onClick={() => {
        setSubmitted(true);
        const error = Math.abs(Number(estimate) - (result.cv ?? 0));
        onComplete(error <= .5 ? 100 : Math.max(0, 100 - 40 * error));
      }}>Check CV</button>}
      {submitted && <p>Calculated CV: {result.cv?.toFixed(2)}% using sample standard deviation.</p>}
    </div>
  );
}

export default function E3StrideSegmentation() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Theory', xpReward: 50, component: <div className="prose">
      <h2>Stride timing and variability</h2>
      <p>Segment at successive contacts of the same foot. Compare signal shapes on a normalized cycle and compute timing variability from the original durations. Interpretation depends on the trial, speed, population, and number of strides.</p>
    </div> },
    { id: 'predictions', name: 'Predictions', xpReward: 50, render: (score) => <PredictionsStep questions={PREDICTIONS} onComplete={score} /> },
    { id: 'interactive', name: 'Overlay Lab', xpReward: 100, minScore: 60, render: (score) => <SegmentLab onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Stride Segmentation" keyFormula="CV% = sample SD ÷ mean duration × 100"
      keyConcept="Calculate time variability before normalizing each stride for shape comparisons." moduleId="m6" /> },
  ];
  return <ExperimentShell moduleId="m6" expId="stride-segmentation" steps={steps} />;
}
