import { useMemo, useState } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';
import PredictionsStep from '../../steps/PredictionsStep';
import { froudeNumber, getGaitParameters, legLength, walkSpeedLimit, WALK_FROUDE_LIMIT } from '../../engine/syntheticGait';

const SUBJECT = { height_cm: 170, weight_kg: 70, sex: 'other' as const, age: 25, distance_m: 5 };
const LEG = legLength(SUBJECT.height_cm);
const TEST_SPEED = 1.2;
const PLANETS = [
  { name: 'Earth', gravity: 9.81 },
  { name: 'Mars', gravity: 3.71 },
  { name: 'Moon', gravity: 1.62 },
];

const PREDICTIONS = [
  { id: 'gravity-mass', question: 'What changes for the same person on the Moon?',
    options: ['Mass', 'Weight (gravitational force)', 'Leg length'], correctIndex: 1,
    explanation: 'Weight is mass multiplied by local gravitational acceleration. Mass and leg length stay the same.', hint: 'Distinguish kilograms from newtons.' },
  { id: 'gravity-froude', question: 'At the same walking speed, how does the Froude number on the Moon compare with Earth?',
    options: ['About 6 times larger', 'The same', 'About 6 times smaller'], correctIndex: 0,
    explanation: 'Fr = v² / (g·L). With g about one-sixth of Earth’s, the same speed gives about six times the Froude number.', hint: 'Gravity is in the denominator.' },
  { id: 'gravity-support', question: 'What does an unloading treadmill change?',
    options: ['Local gravitational acceleration', 'Mass', 'The external support force on the trunk'], correctIndex: 2,
    explanation: 'A harness or air chamber pushes the body upward under Earth gravity. The swinging leg still falls at 9.81 m/s², so this is not the same as walking on the Moon.', hint: 'The person stays on Earth.' },
];

const close = (value: string, target: number, tolerance: number) =>
  value.trim() !== '' && Math.abs(Number(value) - target) <= tolerance;

