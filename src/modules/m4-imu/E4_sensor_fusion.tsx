// src/modules/m4-imu/E4_sensor_fusion.tsx
import React, { useState, useMemo } from 'react';
import { useLabSimulation } from '../../hooks/useLabSimulation';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import ContextStep from '../../steps/ContextStep';
import MaterialsStep from '../../steps/MaterialsStep';
import ProtocolStep from '../../steps/ProtocolStep';
import PracticeStep from '../../steps/PracticeStep';
import ReflectionStep from '../../steps/ReflectionStep';
import SummaryStep from '../../steps/SummaryStep';
import QuizEngine, { type QuizQuestion } from '../../components/QuizEngine';
import SignalPlot, { type SignalChannel } from '../../components/SignalPlot';
import { complementaryFilter, addSensorNoise } from '../../engine/imuSimulator';

/* ═══════════════════════════════════════════════════════
   Experiment 4 — Sensor Fusion
   Raw gyro (drifting), raw accel (noisy), fused output.
   Alpha slider shows drift-noise tradeoff.
   Badge: fusion-engineer (if alpha within 0.03 of 0.96)
   ═══════════════════════════════════════════════════════ */

/* ── Signal generation ── */

function useFusionSignals(alpha: number) {
  const simulate = useLabSimulation();
  const inputs = useMemo(() => {
    const base = simulate({ height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 12 }, { noise: 0 });
    const sampleRate = base.sampleRate;
    const reference = base.signals.hipAngle.slice(0, 8 * sampleRate).map((hip, i) => hip - base.signals.kneeAngle[i]);
    const accelAngle = addSensorNoise(reference, 8, 444);
    const rate = reference.map((angle, i) => i ? (angle - reference[i - 1]) * sampleRate : 0);
    const gyroRate = addSensorNoise(rate, 18, 555).map((rate) => rate + 1.2);
    const estimate = (weight: number) => complementaryFilter(accelAngle, gyroRate, weight, sampleRate);
    const error = (values: number[]) => Math.sqrt(values.reduce((sum, value, i) => sum + (value - reference[i]) ** 2, 0) / reference.length);
    const bestError = Math.min(...Array.from({ length: 101 }, (_, i) => error(estimate(i / 100))));
    const gyroOnly = estimate(1);
    const accelError = error(accelAngle);
    const gyroError = error(gyroOnly);
    return { estimate, error, bestError, accelAngle, gyroOnly, reference, sampleRate, accelError, gyroError };
  }, [simulate]);
  const fused = inputs.estimate(alpha);
  return { ...inputs, fused, fusedError: inputs.error(fused) };
}

function SensorFusionResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const [alpha, setAlpha] = useState(.5);
  const [submitted, setSubmitted] = useState(false);
  const { reference, accelAngle, gyroOnly, fused, sampleRate, fusedError, accelError, gyroError, bestError } = useFusionSignals(alpha);
  const baseline = Math.min(accelError, gyroError);
  const improvement = baseline - bestError;
  const score = improvement > .0001 ? Math.max(0, Math.min(100, 100 * (baseline - fusedError) / improvement))
    : fusedError <= bestError + .0001 ? 100 : 0;
  const channels: SignalChannel[] = [
    { id: 'reference', label: 'Reference angle (°)', data: reference, color: '#4f8cff', visible: true },
    { id: 'accelerometer', label: 'Accelerometer angle (°)', data: accelAngle, color: '#ffa940', visible: true },
    { id: 'gyro', label: 'Integrated gyro angle (°)', data: gyroOnly, color: '#ff5252', visible: true },
    { id: 'fused', label: 'Fused angle (°)', data: fused, color: '#52e5a0', visible: true },
  ];
  return (
    <div className="lab-stack">
      <h2>Tune the complementary filter</h2>
      <p>Both gyro-based estimates receive the same noisy, biased rate. Tune the weight to reduce error against the reference angle.</p>
      <label>Gyro weight α = {alpha.toFixed(2)}
        <input type="range" min={0} max={1} step={.01} value={alpha} disabled={submitted} onChange={(event) => setAlpha(Number(event.target.value))} />
      </label>
      <SignalPlot channels={channels} sampleRate={sampleRate} windowSeconds={reference.length / sampleRate} />
      <p>RMS angle error · Accelerometer {accelError.toFixed(2)}° · Gyro {gyroError.toFixed(2)}° · Fused {fusedError.toFixed(2)}°</p>
      <p>Score {Math.round(score)}% of the achievable error reduction with this recording and slider.</p>
      {!submitted && <button type="button" className="btn-primary" onClick={() => { setSubmitted(true); onComplete?.(score); }}>Submit filter settings</button>}
    </div>
  );
}

function FusionPractice(): React.JSX.Element {
  const [alpha, setAlpha] = useState(0.5);
  const { accelAngle, gyroOnly, fused, sampleRate } = useFusionSignals(alpha);

  const allChannels: SignalChannel[] = useMemo(() => [
    { id: 'gyro', label: 'Gyro Only', data: gyroOnly, color: '#ff5252', visible: true },
    { id: 'accel', label: 'Accel Only', data: accelAngle, color: '#ffa940', visible: true },
    { id: 'fused', label: 'Fused', data: fused, color: '#52e5a0', visible: true },
  ], [gyroOnly, accelAngle, fused]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="lab-phone-row" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text2)', minWidth: '32px' }}>α:</span>
        <input type="range" aria-label="Gyroscope weight alpha" min={0.1} max={0.99} step={0.01} value={alpha}
          onChange={(e) => setAlpha(parseFloat(e.target.value))}
          style={{ flex: 1, accentColor: 'var(--teal)' }} />
        <span style={{ fontSize: '0.75rem', fontFamily: 'var(--mono)', color: 'var(--teal)', minWidth: '36px' }}>{alpha.toFixed(2)}</span>
      </div>
      <SignalPlot channels={allChannels} sampleRate={sampleRate} windowSeconds={4} height={200} />
    </div>
  );
}

