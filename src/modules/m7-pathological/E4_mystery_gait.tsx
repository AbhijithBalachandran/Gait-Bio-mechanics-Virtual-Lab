// src/modules/m7-pathological/E4_mystery_gait.tsx
import React, { useMemo, useState } from 'react';
import ExperimentShell, { StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';
import SignalPlot from '../../components/SignalPlot';
import { generateGaitData, type Pathology, type Severity, type Side } from '../../engine/syntheticGait';

/* ═══════════════════════════════════════════════════════
   Theory
   ═══════════════════════════════════════════════════════ */
function TheoryStep(): React.JSX.Element {
  return (
    <div className="prose">
      <h2>Read a gait recording like a case file</h2>
      <p>
        Each case file is a simulated walk with its diagnosis hidden. Calculate the measures yourself, then decide which
        pattern the recording resembles. Look at several features together; no single number identifies a condition.
      </p>
      <h3>Measures to calculate</h3>
      <ul>
        <li><strong>Stance-time symmetry index:</strong> SI = |L − R| / (0.5 × (L + R)) × 100. Healthy walking is usually below about 5%.</li>
        <li><strong>Stride-time coefficient of variation:</strong> CV = sample SD ÷ mean × 100. Healthy adults are typically around 1–3%; it is often higher in Parkinson’s disease.</li>
        <li><strong>Cadence</strong> and <strong>step length</strong>, and the shape of each foot’s vertical force.</li>
      </ul>
      <h3>Patterns in this challenge</h3>
      <ul>
        <li><strong>Typical walking:</strong> symmetric timing and loading, low variability.</li>
        <li><strong>Parkinsonian characteristics:</strong> short steps, a flatter force curve, longer double support and more variable stride times; timing stays fairly symmetric.</li>
        <li><strong>Hemiparetic characteristics:</strong> slow cadence, shorter stance and reduced push-off (second force peak) on one side.</li>
        <li><strong>Antalgic characteristics:</strong> a markedly shorter stance and lower loading on the painful side, with a near-normal cadence.</li>
      </ul>
      <p>Real diagnosis needs history, examination and other evidence; this challenge trains reading of measurements.</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Case generation
   ═══════════════════════════════════════════════════════ */

const LABELS: Record<Pathology, string> = {
  normal: 'Typical walking',
  parkinsonian: 'Parkinsonian characteristics',
  hemiplegic: 'Hemiparetic characteristics',
  antalgic: 'Antalgic characteristics',
};
const CHOICES: Pathology[] = ['normal', 'parkinsonian', 'hemiplegic', 'antalgic'];
const SEVERITIES: Severity[] = ['mild', 'moderate', 'severe'];

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

function stanceTimes(contacts: number[], toeOffs: number[], sampleRate: number): number[] {
  return contacts.map((contact) => (toeOffs.find((toeOff) => toeOff > contact) ?? NaN) - contact)
    .filter(Number.isFinite).map((samples) => samples / sampleRate);
}

function buildCase(pathology: Pathology, index: number) {
  const random = Math.random;
  const severity = pathology === 'normal' ? 'moderate' : SEVERITIES[Math.floor(random() * SEVERITIES.length)];
  const affectedSide: Side = random() < .5 ? 'left' : 'right';
  const data = generateGaitData({
    height_cm: 160 + Math.round(random() * 25), weight_kg: 60 + Math.round(random() * 25), sex: 'other',
    age: 55 + Math.round(random() * 20), distance_m: 14, pathology, severity, affectedSide,
    noise: .15, seed: 1000 + Math.floor(random() * 9000) + index,
  });
  const { events, sampleRate, params } = data;
  const leftStance = round(mean(stanceTimes(events.leftIC, events.leftTO, sampleRate)), 2);
  const rightStance = round(mean(stanceTimes(events.rightIC, events.rightTO, sampleRate)), 2);
  const strides = events.leftIC.slice(1).map((contact, i) => round((contact - events.leftIC[i]) / sampleRate, 2)).slice(0, 8);
  const strideMean = mean(strides);
  const sd = Math.sqrt(strides.reduce((sum, value) => sum + (value - strideMean) ** 2, 0) / (strides.length - 1));
  return {
    pathology, data,
    leftStance, rightStance, strides,
    si: Math.abs(leftStance - rightStance) / (0.5 * (leftStance + rightStance)) * 100,
    cv: sd / strideMean * 100,
    cadence: params.cadence,
    stepLength: params.stepLength,
  };
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ═══════════════════════════════════════════════════════
   Interactive lab
   ═══════════════════════════════════════════════════════ */
function MysteryLab({ onComplete }: { onComplete: (score: number) => void }): React.JSX.Element {
  const cases = useMemo(() => shuffled(CHOICES).map(buildCase), []);
  const [round_, setRound] = useState(0);
  const [choice, setChoice] = useState<Pathology | null>(null);
  const [siInput, setSiInput] = useState('');
  const [cvInput, setCvInput] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [scores, setScores] = useState<number[]>([]);
  const current = cases[round_];
  const windowSamples = Math.round(3 * current.data.sampleRate);

  const siCorrect = Math.abs(Number(siInput) - current.si) <= 2;
  const cvCorrect = Math.abs(Number(cvInput) - current.cv) <= 1;
  const patternCorrect = choice === current.pathology;

  function submit() {
    setSubmitted(true);
    setScores([...scores, (patternCorrect ? 50 : 0) + (siCorrect ? 25 : 0) + (cvCorrect ? 25 : 0)]);
  }

  function next() {
    if (round_ + 1 < cases.length) {
      setRound(round_ + 1);
      setChoice(null);
      setSiInput('');
      setCvInput('');
      setSubmitted(false);
    } else {
      onComplete(Math.round(mean(scores)));
    }
  }

  return (
    <div className="lab-stack">
      <div className="lab-phone-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Case file {round_ + 1} of {cases.length}</h2>
        <span role="img" aria-label={`Completed cases: ${scores.length} of ${cases.length}`}>
          {cases.map((_, i) => <span key={i} aria-hidden="true">{i < scores.length ? (scores[i] >= 75 ? '● ' : '○ ') : i === round_ ? '◉ ' : '· '}</span>)}
        </span>
      </div>
      <p>Simulated walk, diagnosis hidden. Left and right are drawn with different line styles.</p>
      <SignalPlot sampleRate={current.data.sampleRate} windowSeconds={3} height={180} plotLabel="Vertical ground reaction force, both feet" channels={[
        { id: 'left', label: 'Left vertical force (N)', data: current.data.signals.grfVertical.slice(0, windowSamples), color: '#4f8cff', visible: true },
        { id: 'right', label: 'Right vertical force (N)', data: current.data.signals.rightGrfVertical.slice(0, windowSamples), color: '#ffa940', visible: true, dashed: true },
      ]} />
      <div className="studio-table-scroll" tabIndex={0} aria-label="Case measurements">
        <table>
          <tbody>
            <tr><th scope="row">Mean stance time</th><td>Left {current.leftStance.toFixed(2)} s · Right {current.rightStance.toFixed(2)} s</td></tr>
            <tr><th scope="row">Left stride times</th><td>{current.strides.map((value) => value.toFixed(2)).join(', ')} s</td></tr>
            <tr><th scope="row">Cadence</th><td>{current.cadence.toFixed(0)} steps/min</td></tr>
            <tr><th scope="row">Mean step length</th><td>{current.stepLength.toFixed(2)} m</td></tr>
          </tbody>
        </table>
      </div>

      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <label>Stance-time symmetry index (%)
          <input type="number" step="any" value={siInput} disabled={submitted} onChange={(event) => setSiInput(event.target.value)} />
        </label>
        <label>Stride-time CV (%)
          <input type="number" step="any" value={cvInput} disabled={submitted} onChange={(event) => setCvInput(event.target.value)} />
        </label>
      </div>
      <fieldset style={{ border: 'none', padding: 0 }}>
        <legend>Which pattern does this recording resemble?</legend>
        <div className="lab-actions">
          {CHOICES.map((option) => (
            <button key={option} type="button" aria-pressed={choice === option} disabled={submitted}
              className={choice === option ? 'btn-primary' : 'btn-secondary'} onClick={() => setChoice(option)}>
              {LABELS[option]}
            </button>
          ))}
        </div>
      </fieldset>

      {submitted && (
        <div role="status" style={{ padding: '16px', borderRadius: '8px', background: patternCorrect ? '#52e5a020' : '#ff525220' }}>
          <p>{patternCorrect ? '✅' : '❌'} This recording was simulated with <strong>{LABELS[current.pathology].toLowerCase()}</strong>.</p>
          <p>{siCorrect ? '✅' : '❌'} Symmetry index {current.si.toFixed(1)}% · {cvCorrect ? '✅' : '❌'} stride-time CV {current.cv.toFixed(1)}%.</p>
        </div>
      )}

      {!submitted ? (
        <button type="button" className="btn-primary" onClick={submit}
          disabled={!choice || !Number.isFinite(Number(siInput)) || !siInput.trim() || !cvInput.trim() || !Number.isFinite(Number(cvInput))}>
          Check case
        </button>
      ) : (
        <button type="button" className="btn-primary" onClick={next}>
          {round_ + 1 < cases.length ? 'Next case →' : 'Finish challenge'}
        </button>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════════ */
export default function E4MysteryGait(): React.JSX.Element {

  const steps: StepConfig[] = [
    {
      id: 'theory',
      name: 'Interpreting gait measures',
      xpReward: 50,
      component: <TheoryStep />,
    },
    {
      id: 'interactive',
      name: 'Case files',
      xpReward: 200,
      minScore: 60,
      render: (reportScore) => <MysteryLab onComplete={reportScore} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="Mystery Gait Patterns"
          keyFormula="SI = |L − R| / (0.5 × (L + R)) × 100 · CV = SD / mean × 100"
          keyConcept="Combine asymmetry, variability, cadence and force shape. Each measure narrows the possibilities; none identifies a condition on its own."
          badgeId="clinical-detective"
          moduleId="m7"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m7" expId="mystery-gait" steps={steps} />;
}
