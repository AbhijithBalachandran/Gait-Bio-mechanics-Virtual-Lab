// src/modules/m2-joint-biomechanics/E3_ankle_motion.tsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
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
import { type GaitData } from '../../engine/syntheticGait';

/* ═══════════════════════════════════════════════════════
   Experiment 3 — Ankle — The Propulsion Spring
   Mobility slider changes propulsion and speed.
   ═══════════════════════════════════════════════════════ */

/* ── Results: Mobility slider experiment ── */

function AnkleResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const [mobility, setMobility] = useState<number>(1.0);
  const [recordings, setRecordings] = useState<{ mobility: number; speed: number; propulsion: number; peakPF: number }[]>([]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  const gaitData: GaitData = useMemo(() => {
    return simulate({
      height_cm: 170, weight_kg: 70, gender: 'male', age: 25,
      distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 400,
    });
  }, [simulate]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % gaitData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  // Mobility modifies ankle amplitude and derived values
  const scaledAnkle = useMemo(() => {
    return gaitData.signals.ankleAngle.map((v) => v * mobility);
  }, [gaitData.signals.ankleAngle, mobility]);

  const displayedGait = useMemo(() => ({
    ...gaitData, signals: { ...gaitData.signals, ankleAngle: scaledAnkle, ankleAngleRight: gaitData.signals.ankleAngleRight.map((value) => value * mobility) },
  }), [gaitData, scaledAnkle, mobility]);

  const peakPF = useMemo(() => {
    const cycleLen = Math.round(gaitData.params.cycleTime * gaitData.sampleRate);
    return Number(Math.min(...scaledAnkle.slice(0, cycleLen)).toFixed(1));
  }, [scaledAnkle, gaitData]);

  const effectiveSpeed = Number(gaitData.params.speed.toFixed(2));
  const propulsionForce = Math.round(Math.max(...gaitData.signals.grfAP.slice(0, Math.round(gaitData.params.cycleTime * gaitData.sampleRate))));

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'ankleAngle', label: 'Ankle Angle (°)', data: scaledAnkle, color: '#ff7a45', visible: true },
    { id: 'grfV', label: 'Fore–aft GRF (N)', data: gaitData.signals.grfAP, color: '#a855f7', visible: true },
  ], [scaledAnkle, gaitData]);

  const handleRecord = useCallback((): void => {
    setRecordings((prev) => prev.some((entry) => entry.mobility === Number(mobility.toFixed(1))) ? prev : [...prev, {
      mobility: parseFloat(mobility.toFixed(1)),
      speed: effectiveSpeed,
      propulsion: propulsionForce,
      peakPF,
    }]);
  }, [mobility, effectiveSpeed, propulsionForce, peakPF]);

  const handleComplete = useCallback((): void => {
    const score = recordings.length >= 3 ? 100 : Math.round((recordings.length / 3) * 100);
    onComplete?.(score);
  }, [recordings, onComplete]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Mobility control */}
      <div style={{
        padding: '14px 18px', borderRadius: '12px', background: 'var(--card)', border: '1px solid var(--border)',
      }}>
        <div className="lab-phone-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
          <label style={{ fontSize: '0.75rem', color: 'var(--text2)', fontWeight: 700, textTransform: 'uppercase' }}>
            Ankle Mobility:
          </label>
          <input type="range" min={0.5} max={2.0} step={0.1} value={mobility}
            onChange={(e) => setMobility(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#ff7a45' }} />
          <span style={{
            fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--mono)',
            color: '#ff7a45', minWidth: '50px',
          }}>
            {mobility.toFixed(1)}×
          </span>
        </div>

        {/* Dynamic metrics */}
        <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
          {[
            { label: 'Walking Speed', value: `${effectiveSpeed} m/s`, color: '#4f8cff' },
            { label: 'Propulsion Force', value: `${propulsionForce} N`, color: '#ff7a45' },
            { label: 'Peak Plantarflex', value: `${peakPF}°`, color: '#a855f7' },
          ].map((m) => (
            <div key={m.label} style={{
              padding: '10px', borderRadius: '8px', background: 'var(--bg2)',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: '0.5rem', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '4px' }}>{m.label}</div>
              <div style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--mono)', color: m.color }}>{m.value}</div>
            </div>
          ))}
        </div>

        <div className="lab-phone-row" style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
          <button className="btn-secondary" onClick={handleRecord} style={{ padding: '6px 14px', fontSize: '0.75rem' }}>
            📝 Record at {mobility.toFixed(1)}×
          </button>
          {recordings.length >= 3 && (
            <button className="btn-primary" onClick={handleComplete} style={{ padding: '6px 14px', fontSize: '0.75rem' }}>
              Submit {recordings.length} recordings ✓
            </button>
          )}
        </div>
      </div>

      {/* Animation + signal */}
      <GaitCanvas gaitData={displayedGait} currentSample={currentSample} speed={effectiveSpeed} width={600} height={200} />
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={180} />

      {/* Recordings table */}
      {recordings.length > 0 && (
        <div style={{
          padding: '14px', borderRadius: '10px', background: 'var(--card)', border: '1px solid var(--border)',
        }}>
          <div style={{ fontSize: '0.6875rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px' }}>
            📋 Recorded Data ({recordings.length}/3 minimum)
          </div>
          <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', fontSize: '0.6875rem' }}>
            <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Mobility</div>
            <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Speed</div>
            <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Propulsion</div>
            <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Peak PF</div>
            {recordings.map((r, i) => (
              <React.Fragment key={i}>
                <div style={{ fontFamily: 'var(--mono)', color: '#ff7a45' }}>{r.mobility}×</div>
                <div style={{ fontFamily: 'var(--mono)', color: '#4f8cff' }}>{r.speed} m/s</div>
                <div style={{ fontFamily: 'var(--mono)', color: 'var(--text2)' }}>{r.propulsion} N</div>
                <div style={{ fontFamily: 'var(--mono)', color: '#a855f7' }}>{r.peakPF}°</div>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Spring metaphor */}
      <div style={{
        padding: '12px 16px', borderRadius: '10px', fontSize: '0.8125rem', lineHeight: 1.6,
        background: '#ff7a4510', borderLeft: '3px solid #ff7a45', color: 'var(--text2)',
      }}>
        🔧 <strong>Model control:</strong> The control scales the angle excursion of the educational trace. Body mass and speed stay fixed so the displayed force trace is a reference for timing.
      </div>
    </div>
  );
}

/* ── Practice ── */

function AnklePractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [mobility, setMobility] = useState<number>(1.0);
  const gaitData: GaitData = useMemo(() => {
    return simulate({
      height_cm: 170, weight_kg: 70, gender: 'male', age: 25,
      distance_m: 15, speed_ms: 1.2, noise: 0.3, seed: 410,
    });
  }, [simulate]);

  const scaledAnkle = useMemo(() => gaitData.signals.ankleAngle.map((v) => v * mobility), [gaitData, mobility]);
  const displayedGait = useMemo(() => ({
    ...gaitData, signals: { ...gaitData.signals, ankleAngle: scaledAnkle, ankleAngleRight: gaitData.signals.ankleAngleRight.map((value) => value * mobility) },
  }), [gaitData, scaledAnkle, mobility]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % gaitData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'ankleAngle', label: 'Ankle (°)', data: scaledAnkle, color: '#ff7a45', visible: true },
  ], [scaledAnkle]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="lab-phone-row" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>Mobility:</label>
        <input type="range" min={0.3} max={2.5} step={0.1} value={mobility}
          onChange={(e) => setMobility(Number(e.target.value))}
          style={{ flex: 1, accentColor: '#ff7a45' }} />
        <span style={{ fontFamily: 'var(--mono)', color: '#ff7a45', fontSize: '0.875rem' }}>{mobility.toFixed(1)}×</span>
      </div>
      <GaitCanvas gaitData={displayedGait} currentSample={currentSample} speed={1.2 * (0.7 + mobility * 0.3)} width={600} height={200} />
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={160} />
    </div>
  );
}

