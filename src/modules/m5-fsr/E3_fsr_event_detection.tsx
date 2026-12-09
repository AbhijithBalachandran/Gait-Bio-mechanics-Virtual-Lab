// src/modules/m5-fsr/E3_fsr_event_detection.tsx
import EventDetectionLab from '../../components/EventDetectionLab';
import React from 'react';
import ExperimentShell, { StepConfig } from '../../components/ExperimentShell';
import QuizEngine, { type QuizQuestion } from '../../components/QuizEngine';
import SummaryCard from '../../components/SummaryCard';


/* ═══════════════════════════════════════════════════════
   Step 1: Theory
   ═══════════════════════════════════════════════════════ */
function TheoryStep(): React.JSX.Element {
  return (
    <div className="prose">
      <h2>Detecting Gait Events with FSR</h2>
      <p>
        The exercise uses threshold crossings of the summed relative FSR response to estimate contact transitions.
      </p>
      <ul>
        <li><strong>Initial contact:</strong> The summed response crosses above the threshold.</li>
        <li><strong>Toe-off:</strong> The summed response crosses below the threshold.</li>
      </ul>
      <p>
        <strong>The Threshold Challenge:</strong>
        <br/>
        Too high = missed events (false negatives).
        <br/>
        Too low = false positives (noise triggering events).
        <br/>
        The best threshold depends on the sensor, calibration, noise, and the timing tolerance.
      </p>
      <p>
        <strong>Measurement note:</strong> For this exercise, the model supplies initial-contact and toe-off timestamps independently of sensor amplitude.
      </p>
      <p><strong>Clinical Note:</strong> Validate real sensor timing against an independent reference before using it for measurement.</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Step 2: Interactive Threshold Adjustment
   ═══════════════════════════════════════════════════════ */

export default function E3FsrEventDetection(): React.JSX.Element {

  const QUIZ: QuizQuestion[] = [
    {
      type: 'mc',
      id: 'e3-q1',
      question: 'If threshold too LOW, result is?',
      options: ['missed events', 'false positives', 'no change', 'better accuracy'],
      correctIndex: 1,
      explanation: 'A low threshold will trigger on noise, creating false positive events.',
      hint: 'What happens when you are too sensitive to any slight change?'
    },
    {
      type: 'fillin',
      id: 'e3-q2',
      question: 'What timing tolerance does this exercise use, in milliseconds?',
      correctAnswer: 60,
      tolerance: 0,
      unit: 'ms',
      formula: 'A detection is matched once within ±60 ms',
      hint: 'Check the matching tolerance shown in the lab.'
    },
    {
      type: 'fillin',
      id: 'e3-q3',
      question: 'How many initial contact and toe-off events occur in one stride across two instrumented feet?',
      correctAnswer: 4,
      tolerance: 0,
      unit: 'events',
      formula: 'HS_R, TO_R, HS_L, TO_L',
      hint: 'Count one initial contact and one toe-off for each foot.'
    },
  ];

  const steps: StepConfig[] = [
    {
      id: 'theory',
      name: 'Theory',
      xpReward: 50,
      component: <TheoryStep />,
    },
    {
      id: 'interactive',
      name: 'Threshold Lab',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <EventDetectionLab mode="pressure" onComplete={reportScore} />,
    },
    {
      id: 'knowledge-check',
      name: 'Knowledge Check',
      xpReward: 50,
      render: (reportScore) => <QuizEngine questions={QUIZ} onComplete={(_, score) => reportScore(score)} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="FSR Event Detection"
          keyFormula="Event score = mean of initial contact and toe-off F1"
          keyConcept="Threshold choice affects missed and extra events. The activity matches detections to simulated timestamps one-to-one."
          badgeId="event-hunter"
          moduleId="m5"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m5" expId="fsr-event-detection" steps={steps} />;
}
