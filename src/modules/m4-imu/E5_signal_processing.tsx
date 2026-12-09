// src/modules/m4-imu/E5_signal_processing.tsx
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
import SignalPlot, { type SignalChannel } from '../../components/SignalPlot';
import { applyLowPassFilter, addSensorNoise, applyZeroLagLowPass, butterworthDelay } from '../../engine/imuSimulator';

/* ═══════════════════════════════════════════════════════
   Experiment 5 — Filtering IMU Signals
   Raw noisy signal vs filtered. Butterworth / Moving Avg.
   Cutoff slider. SNR score. Badge: signal-cleaner
   ═══════════════════════════════════════════════════════ */

/* ── Moving average filter ── */

function movingAverage(signal: number[], windowSize: number): number[] {
  const half = Math.floor(windowSize / 2);
  const sums = [0];
  for (const value of signal) sums.push(sums[sums.length - 1] + value);
  return signal.map((_, i) => {
    const start = Math.max(0, i - half);
    const end = Math.min(signal.length, i - half + windowSize);
    return (sums[end] - sums[start]) / (end - start);
  });
}

function computeSNR(reference: number[], estimate: number[]): number {
  const mean = reference.reduce((sum, value) => sum + value, 0) / reference.length;
  const signalPower = reference.reduce((sum, value) => sum + (value - mean) ** 2, 0);
  const errorPower = reference.reduce((sum, value, i) => sum + (value - estimate[i]) ** 2, 0);
  return 10 * Math.log10(Math.max(signalPower, Number.EPSILON) / Math.max(errorPower, Number.EPSILON));
}

type FilterType = 'butterworth' | 'zero-lag' | 'moving-average';
const SETTINGS = Array.from({ length: 49 }, (_, i) => i + 1);

function useFilteredSignals(setting: number, filterType: FilterType, noiseSeed: number) {
  const simulate = useLabSimulation();
  const prepared = useMemo(() => {
    const base = simulate({ height_cm: 170, weight_kg: 70, sex: 'male', age: 25, distance_m: 10 }, { noise: 0 });
    const clean = base.signals.accZ.slice(0, 6 * base.sampleRate);
    const mean = clean.reduce((sum, value) => sum + value, 0) / clean.length;
    const raw = addSensorNoise(clean.map((value) => value - mean), 0, noiseSeed).map((value) => value + mean);
    const filter = (type: FilterType, value: number) => type === 'butterworth'
      ? applyLowPassFilter(raw, value, base.sampleRate)
      : type === 'zero-lag' ? applyZeroLagLowPass(raw, value, base.sampleRate) : movingAverage(raw, value);
    const rawSNR = computeSNR(clean, raw);
    const bestSNR = Math.max(...SETTINGS.flatMap((value) => [
      computeSNR(clean, filter('butterworth', value)),
      computeSNR(clean, filter('zero-lag', value)),
      computeSNR(clean, filter('moving-average', value)),
    ]));
    return { clean, raw, filter, rawSNR, bestSNR, sampleRate: base.sampleRate, nSamples: clean.length };
  }, [simulate, noiseSeed]);
  const filtered = prepared.filter(filterType, setting);
  return { ...prepared, filtered, filteredSNR: computeSNR(prepared.clean, filtered) };
}

function SignalProcessingResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const [setting, setSetting] = useState(25);
  const [filterType, setFilterType] = useState<FilterType>('butterworth');
  const [submitted, setSubmitted] = useState(false);
  const { clean, raw, filtered, rawSNR, filteredSNR, bestSNR, sampleRate } = useFilteredSignals(setting, filterType, 912);
  const gain = filteredSNR - rawSNR;
  const availableGain = bestSNR - rawSNR;
  const score = availableGain > .001 ? Math.max(0, Math.min(100, 100 * gain / availableGain)) : 100;
  const channels: SignalChannel[] = [
    { id: 'clean', label: 'Reference AccZ (m/s²)', data: clean, color: '#4f8cff', visible: true },
    { id: 'raw', label: 'Noisy AccZ (m/s²)', data: raw, color: '#ff5252', visible: true },
    { id: 'filtered', label: 'Filtered AccZ (m/s²)', data: filtered, color: '#52e5a0', visible: true },
  ];
  return (
    <div className="lab-stack">
      <h2>Tune a low-pass filter</h2>
      <p>Increase SNR against the clean reference. The score uses the improvement available from the controls for this recording. Timing shifts and waveform distortion count as error.</p>
      <label>Filter
        <select disabled={submitted} value={filterType} onChange={(event) => setFilterType(event.target.value as FilterType)}>
          <option value="butterworth">Butterworth low-pass (real-time, causal)</option>
          <option value="zero-lag">Butterworth forward–backward (offline, zero lag)</option>
          <option value="moving-average">Moving average</option>
        </select>
      </label>
      <label>{filterType === 'moving-average' ? `Window ${setting} samples` : `Cutoff ${setting} Hz`}
        <input type="range" min={1} max={49} value={setting} disabled={submitted} onChange={(event) => setSetting(Number(event.target.value))} />
      </label>
      <SignalPlot channels={channels} sampleRate={sampleRate} windowSeconds={clean.length / sampleRate} />
      <p>Raw {rawSNR.toFixed(2)} dB · Filtered {filteredSNR.toFixed(2)} dB · Best available {bestSNR.toFixed(2)} dB</p>
      {filterType === 'butterworth' && <p>A causal 2nd-order Butterworth at {setting} Hz delays slow signal components by about {(butterworthDelay(setting) * 1000).toFixed(0)} ms. Running the same filter forwards and backwards removes the delay but needs the whole recording, so it only works offline.</p>}
      <p>Score {Math.round(score)}%</p>
      {!submitted && <button className="btn-primary" type="button" onClick={() => { setSubmitted(true); onComplete?.(score); }}>Submit filter settings</button>}
    </div>
  );
}

