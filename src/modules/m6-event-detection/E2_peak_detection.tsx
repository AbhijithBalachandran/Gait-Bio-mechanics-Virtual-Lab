// src/modules/m6-event-detection/E2_peak_detection.tsx
import EventDetectionLab from '../../components/EventDetectionLab';
import React from 'react';
import ExperimentShell, { StepConfig } from '../../components/ExperimentShell';
import PredictionsStep, { PredictionQuestion } from '../../steps/PredictionsStep';
import SummaryCard from '../../components/SummaryCard';

/* ═══════════════════════════════════════════════════════
   Step 1: Theory
   ═══════════════════════════════════════════════════════ */
function TheoryStep(): React.JSX.Element {
  return (
    <div className="prose">
      <h2>Peak Detection Algorithm</h2>
      <p>
        Instead of a static threshold, peak detection searches for local maxima or minima in the signal.
      </p>
      <ul>
        <li><strong>Positive Peaks:</strong> Sharp impacts like heel strike.</li>
        <li><strong>Negative Peaks (Valleys):</strong> Phenomena like mid-stance minimums.</li>
      </ul>
      <p>
        <strong>Key Parameters:</strong>
      </p>
      <ul>
        <li><code>MinPeakHeight</code>: Ignores tiny bumps that aren't actual events.</li>
        <li><code>MinPeakDistance</code>: Minimum time gap allowed between peaks (prevents double-detection on a split peak).</li>
      </ul>
      <p>
        <strong>Robustness:</strong> More robust than basic thresholding for noisy signals because it evaluates neighborhood context, not just absolute height.
      </p>
      <p>
        <strong>Measurement note:</strong> Evaluate peak detection against independent timestamps. Report missed, extra, and mistimed detections.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Step 2: Predictions
   ═══════════════════════════════════════════════════════ */
const PREDICTIONS: PredictionQuestion[] = [
  {
    id: 'm6-e2-p1',
    question: 'MinPeakDistance is used primarily to prevent?',
    options: ['Missed events', 'Double-detection of the same event', 'Algorithm crashing', 'Baseline drift'],
    correctIndex: 1,
    explanation: 'A single heel strike might generate a noisy double-peak; a minimum distance threshold forces the algorithm to merge them into one event.',
    hint: 'What happens if a peak is jagged?',
  },
  {
    id: 'm6-e2-p2',
    question: 'MinPeakHeight helps to?',
    options: ['Ignore small noise anomalies', 'Increase processing speed', 'Detect smaller strides', 'Calibrate the sensor'],
    correctIndex: 0,
    explanation: 'It ensures that only structurally significant peaks are considered, ignoring small noise ripples.',
    hint: 'Why ignore small bumps?',
  },
  {
    id: 'm6-e2-p3',
    question: 'Can peak detection find valleys?',
    options: ['No', 'Yes, by inverting the signal (detecting local minima)', 'Only on X-axis', 'Only if above threshold'],
    correctIndex: 1,
    explanation: 'Finding minimums is mathematically identical to finding maximums of an inverted signal.',
    hint: 'Think mathematically.',
  },
];

/* ═══════════════════════════════════════════════════════
   Step 3: Interactive Peak Tuner
   ═══════════════════════════════════════════════════════ */
// Generate a somewhat irregular signal with major and minor peaks
export default function E2PeakDetection(): React.JSX.Element {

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
      name: 'Peak Tuning',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <EventDetectionLab mode="peaks" onComplete={reportScore} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="Peak Detection Algorithm"
          keyFormula="Local Max + Distance Rules"
          keyConcept="Peak detection uses local height and distance constraints to isolate genuine gait cycle events from noise artifacts."
          moduleId="m6"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m6" expId="peak-detection" steps={steps} />;
}
