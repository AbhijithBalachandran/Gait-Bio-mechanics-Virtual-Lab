// src/modules/m1-gait-fundamentals/E1_gait_cycle.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { useLabSimulation } from '../../hooks/useLabSimulation';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import ContextStep from '../../steps/ContextStep';
import MaterialsStep from '../../steps/MaterialsStep';
import ProtocolStep from '../../steps/ProtocolStep';
import PracticeStep from '../../steps/PracticeStep';
import ReflectionStep from '../../steps/ReflectionStep';
import SummaryStep from '../../steps/SummaryStep';
import QuizEngine, { type QuizQuestion } from '../../components/QuizEngine';
import GaitCanvas from '../../components/GaitCanvas';
import { type GaitData, firstStrideSamples } from '../../engine/syntheticGait';
import { GaitPhase } from '../../types/enums';
import { GAIT_PHASES, phaseAt, PHASE_LABELS, PHASE_COLORS } from '../../engine/gaitPhysics';

/* ═══════════════════════════════════════════════════════
   Experiment 1 — The Gait Cycle
   Interactive: Student clicks phase buttons in sync
   with the animation. Scored by timing accuracy.
   ═══════════════════════════════════════════════════════ */

function GaitCycleResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const data = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 10, seed: 42,
  }), [simulate]);
  const cycleSamples = firstStrideSamples(data);
  const [sample, setSample] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const correct = marks.map((mark, i) => phaseAt(data.signals.phase[mark], data.params.stanceRatio) === GAIT_PHASES[i]);
  const target = GAIT_PHASES[marks.length];

  return (
    <div className="lab-stack">
      <h2>Mark the eight phases</h2>
      <p>Scrub the first stride. For each phase, place one marker anywhere inside its window.</p>
      <GaitCanvas gaitData={data} currentSample={sample} showPhase={false} />
      <label>Stride position {Math.round(data.signals.phase[sample] * 100)}%
        <input type="range" min={0} max={cycleSamples - 1} value={sample} onChange={(event) => setSample(Number(event.target.value))} />
      </label>
      {target && <button type="button" className="btn-primary" onClick={() => setMarks([...marks, sample])}>
        Mark {PHASE_LABELS[target]}
      </button>}
      <ul>{marks.map((mark, i) => (
        <li key={GAIT_PHASES[i]}>
          {PHASE_LABELS[GAIT_PHASES[i]]} at {Math.round(data.signals.phase[mark] * 100)}%
          {submitted && (correct[i] ? ' · Correct' : ` · Actual phase: ${PHASE_LABELS[phaseAt(data.signals.phase[mark], data.params.stanceRatio)]}`)}
        </li>
      ))}</ul>
      {marks.length === GAIT_PHASES.length && !submitted && <button type="button" className="btn-primary" onClick={() => {
        setSubmitted(true);
        onComplete?.(100 * correct.filter(Boolean).length / GAIT_PHASES.length);
      }}>Check phase markers</button>}
    </div>
  );
}

function GaitCyclePractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [speed, setSpeed] = useState<number>(1.2);
  const [gaitData, setGaitData] = useState<GaitData | null>(null);
  const [currentPhase, setCurrentPhase] = useState<GaitPhase>(GaitPhase.HeelStrike);

  useEffect(() => {
    const data = simulate({
      height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
      distance_m: 20, speed_ms: speed, noise: 0.2, seed: 99,
    }, { speed_ms: speed });
    setGaitData(data);
  }, [simulate, speed]);

  // Random speed changes every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      const newSpeed = 0.8 + Math.floor((Date.now() % 1000) / 1000 * 12 + 1) * 0.1;
      setSpeed(Math.min(2.0, Math.max(0.8, newSpeed)));
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{
        padding: '8px 14px', borderRadius: '8px', fontSize: '0.75rem',
        background: 'var(--amber)15', border: '1px solid var(--amber)30', color: 'var(--amber)',
      }}>
        ⚡ Speed changes every 10s! Current: {speed.toFixed(1)} m/s
      </div>
      <GaitCanvas gaitData={gaitData} speed={speed} onPhaseChange={setCurrentPhase} />
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {GAIT_PHASES.map((phase) => (
          <span key={phase} style={{
            padding: '6px 12px', borderRadius: '8px', fontSize: '0.6875rem', fontWeight: 600,
            background: currentPhase === phase ? PHASE_COLORS[phase] + '20' : 'var(--bg2)',
            color: currentPhase === phase ? PHASE_COLORS[phase] : 'var(--text3)',
            border: `1px solid ${currentPhase === phase ? PHASE_COLORS[phase] : 'var(--border)'}`,
          }}>
            {PHASE_LABELS[phase]}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Predictions Step ── */

function GaitCyclePredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'fillin',
      id: 'gc-pred-1',
      question: 'What percentage of the gait cycle is the stance phase?',
      correctAnswer: 61,
      tolerance: 5,
      unit: '%',
      formula: 'Stance ≈ 60–62% of the gait cycle at comfortable walking speed',
      hint: 'Stance is the phase where the foot is on the ground — it is the majority of the cycle.',
    },
    {
      type: 'fillin',
      id: 'gc-pred-2',
      question: 'How many distinct phases are there in one complete gait cycle?',
      correctAnswer: 8,
      tolerance: 0,
      unit: 'phases',
      formula: 'Initial contact, loading response, mid-stance, terminal stance, pre-swing, and three swing phases',
      hint: 'Five stance labels and three swing labels.',
    },
    {
      type: 'mc',
      id: 'gc-pred-3',
      question: 'Which phase has BOTH feet on the ground simultaneously?',
      options: ['Heel Strike', 'Double Support', 'Toe Off', 'Swing'],
      correctIndex: 1,
      explanation: 'Double Support is the brief period when both feet contact the ground, occurring twice per gait cycle.',
      hint: 'Both feet share the body weight during this interval.',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>
        🔮 Make Your Predictions
      </h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>
        Predict the outcomes before the experiment. You will compare these later!
      </p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E1GaitCycle(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context',
      name: 'Context',
      xpReward: 10,
      component: (
        <ContextStep
          title="The Gait Cycle"
          body={`A gait cycle runs from one foot’s initial contact to the next initial contact of the same foot. At comfortable walking speed, stance often occupies about 60% and swing about 40%.

The Rancho Los Amigos framework identifies initial contact, loading response, mid-stance, terminal stance, pre-swing, initial swing, mid-swing and terminal swing. Initial contact and toe-off are events. The animation gives the initial-contact label a short visual window and shows toe-off at the transition from pre-swing to initial swing.

Phase timings vary with speed and the person. The model uses illustrative trajectories.`}
        />
      ),
    },
    {
      id: 'predictions',
      name: 'Predictions',
      xpReward: 20,
      render: (reportScore) => <GaitCyclePredictions onComplete={reportScore} />,
    },
    {
      id: 'materials',
      name: 'Materials',
      xpReward: 30,
      render: (reportScore) => (
        <MaterialsStep onComplete={reportScore}
          requiredPlacements={[
            { sensorId: 'imu-foot', zone: 'LEFT_FOOT' },
          ]}
        />
      ),
    },
    {
      id: 'protocol',
      name: 'Protocol',
      xpReward: 20,
      component: (
        <ProtocolStep
          steps={[
            { id: 'p1', title: 'Watch the Animation', description: 'Observe the gait animation carefully. Notice how each phase transitions smoothly into the next. The stick figure shows the full cycle from one initial contact to the next initial contact of the same foot.', icon: '👁️' },
            { id: 'p2', title: 'Notice Phase Colors', description: 'Each gait phase is highlighted with a distinct color. Watch how the background color changes at each phase transition boundary.', icon: '🎨' },
            { id: 'p3', title: 'Observe the % Counter', description: 'The cycle position counter shows your current location within the gait cycle (0-100%). Stance ends at toe-off, about 60% of the cycle at this speed; the counter shows where it falls for this recording.', icon: '📊' },
            { id: 'p4', title: 'Prepare for Phase Marking', description: 'In Results, scrub the recording and select a point inside each named phase.', icon: '🎯' },
          ]}
        />
      ),
    },
    {
      id: 'results',
      name: 'Results',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <GaitCycleResults onComplete={reportScore} />,
    },
    {
      id: 'practice',
      name: 'Practice',
      xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<GaitCyclePractice />}
        />
      ),
    },
    {
      id: 'reflection',
      name: 'Reflection',
      xpReward: 20,
      component: (
        <ReflectionStep
          questions={[
            {
              id: 'gc-ref-1',
              predictionKey: 'gc-pred-1',
              question: 'Stance phase percentage',
              actualValue: '60–62',
              unit: '%',
              explanation: 'Stance occupies about 60–62% of the gait cycle at comfortable speed (Perry and Burnfield give 62%). It shortens slightly as walking speed rises, and falls below 50% only in running.',
            },
            {
              id: 'gc-ref-2',
              predictionKey: 'gc-pred-2',
              question: 'Number of gait phases',
              actualValue: '8',
              unit: 'phases',
              explanation: 'The framework uses five stance labels and three swing labels.',
            },
            {
              id: 'gc-ref-3',
              predictionKey: 'gc-pred-3',
              question: 'Both feet on ground phase',
              actualValue: 'Double Support',
              unit: '',
              explanation: 'Double support occurs twice per gait cycle: once during loading response (after initial contact) and once during pre-swing (before toe-off). Total ≈ 20% of cycle.',
            },
          ]}
        />
      ),
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="The Gait Cycle"
          keyFormula="Gait cycle: initial contact to the next initial contact of the same foot"
          keyConcept="Five stance labels and three swing labels describe one cycle. At comfortable walking speed, stance is about 60–62% of the cycle."
          badgeId="gait-watcher"
          moduleId="m1"
          expId="gait-cycle"
          nextExpPath="/experiment/m1/stance-swing"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m1" expId="gait-cycle" steps={steps} />;
}

export default E1GaitCycle;