/* ── Practice ── */

function SignalProcessingPractice(): React.JSX.Element {
  const [round, setRound] = useState(1);
  const [cutoff, setCutoff] = useState(25);
  const [filterType, setFilterType] = useState<FilterType>('butterworth');

  const seeds = [912, 1024, 2048];
  const currentSeed = seeds[(round - 1) % seeds.length];

  const { raw, filtered, filteredSNR, sampleRate, nSamples } = useFilteredSignals(cutoff, filterType, currentSeed);
  const [currentSample, setCurrentSample] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setCurrentSample((s) => (s + 1) % nSamples), 10);
    return () => clearInterval(t);
  }, [nSamples]);

  const channels: SignalChannel[] = useMemo(() => [
    { id: 'raw', label: 'Raw', data: raw, color: '#ff525270' as string, visible: true },
    { id: 'filtered', label: 'Filtered', data: filtered, color: '#52e5a0', visible: true },
  ], [raw, filtered]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ padding: '3px 10px', borderRadius: '20px', fontSize: '0.625rem', fontWeight: 700, background: 'var(--amber)20', border: '1px solid var(--amber)40', color: 'var(--amber)' }}>
          Round {round}/3
        </span>
        {round < 3 && (
          <button onClick={() => setRound((r) => r + 1)} className="btn-ghost" style={{ padding: '4px 12px', fontSize: '0.6875rem' }}>
            Next Round →
          </button>
        )}
        <span style={{ fontSize: '0.75rem', color: filteredSNR >= 0 ? 'var(--teal)' : 'var(--text3)', fontFamily: 'var(--mono)' }}>
          SNR: {filteredSNR.toFixed(1)} dB
        </span>
      </div>

      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
        <select aria-label="Filter type"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as FilterType)}
          style={{ padding: '6px 10px', borderRadius: '6px', background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '0.75rem' }}
        >
          <option value="butterworth">Butterworth</option>
          <option value="moving-average">Moving Average</option>
        </select>
        <input type="range" aria-label="Filter cutoff or window" min={1} max={49} step={1} value={cutoff}
          onChange={(e) => setCutoff(parseInt(e.target.value))}
          style={{ flex: 1, accentColor: 'var(--teal)' }} />
        <span style={{ fontFamily: 'var(--mono)', fontSize: '0.75rem', color: 'var(--teal)', minWidth: '50px' }}>{cutoff} {filterType === 'moving-average' ? 'samples' : 'Hz'}</span>
      </div>

      <SignalPlot channels={channels} sampleRate={sampleRate} windowSeconds={3} currentSample={currentSample} height={180} />
    </div>
  );
}

/* ── Predictions ── */

function SignalProcessingPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'fillin', id: 'sp-pred-1',
      question: 'What is the typical frequency range of the walking gait signal? (center Hz)',
      correctAnswer: 2, tolerance: 1, unit: 'Hz',
      formula: 'Cadence ~110–120 steps/min ≈ 2 steps/s ≈ 1 Hz stride rate. With harmonics, most gait signal energy lies in about 0.5–5 Hz.',
      hint: 'Walking cadence is about 110–120 steps per minute. Convert steps per minute to steps per second.',
    },
    {
      type: 'mc', id: 'sp-pred-2',
      question: 'A low-pass filter with 2 Hz cutoff frequency removes?',
      options: ['Signals below 2 Hz', 'Signals above 2 Hz', 'All signals', 'DC component only'],
      correctIndex: 1,
      explanation: 'A low-pass filter passes frequencies BELOW the cutoff and attenuates (removes) frequencies ABOVE it. At 2 Hz cutoff, everything above 2 Hz is filtered out.',
      hint: 'Low-pass = passes LOW frequencies. What happens to the higher frequencies?',
    },
    {
      type: 'fillin', id: 'sp-pred-3',
      question: 'What is the recommended low-pass cutoff frequency for gait IMU signals? (Hz)',
      correctAnswer: 10, tolerance: 5, unit: 'Hz',
      formula: '10 Hz is one setting to test. Quantify what the filter preserves and attenuates.',
      hint: 'Must be above 5 Hz (gait content) but below 20 Hz (starts to keep noise). Think of a middle ground.',
    },
  ];
  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict optimal filtering parameters for IMU gait signals.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E5SignalProcessing(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="Filtering IMU Signals"
          body={`Raw IMU signals are rarely clean enough for direct analysis. They contain two main types of contamination: high-frequency measurement noise (random electronic noise inherent to MEMS sensors) and motion artifacts (vibrations from adjacent structures, cable flex, or skin movement).

The solution is digital signal filtering. A low-pass filter selectively removes high-frequency content above a chosen cutoff frequency, preserving the slow, smooth gait signals while eliminating noise. Walking generates biomechanical signals predominantly in the 0.5–5 Hz range (gait cycle frequency and its harmonics), while noise occupies the 20–200 Hz range.

A Butterworth low-pass filter has a maximally flat passband and attenuates progressively around the cutoff. A centered moving average uses a window in samples and can smooth useful peaks. Cutoff frequency selection is critical: too low removes real biomechanical peaks; too high passes noise.

The cutoff is a design choice that depends on the signal and the analysis objective. The exact choice depends on walking speed (faster gait has higher harmonics), sensor placement (foot needs higher cutoff than thigh), and the specific analysis performed.`}

        />
      ),
    },
    { id: 'predictions', name: 'Predictions', xpReward: 20, render: (reportScore) => <SignalProcessingPredictions onComplete={reportScore} /> },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => <MaterialsStep onComplete={reportScore} requiredPlacements={[{ sensorId: 'imu-foot', zone: 'LEFT_FOOT' }]} />,
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Observe Raw vs Filtered', description: 'The red panel shows the raw noisy AccZ signal. The green panel shows the filtered version. Both stream in real time. The blue trace in the filtered panel is the true clean reference.', icon: '📊' },
          { id: 'p2', title: 'Start with High Cutoff (49 Hz)', description: 'Set cutoff to 49 Hz. The filtered signal looks almost identical to the raw — most noise passes through. The SNR barely improves.', icon: '🔴' },
          { id: 'p3', title: 'Move Down to 10 Hz', description: 'Set cutoff to ~10 Hz. The filtered signal now closely tracks the clean reference while removing most noise. Compare the measured SNR and peak timing with the clean trace.', icon: '🟢' },
          { id: 'p4', title: 'Try Too Low (2 Hz)', description: 'Now try 2 Hz. The signal becomes over-smoothed — the heel strike peak is rounded and reduced. This demonstrates how over-filtering removes real gait data. Find the sweet spot, then submit.', icon: '🎯' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <SignalProcessingResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<SignalProcessingPractice />}
        />
      ),
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'r1', predictionKey: 'sp-pred-1', question: 'Walking signal frequency range?', actualValue: '~2', unit: 'Hz', explanation: 'A cadence of 120 steps/min corresponds to 2 steps/s and 1 same-foot stride/s. With harmonics up to 5 Hz. Most energy is in 0.5–5 Hz — this must be preserved by the filter.' },
          { id: 'r2', predictionKey: 'sp-pred-2', question: 'Low-pass 2 Hz removes?', actualValue: 'Signals above 2 Hz', unit: '', explanation: 'Low-pass filter attenuates frequencies ABOVE the cutoff. At 2 Hz cutoff, the filter increasingly attenuates frequencies above 2 Hz. Some useful signal can be lost and some noise remains.' },
          { id: 'r3', predictionKey: 'sp-pred-3', question: 'Best cutoff for gait IMU?', actualValue: '~10', unit: 'Hz', explanation: 'Filter choice depends on the signal, measurement task, and acceptable timing distortion.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="Filtering IMU Signals"
          keyFormula="Low-pass filters attenuate above the cutoff · a causal 2nd-order Butterworth delays slow components by about √2 / (2π·fc) · forward–backward (zero-lag) filtering removes the delay offline"
          keyConcept="Select settings by comparing the filtered trace with a reference. Excess smoothing can change both peak amplitude and event timing."
          badgeId="signal-cleaner"
          moduleId="m4"
          expId="signal-processing"
          nextExpPath="/module/m5"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m4" expId="signal-processing" steps={steps} />;
}

export default E5SignalProcessing;
