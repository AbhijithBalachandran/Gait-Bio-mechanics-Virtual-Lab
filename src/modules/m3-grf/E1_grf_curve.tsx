// src/modules/m3-grf/E1_grf_curve.tsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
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
import { type GaitData, firstStrideSamples } from '../../engine/syntheticGait';
import { motion } from 'framer-motion';

/* ═══════════════════════════════════════════════════════
   Experiment 1 — The Ground Reaction Force Curve
   Label first peak, valley, second peak on vertical GRF,
   then braking/propulsion on AP curve.
   Badge: force-analyst
   ═══════════════════════════════════════════════════════ */

interface LabelMark {
  id: string;
  name: string;
  targetPct: number;      // expected % of cycle
  userPct: number | null;
  tolerance: number;       // % tolerance
  color: string;
}

const VERTICAL_LABELS: LabelMark[] = [
  { id: 'peak1', name: 'First vertical peak', targetPct: 15, userPct: null, tolerance: 8, color: '#4f8cff' },
  { id: 'valley', name: 'Mid-stance valley', targetPct: 30, userPct: null, tolerance: 8, color: '#ffa940' },
  { id: 'peak2', name: 'Second vertical peak', targetPct: 48, userPct: null, tolerance: 8, color: '#a855f7' },
];

const AP_LABELS: LabelMark[] = [
  { id: 'braking', name: 'Peak Braking Force', targetPct: 12, userPct: null, tolerance: 10, color: '#ff5252' },
  { id: 'propulsion', name: 'Peak Propulsion Force', targetPct: 45, userPct: null, tolerance: 10, color: '#52e5a0' },
];

/* ── Results: Label 5 points on GRF curves ── */

function GRFCurveResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const [gaitData, setGaitData] = useState<GaitData | null>(null);
  const [currentSample, setCurrentSample] = useState<number>(0);
  const [verticals, setVerticals] = useState<LabelMark[]>(VERTICAL_LABELS.map((l) => ({ ...l })));
  const [aps, setAps] = useState<LabelMark[]>(AP_LABELS.map((l) => ({ ...l })));
  const [activeLabel, setActiveLabel] = useState<string>('peak1');
  const [phase, setPhase] = useState<'vertical' | 'ap' | 'done'>('vertical');
  const [submitted, setSubmitted] = useState<boolean>(false);

  useEffect(() => {
    const data = simulate({
      height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
      distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 600,
    });
    setGaitData(data);
    const samples = firstStrideSamples(data);
    const stance = Math.round(samples * data.params.stanceRatio);
    const early = Math.round(stance * .38);
    const late = Math.round(stance * .66);
    const vertical = data.signals.grfVertical;
    const ap = data.signals.grfAP;
    const verticalIndices = [extremeIndex(vertical, 0, early, 'max'),
      extremeIndex(vertical, early, late, 'min'), extremeIndex(vertical, late, stance, 'max')];
    const apIndices = [extremeIndex(ap, 0, stance, 'min'), extremeIndex(ap, 0, stance, 'max')];
    const targets = (labels: LabelMark[], indices: number[]) =>
      labels.map((label, index) => ({ ...label, targetPct: 100 * indices[index] / samples }));
    setVerticals(targets(VERTICAL_LABELS, verticalIndices));
    setAps(targets(AP_LABELS, apIndices));
  }, [simulate]);

  const cycleLen = gaitData ? firstStrideSamples(gaitData) : 100;
  const currentPct = gaitData ? Math.round(gaitData.signals.phase[currentSample] * 100) : 0;

  const handlePlaceMarker = useCallback((): void => {
    if (phase === 'done') return;
    const labels = phase === 'vertical' ? verticals : aps;
    const index = labels.findIndex((label) => label.id === activeLabel);
    if (index < 0) return;
    const next = labels.map((label, i) => i === index ? { ...label, userPct: currentPct } : label);
    if (phase === 'vertical') setVerticals(next);
    else setAps(next);
    if (index + 1 < labels.length) setActiveLabel(labels[index + 1].id);
    else if (phase === 'vertical') {
      setPhase('ap');
      setActiveLabel('braking');
    } else setPhase('done');
  }, [phase, activeLabel, currentPct, verticals, aps]);

  const handleSubmit = useCallback((): void => {
    setSubmitted(true);
    const allMarks = [...verticals, ...aps];
    const correctCount = allMarks.filter((m) =>
      m.userPct !== null && Math.abs(m.userPct - m.targetPct) <= m.tolerance
    ).length;
    const score = Math.round((correctCount / allMarks.length) * 100);
    onComplete?.(score);
  }, [verticals, aps, onComplete]);

  const channelsV: SignalChannel[] = useMemo(() => {
    if (!gaitData) return [];
    return [
      { id: 'grfV', label: 'Vertical GRF (N)', data: gaitData.signals.grfVertical, color: '#4f8cff', visible: true },
    ];
  }, [gaitData]);

  const channelsAP: SignalChannel[] = useMemo(() => {
    if (!gaitData) return [];
    return [
      { id: 'grfAP', label: 'A-P GRF (N)', data: gaitData.signals.grfAP, color: '#ffa940', visible: true },
    ];
  }, [gaitData]);

  const channelsML: SignalChannel[] = useMemo(() => {
    if (!gaitData) return [];
    return [
      { id: 'grfML', label: 'M-L GRF (N)', data: gaitData.signals.grfML, color: '#00d4aa', visible: true },
    ];
  }, [gaitData]);

  const currentLabel = phase === 'vertical'
    ? verticals.find((l) => l.id === activeLabel)
    : phase === 'ap'
      ? aps.find((l) => l.id === activeLabel)
      : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Instruction */}
      {currentLabel && (
        <div className="lab-phone-row" style={{
          padding: '10px 16px', borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 600,
          background: currentLabel.color + '15', border: `1px solid ${currentLabel.color}40`,
          color: currentLabel.color,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>🎯 Place marker: <strong>{currentLabel.name}</strong></span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '0.75rem' }}>
            Cycle: {currentPct}%
          </span>
        </div>
      )}

      {phase === 'done' && !submitted && (
        <button className="btn-primary" onClick={handleSubmit} style={{ padding: '10px 24px', alignSelf: 'center' }}>
          Submit All 5 Markers ✓
        </button>
      )}

      {/* Animation */}
      <GaitCanvas gaitData={gaitData} currentSample={currentSample} width={600} height={180} />
      <label>First stride cursor
        <input type="range" min={0} max={cycleLen - 1} value={currentSample} onChange={(event) => setCurrentSample(Number(event.target.value))} />
      </label>

      {/* Vertical GRF — clickable */}
      <div style={{ position: 'relative' }}>
        <div style={{ fontSize: '0.5625rem', color: 'var(--text3)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>
          Vertical GRF {phase === 'vertical' && '← Click below to place marker'}
        </div>
        <div onClick={phase === 'vertical' ? handlePlaceMarker : undefined}
          style={{ cursor: phase === 'vertical' ? 'crosshair' : 'default' }}>
          <SignalPlot channels={channelsV} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={140} />
        </div>
        {/* Placed markers overlay */}
        {verticals.filter((v) => v.userPct !== null).map((v) => (
          <div key={v.id} style={{
            position: 'absolute', top: '20px', left: `${(v.userPct ?? 0) * 0.8 + 10}%`,
            fontSize: '0.5rem', color: v.color, fontWeight: 700, textAlign: 'center',
          }}>
            ▼ {v.name.split(' ')[0]}
            {submitted && (
              <div style={{ color: Math.abs((v.userPct ?? 0) - v.targetPct) <= v.tolerance ? 'var(--teal)' : 'var(--red)', fontSize: '0.5rem' }}>
                {Math.abs((v.userPct ?? 0) - v.targetPct) <= v.tolerance ? '✓' : `✗ (${v.targetPct.toFixed(0)}%)`}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* AP GRF — clickable */}
      <div style={{ position: 'relative' }}>
        <div style={{ fontSize: '0.5625rem', color: 'var(--text3)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>
          Anterior-Posterior GRF {phase === 'ap' && '← Click below to place marker'}
        </div>
        <div onClick={phase === 'ap' ? handlePlaceMarker : undefined}
          style={{ cursor: phase === 'ap' ? 'crosshair' : 'default' }}>
          <SignalPlot channels={channelsAP} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={120} />
        </div>
        {aps.filter((a) => a.userPct !== null).map((a) => (
          <div key={a.id} style={{
            position: 'absolute', top: '20px', left: `${(a.userPct ?? 0) * 0.8 + 10}%`,
            fontSize: '0.5rem', color: a.color, fontWeight: 700,
          }}>
            ▼ {a.name.split(' ')[1]}
            {submitted && (
              <div style={{ color: Math.abs((a.userPct ?? 0) - a.targetPct) <= a.tolerance ? 'var(--teal)' : 'var(--red)', fontSize: '0.5rem' }}>
                {Math.abs((a.userPct ?? 0) - a.targetPct) <= a.tolerance ? '✓' : `✗ (${a.targetPct.toFixed(0)}%)`}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ML GRF — display only */}
      <div>
        <div style={{ fontSize: '0.5625rem', color: 'var(--text3)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>
          Mediolateral GRF
        </div>
        <SignalPlot channels={channelsML} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={100} />
      </div>

      {/* Score */}
      {submitted && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          style={{ padding: '16px', borderRadius: '12px', textAlign: 'center', background: 'var(--card)', border: '1px solid var(--border)' }}>
          {(() => {
            const allMarks = [...verticals, ...aps];
            const correctCount = allMarks.filter((m) =>
              m.userPct !== null && Math.abs(m.userPct - m.targetPct) <= m.tolerance
            ).length;
            return (
              <>
                <div style={{
                  fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--mono)',
                  color: correctCount === 5 ? 'var(--teal)' : 'var(--amber)',
                }}>
                  {correctCount}/5
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>
                  {correctCount === 5 ? '🏆 Force Analyst badge earned!' : `${5 - correctCount} marker(s) outside tolerance`}
                </div>
              </>
            );
          })()}
        </motion.div>
      )}

      {/* Reference */}
      <div style={{
        padding: '12px 16px', borderRadius: '10px', fontSize: '0.8125rem', lineHeight: 1.6,
        background: '#4f8cff10', borderLeft: '3px solid #4f8cff', color: 'var(--text2)',
      }}>
        💡 <strong>Key features:</strong> Vertical GRF double peak at about 1.2 m/s: first peak ≈ 110–120% BW at the end of loading response (weight acceptance), mid-stance valley ≈ 75–80% BW, second peak ≈ 105–115% BW in terminal stance (push-off). Averaged over a whole stride, left plus right vertical force equals body weight. AP GRF: negative = braking, positive = propulsion, with equal impulses at steady speed. ML: smallest component (≈ 5–10% BW), mostly medially directed.
      </div>
    </div>
  );
}

/* ── Practice ── */

function GRFPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [speed, setSpeed] = useState<number>(1.2);
  const [impact, setImpact] = useState(false);
  const gaitData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
    distance_m: 10, speed_ms: speed, noise: 0.25, seed: 610, heelImpact: impact,
  }, { speed_ms: speed }), [simulate, speed, impact]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % gaitData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSpeed(0.8 + ((Date.now() % 1000) / 1000) * 1.2);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'grfV', label: 'Vertical GRF', data: gaitData.signals.grfVertical, color: '#4f8cff', visible: true },
    { id: 'grfAP', label: 'A-P GRF', data: gaitData.signals.grfAP, color: '#ffa940', visible: true },
  ], [gaitData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ padding: '8px 14px', borderRadius: '8px', fontSize: '0.75rem', background: 'var(--amber)15', border: '1px solid var(--amber)30', color: 'var(--amber)' }}>
        ⚡ Speed: {speed.toFixed(1)} m/s | Noise: 25% — Identify peaks and valleys
      </div>
      <label style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>
        <input type="checkbox" checked={impact} onChange={(event) => setImpact(event.target.checked)} />{' '}
        Add a heel-strike impact transient. It is a brief spike in the first few percent of stance, separate from the first (weight-acceptance) peak.
      </label>
      <GaitCanvas gaitData={gaitData} speed={speed} width={600} height={180} />
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={200} />
    </div>
  );
}

/* ── Predictions ── */

function GRFPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'mc', id: 'grf-pred-1',
      question: 'The first GRF peak occurs at which phase?',
      options: ['Initial contact', 'Loading response', 'Mid-stance', 'Pre-swing'],
      correctIndex: 1,
      explanation: 'The first peak (~110–120% BW) comes at the end of loading response, when the downward motion of the centre of mass is being stopped as weight transfers onto the limb. It is not the heel-strike impact, which is a separate brief spike at the very start of stance.',
      hint: 'Think about when the body’s downward velocity is being reduced most quickly.',
    },
    {
      type: 'fillin', id: 'grf-pred-2',
      question: 'The valley between the two vertical GRF peaks equals approximately what % of body weight?',
      correctAnswer: 80, tolerance: 10, unit: '% BW',
      formula: 'Mid-stance valley ≈ 75–80% BW: the centre of mass accelerates downward as it passes over the stance leg',
      hint: 'When the centre of mass accelerates downward, the ground needs to push with less than body weight.',
    },
    {
      type: 'mc', id: 'grf-pred-3',
      question: 'Which GRF component has the largest magnitude during walking?',
      options: ['Vertical', 'Anterior-Posterior', 'Mediolateral'],
      correctIndex: 0,
      explanation: 'The vertical component is by far the largest (100–120% BW), as it supports body weight against gravity. AP is ~20% BW and ML is ~5% BW.',
      hint: 'This component opposes gravity.',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict the characteristics of ground reaction forces.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E1GRFCurve(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="The Ground Reaction Force Curve"
          body={`When your foot contacts the ground, Newton's Third Law tells us the ground pushes back with an equal and opposite force — this is the Ground Reaction Force (GRF). During walking, the vertical GRF shows a characteristic double-peak pattern that is one of the most recognizable signatures in biomechanics.

The first peak, about 110–120% of body weight at normal speed, comes at the end of loading response as the downward motion of the centre of mass is arrested during weight acceptance. It is distinct from the heel-strike impact transient, a brief spike in the first few percent of stance that many walkers do not show. The curve then dips to about 75–80% BW in mid-stance, when the centre of mass vaults over the stance leg and accelerates downward. The second peak, about 105–115% BW in terminal stance, accompanies push-off. Peaks rise and the valley deepens at faster speeds.

Newton's second law links the force to the motion of the centre of mass: F_left + F_right − m·g = m·a_z. Over a full stride of steady walking the vertical acceleration averages zero, so the mean of the summed vertical forces equals body weight.

GRF has three orthogonal components: vertical (largest, supports body weight), anterior–posterior (braking then propulsion) and mediolateral (smallest). Force plates measure all three, commonly at 1000 Hz or higher.`}

        />
      ),
    },
    {
      id: 'predictions', name: 'Predictions', xpReward: 20,
      render: (reportScore) => <GRFPredictions onComplete={reportScore} />,
    },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => (
        <MaterialsStep onComplete={reportScore} requiredPlacements={[
          { sensorId: 'fsr-heel', zone: 'L_HEEL' },
          { sensorId: 'fsr-toe', zone: 'L_TOE' },
        ]} />
      ),
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Observe Three Curves', description: 'The stacked signal plots show Vertical (blue), A-P (amber), and M-L (teal) GRF components simultaneously. Focus on the vertical first.', icon: '📊' },
          { id: 'p2', title: 'Identify the Double Peak', description: 'The vertical GRF has two peaks (loading and push-off) separated by a valley at mid-stance. Note the timing of each.', icon: '⛰️' },
          { id: 'p3', title: 'Read the A-P Curve', description: 'A-P GRF is negative during braking (heel strike decelerates the body) and positive during propulsion (push-off accelerates forward).', icon: '↔️' },
          { id: 'p4', title: 'Place 5 Markers', description: 'Click on the signal at the correct time to label: First Peak, Valley, Second Peak on vertical, then Braking Peak and Propulsion Peak on the A-P curve.', icon: '🎯' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <GRFCurveResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: <PracticeStep simulationComponent={<GRFPractice />} />,
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'grf-ref-1', predictionKey: 'grf-pred-1', question: 'First peak phase', actualValue: 'Loading response', unit: '', explanation: 'Loading response (about 2–12% of the cycle) is when the body rapidly loads onto the stance limb; the first GRF peak comes at its end.' },
          { id: 'grf-ref-2', predictionKey: 'grf-pred-2', question: 'Valley % BW', actualValue: '~80', unit: '% BW', explanation: 'In mid-stance the centre of mass passes over the stance leg and accelerates downward, so the vertical force drops below body weight to ~75–80% BW.' },
          { id: 'grf-ref-3', predictionKey: 'grf-pred-3', question: 'Largest component', actualValue: 'Vertical', unit: '', explanation: 'Vertical GRF is largest because it must support the body against gravity (100–120% BW vs 20% AP and 5% ML).' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="The Ground Reaction Force Curve"
          keyFormula="F_L + F_R − m·g = m·a_z | P1 ≈ 110–120% BW (weight acceptance) | valley ≈ 75–80% BW | P2 ≈ 105–115% BW (push-off)"
          keyConcept="The double-peaked vertical force reflects the centre of mass being decelerated, vaulting over the leg and pushed off. Over a stride the summed vertical force averages body weight, and braking and propulsive impulses balance at steady speed."
          badgeId="force-analyst"
          moduleId="m3" expId="grf-curve"
          nextExpPath="/experiment/m3/bodyweight-speed"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m3" expId="grf-curve" steps={steps} />;
}

export default E1GRFCurve;
