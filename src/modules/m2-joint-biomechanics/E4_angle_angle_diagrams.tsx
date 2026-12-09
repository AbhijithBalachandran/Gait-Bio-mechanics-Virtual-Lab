// src/modules/m2-joint-biomechanics/E4_angle_angle_diagrams.tsx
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
import { type GaitData, firstStrideSamples } from '../../engine/syntheticGait';
import { motion } from 'framer-motion';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip);

/* ═══════════════════════════════════════════════════════
   Experiment 4 — Angle-Angle Diagrams (Cyclograms)
   Real-time cyclogram with pathology selector.
   ═══════════════════════════════════════════════════════ */

type JointPair = 'hip-knee' | 'knee-ankle' | 'hip-ankle';
type Pathology = 'normal' | 'parkinsonian' | 'hemiplegic' | 'antalgic';

const JOINT_LABELS: Record<JointPair, { x: string; y: string }> = {
  'hip-knee': { x: 'Hip Angle (°)', y: 'Knee Angle (°)' },
  'knee-ankle': { x: 'Knee Angle (°)', y: 'Ankle Angle (°)' },
  'hip-ankle': { x: 'Hip Angle (°)', y: 'Ankle Angle (°)' },
};

const SHAPE_OPTIONS = ['Horizontal joint', 'Vertical joint', 'Similar ranges'] as const;

function getJointData(gaitData: GaitData, pair: JointPair): { x: number[]; y: number[] } {
  const useRight = ['hemiplegic', 'antalgic'].includes(gaitData.input.pathology ?? '');
  const hip = useRight ? gaitData.signals.hipAngleRight : gaitData.signals.hipAngle;
  const knee = useRight ? gaitData.signals.kneeAngleRight : gaitData.signals.kneeAngle;
  const ankle = useRight ? gaitData.signals.ankleAngleRight : gaitData.signals.ankleAngle;
  const map: Record<JointPair, { x: number[]; y: number[] }> = {
    'hip-knee': { x: hip, y: knee },
    'knee-ankle': { x: knee, y: ankle },
    'hip-ankle': { x: hip, y: ankle },
  };
  return map[pair];
}

/* ── Results: Cyclogram with pathology classifier ── */

function CyclogramResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const [jointPair, setJointPair] = useState<JointPair>('hip-knee');
  const [pathology, setPathology] = useState<Pathology>('normal');
  const [classification, setClassification] = useState<string>('');
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [trailIdx, setTrailIdx] = useState<number>(0);
  const [history, setHistory] = useState<{ pathology: Pathology; guess: string; correct: boolean }[]>([]);

  const gaitData: GaitData = useMemo(() => {
    return simulate({
      height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
      distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 500,
      pathology,
    }, { pathology });
  }, [pathology, simulate]);

  const jointData = useMemo(() => getJointData(gaitData, jointPair), [gaitData, jointPair]);
  const cycleLen = firstStrideSamples(gaitData);

  // Animate trail
  useEffect(() => {
    const timer = setInterval(() => {
      setTrailIdx((i) => (i + 1) % cycleLen);
    }, 15);
    return () => clearInterval(timer);
  }, [cycleLen]);

  // Build scatter data for chart
  const chartData = useMemo(() => {
    const points: { x: number; y: number }[] = [];
    const trail: { x: number; y: number }[] = [];
    const maxLen = Math.min(cycleLen, jointData.x.length, jointData.y.length);

    for (let i = 0; i < maxLen; i++) {
      points.push({ x: jointData.x[i], y: jointData.y[i] });
    }

    // Active trail (last 20 samples highlighted)
    const trailLen = 20;
    for (let j = 0; j < trailLen; j++) {
      const idx = (trailIdx - j + maxLen) % maxLen;
      if (idx >= 0 && idx < points.length) {
        trail.push(points[idx]);
      }
    }

    return {
      datasets: [
        {
          label: 'Cyclogram',
          data: points,
          borderColor: 'rgba(79, 140, 255, 0.2)',
          backgroundColor: 'rgba(79, 140, 255, 0.05)',
          pointRadius: 1,
          showLine: true,
          borderWidth: 1,
        },
        {
          label: 'Active',
          data: trail,
          borderColor: 'var(--accent)',
          backgroundColor: 'var(--accent)',
          pointRadius: 3,
          showLine: true,
          borderWidth: 2,
        },
      ],
    };
  }, [jointData, cycleLen, trailIdx]);

  const chartOptions: ChartOptions<'line'> = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 0 },
    scales: {
      x: {
        title: { display: true, text: JOINT_LABELS[jointPair].x, color: 'rgba(255,255,255,0.5)' },
        ticks: { color: 'rgba(255,255,255,0.3)' },
        grid: { color: 'rgba(255,255,255,0.05)' },
      },
      y: {
        title: { display: true, text: JOINT_LABELS[jointPair].y, color: 'rgba(255,255,255,0.5)' },
        ticks: { color: 'rgba(255,255,255,0.3)' },
        grid: { color: 'rgba(255,255,255,0.05)' },
      },
    },
    plugins: {
      tooltip: { enabled: false },
    },
  }), [jointPair]);

  const range = (angle: number[]) => Math.max(...angle.slice(0, cycleLen)) - Math.min(...angle.slice(0, cycleLen));
  const horizontalRange = range(jointData.x);
  const verticalRange = range(jointData.y);
  const correctShape = Math.abs(horizontalRange - verticalRange) <= 3
    ? 'Similar ranges' : horizontalRange > verticalRange ? 'Horizontal joint' : 'Vertical joint';

  const handleSubmitClassification = useCallback((): void => {
    const correct = classification === correctShape;
    setHistory((prev) => [...prev, { pathology, guess: classification, correct }]);
    setSubmitted(true);
  }, [classification, correctShape, pathology]);

  const handleNextPathology = useCallback((): void => {
    const order: Pathology[] = ['normal', 'parkinsonian', 'hemiplegic', 'antalgic'];
    const currentIdx = order.indexOf(pathology);
    if (currentIdx < order.length - 1) {
      setSubmitted(false);
      setClassification('');
      setPathology(order[currentIdx + 1]);
    } else {
      const correctCount = history.filter((h) => h.correct).length;
      const score = Math.round((correctCount / order.length) * 100);
      onComplete?.(score);
    }
  }, [pathology, history, onComplete]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Controls */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text2)', fontWeight: 600 }}>
          Joint Pair:
          <select aria-label="Joint pair" value={jointPair} disabled={submitted} onChange={(e) => setJointPair(e.target.value as JointPair)}
            style={{ marginLeft: '8px', background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '6px', padding: '4px 8px' }}>
            <option value="hip-knee">Hip – Knee</option>
            <option value="knee-ankle">Knee – Ankle</option>
            <option value="hip-ankle">Hip – Ankle</option>
          </select>
        </label>

        <div style={{
          padding: '6px 12px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700,
          background: pathology === 'normal' ? '#52e5a015' : '#ff525215',
          color: pathology === 'normal' ? 'var(--teal)' : 'var(--red)',
          border: `1px solid ${pathology === 'normal' ? '#52e5a040' : '#ff525240'}`,
          textTransform: 'capitalize',
        }}>
          Gait: {pathology}
        </div>
      </div>

      {/* Cyclogram chart */}
      <div style={{
        height: '320px', padding: '10px', borderRadius: '12px',
        background: 'var(--card)', border: '1px solid var(--border)',
      }}>
        <Line aria-label="Angle–angle diagram of the selected joint pair" data={chartData} options={chartOptions} />
      </div>

      {/* Shape classification */}
      <div style={{
        padding: '14px 18px', borderRadius: '12px', background: 'var(--card)', border: '1px solid var(--border)',
      }}>
        <div style={{ fontSize: '0.6875rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '10px' }}>
          🔍 Which axis spans a larger angular range?
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {SHAPE_OPTIONS.map((shape) => (
            <button key={shape} onClick={() => setClassification(shape)}
              disabled={submitted}
              style={{
                padding: '8px 16px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600,
                cursor: submitted ? 'default' : 'pointer',
                background: classification === shape ? 'var(--accent)' : 'var(--bg2)',
                color: classification === shape ? '#fff' : 'var(--text2)',
                border: `1px solid ${classification === shape ? 'var(--accent)' : 'var(--border)'}`,
              }}>
              {shape}
              {submitted && shape === correctShape && ' ✓'}
              {submitted && shape === classification && shape !== correctShape && ' ✗'}
            </button>
          ))}
        </div>

        <div className="lab-phone-row" style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
          {!submitted && classification && (
            <button className="btn-primary" onClick={handleSubmitClassification} style={{ padding: '8px 18px' }}>
              Classify →
            </button>
          )}
          {submitted && (
            <button className="btn-secondary" onClick={handleNextPathology} style={{ padding: '8px 18px' }}>
              {pathology === 'antalgic' ? 'Submit all comparisons' : 'Next example →'}
            </button>
          )}
        </div>

        {submitted && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{
              marginTop: '8px', fontSize: '0.75rem', fontWeight: 600,
              color: classification === correctShape ? 'var(--teal)' : 'var(--red)',
            }}>
            {horizontalRange.toFixed(1)}° horizontally and {verticalRange.toFixed(1)}° vertically. {' '}
            {classification === correctShape ? '✓ Correct!' : `✗ Compare the range on each axis: ${correctShape}`}
          </motion.div>
        )}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {history.map((h, i) => (
            <span key={i} style={{
              padding: '4px 10px', borderRadius: '6px', fontSize: '0.625rem', fontFamily: 'var(--mono)',
              background: h.correct ? '#52e5a015' : '#ff525215',
              color: h.correct ? 'var(--teal)' : 'var(--red)',
              border: `1px solid ${h.correct ? '#52e5a040' : '#ff525240'}`,
            }}>
              {h.pathology}: {h.guess} {h.correct ? '✓' : '✗'}
            </span>
          ))}
        </div>
      )}

      {/* Animation */}
      <GaitCanvas gaitData={gaitData} speed={1.2} width={600} height={180} />
    </div>
  );
}

