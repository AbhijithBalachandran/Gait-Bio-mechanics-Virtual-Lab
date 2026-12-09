// src/modules/m1-gait-fundamentals/E3_double_support.tsx
import React, { useState, useMemo } from 'react';
import { firstStrideSamples } from '../../engine/syntheticGait';
import { contactIntervals } from '../../engine/gaitPhysics';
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
import SignalPlot from '../../components/SignalPlot';

/* ═══════════════════════════════════════════════════════
   Experiment 3 — Double Support Phase
   Mark DS start/end by clicking when both feet are down.
   Ground turns yellow during DS.
   ═══════════════════════════════════════════════════════ */

/* ── Results: DS marking game ── */

function DoubleSupportResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const data = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 10, seed: 303,
  }), [simulate]);
  const count = firstStrideSamples(data);
  const both = data.signals.leftContact.slice(0, count).map((left, i) => left && data.signals.rightContact[i]);
  const target = contactIntervals(both).flatMap(({ start, end }) => [start, end]);
  const [sample, setSample] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const tolerance = Math.max(2, Math.round(count * .03));
  const correct = marks.filter((mark, i) => Math.abs(mark - target[i]) <= tolerance).length;

  return (
    <div className="lab-stack">
      <h2>Mark bilateral contact</h2>
      <p>Move through the first stride and mark the start and end of each overlap between the left and right contact traces.</p>
      <SignalPlot channels={[
        { id: 'left-contact', label: 'Left contact', data: data.signals.leftContact.slice(0, count).map(Number), color: '#4f8cff', visible: true },
        { id: 'right-contact', label: 'Right contact', data: data.signals.rightContact.slice(0, count).map(Number), color: '#ffa940', visible: true, dashed: true },
      ]} sampleRate={data.sampleRate} currentSample={Math.min(sample, count - 1)} windowSeconds={data.params.cycleTime} />
      <label>Stride position {Math.round(sample * 100 / count)}%
        <input type="range" min={0} max={count} value={sample} onChange={(event) => setSample(Number(event.target.value))} />
      </label>
      <p>Left foot: {data.signals.leftContact[sample] ? 'on ground' : 'in swing'} · Right foot: {data.signals.rightContact[sample] ? 'on ground' : 'in swing'}</p>
      {!submitted && marks.length < target.length && <button type="button" className="btn-secondary"
        disabled={marks.length > 0 && sample <= marks[marks.length - 1]} onClick={() => setMarks([...marks, sample])}>
        Mark {marks.length % 2 === 0 ? 'start' : 'end'} of interval {Math.floor(marks.length / 2) + 1}
      </button>}
      {marks.length > 0 && <p>Markers: {marks.map((mark) => `${Math.round(mark * 100 / count)}%`).join(', ')}</p>}
      {!submitted && marks.length > 0 && <button type="button" className="btn-secondary" onClick={() => setMarks(marks.slice(0, -1))}>Undo last marker</button>}
      {!submitted && marks.length === target.length && <button type="button" className="btn-primary" onClick={() => {
        setSubmitted(true);
        onComplete?.(target.length ? correct * 100 / target.length : 100);
      }}>{target.length ? 'Check contact intervals' : 'Confirm there is no double support'}</button>}
      {submitted && <p>Reference boundaries: {target.length ? target.map((mark) => `${Math.round(mark * 100 / count)}%`).join(', ') : 'none'}.</p>}
    </div>
  );
}

function DoubleSupportPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [speed, setSpeed] = useState(1.2);
  const data = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 8,
  }, { speed_ms: speed }), [simulate, speed]);
  const count = firstStrideSamples(data);
  const doubleSupport = data.signals.leftContact.slice(0, count).filter((left, i) => left && data.signals.rightContact[i]).length;
  return (
    <div className="lab-stack">
      <label>Model speed {speed.toFixed(1)} m/s
        <input type="range" min={.5} max={2} step={.1} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
      </label>
      <p>Double support occupies {(100 * doubleSupport / count).toFixed(1)}% of this simulated cycle.</p>
      <GaitCanvas gaitData={data} />
    </div>
  );
}

/* ── Predictions ── */

function DoubleSupportPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'fillin',
      id: 'ds-pred-1',
      question: 'Double support occurs how many times per gait cycle?',
      correctAnswer: 2,
      tolerance: 0,
      unit: 'times',
      formula: 'DS occurs at: (1) loading response and (2) pre-swing = 2 times per cycle',
      hint: 'It happens once at the beginning of stance and once at the end.',
    },
    {
      type: 'fillin',
      id: 'ds-pred-2',
      question: 'What percentage of the gait cycle is spent in double support?',
      correctAnswer: 22,
      tolerance: 15,
      unit: '%',
      formula: 'DS% = 2 × (Stance% − 50%) ≈ 2 × 10% = 20%',
      hint: 'Each double support period is about a tenth of the cycle, and there are two.',
    },
    {
      type: 'mc',
      id: 'ds-pred-3',
      question: 'Does double support time increase or decrease with age?',
      options: ['Decrease', 'Stay the same', 'Increase', 'Disappear'],
      correctIndex: 2,
      explanation: 'Elderly adults increase double support time as a compensatory strategy for reduced balance.',
      hint: 'Older adults prioritize stability over speed.',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>
        Predict the characteristics of the double support phase.
      </p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E3DoubleSupport(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context',
      name: 'Context',
      xpReward: 10,
      component: (
        <ContextStep
          title="Double Support Phase"
          body={`Double support is the period during walking when both feet are simultaneously in contact with the ground. It is the defining characteristic that distinguishes walking from running — running has flight phases where neither foot touches the ground.

Double support occurs TWICE per gait cycle: first during initial contact (loading response, when the leading foot strikes while the trailing foot is still on the ground) and second during pre-swing (when the trailing foot pushes off while the leading foot has already made contact). Each period lasts approximately 10% of the gait cycle, totaling about 20% in double support.

Double-support duration varies with walking speed and the individual. In this simulator, the running example replaces the overlap with flight, when neither foot is in contact.`}


        />
      ),
    },
    {
      id: 'predictions',
      name: 'Predictions',
      xpReward: 20,
      render: (reportScore) => <DoubleSupportPredictions onComplete={reportScore} />,
    },
    {
      id: 'materials',
      name: 'Materials',
      xpReward: 30,
      render: (reportScore) => (
        <MaterialsStep onComplete={reportScore}
          requiredPlacements={[
            { sensorId: 'imu-foot', zone: 'LEFT_FOOT' },
            { sensorId: 'fsr-heel', zone: 'L_HEEL' },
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
            { id: 'p1', title: 'Watch Both Feet', description: 'Observe the animation carefully. Focus on the moments when BOTH feet are touching the ground simultaneously.', icon: '👣' },
            { id: 'p2', title: 'Notice Yellow Ground', description: 'Look for the two overlap windows in the reference walking example.', icon: '🟡' },
            { id: 'p3', title: 'Watch the FSR Signals', description: 'Double support is the overlap between the left-foot and right-foot contact traces.', icon: '📊' },
            { id: 'p4', title: 'Mark DS Phases', description: 'Scrub the trace and mark each interval boundary in order.', icon: '🎯' },
          ]}
        />
      ),
    },
    {
      id: 'results',
      name: 'Results',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <DoubleSupportResults onComplete={reportScore} />,
    },
    {
      id: 'practice',
      name: 'Practice',
      xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<DoubleSupportPractice />}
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
              id: 'ds-ref-1',
              predictionKey: 'ds-pred-1',
              question: 'DS occurrences per cycle',
              actualValue: '2',
              unit: 'times',
              explanation: 'Double support occurs twice per cycle: at loading response (after initial contact) and at pre-swing (the end of stance). Both intervals shrink as walking speed rises.',
            },
            {
              id: 'ds-ref-2',
              predictionKey: 'ds-pred-2',
              question: 'DS percentage of cycle',
              actualValue: '20',
              unit: '%',
              explanation: 'At comfortable speed each double-support period is about 10–12% of the cycle, about 20–24% in total. For symmetric walking, DS% = 2 × (Stance% − 50%), e.g. 2 × (62% − 50%) = 24%.',
            },
            {
              id: 'ds-ref-3',
              predictionKey: 'ds-pred-3',
              question: 'DS change with age',
              actualValue: 'Increases',
              unit: '',
              explanation: 'Double support is often longer in older adults, partly because they walk more slowly and partly as a balance strategy: more time with both feet on the ground widens the base of support.',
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
          experimentTitle="Double Support Phase"
          keyFormula="DS occurs 2× per cycle | symmetric walking: DS% = 2 × (Stance% − 50%) ≈ 20–24% | running has no double support"
          keyConcept="A typical walking stride has two double-support intervals. Measure their total duration from the overlap of both feet’s contact traces."
          moduleId="m1"
          expId="double-support"
          nextExpPath="/experiment/m1/spatiotemporal-params"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m1" expId="double-support" steps={steps} />;
}

export default E3DoubleSupport;
