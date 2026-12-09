// src/modules/m2-joint-biomechanics/E3_ankle_motion.tsx
import React, { useState, useMemo, useEffect } from 'react';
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
import SignalPlot, { type SignalChannel } from '../../components/SignalPlot';
import { type AnkleCondition, type GaitData, firstStrideSamples } from '../../engine/syntheticGait';

/* ═══════════════════════════════════════════════════════
   Experiment 3 — Ankle — The Propulsion Spring
   Mobility slider changes propulsion and speed.
   ═══════════════════════════════════════════════════════ */

/* ── Results: compare ankle impairments ── */

const CONDITIONS: { id: AnkleCondition; label: string }[] = [
  { id: 'normal', label: 'Typical ankle' },
  { id: 'restricted-dorsiflexion', label: 'Stiff ankle (restricted dorsiflexion)' },
  { id: 'plantarflexor-weakness', label: 'Weak calf muscles (plantarflexor weakness)' },
  { id: 'foot-drop', label: 'Foot drop (dorsiflexor weakness)' },
  { id: 'steppage', label: 'Steppage gait (foot drop with extra hip and knee lift)' },
];

function ankleMeasures(data: GaitData) {
  const count = firstStrideSamples(data);
  const toeOff = data.events.leftTO[0] ?? Math.round(0.6 * count);
  const ankle = data.signals.ankleAngle.slice(0, count);
  return {
    dorsiflexion: Math.max(...ankle.slice(0, toeOff)),
    plantarflexion: Math.min(...ankle),
    swingMin: Math.min(...ankle.slice(toeOff + Math.round(0.3 * (count - toeOff)), count)),
    propulsion: Math.max(...data.signals.grfAP.slice(0, count)),
    power: Math.max(...data.signals.anklePower.slice(0, count)),
  };
}

function AnkleResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const [condition, setCondition] = useState<AnkleCondition>('normal');
  const [recorded, setRecorded] = useState<AnkleCondition[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [currentSample, setCurrentSample] = useState<number>(0);

  const recordings = useMemo(() => Object.fromEntries(CONDITIONS.map(({ id }) => [id, simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 400,
  }, { ankleCondition: id, speed_ms: 1.2 })])) as Record<AnkleCondition, GaitData>, [simulate]);
  const gaitData = recordings[condition];
  const measures = useMemo(() => Object.fromEntries(CONDITIONS.map(({ id }) => [id, ankleMeasures(recordings[id])])) as Record<AnkleCondition, ReturnType<typeof ankleMeasures>>, [recordings]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentSample((s) => (s + 1) % gaitData.nSamples), 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'ankleAngle', label: 'Ankle angle (°, dorsiflexion positive)', data: gaitData.signals.ankleAngle, color: '#ff7a45', visible: true },
    { id: 'reference', label: 'Typical ankle (°)', data: recordings.normal.signals.ankleAngle, color: '#8892b0', visible: condition !== 'normal', dashed: true },
  ], [gaitData, recordings, condition]);
  const powerChannels: SignalChannel[] = useMemo(() => [
    { id: 'power', label: 'Ankle power (W/kg, positive = generation)', data: gaitData.signals.anklePower, color: '#a855f7', visible: true },
    { id: 'moment', label: 'Ankle moment (N·m/kg, plantarflexor positive)', data: gaitData.signals.ankleMoment, color: '#52e5a0', visible: true, dashed: true },
  ], [gaitData]);

  // Every condition within a small margin of the smallest value is accepted, so ties do not penalise the learner.
  const smallest = (key: 'dorsiflexion' | 'propulsion' | 'swingMin', margin: number) => {
    const best = Math.min(...CONDITIONS.map(({ id }) => measures[id][key]));
    return CONDITIONS.filter(({ id }) => measures[id][key] <= best + margin).map(({ id }) => id as string);
  };
  const questions = [
    { id: 'dorsiflexion', text: 'Which condition has the smallest dorsiflexion peak in stance?', accepted: smallest('dorsiflexion', 0.5) },
    { id: 'propulsion', text: 'Which condition produces the smallest propulsive (forward) force?', accepted: smallest('propulsion', 2) },
    { id: 'swing', text: 'Which condition keeps the foot most plantarflexed in late swing?', accepted: smallest('swingMin', 0.5) },
  ];
  const allRecorded = CONDITIONS.every(({ id }) => recorded.includes(id));

  return (
    <div className="lab-stack">
      <h2>Compare ankle impairments</h2>
      <p>Record each condition, compare the measures, then answer from your table. Walking speed is fixed at 1.2 m/s.</p>
      <label>Condition
        <select value={condition} onChange={(event) => setCondition(event.target.value as AnkleCondition)}>
          {CONDITIONS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <button type="button" className="btn-secondary" disabled={recorded.includes(condition)} onClick={() => setRecorded([...recorded, condition])}>
        Record this condition
      </button>
      <GaitCanvas gaitData={gaitData} currentSample={currentSample} width={600} height={200} />
      <SignalPlot channels={channels} sampleRate={gaitData.sampleRate} windowSeconds={3} currentSample={currentSample} height={180} />
      <SignalPlot channels={powerChannels} sampleRate={gaitData.sampleRate} windowSeconds={3} currentSample={currentSample} height={160}
        plotLabel="Ankle moment and power from planar inverse dynamics" />
      <p style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>
        Power = moment × angular velocity. The large positive burst near toe-off is push-off (often called A2); the negative
        region in mid-stance is energy absorbed while the shank rotates forward over the foot. Moment comes from the ground
        reaction force acting at the centre of pressure, with the foot's own mass neglected.
      </p>
      {recorded.length > 0 && <div className="studio-table-scroll" tabIndex={0} aria-label="Recorded ankle measures">
        <table>
          <thead><tr><th scope="col">Condition</th><th scope="col">Peak dorsiflexion in stance</th><th scope="col">Peak plantarflexion</th><th scope="col">Ankle in late swing (min)</th><th scope="col">Peak propulsive force</th><th scope="col">Peak push-off power</th></tr></thead>
          <tbody>{recorded.map((id) => (
            <tr key={id}><th scope="row">{CONDITIONS.find((c) => c.id === id)?.label}</th>
              <td>{measures[id].dorsiflexion.toFixed(1)}°</td><td>{measures[id].plantarflexion.toFixed(1)}°</td>
              <td>{measures[id].swingMin.toFixed(1)}°</td><td>{measures[id].propulsion.toFixed(0)} N</td><td>{measures[id].power.toFixed(1)} W/kg</td></tr>
          ))}</tbody>
        </table>
      </div>}
      {allRecorded && questions.map((question) => (
        <label key={question.id}>{question.text}
          <select value={answers[question.id] ?? ''} disabled={submitted} onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}>
            <option value="">Choose</option>
            {CONDITIONS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          {submitted && <span> {question.accepted.includes(answers[question.id]) ? '✅' : `❌ ${question.accepted.map((id) => CONDITIONS.find((c) => c.id === id)?.label).join(' or ')}`}</span>}
        </label>
      ))}
      {allRecorded && !submitted && <button type="button" className="btn-primary" disabled={questions.some((q) => !answers[q.id])} onClick={() => {
        setSubmitted(true);
        onComplete?.(Math.round(100 * questions.filter((q) => q.accepted.includes(answers[q.id])).length / questions.length));
      }}>Check answers</button>}
    </div>
  );
}

/* ── Practice ── */

function AnklePractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [condition, setCondition] = useState<AnkleCondition>('foot-drop');
  const gaitData: GaitData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 15, speed_ms: 1.2, noise: 0.3, seed: 410,
  }, { ankleCondition: condition, speed_ms: 1.2 }), [simulate, condition]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => setCurrentSample((s) => (s + 1) % gaitData.nSamples), 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  return (
    <div className="lab-stack">
      <label>Condition
        <select value={condition} onChange={(event) => setCondition(event.target.value as AnkleCondition)}>
          {CONDITIONS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <GaitCanvas gaitData={gaitData} currentSample={currentSample} width={600} height={200} />
      <SignalPlot channels={[{ id: 'ankleAngle', label: 'Ankle (°)', data: gaitData.signals.ankleAngle, color: '#ff7a45', visible: true }]}
        sampleRate={gaitData.sampleRate} windowSeconds={3} currentSample={currentSample} height={160} />
    </div>
  );
}

/* ── Predictions ── */

function AnklePredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'fillin', id: 'ank-pred-1',
      question: 'What is the approximate peak ankle plantarflexion around toe-off in normal walking?',
      correctAnswer: 18, tolerance: 10, unit: '°',
      formula: 'Peak plantarflexion is about 15–20° just after toe-off',
      hint: 'The ankle actively pushes off the ground just before toe-off.',
    },
    {
      type: 'mc', id: 'ank-pred-2',
      question: 'A stiff ankle with restricted dorsiflexion mainly changes which part of the ankle curve?',
      options: ['The dorsiflexion peak in terminal stance', 'Knee flexion in swing only', 'Body mass', 'Sampling rate'],
      correctIndex: 0,
      explanation: 'Dorsiflexion peaks (about 10°) in terminal stance as the shank rotates forward over the planted foot. Restricted dorsiflexion limits that forward rotation, often causing early heel rise or a shorter step.',
      hint: 'When does the shank tilt furthest forward over the planted foot?',
    },
    {
      type: 'mc', id: 'ank-pred-3',
      question: 'What additional measurement is needed to estimate net ankle joint power from joint angular velocity?',
      options: ['Step count', 'Height only', 'Ankle joint moment', 'Sample index'],
      correctIndex: 2,
      explanation: 'Net joint power is joint moment multiplied by joint angular velocity.',
      hint: 'Power combines a rotational effort with a rotation rate.',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict the ankle-angle sign and relate angular motion to joint power.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E3AnkleMotion(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="Ankle — The Propulsion Spring"
          body={`The ankle plantarflexes slightly after initial contact as the foot lowers to the ground, then dorsiflexes to about 10° in mid- and terminal stance as the shank rotates forward over the foot. The calf muscle–tendon unit lengthens under load during this period and stores elastic energy in the Achilles tendon. At push-off the ankle plantarflexes to about 15–20° near toe-off and the plantarflexors produce the largest burst of positive joint power in the walking stride.

Joint power is the product of joint moment and angular velocity, so a joint angle trace alone cannot show power; an inverse-dynamics model with ground reaction forces is needed. Restricted dorsiflexion, plantarflexor weakness and dorsiflexor weakness (foot drop) each change this pattern in characteristic ways.`}

        />
      ),
    },
    {
      id: 'predictions', name: 'Predictions', xpReward: 20,
      render: (reportScore) => <AnklePredictions onComplete={reportScore} />,
    },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => <MaterialsStep onComplete={reportScore} requiredPlacements={[{ sensorId: 'imu-foot', zone: 'LEFT_FOOT' }]} />,
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Observe Push-Off', description: 'Watch the animation around toe-off. Notice the rapid ankle plantarflexion during push-off.', icon: '🦶' },
          { id: 'p2', title: 'Choose a condition', description: 'Switch between a typical ankle, a stiff ankle, weak calf muscles and foot drop.', icon: '🔧' },
          { id: 'p3', title: 'Compare angle with force', description: 'Compare the dorsiflexion peak, push-off plantarflexion, late-swing position and propulsive force.', icon: '⚡' },
          { id: 'p4', title: 'Record all five', description: 'Record each of the five conditions, then use your table to answer three questions.', icon: '📝' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <AnkleResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: <PracticeStep simulationComponent={<AnklePractice />} />,
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'ank-ref-1', predictionKey: 'ank-pred-1', question: 'Peak plantarflexion', actualValue: '~18', unit: '°', explanation: 'The baseline trace reaches its minimum near late stance. Negative values denote plantarflexion.' },
          { id: 'ank-ref-2', predictionKey: 'ank-pred-2', question: 'Effect of restricted dorsiflexion', actualValue: 'Terminal-stance dorsiflexion peak', unit: '', explanation: 'Restricted dorsiflexion caps the terminal-stance peak, limiting forward rotation of the shank over the foot.' },
          { id: 'ank-ref-3', predictionKey: 'ank-pred-3', question: 'What else is needed to calculate joint power?', actualValue: 'Joint moment', unit: '', explanation: 'Angle alone gives neither joint moment nor power.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="Ankle — The Propulsion Spring"
          keyFormula="Joint power = joint moment × angular velocity"
          keyConcept="A stiff ankle caps terminal-stance dorsiflexion; weak calf muscles allow excess dorsiflexion and reduce push-off and propulsion; foot drop leaves the foot plantarflexed in swing and at contact."
          moduleId="m2" expId="ankle-motion"
          nextExpPath="/experiment/m2/angle-angle-diagrams"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m2" expId="ankle-motion" steps={steps} />;
}

export default E3AnkleMotion;