/* ── Practice ── */

function CyclogramPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [pathology, setPathology] = useState<Pathology>('normal');
  const [jointPair, setJointPair] = useState<JointPair>('hip-knee');

  const gaitData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
    distance_m: 10, speed_ms: 1.2, noise: 0.2, seed: 510, pathology,
  }, { pathology }), [pathology, simulate]);

  const jointData = useMemo(() => getJointData(gaitData, jointPair), [gaitData, jointPair]);
  const cycleLen = firstStrideSamples(gaitData);

  const chartData = useMemo(() => {
    const points: { x: number; y: number }[] = [];
    const maxLen = Math.min(cycleLen, jointData.x.length, jointData.y.length);
    for (let i = 0; i < maxLen; i++) {
      points.push({ x: jointData.x[i], y: jointData.y[i] });
    }
    return {
      datasets: [{
        label: 'Cyclogram',
        data: points,
        borderColor: 'rgba(79,140,255,0.3)',
        pointRadius: 1,
        showLine: true,
        borderWidth: 1,
      }],
    };
  }, [jointData, cycleLen]);

  const chartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 0 },
    scales: {
      x: { ticks: { color: 'rgba(255,255,255,0.3)' }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y: { ticks: { color: 'rgba(255,255,255,0.3)' }, grid: { color: 'rgba(255,255,255,0.05)' } },
    },
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {(['normal', 'parkinsonian', 'hemiplegic', 'antalgic'] as const).map((p) => (
          <button key={p} onClick={() => setPathology(p)} style={{
            padding: '6px 12px', borderRadius: '8px', fontSize: '0.6875rem', fontWeight: 600,
            textTransform: 'capitalize', cursor: 'pointer',
            background: pathology === p ? 'var(--accent)' : 'var(--card)',
            color: pathology === p ? '#fff' : 'var(--text2)',
            border: `1px solid ${pathology === p ? 'var(--accent)' : 'var(--border)'}`,
          }}>{p}</button>
        ))}
        <select aria-label="Joint pair" value={jointPair} onChange={(e) => setJointPair(e.target.value as JointPair)}
          style={{ background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '6px', padding: '4px 8px', fontSize: '0.6875rem' }}>
          <option value="hip-knee">Hip–Knee</option>
          <option value="knee-ankle">Knee–Ankle</option>
          <option value="hip-ankle">Hip–Ankle</option>
        </select>
      </div>
      <div style={{ height: '260px', padding: '8px', borderRadius: '10px', background: 'var(--card)', border: '1px solid var(--border)' }}>
        <Line aria-label="Angle–angle diagram of the selected joint pair" data={chartData} options={chartOptions} />
      </div>
    </div>
  );
}

