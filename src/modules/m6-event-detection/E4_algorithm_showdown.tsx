import { useMemo, useState } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';
import SignalPlot from '../../components/SignalPlot';
import { comparisonDetections, detectorRecording, matchEvents } from '../../engine/eventDetection';
import type { Pathology } from '../../engine/syntheticGait';

const SCENARIOS: { name: string; speed: number; noise: number; pathology: Pathology }[] = [
  { name: 'Comfortable walking', speed: 1.2, noise: .1, pathology: 'normal' },
  { name: 'Fast walking', speed: 1.9, noise: .35, pathology: 'normal' },
  { name: 'Short shuffling steps (Parkinsonian pattern)', speed: .6, noise: .3, pathology: 'parkinsonian' },
];

function ShowdownLab({ onComplete }: { onComplete: (score: number) => void }) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const scenarios = useMemo(() => SCENARIOS.map((scene, index) => {
    const recording = detectorRecording(scene.speed, scene.noise, 151 + index, 9, scene.pathology);
    const scores = comparisonDetections(recording.data).map((algorithm) => ({
      ...algorithm, ...matchEvents(recording.initialContacts, algorithm.events, 6),
    }));
    return { ...scene, recording, scores, best: Math.max(...scores.map((score) => score.f1)) };
  }), []);
  const complete = scenarios.every((_, i) => answers[i]);
  return (
    <div className="lab-stack">
      <h2>Compare detectors on the same recordings</h2>
      <p>Inspect each foot IMU recording, then choose the detector you expect to work best. The acceleration rules look for impacts above 50 m/s²; the gyroscope rule looks for the zero crossing after each mid-swing rotation peak. Every detector is scored against the same initial-contact timestamps with a ±60 ms window. Equal best scores are accepted.</p>
      {scenarios.map((scene, index) => (
        <div className="lab-stack" key={scene.name}>
          <SignalPlot sampleRate={scene.recording.data.sampleRate} windowSeconds={3} height={160} plotLabel={`${scene.name} foot signals`} channels={[
            { id: 'acc', label: 'Foot AccZ (m/s²)', data: scene.recording.data.signals.accZ, color: '#4f8cff', visible: true },
            { id: 'gyro', label: 'Foot GyroY (°/s ÷ 10)', data: scene.recording.data.signals.gyroY.map((value) => value / 10), color: '#ffa940', visible: true },
          ]} />
          <label>{scene.name}
            <select value={answers[index] ?? ''} disabled={submitted} onChange={(event) => setAnswers({ ...answers, [index]: event.target.value })}>
              <option value="">Choose a detector</option>
              {scene.scores.map((score) => <option key={score.id} value={score.id}>{score.label}</option>)}
            </select>
          </label>
          {submitted && <ul>{scene.scores.map((score) => (
            <li key={score.id}>{score.label}: F1 {(100 * score.f1).toFixed(1)}%, {score.fp} extra, {score.fn} missed
              {score.offsets.length > 0 && ` · mean absolute timing error ${(10 * score.offsets.reduce((sum, offset) => sum + Math.abs(offset), 0) / score.offsets.length).toFixed(1)} ms`}
            </li>
          ))}</ul>}
        </div>
      ))}
      {!submitted && <button type="button" className="btn-primary" disabled={!complete} onClick={() => {
        setSubmitted(true);
        const correct = scenarios.filter((scene, index) => scene.scores.some((score) => score.id === answers[index] && score.f1 === scene.best)).length;
        onComplete(100 * correct / scenarios.length);
      }}>Run comparison</button>}
    </div>
  );
}

export default function E4AlgorithmShowdown() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Algorithm Overviews', xpReward: 50, component: <div className="prose">
      <h2>Compare event detection rules</h2>
      <p>Threshold crossings, peaks, and zero crossings identify different signal features. Impact-based rules need a clear heel strike; at fast speeds, large toe-off accelerations can fool a peak picker, and shuffling steps with flat-foot contact may give impacts too small to detect. Rotation-based rules depend on a clear swing.</p>
    </div> },
    { id: 'interactive', name: 'Scenario Judge', xpReward: 100, minScore: 60, render: (score) => <ShowdownLab onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Algorithm Showdown" keyFormula="Evaluate each method against the same independent events"
      keyConcept="Compare missed events, extra detections, and timing error for the task and recording you are studying."
      badgeId="algorithm-judge" moduleId="m6" /> },
  ];
  return <ExperimentShell moduleId="m6" expId="algorithm-showdown" steps={steps} />;
}
