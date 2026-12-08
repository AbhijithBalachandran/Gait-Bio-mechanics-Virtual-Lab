// src/modules/m5-fsr/E1_fsr_principles.tsx
import React, { useState } from 'react';
import ExperimentShell, { StepConfig } from '../../components/ExperimentShell';
import PredictionsStep, { PredictionQuestion } from '../../steps/PredictionsStep';
import SummaryCard from '../../components/SummaryCard';
import { Scatter } from 'react-chartjs-2';
import { Chart as ChartJS, LinearScale, PointElement, LineElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

/* ═══════════════════════════════════════════════════════
   Step 1: Theory
   ═══════════════════════════════════════════════════════ */
function TheoryStep(): React.JSX.Element {
  return (
    <div className="prose">
      <h2>How FSR Sensors Work</h2>
      <p>
        A <strong>Force Sensitive Resistor (FSR)</strong> is a material whose resistance changes when a force, pressure, or mechanical stress is applied. They are very thin and act as a pressure-dependent resistor.
      </p>
      <div style={{ padding: '16px', background: 'var(--bg2)', borderRadius: '8px', marginBottom: '16px' }}>
        <strong>Circuit Principle:</strong>
        <p>
          In this circuit the output is measured across the fixed resistor. Real force ranges and resistance depend on sensor construction and actuator geometry.
          <br/>
          <em>V_out = Vcc × R2 / (FSR + R2)</em>
        </p>
      </div>
      <p>
        <strong>Statistics:</strong> Use a measured calibration curve over the chosen force range. The 0–100 N slider is a simulation.
      </p>
      <p>
        <strong>Clinical Note:</strong> Plantar pressure measurement is critical in diabetic foot care to prevent foot ulcers by identifying high-pressure areas.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Step 2: Predictions
   ═══════════════════════════════════════════════════════ */
const PREDICTIONS: PredictionQuestion[] = [
  {
    id: 'e1-p1',
    question: 'As pressure increases, FSR resistance:',
    options: ['increases', 'decreases', 'stays same', 'oscillates'],
    correctIndex: 1,
    explanation: 'FSR resistance decreases as more force is applied, allowing more current to flow.',
    hint: 'Think about the name "Force Sensitive Resistor" and the typical trend for sensing materials.',
  },
  {
    id: 'e1-p2',
    question: 'FSR output is:',
    options: ['linear', 'non-linear', 'binary', 'digital'],
    correctIndex: 1,
    explanation: 'The force vs. resistance curve is highly non-linear, usually roughly inverse or logarithmic.',
    hint: 'Resistance drops dramatically at first, then levels off.',
  },
  {
    id: 'e1-p3',
    question: 'Which measurement is expressed in newtons?',
    options: ['Pressure', 'Voltage', 'Resistance', 'Force'],
    correctIndex: 3,
    explanation: 'Force is measured in newtons. Pressure is force divided by area and can be expressed in pascals.',
    hint: 'A pressure value needs an area denominator.',
  },
];

/* ═══════════════════════════════════════════════════════
   Step 3: Interactive FSR
   ═══════════════════════════════════════════════════════ */
function resistanceAt(force: number): number {
  return Math.max(200, 500000 / (1 + 3 * force));
}
function voltageAt(force: number): number {
  return 5 * 3300 / (3300 + resistanceAt(force));
}

function InteractiveFSR({ onComplete }: { onComplete: (score: number) => void }): React.JSX.Element {
  const [force, setForce] = useState(0);
  const [calibration, setCalibration] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const points = [...calibration].sort((a, b) => a - b);
  const referenceForce = 53;
  const mysteryVoltage = voltageAt(referenceForce);
  const upper = points.findIndex((point) => voltageAt(point) >= mysteryVoltage);
  const lower = points[upper - 1];
  const high = points[upper];
  const estimate = upper > 0 ? lower + (high - lower) * (mysteryVoltage - voltageAt(lower)) / (voltageAt(high) - voltageAt(lower)) : null;
  const coveredRange = points.length >= 3 && points[0] <= 10 && points[points.length - 1] >= 90;
  return (
    <div className="lab-stack">
      <h2>Calibrate a simulated force sensor</h2>
      <p>Record at least three distinct known loads spanning the range. The calibration estimates an unknown force by interpolating between recorded voltages.</p>
      <label>Known force {force} N
        <input type="range" min={0} max={100} value={force} disabled={submitted} onChange={(event) => setForce(Number(event.target.value))} />
      </label>
      <p>Resistance {(resistanceAt(force) / 1000).toFixed(2)} kΩ · Voltage {voltageAt(force).toFixed(3)} V</p>
      <div className="lab-actions">
        <button className="btn-secondary" type="button" disabled={submitted || points.includes(force)} onClick={() => setCalibration([...calibration, force])}>Record calibration point</button>
        <button className="btn-secondary" type="button" disabled={submitted || !points.length} onClick={() => setCalibration([])}>Clear points</button>
      </div>
      <p>Recorded points: {points.map((point) => `${point} N → ${voltageAt(point).toFixed(3)} V`).join(', ') || 'none'}</p>
      <div style={{ height: 220 }}>
        <Scatter data={{ datasets: [{ label: 'Calibration points', data: points.map((point) => ({ x: point, y: voltageAt(point) })), backgroundColor: '#52e5a0' }] }}
          options={{ maintainAspectRatio: false, scales: { x: { min: 0, max: 100, title: { display: true, text: 'Known force (N)' } }, y: { min: 0, max: 5, title: { display: true, text: 'Voltage (V)' } } } }} />
      </div>
      <p>Unknown load voltage {mysteryVoltage.toFixed(3)} V · Estimated force {estimate === null ? 'needs bracketing points' : `${estimate.toFixed(1)} N`}</p>
      {!submitted && <button className="btn-primary" type="button" disabled={!coveredRange || estimate === null} onClick={() => {
        if (estimate === null) return;
        setSubmitted(true);
        onComplete(Math.max(0, 100 - 4 * Math.abs(estimate - referenceForce)));
      }}>Check calibration</button>}
      {submitted && <p>Known check load {referenceForce} N. Error {Math.abs((estimate ?? 0) - referenceForce).toFixed(1)} N.</p>}
    </div>
  );
}

export default function E1FsrPrinciples(): React.JSX.Element {

  const steps: StepConfig[] = [
    {
      id: 'theory',
      name: 'Theory',
      xpReward: 50,
      component: <TheoryStep />,
    },
    {
      id: 'predictions',
      name: 'Predictions',
      xpReward: 50,
      render: (reportScore) => <PredictionsStep questions={PREDICTIONS} onComplete={reportScore} />,
    },
    {
      id: 'interactive',
      name: 'Interactive FSR',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <InteractiveFSR onComplete={reportScore} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="FSR Principles"
          keyFormula="V_out = Vcc × R2 / (FSR + R2)"
          keyConcept="An FSR is a non-linear sensor whose resistance decreases as applied force increases, making it ideal for detecting foot pressure."
          moduleId="m5"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m5" expId="fsr-principles" steps={steps} />;
}
