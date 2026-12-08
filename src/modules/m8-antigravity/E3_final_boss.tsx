import { useMemo, useState } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';
import { comparisonDetections, detectorRecording, matchEvents } from '../../engine/eventDetection';

function DesignCapstone({ onComplete }: { onComplete: (score: number) => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const benchmark = useMemo(() => {
    const trials = [detectorRecording(1.1, .2, 701), detectorRecording(1.8, .65, 702), detectorRecording(2.1, .4, 703)];
    const reports = trials.map(recording => comparisonDetections(recording.data).map(algorithm => {
      const { tp, fp, fn, offsets } = matchEvents(recording.initialContacts, algorithm.events, 6);
      return { ...algorithm, tp, fp, fn, offsets };
    }));
    return reports[0].map((method, index) => {
      const runs = reports.map(report => report[index]);
      const tp = runs.reduce((sum, run) => sum + run.tp, 0);
      const fp = runs.reduce((sum, run) => sum + run.fp, 0);
      const fn = runs.reduce((sum, run) => sum + run.fn, 0);
      const offsets = runs.flatMap(run => run.offsets);
      return { id: method.id, label: method.label, tp, fp, fn, f1: 2 * tp / (2 * tp + fp + fn),
        mae: offsets.length ? 10 * offsets.reduce((sum, offset) => sum + Math.abs(offset), 0) / offsets.length : null };
    });
  }, []);
  const best = Math.max(...benchmark.map(method => method.f1));
  const questions = [
    { id: 'sensor', title: 'Which wearable measures foot rotation rate as well as acceleration?', options: ['Foot IMU', 'Heel FSR only', 'Step counter'], correct: ['Foot IMU'] },
    { id: 'algorithm', title: 'Which detector has the highest pooled F1 on these synthetic trials?', options: benchmark.map(method => method.label),
      correct: benchmark.filter(method => method.f1 === best).map(method => method.label) },
    { id: 'metrics', title: 'Which report shows missed events, extra events, and timing agreement?', options: ['Step count only', 'Precision, recall, and timing errors', 'Highest force only'], correct: ['Precision, recall, and timing errors'] },
    { id: 'verification', title: 'What evidence is needed before making claims on measured recordings?', options: ['An independent, synchronized event reference', 'More points in the software', 'A larger phone screen'], correct: ['An independent, synchronized event reference'] },
  ];
  return (
    <div className="lab-stack">
      <h2>Design and evaluate an initial-contact detector</h2>
      <p>These results pool event matches across three simulated trials. Each reference event can match one detected event within ±60 ms.</p>
      <ul>{benchmark.map((method) => (
        <li key={method.id}>{method.label} · F1 {(100 * method.f1).toFixed(1)}% · {method.tp} matched · {method.fp} extra · {method.fn} missed
          {method.mae !== null && ` · mean absolute error ${method.mae.toFixed(1)} ms`}
        </li>
      ))}</ul>
      {questions.map((question) => (
        <label key={question.id}>{question.title}
          <select value={answers[question.id] ?? ''} disabled={submitted} onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}>
            <option value="">Choose an answer</option>
            {question.options.map((option) => <option key={option}>{option}</option>)}
          </select>
          {submitted && <span>Reference: {question.correct.join(' or ')}</span>}
        </label>
      ))}
      {!submitted && <button type="button" className="btn-primary" disabled={questions.some(question => !answers[question.id])} onClick={() => {
        setSubmitted(true);
        onComplete(100 * questions.filter(question => question.correct.includes(answers[question.id])).length / questions.length);
      }}>Submit design</button>}
    </div>
  );
}

export default function E3FinalBoss() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'The Challenge', xpReward: 50, component: <div className="prose">
      <h2>Wearable gait analysis capstone</h2>
      <p>Choose a wearable signal, compare initial-contact detectors, and identify what evidence a report should include. The supplied benchmark concerns simulated foot contact timing.</p>
    </div> },
    { id: 'lab', name: 'System Architecture', xpReward: 400, minScore: 75, render: (score) => <DesignCapstone onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Final Boss — Gait System Architect" keyFormula="Select the sensor, evaluate detections, and report agreement"
      keyConcept="The capstone compares event timing on simulated data. A hardware or clinical claim needs additional validation."
      badgeId="gait-system-architect" moduleId="m8" /> },
  ];
  return <ExperimentShell moduleId="m8" expId="final-boss" steps={steps} />;
}
