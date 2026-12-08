// src/modules/m6-event-detection/E1_threshold_detection.tsx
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
      <h2>Threshold-Based Detection</h2>
      <p>
        The simplest algorithm for gait event detection: an event is triggered when the signal crosses a predefined value.
      </p>
      <ul>
        <li><strong>Heel strike:</strong> AccZ spike going above a threshold.</li>
        <li><strong>Toe off:</strong> FSR dropping below a threshold.</li>
      </ul>
      <p>
        <strong>Pros:</strong> Extremely fast to compute, works seamlessly in real-time.
      </p>
      <p>
        <strong>Weakness:</strong> Highly sensitive to noise. Requires manual threshold tuning which may not generalize across different walking speeds or subjects.
      </p>
      <p>
        <strong>Statistic:</strong> A single threshold comparison per sample has constant computational cost. Runtime depends on the device and implementation.
      </p>
      <p>
        <strong>Clinical Note:</strong> Choose the signal and threshold on development recordings and verify event timing on separate recordings.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Step 2: Predictions
   ═══════════════════════════════════════════════════════ */
const PREDICTIONS: PredictionQuestion[] = [
  {
    id: 'm6-e1-p1',
    question: 'The main weakness of threshold-based detection is?',
    options: ['Computational cost', 'Sensitivity to noise', 'Latency', 'Implementation difficulty'],
    correctIndex: 1,
    explanation: 'Thresholds are easily fooled by noise spikes, causing false positives.',
    hint: 'What happens if a random anomaly crosses the line?',
  },
  {
    id: 'm6-e1-p2',
    question: 'Threshold algorithms require:',
    options: ['Machine learning', 'Manual tuning', 'Fourier transforms', 'Integration'],
    correctIndex: 1,
    explanation: 'A threshold must be explicitly set (manually tuned) for the specific signal characteristics.',
    hint: 'How does the algorithm know what value to look for?',
  },
  {
    id: 'm6-e1-p3',
    question: 'In real-time microcontrollers, thresholding is preferred because:',
    options: ['It is most accurate', 'It requires O(1) computation', 'It predicts the future', 'It is the only option'],
    correctIndex: 1,
    explanation: 'Checking if value > X takes a single clock cycle, making it ideal for low-power edge devices.',
    hint: 'Think about processing power constraints.',
  },
];

/* ═══════════════════════════════════════════════════════
   Step 3: Interactive Threshold Tuner
   ═══════════════════════════════════════════════════════ */
// Generate typical noisy z-accel data with spikes
export default function E1ThresholdDetection(): React.JSX.Element {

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
      name: 'Lab',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <EventDetectionLab mode="threshold" onComplete={reportScore} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="Threshold-Based Detection"
          keyFormula="Event Trigger = Signal[t] > Threshold"
          keyConcept="Fast and simple, but highly vulnerable to false positives from noise if the threshold isn't perfectly tuned."
          moduleId="m6"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m6" expId="threshold-detection" steps={steps} />;
}
