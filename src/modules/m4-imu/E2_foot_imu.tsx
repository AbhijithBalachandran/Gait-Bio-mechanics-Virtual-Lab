// src/modules/m4-imu/E2_foot_imu.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { firstStrideSamples } from '../../engine/syntheticGait';
import { extremeIndex } from '../../engine/gaitPhysics';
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

/* ═══════════════════════════════════════════════════════
   Experiment 2 — IMU Signals at the Foot
   AccZ spike at heel strike, GyroY peak during swing,
   near-static stance. Student marks events on signal.
   ═══════════════════════════════════════════════════════ */

/* ── Event marker targets (% of gait cycle) ── */

function FootIMUResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const data = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 12, seed: 720,
  }, { segment: 'foot' }), [simulate]);
  const count = firstStrideSamples(data);
  const toeOff = Math.round(count * data.params.stanceRatio);
  const targets = [
    { label: 'Vertical acceleration peak near initial contact', sample: extremeIndex(data.signals.accZ, 0, Math.max(2, Math.round(toeOff * .15)), 'max') },
    { label: 'Toe-off at the end of the displayed stance interval', sample: toeOff },
    { label: 'Largest positive swing angular velocity', sample: extremeIndex(data.signals.gyroY, toeOff, count, 'max') },
  ];
  const [sample, setSample] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const tolerance = Math.round(data.sampleRate * .05);
  const channels: SignalChannel[] = [
    { id: 'accZ', label: 'AccZ (m/s²)', data: data.signals.accZ.slice(0, count), color: '#4f8cff', visible: true },
    { id: 'gyroY', label: 'GyroY (°/s)', data: data.signals.gyroY.slice(0, count), color: '#ffa940', visible: true },
  ];

  return (
    <div className="lab-stack">
      <h2>Mark features on one synchronized recording</h2>
      <p>Use the cursor to mark each landmark. The model reference window is ±50 ms.</p>
      <GaitCanvas gaitData={data} currentSample={sample} width={600} height={170} />
      <SignalPlot channels={channels} sampleRate={data.sampleRate} windowSeconds={data.params.cycleTime} currentSample={sample} />
      <label>Cursor {(sample / data.sampleRate).toFixed(2)} s
        <input type="range" min={0} max={count - 1} value={sample} onChange={(event) => setSample(Number(event.target.value))} />
      </label>
      <p>{sample < toeOff ? 'Stance' : 'Swing'} · current sample {sample}</p>
      {marks.length < targets.length && (
        <button className="btn-primary" type="button" onClick={() => setMarks([...marks, sample])}>Mark {targets[marks.length].label}</button>
      )}
      <ul>{marks.map((mark, index) => (
        <li key={targets[index].label}>{targets[index].label}: {(mark / data.sampleRate).toFixed(2)} s
          {submitted && ` · reference ${(targets[index].sample / data.sampleRate).toFixed(2)} s`}
        </li>
      ))}</ul>
      {!submitted && marks.length === targets.length && <button className="btn-primary" type="button" onClick={() => {
        setSubmitted(true);
        const correct = marks.filter((mark, index) => Math.abs(mark - targets[index].sample) <= tolerance).length;
        onComplete?.(100 * correct / targets.length);
      }}>Check markers</button>}
    </div>
  );
}

/* ── Practice ── */

function FootIMUPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const gaitData = useMemo(() => simulate({
    height_cm: 168, weight_kg: 65, sex: 'female', age: 30,
    distance_m: 10, speed_ms: 0.9 + Math.random() * 0.8, noise: 0.4, seed: 730,
  }, { speed_ms: 0.9 + Math.random() * 0.8 }), [simulate]);
  const [currentSample, setCurrentSample] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setCurrentSample((s) => (s + 1) % gaitData.nSamples), 10);
    return () => clearInterval(t);
  }, [gaitData.nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'accZ', label: 'AccZ', data: gaitData.signals.accZ, color: '#4f8cff', visible: true },
    { id: 'gyroY', label: 'GyroY', data: gaitData.signals.gyroY, color: '#ffa940', visible: true },
  ], [gaitData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '0.75rem', background: 'rgba(255,169,64,0.15)', border: '1px solid rgba(255,169,64,0.3)', color: 'var(--amber)' }}>
        ⚡ Mystery subject — different speed + noise=0.4. Identify heel strikes and swing peaks.
      </div>
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={4} currentSample={currentSample} height={180} showPhaseMarkers />
    </div>
  );
}

