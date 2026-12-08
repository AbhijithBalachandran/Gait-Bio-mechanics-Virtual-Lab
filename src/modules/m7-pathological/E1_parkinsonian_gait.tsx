import { useMemo } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import QuizEngine, { type QuizQuestion } from '../../components/QuizEngine';
import SignalPlot from '../../components/SignalPlot';
import SummaryCard from '../../components/SummaryCard';
import { generateGaitData } from '../../engine/syntheticGait';

const QUESTIONS: QuizQuestion[] = [
  { type: 'mc', id: 'pd-step', question: 'Which simulated example has shorter steps in this comparison?',
    options: ['Reference', 'Parkinsonian-pattern example', 'Both are the same'], correctIndex: 1,
    explanation: 'The teaching model uses a smaller step-length parameter in this example.', hint: 'Compare the two step-length values.' },
  { type: 'mc', id: 'pd-amplitude', question: 'Which describes the angular velocity shown for the Parkinsonian-pattern example?',
    options: ['Reduced range relative to the reference', 'Identical at all times', 'Shows arm swing directly'], correctIndex: 0,
    explanation: 'The model reduces angular velocity amplitude. Both signals come from the simulated foot.', hint: 'Compare vertical ranges on the plot.' },
  { type: 'mc', id: 'pd-interpret', question: 'What conclusion is supported by these two synthetic traces?',
    options: ['Either waveform can establish a clinical diagnosis', 'The difference demonstrates assumptions built into the teaching model', 'The device has known diagnostic accuracy'], correctIndex: 1,
    explanation: 'An illustrative simulator shows its own assumptions. Diagnosis and hardware validation require independent evidence.', hint: 'Consider where the traces come from.' },
];

function ParkinsonLab({ onComplete }: { onComplete: (score: number) => void }) {
  const recordings = useMemo(() => {
    const subject = { height_cm: 170, weight_kg: 70, gender: 'other' as const, age: 60, distance_m: 6, noise: .05, seed: 454 };
    return [generateGaitData(subject), generateGaitData({ ...subject, pathology: 'parkinsonian' })];
  }, []);
  return (
    <div className="lab-stack">
      <h2>Compare two illustrated gait patterns</h2>
      <SignalPlot sampleRate={recordings[0].sampleRate} windowSeconds={3} channels={recordings.map((data, i) => ({
        id: String(i), label: i ? 'Parkinsonian-pattern foot GyroY (°/s)' : 'Reference foot GyroY (°/s)',
        data: data.signals.gyroY, color: i ? '#ffa940' : '#4f8cff', visible: true,
      }))} />
      <p>Step length: reference {recordings[0].params.stepLength.toFixed(2)} m · example {recordings[1].params.stepLength.toFixed(2)} m.</p>
      <QuizEngine questions={QUESTIONS} onComplete={(_, score) => onComplete(score)} />
    </div>
  );
}

export default function E1ParkinsonianGait() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Theory', xpReward: 50, component: <div className="prose">
      <h2>Features of Parkinsonian gait</h2>
      <p>Shorter steps, reduced arm swing, or freezing can occur in Parkinson’s disease. Presentation varies. A foot sensor alone cannot measure arm swing or establish a diagnosis.</p>
    </div> },
    { id: 'interactive', name: 'Signal Analysis', xpReward: 100, minScore: 60, render: (score) => <ParkinsonLab onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Parkinsonian Gait" keyFormula="Compare step length and angular velocity"
      keyConcept="Model differences illustrate one scenario. Clinical findings require context and appropriate measurements."
      badgeId="parkinsons-analyst" moduleId="m7" /> },
  ];
  return <ExperimentShell moduleId="m7" expId="parkinsonian-gait" steps={steps} />;
}