function GravityLab({ onComplete }: { onComplete: (score: number) => void }) {
  const rows = useMemo(() => PLANETS.map((planet) => {
    const preferred = getGaitParameters({ ...SUBJECT, gravity: planet.gravity });
    const froude = froudeNumber(TEST_SPEED, planet.gravity, LEG);
    return { ...planet, preferred, froude, walks: froude <= WALK_FROUDE_LIMIT, limit: walkSpeedLimit(SUBJECT.height_cm, planet.gravity) };
  }), []);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const set = (key: string, value: string) => setAnswers((previous) => ({ ...previous, [key]: value }));
  const checks = rows.flatMap((row) => [
    close(answers[`${row.name}-fr`] ?? '', row.froude, Math.max(0.02, 0.05 * row.froude)),
    (answers[`${row.name}-mode`] ?? '') === (row.walks ? 'walk' : 'run'),
  ]);
  const moon = rows[2];
  const transferChecks = [
    close(answers['moon-limit'] ?? '', moon.limit, 0.05),
    close(answers['support-load'] ?? '', SUBJECT.weight_kg * 9.81 * 0.5, 5),
  ];
  const allChecks = [...checks, ...transferChecks];
  const ready = rows.every((row) => answers[`${row.name}-fr`] && answers[`${row.name}-mode`]) && answers['moon-limit'] && answers['support-load'];

  return (
    <div className="lab-stack">
      <h2>Walk or run on another world?</h2>
      <p>
        A person with a {LEG.toFixed(2)} m leg (0.53 × {SUBJECT.height_cm} cm height) tries to walk at {TEST_SPEED} m/s.
        Adults usually change from walking to running near Fr = v² / (g·L) ≈ {WALK_FROUDE_LIMIT}, and walking becomes
        mechanically impossible as Fr approaches 1.
      </p>
      <div className="studio-table-scroll" tabIndex={0} aria-label="Planet calculations">
        <table>
          <thead><tr><th scope="col">World</th><th scope="col">g (m/s²)</th><th scope="col">Froude number at {TEST_SPEED} m/s</th><th scope="col">Walk or run?</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <th scope="row">{row.name}</th>
                <td>{row.gravity.toFixed(2)}</td>
                <td><input aria-label={`${row.name} Froude number`} type="number" step="any" disabled={submitted}
                  value={answers[`${row.name}-fr`] ?? ''} onChange={(event) => set(`${row.name}-fr`, event.target.value)} />
                  {submitted && <span> {row.froude.toFixed(2)}</span>}</td>
                <td><select aria-label={`${row.name} gait`} disabled={submitted} value={answers[`${row.name}-mode`] ?? ''}
                  onChange={(event) => set(`${row.name}-mode`, event.target.value)}>
                  <option value="">Choose</option><option value="walk">Walk</option><option value="run">Run or bound</option>
                </select>{submitted && <span> {row.walks ? 'Walk' : 'Run or bound'}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <label>Fastest walking speed on the Moon for this person, Fr = {WALK_FROUDE_LIMIT} (m/s)
        <input type="number" step="any" disabled={submitted} value={answers['moon-limit'] ?? ''} onChange={(event) => set('moon-limit', event.target.value)} />
      </label>
      <label>On Earth, a treadmill harness unloads 50% of this person’s weight. What force do the legs support while standing (N)?
        <input type="number" step="any" disabled={submitted} value={answers['support-load'] ?? ''} onChange={(event) => set('support-load', event.target.value)} />
      </label>
      {!submitted && <button type="button" className="btn-primary" disabled={!ready} onClick={() => {
        setSubmitted(true);
        onComplete(100 * allChecks.filter(Boolean).length / allChecks.length);
      }}>Check calculations</button>}
      {submitted && <div role="status">
        <p>Moon walking limit: √({WALK_FROUDE_LIMIT} × 1.62 × {LEG.toFixed(2)}) = {moon.limit.toFixed(2)} m/s. Static leg load with 50% unloading: {(SUBJECT.weight_kg * 9.81 * 0.5).toFixed(0)} N.</p>
        <p>
          Preferred walking in this model keeps the Froude number constant (dynamic similarity): about {rows[0].preferred.speed.toFixed(2)} m/s on Earth,
          {' '}{rows[1].preferred.speed.toFixed(2)} m/s on Mars and {rows[2].preferred.speed.toFixed(2)} m/s on the Moon, with the same step length and a
          slower cadence ({rows[0].preferred.cadence.toFixed(0)}, {rows[1].preferred.cadence.toFixed(0)} and {rows[2].preferred.cadence.toFixed(0)} steps/min).
          Astronauts on the Moon often switched to bounding gaits for this reason.
        </p>
        <p>
          Unloading on Earth is different: support pushes up on the trunk, but the swinging leg still falls under 9.81 m/s², so swing timing does not slow as it would in low gravity.
        </p>
      </div>}
    </div>
  );
}

export default function E1GravityPhysics() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Theory', xpReward: 50, component: <div className="prose">
      <h2>Gravity and walking</h2>
      <p>Walking works like an inverted pendulum: the body vaults over the stance leg. Gravity has to supply the centripetal acceleration v²/L that keeps the body on that arc, so walking needs v²/L &lt; g.</p>
      <p>The Froude number Fr = v² / (g·L) compares the two. People change from walking to running near Fr ≈ 0.5 on Earth, and in simulated reduced gravity the transition happened at slower speeds but about the same Froude number (Kram, Domingo and Ferris, 1997). Animals of different sizes moving at the same Froude number move in broadly similar ways (Alexander, 1989).</p>
      <p>This lab’s walking model uses dynamic similarity in low gravity: the same Froude number gives the same step length and a slower cadence. That is only an approximation. In simulated low gravity, people walked with nearly the same duty factor at equal Froude numbers, but their stride lengths relative to leg length differed by up to 67% (Donelan and Kram, 1997). Predicting low-gravity walking in detail needs measurements or a musculoskeletal simulation.</p>
    </div> },
    { id: 'predictions', name: 'Predictions', xpReward: 50, render: (score) => <PredictionsStep questions={PREDICTIONS} onComplete={score} /> },
    { id: 'interactive', name: 'Planetary Simulator', xpReward: 100, minScore: 60, render: (score) => <GravityLab onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Gravity Physics" keyFormula="Fr = v² / (g·L) · walk–run transition near Fr ≈ 0.5 · walking limit v = √(0.5·g·L)"
      keyConcept="Lower gravity lowers the speed at which walking must give way to running. Body-weight support on Earth reduces load but leaves gravity, and swing-leg timing, unchanged."
      moduleId="m8" badgeId="antigravity-pioneer" /> },
  ];
  return <ExperimentShell moduleId="m8" expId="gravity-physics" steps={steps} />;
}
