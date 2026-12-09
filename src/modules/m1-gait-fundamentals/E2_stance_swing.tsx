// src/modules/m1-gait-fundamentals/E2_stance_swing.tsx
import React, { useState, useCallback, useMemo } from 'react';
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
import { type GaitData, walkSpeedLimit } from '../../engine/syntheticGait';
import { motion } from 'framer-motion';

/* ═══════════════════════════════════════════════════════
   Experiment 2 — Stance vs Swing Timing
   Interactive: Speed slider → ratio changes
   Student predicts stance% before each speed change
   ═══════════════════════════════════════════════════════ */

/* ── Results: Predict-then-reveal ratio game ── */

const RESULT_SPEEDS = [0.6, 1.0, 1.4, 1.8];
const MAX_WALK_SPEED = Math.floor(walkSpeedLimit(170) * 10) / 10;

function StanceSwingResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const [speed, setSpeed] = useState<number>(RESULT_SPEEDS[0]);
  const [prediction, setPrediction] = useState<string>('');
  const [revealed, setRevealed] = useState<boolean>(false);
  const [history, setHistory] = useState<{ speed: number; predicted: number; actual: number; error: number }[]>([]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  const gaitData: GaitData = useMemo(() => {
    return simulate({
      height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
      distance_m: 10, speed_ms: speed, noise: 0.15, seed: 55,
    }, { speed_ms: speed });
  }, [simulate, speed]);

  const stancePct = gaitData.params.stanceRatio * 100;
  const swingPct = gaitData.params.swingRatio * 100;
  
  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % gaitData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'fsrHeel', label: 'FSR Heel (Stance)', data: gaitData.signals.fsrHeel, color: '#4f8cff', visible: true },
    { id: 'fsrToe', label: 'FSR Toe (Push-off)', data: gaitData.signals.fsrToe, color: '#ffa940', visible: true },
  ], [gaitData]);

  const handlePredict = useCallback((): void => {
    const predicted = parseFloat(prediction);
    if (isNaN(predicted)) return;
    const error = Math.abs(predicted - stancePct);
    setHistory((prev) => [...prev, {
      speed,
      predicted,
      actual: Math.round(stancePct * 10) / 10,
      error: Math.round(error * 10) / 10,
    }]);
    setRevealed(true);
  }, [prediction, stancePct, speed]);

  const handleNextSpeed = useCallback((): void => {
    setRevealed(false);
    setPrediction('');
    const next = RESULT_SPEEDS.find((value) => value > speed + 1e-9);
    if (next !== undefined) setSpeed(next);
    else {
      // All done
      const avgError = history.length > 0
        ? history.reduce((s, h) => s + h.error, 0) / history.length
        : 50;
      const score = Math.max(0, Math.round(100 - avgError * 2));
      onComplete?.(score);
    }
  }, [speed, history, onComplete]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Speed slider */}
      <div className="lab-phone-row" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text2)', fontWeight: 600 }}>Speed:</label>
        <input type="range" aria-label="Walking speed (m/s)" min={0.5} max={MAX_WALK_SPEED} step={0.1} value={speed}
          onChange={(e) => { setSpeed(Number(e.target.value)); setRevealed(false); setPrediction(''); }}
          style={{ flex: 1, accentColor: 'var(--accent)' }} />
        <span style={{
          fontSize: '0.875rem', fontWeight: 700, fontFamily: 'var(--mono)',
          color: 'var(--accent)',
        }}>
          {speed.toFixed(1)} m/s
        </span>
      </div>

      {/* Animation */}
      <GaitCanvas gaitData={gaitData} speed={speed} width={600} height={240} />

      {/* Stance/Swing bar chart */}
      <div className="lab-phone-row" style={{
        display: 'flex', borderRadius: '10px', overflow: 'hidden', height: '48px',
        border: '1px solid var(--border)',
      }}>
        <div className="lab-phone-row" style={{
          width: `${stancePct}%`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, #4f8cff30, #4f8cff15)',
          fontSize: '0.8125rem', fontWeight: 700, color: '#4f8cff', fontFamily: 'var(--mono)',
          transition: 'width 0.5s ease',
        }}>
          Stance {revealed ? `${stancePct.toFixed(1)}%` : '???'}
        </div>
        <div className="lab-phone-row" style={{
          width: `${swingPct}%`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, #00d4aa30, #00d4aa15)',
          fontSize: '0.8125rem', fontWeight: 700, color: '#00d4aa', fontFamily: 'var(--mono)',
          transition: 'width 0.5s ease',
        }}>
          Swing {revealed ? `${swingPct.toFixed(1)}%` : '???'}
        </div>
      </div>

      <p style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>
        Double support {revealed ? `${(gaitData.params.doubleSupport * 100).toFixed(1)}% of the cycle` : 'hidden until you predict'}.
        The lab models walking only: above about {MAX_WALK_SPEED.toFixed(1)} m/s (Froude number ≈ 0.5 for this leg length) most adults change to running.
      </p>

      {/* Prediction input */}
      {!revealed && (
        <div className="lab-phone-row" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text2)' }}>
            Predict stance %:
          </span>
          <input
            type="number" min={0} max={100} step={0.1}
            value={prediction}
            onChange={(e) => setPrediction(e.target.value)}
            placeholder="e.g. 60"
            style={{ width: '100px' }}
          />
          <button className="btn-primary" onClick={handlePredict}
            disabled={prediction === ''} style={{ padding: '8px 20px' }}>
            Reveal →
          </button>
        </div>
      )}

      {/* Reveal result */}
      {revealed && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            padding: '14px 18px', borderRadius: '10px',
            background: 'var(--card)', border: '1px solid var(--border)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '0.6875rem', color: 'var(--text3)', marginBottom: '4px' }}>Your prediction</div>
            <div style={{ fontSize: '1.125rem', fontWeight: 700, fontFamily: 'var(--mono)', color: 'var(--accent)' }}>
              {prediction}%
            </div>
          </div>
          <div style={{ fontSize: '1.5rem', color: 'var(--text3)' }}>vs</div>
          <div>
            <div style={{ fontSize: '0.6875rem', color: 'var(--text3)', marginBottom: '4px' }}>Actual</div>
            <div style={{ fontSize: '1.125rem', fontWeight: 700, fontFamily: 'var(--mono)', color: 'var(--teal)' }}>
              {stancePct.toFixed(1)}%
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.6875rem', color: 'var(--text3)', marginBottom: '4px' }}>Error</div>
            <div style={{
              fontSize: '1.125rem', fontWeight: 700, fontFamily: 'var(--mono)',
              color: Math.abs(parseFloat(prediction) - stancePct) <= 5 ? 'var(--teal)' : 'var(--red)',
            }}>
              ±{Math.abs(parseFloat(prediction) - stancePct).toFixed(1)}%
            </div>
          </div>
          <button className="btn-secondary" onClick={handleNextSpeed} style={{ padding: '8px 16px' }}>
            Next Speed →
          </button>
        </motion.div>
      )}

      {/* Signal plot */}
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={160} />

      {/* History */}
      {history.length > 0 && (
        <div style={{
          background: 'var(--card)', borderRadius: '10px', border: '1px solid var(--border)', padding: '14px',
        }}>
          <div style={{ fontSize: '0.6875rem', color: 'var(--text3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '8px' }}>
            Prediction History
          </div>
          {history.map((h, i) => (
            <div className="lab-phone-row" key={i} style={{
              display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem',
              padding: '4px 0', borderBottom: i < history.length - 1 ? '1px solid var(--border)' : 'none',
            }}>
              <span style={{ color: 'var(--text2)' }}>{h.speed.toFixed(1)} m/s</span>
              <span style={{ fontFamily: 'var(--mono)', color: 'var(--accent)' }}>Predicted: {h.predicted}%</span>
              <span style={{ fontFamily: 'var(--mono)', color: 'var(--teal)' }}>Actual: {h.actual}%</span>
              <span style={{
                fontFamily: 'var(--mono)', fontWeight: 600,
                color: h.error <= 5 ? 'var(--teal)' : 'var(--red)',
              }}>
                ±{h.error}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Practice: Find target stance% ── */

function StanceSwingPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [targetStance, setTargetStance] = useState<number>(55);
  const [speed, setSpeed] = useState<number>(1.2);
  const [round, setRound] = useState<number>(1);
  const [submitted, setSubmitted] = useState<boolean>(false);

  const gaitData: GaitData = useMemo(() => {
    return simulate({
      height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
      distance_m: 10, speed_ms: speed, noise: 0.2, seed: 77 + round,
    }, { speed_ms: speed, seed: 77 + round });
  }, [simulate, speed, round]);

  const actualStance = gaitData.params.stanceRatio * 100;

  // New target each round
  React.useEffect(() => {
    const targets = [60, 62.5, 61, 63.5, 61.5];
    setTargetStance(targets[(round - 1) % targets.length]);
    setSubmitted(false);
    setSpeed(1.2);
  }, [round]);

  const handleSubmit = useCallback((): void => {
    setSubmitted(true);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="lab-phone-row" style={{
        padding: '12px 18px', borderRadius: '10px',
        background: 'var(--accent)15', border: '1px solid var(--accent)30',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span style={{ fontSize: '0.8125rem', color: 'var(--text)' }}>
          Round {round}/5 — Find speed for <strong style={{ color: 'var(--accent)' }}>
          {targetStance}%</strong> stance
        </span>
        {submitted && round < 5 && (
          <button className="btn-secondary" onClick={() => setRound((r) => r + 1)}
            style={{ padding: '6px 14px', fontSize: '0.75rem' }}>
            Next Round →
          </button>
        )}
      </div>

      <div className="lab-phone-row" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>Adjust speed:</label>
        <input type="range" aria-label="Walking speed (m/s)" min={0.5} max={MAX_WALK_SPEED} step={0.05} value={speed}
          onChange={(e) => { setSpeed(Number(e.target.value)); setSubmitted(false); }}
          style={{ flex: 1, accentColor: 'var(--accent)' }} />
        <span style={{ fontSize: '0.875rem', fontFamily: 'var(--mono)', color: 'var(--accent)', minWidth: '60px' }}>
          {speed.toFixed(2)} m/s
        </span>
        {!submitted && (
          <button className="btn-primary" onClick={handleSubmit} style={{ padding: '8px 16px' }}>Lock In</button>
        )}
      </div>

      {submitted && (
        <div style={{
          padding: '12px', borderRadius: '8px', textAlign: 'center',
          background: Math.abs(actualStance - targetStance) <= 1 ? '#52e5a015' : '#ff525215',
          border: `1px solid ${Math.abs(actualStance - targetStance) <= 1 ? '#52e5a040' : '#ff525240'}`,
        }}>
          <span style={{
            fontSize: '0.875rem', fontWeight: 600,
            color: Math.abs(actualStance - targetStance) <= 1 ? 'var(--teal)' : 'var(--red)',
          }}>
            Actual stance: {actualStance.toFixed(1)}% (Target: {targetStance}%) —
            Error: ±{Math.abs(actualStance - targetStance).toFixed(1)}%
            {Math.abs(actualStance - targetStance) <= 1 ? ' ✓' : ' ✗'}
          </span>
        </div>
      )}

      <GaitCanvas gaitData={gaitData} speed={speed} width={600} height={200} />
    </div>
  );
}

/* ── Predictions ── */

function StanceSwingPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'mc',
      id: 'ss-pred-1',
      question: 'If walking speed doubles, does the stance phase percentage increase or decrease?',
      options: ['Increase', 'Stay the same', 'Decrease', 'Double'],
      correctIndex: 2,
      explanation: 'As walking speed increases, stance phase percentage decreases as the fraction of the cycle spent in contact typically decreases.',
      hint: 'Faster walking shortens the time each foot spends on the ground relative to the whole stride.',
    },
    {
      type: 'mc',
      id: 'ss-pred-2',
      question: 'Adults usually change from walking to running near which Froude number (speed² ÷ gravity × leg length)?',
      options: ['0.1', '0.5', '1.0', '2.0'],
      correctIndex: 1,
      explanation: 'The preferred walk–run transition occurs near Fr ≈ 0.5, about 2 m/s for a 0.9 m leg on Earth. Individuals vary.',
      hint: 'At Fr = 1 the centripetal requirement of vaulting over the stance leg equals gravity, so walking becomes impossible before that.',
    },
    {
      type: 'fillin',
      id: 'ss-pred-3',
      question: 'Estimate the stance time (seconds) at 1.0 m/s with a cadence of 110 steps/min.',
      correctAnswer: 0.65,
      tolerance: 5,
      unit: 'seconds',
      formula: 'Cycle time = 60/(110/2) = 1.09s → Stance = 1.09 × 0.6 = 0.65s',
      hint: 'First calculate cycle time from cadence, then multiply by the stance fraction (about 60%).',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>
        Predict how stance and swing timing respond to speed changes.
      </p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E2StanceSwing(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context',
      name: 'Context',
      xpReward: 10,
      component: (
        <ContextStep
          title="Stance vs Swing Timing"
          body={`The stance phase is the weight-bearing period when the foot contacts the ground, providing body weight support and propulsive force. It consists of loading response, mid-stance, terminal stance, and pre-swing. The swing phase advances the limb forward through the air, consisting of initial, mid, and terminal swing.

The stance-to-swing ratio is speed-dependent. Stance is about 60–62% of the cycle at 1.2 m/s and falls by about 0.3 percentage points for every 0.1 m/s faster (Hebenstreit et al., 2015), so the change across normal walking speeds is only a few percentage points. Double support shrinks as stance shortens. Most adults change to running near a Froude number of 0.5 (about 2 m/s for a 0.9 m leg), where double support would vanish; this lab models walking only.

Comparing left and right contact times describes the pattern. Interpreting the cause requires other measurements and context.`}
        />
      ),
    },
    {
      id: 'predictions',
      name: 'Predictions',
      xpReward: 20,
      render: (reportScore) => <StanceSwingPredictions onComplete={reportScore} />,
    },
    {
      id: 'materials',
      name: 'Materials',
      xpReward: 30,
      render: (reportScore) => (
        <MaterialsStep onComplete={reportScore}
          requiredPlacements={[
            { sensorId: 'imu-foot', zone: 'LEFT_FOOT' },
            { sensorId: 'imu-shank', zone: 'LEFT_SHANK' },
          ]}
        />
      ),
    },
    {
      id: 'protocol',
      name: 'Protocol',
      xpReward: 20,
      component: (
        <ProtocolStep
          steps={[
            { id: 'p1', title: 'Observe the Bar Chart', description: 'Watch the stance/swing ratio bar update in real-time. The blue bar shows stance percentage and the green bar shows swing percentage.', icon: '📊' },
            { id: 'p2', title: 'Change Walking Speed', description: `Use the speed slider to vary walking speed from 0.5 to ${MAX_WALK_SPEED.toFixed(1)} m/s. Watch how the stance/swing ratio changes at each speed.`, icon: '🎚️' },
            { id: 'p3', title: 'Watch the Ratio Change', description: 'As speed increases, stance percentage decreases, swing percentage increases and double support shrinks.', icon: '👁️' },
            { id: 'p4', title: 'Predict Before Revealing', description: 'In the Results step, you must predict the stance percentage at each speed BEFORE the answer is revealed. Your accuracy determines your score.', icon: '🔮' },
          ]}
        />
      ),
    },
    {
      id: 'results',
      name: 'Results',
      xpReward: 100,
      minScore: 60,
      render: (reportScore) => <StanceSwingResults onComplete={reportScore} />,
    },
    {
      id: 'practice',
      name: 'Practice',
      xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<StanceSwingPractice />}
        />
      ),
    },
    {
      id: 'reflection',
      name: 'Reflection',
      xpReward: 20,
      component: (
        <ReflectionStep
          questions={[
            {
              id: 'ss-ref-1',
              predictionKey: 'ss-pred-1',
              question: 'Effect of speed on stance%',
              actualValue: 'Decreases',
              unit: '',
              explanation: 'Measured stance falls by about 0.3 percentage points per 0.1 m/s (Hebenstreit et al., 2015), and the model follows that slope. Faster walking shortens contact relative to the stride.',
            },
            {
              id: 'ss-ref-2',
              predictionKey: 'ss-pred-2',
              question: 'Walk–run transition Froude number',
              actualValue: '~0.5',
              unit: '',
              explanation: 'Fr = v²/(gL) ≈ 0.5 gives about 2.1 m/s for a 0.9 m leg on Earth. Running adds flight phases and removes double support.',
            },
            {
              id: 'ss-ref-3',
              predictionKey: 'ss-pred-3',
              question: 'Stance time at 1.0 m/s',
              actualValue: '0.65',
              unit: 'seconds',
              explanation: 'At cadence 110 spm: cycle time = 60/(110/2) = 1.09s, stance time = 1.09 × 0.6 = 0.65s.',
            },
          ]}
        />
      ),
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="Stance vs Swing Timing"
          keyFormula="Stance ≈ 60–62% at 1.2 m/s, about 0.3 percentage points less per 0.1 m/s faster · walk–run transition near Fr = v²/(gL) ≈ 0.5"
          keyConcept="Stance and double support shrink as walking speed rises. A shortened stance on one limb can indicate pain avoidance; prolonged stance and double support can indicate weakness or impaired balance."
          moduleId="m1"
          expId="stance-swing"
          nextExpPath="/experiment/m1/double-support"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m1" expId="stance-swing" steps={steps} />;
}

export default E2StanceSwing;
