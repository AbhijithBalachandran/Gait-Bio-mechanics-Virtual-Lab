// src/modules/m3-grf/E3_pathological_grf.tsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { firstStrideSamples } from '../../engine/syntheticGait';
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
import { motion } from 'framer-motion';

/* ═══════════════════════════════════════════════════════
   Experiment 3 — Pathological GRF Patterns
   Side-by-side normal vs pathological + mystery classifier
   ═══════════════════════════════════════════════════════ */

type Pathology = 'normal' | 'parkinsonian' | 'hemiplegic' | 'antalgic';

const PATHOLOGY_DESCRIPTIONS: Record<Pathology, string> = {
  normal: 'Symmetric example with a stance double peak',
  parkinsonian: 'Illustrative shorter steps and different contact timing',
  hemiplegic: 'Example with reduced right-side force and stance time',
  antalgic: 'Example with a larger reduction in right-side force and stance time',
};

const PATHOLOGY_COLORS: Record<Pathology, string> = {
  normal: '#52e5a0',
  parkinsonian: '#a855f7',
  hemiplegic: '#ff5252',
  antalgic: '#ffa940',
};

/* ── Results: Mystery GRF classifier ── */

function PathologicalResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const simulate = useLabSimulation();
  const [viewMode, setViewMode] = useState<'explore' | 'mystery'>('explore');
  const [selectedPathology, setSelectedPathology] = useState<Pathology>('normal');
  const [currentSample, setCurrentSample] = useState<number>(0);
  const [mysteryRound, setMysteryRound] = useState<number>(0);
  const [mysteryGuess, setMysteryGuess] = useState<string>('');
  const [mysterySubmitted, setMysterySubmitted] = useState<boolean>(false);
  const [mysteryHistory, setMysteryHistory] = useState<{ answer: Pathology; guess: string; correct: boolean }[]>([]);

  // Deterministic mystery sequence
  const mysterySequence: Pathology[] = useMemo(() => ['antalgic', 'parkinsonian', 'hemiplegic'], []);
  const currentMystery = mysterySequence[mysteryRound] ?? 'normal';

  // Normal reference
  const normalData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
    distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 800, pathology: 'normal',
  }, { pathology: 'normal' }), [simulate]);

  // Explore/Mystery data
  const pathData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
    distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 810 + mysteryRound,
    pathology: viewMode === 'explore' ? selectedPathology : currentMystery,
  }, { seed: 810 + mysteryRound, pathology: viewMode === 'explore' ? selectedPathology : currentMystery }), [simulate, mysteryRound, viewMode, selectedPathology, currentMystery]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % normalData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [normalData.nSamples]);

  const normalChannels: SignalChannel[] = useMemo(() => [
    { id: 'grfV_norm', label: 'Normal GRF (N)', data: normalData.signals.grfVertical, color: '#ffffff40', visible: true },
  ], [normalData]);

  const pathChannels: SignalChannel[] = useMemo(() => {
    const color = viewMode === 'explore' ? PATHOLOGY_COLORS[selectedPathology] : '#4f8cff';
    return [
      { id: 'grfV_path', label: 'Left vertical GRF (N)', data: pathData.signals.grfVertical, color, visible: true },
      { id: 'grfV_right', label: 'Right vertical GRF (N)', data: pathData.signals.rightGrfVertical, color: '#ffa940', visible: true, dashed: true },
    ];
  }, [pathData, viewMode, selectedPathology]);
  const forceAxisMax = useMemo(() => {
    const peak = (force: number[]) => force.reduce((highest, value) => Math.max(highest, value), 0);
    return 100 * Math.ceil(Math.max(
      peak(normalData.signals.grfVertical),
      peak(pathData.signals.grfVertical),
      peak(pathData.signals.rightGrfVertical),
    ) / 100);
  }, [normalData, pathData]);

  // Symmetry index
  const symmetryIndex = useMemo(() => {
    const grfV = pathData.signals.grfVertical;
    const cycleLen = firstStrideSamples(pathData);
    if (!cycleLen || grfV.length < cycleLen) return 0;
    const impulse = (values: number[]) => values.slice(0, cycleLen).reduce((sum, value) => sum + value, 0) / pathData.sampleRate;
    const left = impulse(grfV);
    const right = impulse(pathData.signals.rightGrfVertical);
    const mean = (left + right) / 2;
    return mean > 0 ? Number((100 * Math.abs(left - right) / mean).toFixed(1)) : 0;
  }, [pathData]);

  const handleMysterySubmit = useCallback((): void => {
    const correct = mysteryGuess.toLowerCase() === currentMystery.toLowerCase();
    setMysteryHistory((prev) => [...prev, { answer: currentMystery, guess: mysteryGuess, correct }]);
    setMysterySubmitted(true);
  }, [mysteryGuess, currentMystery]);

  const handleNextMystery = useCallback((): void => {
    if (mysteryRound < mysterySequence.length - 1) {
      setMysteryRound((r) => r + 1);
      setMysteryGuess('');
      setMysterySubmitted(false);
    } else {
      const correctCount = mysteryHistory.filter((h) => h.correct).length;
      const score = Math.round((correctCount / mysterySequence.length) * 100);
      onComplete?.(score);
    }
  }, [mysteryRound, mysterySequence, mysteryHistory, onComplete]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Mode toggle */}
      <div className="lab-phone-row" style={{ display: 'flex', gap: '8px' }}>
        <button onClick={() => setViewMode('explore')} style={{
          padding: '8px 16px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
          background: viewMode === 'explore' ? 'var(--accent)' : 'var(--card)',
          color: viewMode === 'explore' ? '#fff' : 'var(--text2)',
          border: `1px solid ${viewMode === 'explore' ? 'var(--accent)' : 'var(--border)'}`,
        }}>
          📚 Explore Patterns
        </button>
        <button onClick={() => { setViewMode('mystery'); setMysteryRound(0); setMysteryHistory([]); setMysteryGuess(''); setMysterySubmitted(false); }} style={{
          padding: '8px 16px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
          background: viewMode === 'mystery' ? 'var(--accent)' : 'var(--card)',
          color: viewMode === 'mystery' ? '#fff' : 'var(--text2)',
          border: `1px solid ${viewMode === 'mystery' ? 'var(--accent)' : 'var(--border)'}`,
        }}>
          🔍 Mystery Classifier (3 rounds)
        </button>
      </div>

      {/* Explore: pathology selector */}
      {viewMode === 'explore' && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {(['normal', 'parkinsonian', 'hemiplegic', 'antalgic'] as const).map((p) => (
            <button key={p} onClick={() => setSelectedPathology(p)} style={{
              padding: '6px 14px', borderRadius: '8px', fontSize: '0.6875rem', fontWeight: 600,
              textTransform: 'capitalize', cursor: 'pointer',
              background: selectedPathology === p ? PATHOLOGY_COLORS[p] + '20' : 'var(--card)',
              color: selectedPathology === p ? PATHOLOGY_COLORS[p] : 'var(--text2)',
              border: `1px solid ${selectedPathology === p ? PATHOLOGY_COLORS[p] : 'var(--border)'}`,
            }}>
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Side-by-side signals */}
      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '0.5625rem', color: 'var(--text3)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>
            Normal Reference
          </div>
          <SignalPlot channels={normalChannels} sampleRate={normalData.sampleRate} windowSeconds={3} currentSample={currentSample} height={180} yMin={0} yMax={forceAxisMax} />
        </div>
        <div>
          <div style={{ fontSize: '0.5625rem', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px',
            color: viewMode === 'explore' ? PATHOLOGY_COLORS[selectedPathology] : '#4f8cff',
          }}>
            {viewMode === 'explore' ? selectedPathology : `Mystery #${mysteryRound + 1}`}
          </div>
          <SignalPlot channels={pathChannels} sampleRate={pathData.sampleRate} windowSeconds={3} currentSample={currentSample} height={180} yMin={0} yMax={forceAxisMax} />
        </div>
      </div>

      {/* Animation */}
      <GaitCanvas gaitData={pathData} speed={1.2} width={600} height={160} />

      {/* Symmetry index */}
      <div className="lab-phone-row" style={{
        display: 'flex', gap: '16px', padding: '10px 16px', borderRadius: '8px',
        background: 'var(--bg2)', alignItems: 'center',
      }}>
        <div>
          <div style={{ fontSize: '0.5rem', color: 'var(--text3)', textTransform: 'uppercase' }}>Vertical impulse symmetry index</div>
          <div style={{
            fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--mono)',
            color: 'var(--teal)',
          }}>
            {symmetryIndex}%
          </div>
        </div>
        <div style={{ fontSize: '0.625rem', color: 'var(--text3)' }}>
          SI = |left impulse − right impulse| / mean impulse × 100
        </div>
      </div>

      {/* Explore: description */}
      {viewMode === 'explore' && (
        <div style={{
          padding: '10px 14px', borderRadius: '8px', fontSize: '0.8125rem',
          background: PATHOLOGY_COLORS[selectedPathology] + '10',
          borderLeft: `3px solid ${PATHOLOGY_COLORS[selectedPathology]}`,
          color: 'var(--text2)',
        }}>
          <strong style={{ textTransform: 'capitalize' }}>{selectedPathology}:</strong> {PATHOLOGY_DESCRIPTIONS[selectedPathology]}
        </div>
      )}

      {/* Mystery: classifier */}
      {viewMode === 'mystery' && (
        <div style={{
          padding: '14px 18px', borderRadius: '12px', background: 'var(--card)', border: '1px solid var(--border)',
        }}>
          <div style={{ fontSize: '0.6875rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '10px' }}>
            🔍 Round {mysteryRound + 1}/3 — Identify the pathology
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(['parkinsonian', 'hemiplegic', 'antalgic'] as const).map((p) => (
              <button key={p} onClick={() => setMysteryGuess(p)} disabled={mysterySubmitted}
                style={{
                  padding: '8px 14px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600,
                  textTransform: 'capitalize', cursor: mysterySubmitted ? 'default' : 'pointer',
                  background: mysteryGuess === p ? 'var(--accent)' : 'var(--bg2)',
                  color: mysteryGuess === p ? '#fff' : 'var(--text2)',
                  border: `1px solid ${mysteryGuess === p ? 'var(--accent)' : 'var(--border)'}`,
                }}>
                {p}
                {mysterySubmitted && p === currentMystery && ' ✓'}
                {mysterySubmitted && p === mysteryGuess && p !== currentMystery && ' ✗'}
              </button>
            ))}
          </div>
          <div className="lab-phone-row" style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            {!mysterySubmitted && mysteryGuess && (
              <button className="btn-primary" onClick={handleMysterySubmit} style={{ padding: '6px 16px', fontSize: '0.75rem' }}>
                Classify →
              </button>
            )}
            {mysterySubmitted && (
              <>
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  style={{ fontSize: '0.75rem', fontWeight: 600, color: mysteryGuess === currentMystery ? 'var(--teal)' : 'var(--red)' }}>
                  {mysteryGuess === currentMystery ? '✓ Correct!' : `✗ It was: ${currentMystery}`}
                </motion.span>
                <button className="btn-secondary" onClick={handleNextMystery} style={{ padding: '6px 16px', fontSize: '0.75rem', marginLeft: 'auto' }}>
                  {mysteryRound < 2 ? 'Next →' : 'Finish ✓'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mystery history */}
      {mysteryHistory.length > 0 && (
        <div className="lab-phone-row" style={{ display: 'flex', gap: '6px' }}>
          {mysteryHistory.map((h, i) => (
            <span key={i} style={{
              padding: '4px 10px', borderRadius: '6px', fontSize: '0.625rem', fontFamily: 'var(--mono)',
              background: h.correct ? '#52e5a015' : '#ff525215',
              color: h.correct ? 'var(--teal)' : 'var(--red)',
              border: `1px solid ${h.correct ? '#52e5a040' : '#ff525240'}`,
              textTransform: 'capitalize',
            }}>
              {h.answer}: {h.guess} {h.correct ? '✓' : '✗'}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Practice ── */

function PathologicalPractice(): React.JSX.Element {
  const simulate = useLabSimulation();
  const [pathology, setPathology] = useState<Pathology>('parkinsonian');
  const gaitData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
    distance_m: 10, speed_ms: 1.2, noise: 0.2, seed: 820, pathology,
  }, { pathology }), [pathology, simulate]);
  const normalData = useMemo(() => simulate({
    height_cm: 170, weight_kg: 70, sex: 'male', age: 25,
    distance_m: 10, speed_ms: 1.2, noise: 0.1, seed: 830, pathology: 'normal',
  }, { pathology: 'normal' }), [simulate]);
  const [currentSample, setCurrentSample] = useState<number>(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSample((s) => (s + 1) % normalData.nSamples);
    }, 10);
    return () => clearInterval(timer);
  }, [normalData.nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'norm', label: 'Normal', data: normalData.signals.grfVertical, color: '#ffffff30', visible: true },
    { id: 'path', label: pathology, data: gaitData.signals.grfVertical, color: PATHOLOGY_COLORS[pathology], visible: true },
  ], [normalData, gaitData, pathology]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="lab-phone-row" style={{ display: 'flex', gap: '6px' }}>
        {(['parkinsonian', 'hemiplegic', 'antalgic'] as const).map((p) => (
          <button key={p} onClick={() => setPathology(p)} style={{
            padding: '6px 12px', borderRadius: '8px', fontSize: '0.6875rem', fontWeight: 600,
            textTransform: 'capitalize', cursor: 'pointer',
            background: pathology === p ? PATHOLOGY_COLORS[p] + '20' : 'var(--card)',
            color: pathology === p ? PATHOLOGY_COLORS[p] : 'var(--text2)',
            border: `1px solid ${pathology === p ? PATHOLOGY_COLORS[p] : 'var(--border)'}`,
          }}>{p}</button>
        ))}
      </div>
      <SignalPlot channels={channels} sampleRate={100} windowSeconds={3} currentSample={currentSample} height={200} />
      <GaitCanvas gaitData={gaitData} speed={1.2} width={600} height={160} />
    </div>
  );
}

/* ── Predictions ── */

function PathologicalPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'mc', id: 'path-pred-1',
      question: 'A person has a painful right knee. What do you expect for the right vertical force compared with the left?',
      options: ['Lower peaks and a shorter stance on the right', 'Lower second peak only on the left', 'Higher peaks on the right', 'No difference'],
      correctIndex: 0,
      explanation: 'An antalgic pattern reduces time and load on the painful limb: right stance and single support shorten and the right peaks fall, while the sound limb takes more of the load.',
      hint: 'People limit how long and how hard they load a painful limb.',
    },
    {
      type: 'mc', id: 'path-pred-2',
      question: 'How does a shuffling Parkinsonian pattern typically change the vertical force curve?',
      options: ['Higher, sharper peaks', 'Flatter curve with smaller peaks and a shallower valley', 'Peaks reverse order', 'Only the right side changes'],
      correctIndex: 1,
      explanation: 'Short, shuffling steps with reduced push-off and flat-foot contact mean smaller vertical accelerations of the centre of mass, so the curve flattens toward body weight. Double support is also longer.',
      hint: 'Smaller centre-of-mass excursions need smaller deviations from body weight.',
    },
    {
      type: 'mc', id: 'path-pred-3',
      question: 'What is the unsigned symmetry index used here?',
      options: ['SI = |L−R|/mean × 100', 'SI = (L+R)/2', 'SI = L/R × 100', 'SI = (L−R)/(L+R)'],
      correctIndex: 0,
      explanation: 'SI = |L−R|/mean × 100 reports the magnitude of relative asymmetry. L and R are vertical impulses over one modeled stride.',
      hint: 'The formula normalizes the difference by the average of both sides.',
    },
  ];

  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict how pathology alters the GRF pattern.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E3PathologicalGRF(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="Pathological GRF Patterns"
          body={`Health conditions and task differences can change force traces, including peak values and asymmetry. Understanding these patterns is essential for gait analysis in rehabilitation settings.

The Parkinsonian example has short steps, reduced push-off and flat-foot contact, so its vertical force curve is flatter, with smaller peaks and a shallower valley, and double support is longer.

In the hemiparetic example the affected limb has a shorter stance, lower loading and reduced push-off (second peak and propulsive force). In the antalgic example the painful limb has a markedly shorter stance and single support and lower peaks, while the sound limb takes more load. In both, the summed force of both feet still averages body weight over a stride. Health conditions overlap in measured gait features, so a force pattern alone does not establish a diagnosis.`}

        />
      ),
    },
    {
      id: 'predictions', name: 'Predictions', xpReward: 20,
      render: (reportScore) => <PathologicalPredictions onComplete={reportScore} />,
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
          { id: 'p1', title: 'Explore Patterns', description: 'Switch between Normal, Parkinsonian, Hemiplegic, and Antalgic gait modes. Compare each pathological pattern against the normal reference (grey).', icon: '📚' },
          { id: 'p2', title: 'Note Key Differences', description: 'Compare peak height, timing, and shape across the illustrated recordings.', icon: '🔍' },
          { id: 'p3', title: 'Check Symmetry Index', description: 'Compare the vertical impulse symmetry index across the model conditions.', icon: '⚖️' },
          { id: 'p4', title: 'Mystery Classifier', description: 'Switch to Mystery mode. You will see 3 unlabeled GRF curves and must match each simulated trace to a model condition using the illustrated loading and contact assumptions.', icon: '🎯' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <PathologicalResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: <PracticeStep simulationComponent={<PathologicalPractice />} />,
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'path-ref-1', predictionKey: 'path-pred-1', question: 'Antalgic GRF effect', actualValue: 'Reduced right-side peaks', unit: '', explanation: 'The painful (right) limb shows lower peaks and a shorter stance; the sound limb carries more load.' },
          { id: 'path-ref-2', predictionKey: 'path-pred-2', question: 'Parkinsonian GRF', actualValue: 'Flatter curve', unit: '', explanation: 'Smaller peaks, a shallower valley and longer double support follow from short steps and reduced push-off.' },
          { id: 'path-ref-3', predictionKey: 'path-pred-3', question: 'Symmetry Index formula', actualValue: 'SI=|L−R|/mean×100', unit: '', explanation: 'The index expresses the absolute left-right impulse difference relative to their mean.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="Pathological GRF Patterns"
          keyFormula="Vertical impulse SI = |L − R| / [(L + R)/2] × 100"
          keyConcept="Pathology changes force magnitude, shape and timing, and shifts load between limbs. Impulse symmetry quantifies the shift; it does not identify the cause."
          moduleId="m3" expId="pathological-grf"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m3" expId="pathological-grf" steps={steps} />;
}

export default E3PathologicalGRF;
