// src/modules/m5-fsr/E2_heel_toe_pressure.tsx
import React, { useState } from 'react';
import ExperimentShell, { StepConfig } from '../../components/ExperimentShell';
import PredictionsStep, { PredictionQuestion } from '../../steps/PredictionsStep';
import SummaryCard from '../../components/SummaryCard';
import SignalPlot from '../../components/SignalPlot';

/* ═══════════════════════════════════════════════════════
   Step 1: Theory
   ═══════════════════════════════════════════════════════ */
function TheoryStep(): React.JSX.Element {
  return (
    <div className="prose">
      <h2>Heel to Toe Pressure Sequence</h2>
      <p>
        In this example of rearfoot-first walking, load progresses toward the forefoot:
        <strong> Heel contact → lateral midfoot → metatarsal heads → hallux (big toe) push-off.</strong>
      </p>
      <p>
        This heel-to-lateral-midfoot-to-medial-forefoot path is called the <strong>Center of Pressure (CoP) trajectory</strong>.
      </p>
      <p>
        <strong>Measurement note:</strong> Plantar pressure depends on force and contact area, which vary across the foot and between people.
      </p>
      <p>
        <strong>Clinical Note:</strong> Abnormal CoP trajectory can indicate conditions like flatfoot (pes planus), high arch (pes cavus), or neurological dysfunction.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Step 2: Predictions
   ═══════════════════════════════════════════════════════ */
const PREDICTIONS: PredictionQuestion[] = [
  {
    id: 'e2-p1',
    question: 'Pressure first appears at?',
    options: ['Toe', 'Heel', 'Midfoot', 'Lateral'],
    correctIndex: 1,
    explanation: 'Initial contact in normal gait occurs at the heel.',
    hint: 'Think about "heel strike".',
  },
  {
    id: 'e2-p2',
    question: 'Which toe commonly contributes to push-off in this illustrated example?',
    options: ['Heel', 'Midfoot', 'Big Toe', 'Little Toe'],
    correctIndex: 2,
    explanation: 'The hallux (big toe) bears significant load during terminal stance for push-off.',
    hint: 'Which toe is largest and does the most work pushing you forward?',
  },
  {
    id: 'e2-p3',
    question: 'Heel and toe FSR reach peak simultaneously?',
    options: ['Yes', 'No', 'Sometimes', 'Only at slow speed'],
    correctIndex: 1,
    explanation: 'The peaks are sequential. Heel peaks early in stance, toe peaks late in stance.',
    hint: 'Think about how your foot rolls from back to front.',
  },
];

/* ═══════════════════════════════════════════════════════
   Step 3: Interactive Heatmap
   ═══════════════════════════════════════════════════════ */
const ZONES = [
  { label: 'Heel', x: 49, y: 84, peak: 12, width: 10, color: '#ffa940' },
  { label: 'Lateral midfoot', x: 30, y: 61, peak: 31, width: 13, color: '#52e5a0' },
  { label: 'Metatarsals', x: 48, y: 35, peak: 50, width: 13, color: '#4f8cff' },
  { label: 'Hallux', x: 65, y: 14, peak: 69, width: 10, color: '#b986ff' },
] as const;

function InteractiveHeatmap({ onComplete }: { onComplete: (score: number) => void }): React.JSX.Element {
  const [frame, setFrame] = useState(12);
  const [sequence, setSequence] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const traces = ZONES.map((zone) => Array.from({ length: 100 }, (_, i) =>
    i < 80 ? Math.exp(-(((i - zone.peak) / zone.width) ** 2)) : 0));
  const loads = traces.map((trace) => trace[frame]);
  const total = loads.reduce((sum, load) => sum + load, 0);
  const center = (axis: 'x' | 'y') => ZONES.reduce((sum, zone, i) => sum + zone[axis] * loads[i], 0) / total;
  const expected = traces.map((trace) => trace.indexOf(Math.max(...trace)));
  const order = expected.map((peak, id) => ({ peak, id })).sort((a, b) => a.peak - b.peak);
  return (
    <div className="lab-stack">
      <h2>Trace the center of pressure</h2>
      <p>Scrub the recording and select the zones in the order their load peaks. The white marker is the load-weighted center. In this schematic all sensors have the same area.</p>
      <div style={{ width: 170, height: 245, maxWidth: '100%', position: 'relative', border: '1px solid var(--border)', borderRadius: '45%' }} aria-label="Plantar load map">
        {ZONES.map((zone, i) => <span key={zone.label} title={zone.label} style={{
          position: 'absolute', left: `${zone.x}%`, top: `${zone.y}%`, width: 32, height: 32,
          borderRadius: '50%', transform: 'translate(-50%, -50%)', background: zone.color, opacity: .18 + .82 * loads[i],
        }} />)}
        {total > .01 && <span title="Center of pressure" style={{
          position: 'absolute', left: `${center('x')}%`, top: `${center('y')}%`, width: 10, height: 10,
          borderRadius: '50%', transform: 'translate(-50%, -50%)', background: 'white',
        }} />}
      </div>
      <label>Sample {frame} of 100
        <input type="range" min={0} max={99} value={frame} onChange={(event) => setFrame(Number(event.target.value))} />
      </label>
      <SignalPlot channels={ZONES.map((zone, i) => ({ id: zone.label, label: zone.label, color: zone.color, data: traces[i], visible: true }))}
        sampleRate={100} windowSeconds={1} currentSample={frame} />
      <div className="lab-actions">
        {ZONES.map((zone, i) => <button type="button" className="btn-secondary" key={zone.label} disabled={checked || sequence.includes(i)}
          onClick={() => setSequence([...sequence, i])}>{zone.label}</button>)}
      </div>
      <p>Selected order: {sequence.map((i) => ZONES[i].label).join(' → ') || 'none'}</p>
      <div className="lab-actions">
        <button type="button" className="btn-secondary" disabled={checked || !sequence.length} onClick={() => setSequence([])}>Reset sequence</button>
        <button type="button" className="btn-primary" disabled={checked || sequence.length !== ZONES.length} onClick={() => {
          setChecked(true);
          onComplete(100 * sequence.filter((zone, i) => zone === order[i].id).length / order.length);
        }}>Check order</button>
      </div>
      {checked && <p>Reference order: {order.map(({ id }) => ZONES[id].label).join(' → ')}.</p>}
    </div>
  );
}

export default function E2HeelToePressure(): React.JSX.Element {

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
      name: 'Pressure Maps',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <InteractiveHeatmap onComplete={reportScore} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="Heel-Toe Pressure Sequence"
          keyFormula="Center of pressure = load-weighted average of sensor positions"
          keyConcept="The typical path of pressure moves from the heel, along the lateral midfoot, across the metatarsals, and finally off the big toe."
          badgeId="pressure-detective"
          moduleId="m5"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m5" expId="heel-toe-pressure" steps={steps} />;
}
