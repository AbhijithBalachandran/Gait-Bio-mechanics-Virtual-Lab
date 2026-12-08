// src/modules/m3-grf/E2_bodyweight_speed.tsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { extremeIndex } from '../../engine/gaitPhysics';
import { useLabInput, useLabSimulation } from '../../hooks/useLabSimulation';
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
   Experiment 2 — How Weight and Speed Affect GRF
   Two sliders + prediction table.
   ═══════════════════════════════════════════════════════ */

interface PredictionRow {
  id: string;
  label: string;
  predicted: string;
  actual: number | null;
  unit: string;
}

/* ── Results: Weight & Speed GRF experiment ── */

function BWSpeedResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const setup = useLabInput();
  const [weight, setWeight] = useState(setup?.weight_kg ?? 70);
  const [speed, setSpeed] = useState<number>(1.2);
  const [currentSample, setCurrentSample] = useState<number>(0);
  const [predictions, setPredictions] = useState<PredictionRow[]>([
    { id: 'peakN', label: 'Highest sampled force (N)', predicted: '', actual: null, unit: 'N' },
    { id: 'peakBW', label: 'Peak Force (% BW)', predicted: '', actual: null, unit: '% BW' },
    { id: 'loadRate', label: 'Loading Rate (N/s)', predicted: '', actual: null, unit: 'N/s' },
  ]);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [history, setHistory] = useState<{ weight: number; speed: number; peakN: number; peakBW: number; loadRate: number; correct: number }[]>([]);

  const gaitData: GaitData = useMemo(() => {
    return simulate({
      height_cm: 170, weight_kg: weight, gender: 'male', age: 25,
      distance_m: 10, speed_ms: speed, noise: 0.1, seed: 700,
    }, { weight_kg: weight, speed_ms: speed });
  }, [simulate, weight, speed]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % gaitData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  const peakGRF = useMemo(() => {
    const cycleLen = Math.round(gaitData.params.cycleTime * gaitData.sampleRate);
    let max = 0;
    for (let i = 0; i < Math.min(cycleLen, gaitData.signals.grfVertical.length); i++) {
      if (gaitData.signals.grfVertical[i] > max) max = gaitData.signals.grfVertical[i];
    }
    return max;
  }, [gaitData]);

  const peakN = parseFloat(peakGRF.toFixed(0));
  const peakBW = parseFloat(((peakGRF / (weight * 9.81)) * 100).toFixed(1));
  const force = gaitData.signals.grfVertical;
  const firstPeak = extremeIndex(force, 0, Math.max(2, Math.round(gaitData.params.cycleTime * gaitData.params.stanceRatio * gaitData.sampleRate * .4)), 'max');
  const low = force.findIndex((value, i) => i <= firstPeak && value >= .2 * force[firstPeak]);
  const high = force.findIndex((value, i) => i <= firstPeak && value >= .8 * force[firstPeak]);
  const loadRate = Math.round((force[high] - force[low]) * gaitData.sampleRate / Math.max(1, high - low));
  const validPredictions = predictions.every((row) => row.predicted.trim() && Number.isFinite(Number(row.predicted)));
  const distinctSetting = !history.some((row) => row.weight === weight && row.speed === speed);

  const handleReveal = useCallback((): void => {
    if (!validPredictions || !distinctSetting) return;
    const measured = [peakN, peakBW, loadRate];
    const correct = predictions.filter((row, i) => Math.abs(Number(row.predicted) - measured[i]) <= measured[i] * (i === 2 ? .25 : .15)).length;
    setPredictions((prev) => prev.map((row, i) => ({ ...row, actual: measured[i] })));
    setRevealed(true);
    setHistory((prev) => [...prev, { weight, speed, peakN, peakBW, loadRate, correct }]);
  }, [peakN, peakBW, loadRate, weight, speed, predictions, validPredictions, distinctSetting]);

  const handleNext = useCallback((): void => {
    setRevealed(false);
    setPredictions((prev) => prev.map((p) => ({ ...p, predicted: '', actual: null })));
  }, []);

  const handleComplete = useCallback((): void => {
    if (history.length < 3) return;
    onComplete?.(100 * history.reduce((total, recording) => total + recording.correct, 0) / (3 * history.length));
  }, [history, onComplete]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'grfV', label: 'Vertical GRF (N)', data: gaitData.signals.grfVertical, color: '#4f8cff', visible: true },
  ], [gaitData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Controls */}
      <div className="lab-phone-grid" style={{
        padding: '14px 18px', borderRadius: '12px', background: 'var(--card)', border: '1px solid var(--border)',
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px',
      }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.75rem', color: 'var(--text2)', fontWeight: 600 }}>
          Body Weight: <strong style={{ color: '#ff7a45', fontFamily: 'var(--mono)', fontSize: '1rem' }}>{weight} kg</strong>
          <input type="range" min={40} max={120} value={weight}
            onChange={(e) => { setWeight(Number(e.target.value)); setRevealed(false); }}
            style={{ accentColor: '#ff7a45' }} />
          <span style={{ fontSize: '0.5625rem', color: 'var(--text3)' }}>BW Force: {(weight * 9.81).toFixed(0)} N</span>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.75rem', color: 'var(--text2)', fontWeight: 600 }}>
          Speed: <strong style={{ color: '#4f8cff', fontFamily: 'var(--mono)', fontSize: '1rem' }}>{speed.toFixed(1)} m/s</strong>
          <input type="range" min={0.5} max={2.5} step={0.1} value={speed}
            onChange={(e) => { setSpeed(Number(e.target.value)); setRevealed(false); }}
            style={{ accentColor: '#4f8cff' }} />
          <span style={{ fontSize: '0.5625rem', color: 'var(--text3)' }}>{speed >= 2.0 ? 'Fast walking' : speed >= 1.4 ? 'Normal' : 'Slow'}</span>
        </label>
      </div>

      <div className="lab-stack">
        <p>Force samples from this trial:</p>
        <ul>
          <li>Highest measured vertical sample: {peakN} N</li>
          <li>First-rise sample nearest the 20% level: {(low / gaitData.sampleRate).toFixed(2)} s, {force[low].toFixed(1)} N</li>
          <li>First-rise sample nearest the 80% level: {(high / gaitData.sampleRate).toFixed(2)} s, {force[high].toFixed(1)} N</li>
        </ul>
      </div>
      {/* Dynamic metrics */}
      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
        {[
          { label: 'Peak Force', value: revealed ? `${peakN} N` : '???', color: '#4f8cff' },
          { label: 'Peak (% BW)', value: revealed ? `${peakBW}%` : '???', color: '#ff7a45' },
          { label: 'Loading Rate', value: revealed ? `${loadRate} N/s` : '???', color: '#a855f7' },
        ].map((m) => (
          <div key={m.label} style={{
            padding: '10px', borderRadius: '8px', background: 'var(--bg2)', textAlign: 'center',
          }}>
            <div style={{ fontSize: '0.5rem', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '4px' }}>{m.label}</div>
            <div style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--mono)', color: m.color }}>{m.value}</div>
          </div>
        ))}
      </div>

      {/* Prediction table */}
      <div style={{
        padding: '14px', borderRadius: '10px', background: 'var(--card)', border: '1px solid var(--border)',
      }}>
        <div style={{ fontSize: '0.6875rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '10px' }}>
          📝 Predict before revealing
        </div>
        <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 100px 100px', gap: '6px', fontSize: '0.75rem', alignItems: 'center' }}>
          <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Metric</div>
          <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Your Prediction</div>
          <div style={{ color: 'var(--text3)', fontWeight: 600 }}>Actual</div>
          {predictions.map((p) => (
            <React.Fragment key={p.id}>
              <div style={{ color: 'var(--text2)' }}>{p.label}</div>
              <input
                type="number" step="any" value={p.predicted}
                onChange={(e) => setPredictions((prev) => prev.map((pp) => pp.id === p.id ? { ...pp, predicted: e.target.value } : pp))}
                disabled={revealed}
                placeholder={p.unit}
                style={{ fontSize: '0.75rem', padding: '4px 6px' }}
              />
              <div style={{
                fontFamily: 'var(--mono)', fontWeight: 600,
                color: p.actual !== null ? 'var(--teal)' : 'var(--text3)',
              }}>
                {p.actual !== null ? `${p.actual} ${p.unit}` : '—'}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div className="lab-phone-row" style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
          {!revealed && (
            <button className="btn-primary" onClick={handleReveal} disabled={!validPredictions || !distinctSetting} style={{ padding: '6px 16px', fontSize: '0.75rem' }}>
              Reveal →
            </button>
          )}
          {revealed && (
            <>
              <button className="btn-secondary" onClick={handleNext} style={{ padding: '6px 16px', fontSize: '0.75rem' }}>
                Try new weight/speed →
              </button>
              {history.length >= 3 && (
                <button className="btn-primary" onClick={handleComplete} style={{ padding: '6px 16px', fontSize: '0.75rem' }}>
                  Submit {history.length} recordings ✓
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={160} />
      <GaitCanvas gaitData={gaitData} speed={speed} width={600} height={180} />

      {/* History */}
      {history.length > 0 && (
        <div style={{
          padding: '12px', borderRadius: '10px', background: 'var(--card)', border: '1px solid var(--border)',
        }}>
          <div style={{ fontSize: '0.6875rem', color: 'var(--text3)', fontWeight: 600, marginBottom: '6px' }}>HISTORY ({history.length}/3 min)</div>
          <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', fontSize: '0.625rem' }}>
            <div style={{ color: 'var(--text3)' }}>Weight</div><div style={{ color: 'var(--text3)' }}>Speed</div>
            <div style={{ color: 'var(--text3)' }}>Peak(N)</div><div style={{ color: 'var(--text3)' }}>%BW</div>
            <div style={{ color: 'var(--text3)' }}>LoadRate</div>
            {history.map((r, i) => (
              <React.Fragment key={i}>
                <div style={{ fontFamily: 'var(--mono)' }}>{r.weight}kg</div>
                <div style={{ fontFamily: 'var(--mono)' }}>{r.speed}m/s</div>
                <div style={{ fontFamily: 'var(--mono)', color: '#4f8cff' }}>{r.peakN}</div>
                <div style={{ fontFamily: 'var(--mono)', color: '#ff7a45' }}>{r.peakBW}%</div>
                <div style={{ fontFamily: 'var(--mono)', color: '#a855f7' }}>{r.loadRate}</div>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      <div style={{
        padding: '12px 16px', borderRadius: '10px', fontSize: '0.8125rem', lineHeight: 1.6,
        background: '#ff7a4510', borderLeft: '3px solid #ff7a45', color: 'var(--text2)',
      }}>
        The trace is the external force at the ground. Estimating the compressive force inside the knee also requires a model of joint mechanics and muscle forces.
      </div>
    </div>
  );
}

/* ── Practice ── */

function BWSpeedPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [weight, setWeight] = useState<number>(80);
  const [speed, setSpeed] = useState<number>(1.5);
  const gaitData = useMemo(() => simulate({
    height_cm: 175, weight_kg: weight, gender: 'male', age: 35,
    distance_m: 10, speed_ms: speed, noise: 0.2, seed: 710,
  }, { weight_kg: weight, speed_ms: speed }), [simulate, weight, speed]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % gaitData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [gaitData.nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'grfV', label: 'Vertical GRF', data: gaitData.signals.grfVertical, color: '#4f8cff', visible: true },
  ], [gaitData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <label style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>
          Weight: {weight} kg
          <input type="range" min={40} max={120} value={weight} onChange={(e) => setWeight(Number(e.target.value))} style={{ width: '100%', accentColor: '#ff7a45' }} />
        </label>
        <label style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>
          Speed: {speed.toFixed(1)} m/s
          <input type="range" min={0.5} max={2.5} step={0.1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%', accentColor: '#4f8cff' }} />
        </label>
      </div>
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={160} />
    </div>
  );
}

/* ── Predictions ── */

function BWSpeedPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'fillin', id: 'bw-pred-1',
      question: 'If body weight increases by 20%, peak GRF increases by approximately what percent?',
      correctAnswer: 20, tolerance: 5, unit: '%',
      formula: 'GRF is proportional to body mass: ΔF/F ≈ Δm/m',
      hint: 'GRF scales linearly with body mass at the same speed.',
    },
    {
      type: 'mc', id: 'bw-pred-2',
      question: 'What happens to the simulated peak GRF as walking speed increases at fixed mass?',
      options: ['Increase', 'Decrease', 'Stay the same', 'Depends on weight'],
      correctIndex: 0,
      explanation: 'The simulator increases its vertical force scale with speed.',
      hint: 'Consider how the displayed force curve responds to speed in this model.',
    },
    {
      type: 'mc', id: 'bw-pred-3',
      question: 'Which example has greater peak force in this model: 90 kg at 0.8 m/s or 70 kg at 2.0 m/s?',
      options: ['90 kg slow walker', '70 kg fast walker', 'About equal', 'Cannot determine'],
      correctIndex: 0,
      explanation: 'For these settings, the simulator’s mass and speed factors together give the heavier example a slightly higher peak.',
      hint: 'Both mass and speed contribute. The model scales the force curve by mass × [1 + 0.16 × (speed − 1.2)] in this range.',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict how weight and speed affect GRF.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E2BodyweightSpeed(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="How Weight and Speed Affect GRF"
          body={`Ground reaction forces scale with two primary factors: body mass and walking speed. Understanding this relationship is fundamental for clinical assessment, rehabilitation planning, and injury prevention.

At a fixed speed, this model scales the vertical force curve in proportion to body mass. A normalized result divides the measured force by body weight in newtons.

Walking speed also increases GRF, primarily through higher impact velocities at heel strike and greater propulsive demands at push-off. In this example a speed factor scales the force peaks. These model outputs illustrate changes, with measured forces varying across people and conditions.`}


        />
      ),
    },
    {
      id: 'predictions', name: 'Predictions', xpReward: 20,
      render: (reportScore) => <BWSpeedPredictions onComplete={reportScore} />,
    },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => <MaterialsStep onComplete={reportScore} requiredPlacements={[]} />,
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Set Body Weight', description: 'Use the weight slider (40–120 kg). Before revealing the GRF, predict the peak force in Newtons and as % body weight.', icon: '⚖️' },
          { id: 'p2', title: 'Set Speed', description: 'Use the speed slider (0.5–2.5 m/s). Watch how the GRF curve shape and amplitude change with walking speed.', icon: '🏃' },
          { id: 'p3', title: 'Estimate force and loading rate', description: 'Estimate peak force from the trace and normalize it by weight. Loading rate is the slope between 20% and 80% of the first loading peak. Compare at least three distinct settings.', icon: '📝' },
          { id: 'p4', title: 'Record 3 Conditions', description: 'You must record data at 3 different weight/speed combinations to complete this step. Compare your predictions to actuals.', icon: '📋' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <BWSpeedResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: <PracticeStep simulationComponent={<BWSpeedPractice />} />,
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'bw-ref-1', predictionKey: 'bw-pred-1', question: 'GRF increase with 20% more weight', actualValue: '~20', unit: '%', explanation: 'At constant speed, the model multiplies force by mass, so a 20% mass increase scales peak force by the same amount.' },
          { id: 'bw-ref-2', predictionKey: 'bw-pred-2', question: 'Speed effect on GRF', actualValue: 'Increases', unit: '', explanation: 'The simulator’s speed multiplier scales the vertical force curve.' },
          { id: 'bw-ref-3', predictionKey: 'bw-pred-3', question: 'Heavier slow vs lighter fast', actualValue: '90 kg slow walker', unit: '', explanation: 'For these settings, mass × speed factor is about 84.2 kg versus 79.0 kg. The model applies the same gravity and reference force curve to both.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="How Weight and Speed Affect GRF"
          keyFormula="Normalized peak (%) = 100 × peak vertical force / body weight"
          keyConcept="Changing mass and speed changes the modeled external force. Normalization expresses peak force relative to body weight."
          moduleId="m3" expId="bodyweight-speed"
          nextExpPath="/experiment/m3/pathological-grf"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m3" expId="bodyweight-speed" steps={steps} />;
}

export default E2BodyweightSpeed;
