import { useState } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';
import PredictionsStep from '../../steps/PredictionsStep';
import { getGaitParameters } from '../../engine/syntheticGait';

const SUBJECT = { height_cm: 170, weight_kg: 70, gender: 'other' as const, age: 25, distance_m: 5 };
const ENVIRONMENTS = [
  { name: 'Earth', gravity: 9.81, unloaded: 0 },
  { name: 'Mars', gravity: 3.71, unloaded: 0 },
  { name: 'Moon', gravity: 1.62, unloaded: 0 },
  { name: 'Earth treadmill, 50% unloading', gravity: 9.81, unloaded: .5 },
];

const PREDICTIONS = [
  { id: 'gravity-mass', question: 'What changes for the same person on the Moon?',
    options: ['Mass', 'Gravitational force', 'Leg length'], correctIndex: 1,
    explanation: 'Weight is mass multiplied by local gravitational acceleration.', hint: 'Distinguish kilograms from newtons.' },
  { id: 'gravity-support', question: 'What does an unloading treadmill change?',
    options: ['Local gravitational acceleration', 'Mass', 'The external support force'], correctIndex: 2,
    explanation: 'The treadmill system provides upward support under Earth gravity.', hint: 'The person stays on Earth.' },
];

function GravityLab({ onComplete }: { onComplete: (score: number) => void }) {
  const [index, setIndex] = useState(0);
  const [force, setForce] = useState('');
  const [gravity, setGravity] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const scenario = ENVIRONMENTS[index];
  const params = getGaitParameters({ ...SUBJECT, gravity: scenario.gravity });
  const weight = SUBJECT.weight_kg * scenario.gravity;
  const netLoad = weight * (1 - scenario.unloaded);
  const legLength = .85;
  const froude = params.speed ** 2 / (scenario.gravity * legLength);
  return (
    <div className="lab-stack">
      <h2>Compare gravity and external unloading</h2>
      <label>Environment
        <select value={index} disabled={submitted} onChange={(event) => {
          setIndex(Number(event.target.value));
          setForce('');
          setGravity('');
        }}>
          {ENVIRONMENTS.map(({ name }, i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </label>
      <p>Mass {SUBJECT.weight_kg} kg · local gravity {scenario.gravity.toFixed(2)} m/s² · external support {(scenario.unloaded * 100).toFixed(0)}% of local weight.</p>
      {scenario.unloaded ? <p>The support model supplies an upward force. Walking outcomes under support would need a separate model or measurements.</p> :
        <p>Illustrative model · Step length {params.stepLength.toFixed(2)} m · Cadence {params.cadence.toFixed(1)} steps/min · Froude number {froude.toFixed(2)} at the model speed.</p>}
      <label>Calculate static load borne after support (N)
        <input type="number" min={0} step="any" value={force} disabled={submitted} onChange={(event) => setForce(event.target.value)} />
      </label>
      <label>Enter the local gravitational acceleration (m/s²)
        <input type="number" min={0} step="any" value={gravity} disabled={submitted} onChange={(event) => setGravity(event.target.value)} />
      </label>
      {!submitted && <button type="button" className="btn-primary" disabled={!force.trim() || !gravity.trim()} onClick={() => {
        setSubmitted(true);
        onComplete((Math.abs(Number(force) - netLoad) <= 2 ? 50 : 0) + (Math.abs(Number(gravity) - scenario.gravity) <= .03 ? 50 : 0));
      }}>Check calculations</button>}
      {submitted && <p>Reference: {netLoad.toFixed(1)} N static load and {scenario.gravity.toFixed(2)} m/s² local gravity. These are static load values.</p>}
    </div>
  );
}

export default function E1GravityPhysics() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Theory', xpReward: 50, component: <div className="prose">
      <h2>Gravity and walking</h2>
      <p>The Froude number is speed squared divided by gravity times leg length. It helps compare movement conditions. Actual transitions and walking strategies vary with the task, person, and environment.</p>
    </div> },
    { id: 'predictions', name: 'Predictions', xpReward: 50, render: (score) => <PredictionsStep questions={PREDICTIONS} onComplete={score} /> },
    { id: 'interactive', name: 'Planetary Simulator', xpReward: 100, minScore: 60, render: (score) => <GravityLab onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Gravity Physics" keyFormula="Static load borne = mass × local gravity − external support"
      keyConcept="Planetary gravity changes weight. A support treadmill supplies an upward force while local gravity stays the same."
      moduleId="m8" badgeId="antigravity-pioneer" /> },
  ];
  return <ExperimentShell moduleId="m8" expId="gravity-physics" steps={steps} />;
}
