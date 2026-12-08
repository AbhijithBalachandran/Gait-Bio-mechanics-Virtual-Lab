import { useMemo, useState } from 'react';
import { firstStrideSamples } from '../../engine/syntheticGait';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SignalPlot from '../../components/SignalPlot';
import SummaryCard from '../../components/SummaryCard';
import PredictionsStep from '../../steps/PredictionsStep';
import { detectorRecording } from '../../engine/eventDetection';

const PREDICTIONS = [
  { id: 'hybrid-contact', question: 'Which signal most directly reflects loading under these sensors?',
    options: ['Insole force-sensitive resistors', 'Foot angular velocity', 'Battery voltage'], correctIndex: 0,
    explanation: 'A calibrated insole can provide evidence about load at the contact points.', hint: 'Choose the sensor affected by load.' },
  { id: 'hybrid-rotation', question: 'Which signal measures rotation rate during swing?',
    options: ['Insole pressure', 'Gyroscope', 'Cadence'], correctIndex: 1,
    explanation: 'Gyroscopes measure angular velocity about their sensor axes.', hint: 'The quantity has units of degrees per second.' },
];

const CHANNEL_NAMES = ['Summed insole response', 'Foot angular velocity', 'Vertical acceleration'];
const ITEMS = [
  { label: 'Loading through stance and unloading at toe-off', channel: 0 },
  { label: 'Rotation rate through swing', channel: 1 },
  { label: 'Short impact transient near initial contact', channel: 2 },
];

function CombinedSignalsLab({ onComplete }: { onComplete: (score: number) => void }) {
  const recording = useMemo(() => detectorRecording(), []);
  const { data, pressure } = recording;
  const count = firstStrideSamples(data);
  const traces = [pressure, data.signals.gyroY, data.signals.accZ];
  const [choices, setChoices] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="lab-stack">
      <h2>Assign features to synchronized signals</h2>
      {traces.map((trace, i) => (
        <SignalPlot key={CHANNEL_NAMES[i]} channels={[{
          id: String(i), label: CHANNEL_NAMES[i], data: trace.slice(0, count),
          color: ['#ffa940', '#52e5a0', '#4f8cff'][i], visible: true,
        }]} sampleRate={data.sampleRate} windowSeconds={data.params.cycleTime} height={150} />
      ))}
      {ITEMS.map((item, i) => (
        <label key={item.label}>{item.label}
          <select value={choices[i] ?? ''} disabled={submitted} onChange={(event) => {
            const selected = event.target.value;
            setChoices({ ...choices, [i]: selected === '' ? -1 : Number(selected) });
          }}>
            <option value="">Choose a channel</option>
            {CHANNEL_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
          </select>
          {submitted && <span>Reference channel: {CHANNEL_NAMES[item.channel]}</span>}
        </label>
      ))}
      {!submitted && <button type="button" className="btn-primary"
        disabled={ITEMS.some((_, i) => choices[i] === undefined || choices[i] < 0)} onClick={() => {
          setSubmitted(true);
          onComplete(100 * ITEMS.filter((item, i) => choices[i] === item.channel).length / ITEMS.length);
        }}>Check signal assignments</button>}
    </div>
  );
}

export default function E4CombinedSensors() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Theory', xpReward: 50, component: <div className="prose">
      <h2>Complementary signals</h2>
      <p>Insole load signals describe contact at instrumented areas. Inertial signals describe motion of their mounting segment. Combining them requires synchronization and validated reference events.</p>
    </div> },
    { id: 'predictions', name: 'Predictions', xpReward: 50, render: (score) => <PredictionsStep questions={PREDICTIONS} onComplete={score} /> },
    { id: 'interactive', name: 'Signal Identification', xpReward: 100, minScore: 60, render: (score) => <CombinedSignalsLab onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Combined Sensors" keyFormula="Compare channels on the same time axis"
      keyConcept="Load, rotation, and impact provide complementary evidence. Real event accuracy depends on the setup and the reference."
      moduleId="m5" badgeId="dual-sensor-master" /> },
  ];
  return <ExperimentShell moduleId="m5" expId="combined-sensors" steps={steps} />;
}