/* ── Predictions ── */

function FootIMUPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'mc', id: 'fimu-pred-1',
      question: 'During which gait phase does AccZ spike highest on a foot-mounted IMU?',
      options: ['Heel Strike', 'Mid Stance', 'Toe Off', 'Swing'],
      correctIndex: 0,
      explanation: 'This simulation produces a vertical acceleration transient near initial contact.',
      hint: 'Think about the moment of maximum impact force — when does the foot first contact the ground?',
    },
    {
      type: 'mc', id: 'fimu-pred-2',
      question: 'Which signal measures rotation about the modeled sagittal axis?',
      options: ['AccZ', 'AccX', 'GyroY', 'Vertical GRF'],
      correctIndex: 2,
      explanation: 'GyroY represents angular velocity about the sensor’s modeled sagittal rotation axis.',
      hint: 'Choose an angular velocity channel.',
    },
    {
      type: 'mc', id: 'fimu-pred-3',
      question: 'During mid-stance, the foot IMU signal is approximately?',
      options: ['At maximum amplitude', 'Near-static / minimal motion', 'Oscillating rapidly', 'Zero in all axes'],
      correctIndex: 1,
      explanation: 'Around foot-flat, the model shows a quieter interval with low angular velocity and AccZ near the gravity baseline.',
      hint: 'The foot is not moving during this phase — it\'s weight-bearing.',
    },
  ];
  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict the foot IMU signal characteristics before running the experiment.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E2FootIMU(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="IMU Signals at the Foot"
          body={`The modeled foot accelerometer shows a brief transient near initial contact. Around foot-flat, the signal is quieter and includes the projection of gravity. Foot rotation during swing produces larger angular velocity in the modeled sagittal gyroscope channel. Peak amplitude and event timing depend on speed, sensor orientation, and the model or measurement setup.`}

        />
      ),
    },
    { id: 'predictions', name: 'Predictions', xpReward: 20, render: (reportScore) => <FootIMUPredictions onComplete={reportScore} /> },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => <MaterialsStep onComplete={reportScore} requiredPlacements={[{ sensorId: 'imu-foot', zone: 'LEFT_FOOT' }]} />,
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Read the two signals', description: 'Use the vertical acceleration and sagittal angular velocity traces with the synchronized animation.', icon: '📡' },
          { id: 'p2', title: 'Find the Heel Strike Spike', description: 'Look for the first sharp vertical acceleration peak near initial contact.', icon: '💥' },
          { id: 'p3', title: 'Find the Swing GyroY Peak', description: 'Find the largest positive GyroY value in the displayed swing interval.', icon: '🔄' },
          { id: 'p4', title: 'Mark Events by Clicking', description: 'Move the cursor slider and use the marker button for each feature. The stance-to-swing boundary marks toe-off.', icon: '🎯' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <FootIMUResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<FootIMUPractice />}
        />
      ),
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'r1', predictionKey: 'fimu-pred-1', question: 'AccZ spikes highest during?', actualValue: 'Heel Strike', unit: '', explanation: 'The modeled vertical acceleration transient is an example of a feature near initial contact.' },
          { id: 'r2', predictionKey: 'fimu-pred-2', question: 'Which channel measures sagittal angular velocity?', actualValue: 'GyroY', unit: '', explanation: 'This gyroscope channel measures angular velocity in degrees per second.' },
          { id: 'r3', predictionKey: 'fimu-pred-3', question: 'Signal during mid-stance?', actualValue: 'Near-static', unit: '', explanation: 'Near foot-flat, the modeled angular velocity is small and AccZ is near the gravity baseline.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="IMU Signals at the Foot"
          keyFormula="Initial contact → AccZ transient · Swing rotation → GyroY features"
          keyConcept="Foot IMU signals can help locate impact, swing rotation, and contact timing. Performance depends on mounting, speed, signal features, and the reference used to verify events."
          moduleId="m4"
          expId="foot-imu"
          nextExpPath="/experiment/m4/shank-thigh-imu"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m4" expId="foot-imu" steps={steps} />;
}

export default E2FootIMU;