/* ── Predictions ── */

function FusionPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'mc', id: 'fuse-pred-1',
      question: 'Gyroscope drift over time is primarily caused by?',
      options: ['Measurement noise', 'Integration error', 'Temperature changes', 'Battery drain'],
      correctIndex: 1,
      explanation: 'Integrating angular velocity to get angle accumulates every error in the rate. A constant bias grows into an angle error proportional to time (linear drift), while random noise grows more slowly, as a random walk proportional to √time.',
      hint: 'When you add up (integrate) small errors repeatedly, what happens to the total error?',
    },
    {
      type: 'fillin', id: 'fuse-pred-2',
      question: 'If alpha = 0.98, what percentage does the gyroscope contribute to the fused angle? (enter as %)',
      correctAnswer: 98, tolerance: 2, unit: '%',
      formula: 'angle = α × gyro_angle + (1-α) × accel_angle → α = 0.98 → 98% gyro',
      hint: 'Alpha directly defines the gyro weight in the complementary filter formula.',
    },
    {
      type: 'mc', id: 'fuse-pred-3',
      question: 'A higher alpha (closer to 1.0) leads to greater reliance on which sensor?',
      options: ['Accelerometer', 'Gyroscope', 'Magnetometer', 'All equally'],
      correctIndex: 1,
      explanation: 'α is the gyroscope weight. At α=0.99, 99% of the output comes from gyroscope integration. This gives smooth but eventually drifting angles.',
      hint: 'Look at the formula: angle = α × (gyro_contribution) + (1-α) × (accel_contribution)',
    },
  ];
  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict the behavior of complementary filter sensor fusion.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E4SensorFusion(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="Sensor Fusion — Combining Accelerometer and Gyroscope"
          body={`A gyroscope measures angular velocity. Integrating that velocity estimates orientation changes and accumulates measurement error. A constant bias produces angle drift proportional to time.

When motion-related accelerations are small, the accelerometer can estimate tilt from gravity. During gait, translational accelerations can disrupt that estimate.

The complementary filter blends the integrated gyro estimate with the accelerometer tilt estimate. It applies weight α to the gyro prediction and 1−α to the accelerometer estimate. The resulting error depends on sensor bias, motion, and sampling rate.

The Kalman filter is the more advanced alternative — it uses a full probability model to optimally weight sensors based on their noise characteristics. The relative performance depends on the signal and estimator assumptions.`}

        />
      ),
    },
    { id: 'predictions', name: 'Predictions', xpReward: 20, render: (reportScore) => <FusionPredictions onComplete={reportScore} /> },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => <MaterialsStep onComplete={reportScore} requiredPlacements={[{ sensorId: 'imu-shank', zone: 'LEFT_SHANK' }]} />,
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Compare the estimates', description: 'Compare gyro-only, accelerometer-only and fused estimates with the simulated reference angle.', icon: '📊' },
          { id: 'p2', title: 'Try a low gyro weight', description: 'Lower alpha to give the accelerometer tilt estimate more weight.', icon: '🔴' },
          { id: 'p3', title: 'Try a high gyro weight', description: 'Raise alpha to give the integrated gyro prediction more weight.', icon: '🟡' },
          { id: 'p4', title: 'Minimize error on this recording', description: 'Compare the root-mean-square angle errors and submit a setting that performs well on this simulated recording.', icon: '🎯' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <SensorFusionResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<FusionPractice />}
        />
      ),
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'r1', predictionKey: 'fuse-pred-1', question: 'Gyroscope drift is caused by?', actualValue: 'Accumulated error', unit: '', explanation: 'Integration accumulates angular velocity error. A constant gyro bias causes angle error to grow linearly.' },
          { id: 'r2', predictionKey: 'fuse-pred-2', question: 'Alpha=0.98 → gyro contribution?', actualValue: '98', unit: '%', explanation: 'In the complementary filter, alpha directly sets gyro weight. At α=0.98: 98% from gyroscope (smooth short-term) + 2% from accelerometer (slow drift correction).' },
          { id: 'r3', predictionKey: 'fuse-pred-3', question: 'Higher alpha → more reliance on?', actualValue: 'Gyroscope', unit: '', explanation: 'Alpha weights the gyro-based prediction. A higher setting reduces the correction from the accelerometer at each sample.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="Sensor Fusion — Complementary Filter"
          keyFormula="angle = α×(angle + gyro×Δt) + (1−α)×accel_angle · time constant τ = α·Δt/(1−α) (≈0.49 s for α = 0.98 at 100 Hz)"
          keyConcept="The filter trusts the gyro for changes faster than τ and the accelerometer tilt for slower drift. The same α gives a different τ at a different sample rate, so report τ, not just α."
          badgeId="fusion-engineer"
          moduleId="m4"
          expId="sensor-fusion"
          nextExpPath="/experiment/m4/signal-processing"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m4" expId="sensor-fusion" steps={steps} />;
}

export default E4SensorFusion;