/* ── Predictions ── */

function CyclogramPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    { type: 'mc', id: 'cyc-pred-1', question: 'What do the axes of a joint cyclogram show?',
      options: ['Time and velocity', 'An angle from each joint', 'Force and time'], correctIndex: 1,
      explanation: 'The two axes show synchronized joint angle values.', hint: 'Read the axis units.' },
    { type: 'mc', id: 'cyc-pred-2', question: 'How can you calculate the angular range of one joint?',
      options: ['Add the angles', 'Subtract the minimum angle from the maximum', 'Multiply horizontal and vertical spans'], correctIndex: 1,
      explanation: 'Angular range is the difference between the maximum and minimum angles.', hint: 'Read the extremes on one axis.' },
    { type: 'mc', id: 'cyc-pred-3', question: 'What does the order of points show?',
      options: ['Body mass', 'How joint positions change together through time', 'Ground surface'], correctIndex: 1,
      explanation: 'Following the points in order shows the two joints’ coordination during the stride.', hint: 'Each point corresponds to one sample.' },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict cyclogram properties.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E4AngleAngleDiagrams(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="Angle-Angle Diagrams (Cyclograms)"
          body={`An angle–angle diagram plots synchronized angles from two joints. Its horizontal and vertical spans give the excursion of each joint, and the order of points shows how their angles change together during a stride.

Compare the plotted trajectories using the axis labels and degrees. The illustrative cases use different model parameters. Clinical interpretation requires observed data, an explicit comparison method, and patient context.`}
        />
      ),
    },
    {
      id: 'predictions', name: 'Predictions', xpReward: 20,
      render: (reportScore) => <CyclogramPredictions onComplete={reportScore} />,
    },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => (
        <MaterialsStep onComplete={reportScore} requiredPlacements={[
          { sensorId: 'imu-thigh', zone: 'LEFT_THIGH' },
          { sensorId: 'imu-shank', zone: 'LEFT_SHANK' },
        ]} />
      ),
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Select Joint Pair', description: 'Choose which two joints to plot against each other: Hip-Knee, Knee-Ankle, or Hip-Ankle. Start with Hip-Knee.', icon: '🔄' },
          { id: 'p2', title: 'Watch the Loop Form', description: 'Observe how the cyclogram traces out a closed loop as the animation plays. One complete gait cycle = one complete loop.', icon: '⭕' },
          { id: 'p3', title: 'Compare model conditions', description: 'Compare angular ranges in the four illustrated conditions. The unilateral conditions display the model’s affected right side.', icon: '🔍' },
          { id: 'p4', title: 'Compare Angular Range', description: 'Select the joint with the larger range, or similar if the difference is within 3°.', icon: '📝' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <CyclogramResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: <PracticeStep simulationComponent={<CyclogramPractice />} />,
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'cyc-ref-1', predictionKey: 'cyc-pred-1', question: 'Cyclogram axes', actualValue: 'Two joint angles', unit: '', explanation: 'Each point is a synchronous pair of angles.' },
          { id: 'cyc-ref-2', predictionKey: 'cyc-pred-2', question: 'Angular range', actualValue: 'Maximum minus minimum', unit: '°', explanation: 'Use the extremes on the axis for the joint.' },
          { id: 'cyc-ref-3', predictionKey: 'cyc-pred-3', question: 'Meaning of point order', actualValue: 'Coordination through a stride', unit: '', explanation: 'Point order tells how joint positions change together.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="Angle-Angle Diagrams (Cyclograms)"
          keyFormula="Angular range = maximum angle − minimum angle"
          keyConcept="Compare synchronized joint trajectories, angular ranges, and the order of samples."
          moduleId="m2" expId="angle-angle-diagrams"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m2" expId="angle-angle-diagrams" steps={steps} />;
}

export default E4AngleAngleDiagrams;