/* ── Predictions ── */

function AnklePredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'fillin', id: 'ank-pred-1',
      question: 'What is the approximate plantarflexion magnitude in the baseline teaching trace?',
      correctAnswer: 18, tolerance: 10, unit: '°',
      formula: 'The baseline teaching trace reaches about 18° of plantarflexion near toe-off',
      hint: 'The ankle actively pushes off the ground just before toe-off.',
    },
    {
      type: 'mc', id: 'ank-pred-2',
      question: 'If the angle scale increases in this exercise, which quantity changes?',
      options: ['Ankle angle excursion', 'Body mass', 'Walking speed input', 'Sampling rate'],
      correctIndex: 0,
      explanation: 'The scale multiplies the ankle angles. The speed and force trace are held fixed.',
      hint: 'The slider multiplies the displayed angle.',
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
          body={`The ankle joint is the most remarkable energy-recycling mechanism in the human body. During mid-stance, the ankle dorsiflexes approximately 10° as the body passes over the foot, stretching the Achilles tendon like loading a spring. At push-off, this stored energy is released explosively as the ankle plantarflexes approximately 20°, propelling the body forward.

The Achilles tendon stores 15–30 joules of elastic energy per step — this is why humans walk with remarkable energy efficiency. The ankle generates approximately 50% of the total positive mechanical work during walking, making it the primary propulsive joint. The plantarflexor muscles (gastrocnemius, soleus) are the largest muscle group below the knee.

Ankle mobility is a critical parameter: too stiff and the ankle loses its shock-absorbing capacity; too compliant and push-off power is diminished. This is why ankle joint replacements and fusions have such a profound impact on walking efficiency and comfort.`}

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
          { id: 'p1', title: 'Observe Push-Off', description: 'Watch the animation closely at the moment of toe-off. Notice the explosive ankle plantarflexion that propels the body forward.', icon: '🦶' },
          { id: 'p2', title: 'Read the Mobility Slider', description: 'Use the slider to scale the ankle angle from 0.5× to 2.0×.', icon: '🔧' },
          { id: 'p3', title: 'Compare angle with force', description: 'Observe how the signed plantarflexion peak changes while the reference speed and ground reaction force stay fixed.', icon: '⚡' },
          { id: 'p4', title: 'Record 3 Conditions', description: 'Record data at 3 different mobility settings (e.g., 0.5×, 1.0×, 2.0×). You need at least 3 recordings to complete this step.', icon: '📝' },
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
          { id: 'ank-ref-2', predictionKey: 'ank-pred-2', question: 'Quantity changed by the scale', actualValue: 'Angle excursion', unit: '', explanation: 'The control isolates angle excursion and does not change the model speed or force trace.' },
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
          keyConcept="The ankle moves into plantarflexion near push-off. This exercise changes the angle excursion while holding the reference force trace fixed."
          moduleId="m2" expId="ankle-motion"
          nextExpPath="/experiment/m2/angle-angle-diagrams"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m2" expId="ankle-motion" steps={steps} />;
}

export default E3AnkleMotion;
