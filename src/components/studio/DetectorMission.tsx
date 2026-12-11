import { useId, useMemo, useRef, useState } from 'react';
import GaitCanvas from '../GaitCanvas';
import SignalPlot, { type SignalChannel } from '../SignalPlot';
import DownloadButton from './DownloadButton';
import TrialTimeline from './TrialTimeline';
import { useTrialPlayback } from '../../hooks/useTrialPlayback';
import { labReport } from '../../engine/labReport';
import { getEnrollment, logEvent } from '../../research/researchLog';
import {
  DEFAULT_DETECTOR, MISSION_CASES, MISSION_TOLERANCE_MS, SENSOR_LABELS, createMissionTrial, defaultThreshold, evaluateDetector,
  formatMissionCode, verticalUnit, type DetectorSettings, type MissionCase, type Sensor,
} from '../../engine/labMissions';

const colors = { signal: '#4f8cff', threshold: '#bd92ff', matched: '#52e5a0', missed: '#ffa940', extra: '#ff8585' };
const sensorKeys = Object.keys(SENSOR_LABELS) as Sensor[];
type Stage = 'practice' | 'test' | 'result';

export default function DetectorMission({ kind, seed, workbench = false, onComplete, personalBest }: {
  kind: MissionCase;
  seed: number;
  workbench?: boolean;
  onComplete?: (score: number) => void;
  personalBest?: number;
}) {
  const [settings, setSettings] = useState<DetectorSettings>(DEFAULT_DETECTOR);
  const [stage, setStage] = useState<Stage>('practice');
  // In research mode the feedback view is the participant's allocated arm and cannot be changed.
  const [enrollment] = useState(() => getEnrollment());
  const [feedback, setFeedback] = useState<'summary' | 'replay'>(enrollment?.arm ?? 'replay');
  const [reviewed, setReviewed] = useState(false);
  const plotRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackTitle = useId();
  const phase = stage === 'practice' ? 'practice' : 'check';
  const trial = useMemo(() => createMissionTrial(kind, seed, phase, settings.sensor), [kind, seed, phase, settings.sensor]);
  const result = useMemo(() => evaluateDetector(trial, settings), [trial, settings]);
  const { gait } = trial;
  const playback = useTrialPlayback(gait.nSamples - 1, gait.sampleRate);
  const score = result.score;
  const signalLow = Math.min(...trial.signal);
  const signalHigh = Math.max(...trial.signal);
  const thresholdStep = settings.sensor === 'pressure' ? .01 : .5;
  const code = formatMissionCode(kind, seed);
  const unit = verticalUnit(settings.sensor);
  const locked = stage !== 'practice';
  const showScore = stage === 'result' || (stage === 'practice' && reviewed);
  const showAnnotations = showScore && feedback === 'replay';
  const errors = [
    ...result.missed.map((sample) => ({ kind: 'Missed contact', sample })),
    ...result.extra.map((sample) => ({ kind: 'Extra detection', sample })),
  ].sort((a, b) => a.sample - b.sample);

  function update<K extends keyof DetectorSettings>(key: K, value: DetectorSettings[K]) {
    setReviewed(false);
    setSettings((previous) => ({ ...previous, [key]: value }));
  }

  function changeSensor(sensor: Sensor) {
    setReviewed(false);
    setSettings((previous) => ({
      ...previous, sensor, threshold: defaultThreshold(sensor), hysteresis: 0,
    }));
  }

  function changeStage(next: Stage) {
    playback.seek(0);
    setStage(next);
    if (next === 'practice') setReviewed(false);
    window.requestAnimationFrame(() => headingRef.current?.focus());
  }

  const plotChannels = useMemo(() => {
    const { filtered, pairs, missed, extra } = result;
    const channels: SignalChannel[] = [
      { id: 'signal', label: `Detector input (${unit})`, data: filtered, color: colors.signal, visible: true },
      { id: 'threshold', label: 'Threshold', data: filtered.map(() => settings.threshold), color: colors.threshold, visible: true },
    ];
    if (showAnnotations) {
      const markers = [
        { id: 'matched', label: 'Matched detection', samples: pairs.map((pair) => pair.detected), color: colors.matched },
        { id: 'missed', label: 'Missed contact', samples: missed, color: colors.missed },
        { id: 'extra', label: 'Extra detection', samples: extra, color: colors.extra },
      ];
      for (const marker of markers) {
        const samples = new Set(marker.samples);
        channels.push({
          id: marker.id, label: marker.label, color: marker.color, visible: true,
          data: filtered.map((value, sample) => samples.has(sample) ? value : Number.NaN), markersOnly: true,
        });
      }
    }
    return channels;
  }, [result, unit, settings.threshold, showAnnotations]);

  const meanAbsoluteOffset = result.offsets.length > 0
    ? result.offsets.reduce((sum, offset) => sum + Math.abs(offset) * 1000 / gait.sampleRate, 0) / result.offsets.length
    : null;
  const timingSummary = meanAbsoluteOffset === null ? 'Unavailable' : `${meanAbsoluteOffset.toFixed(1)} ms`;

  function makeReport() {
    return labReport('KinetraxLearn mission report', 'Simulated initial-contact trial. All reference events come from the gait model.', [
      ['Challenge', code],
      ['Case', MISSION_CASES[kind].name],
      ['Trial', 'Transfer recording'],
      ['Sensor', SENSOR_LABELS[settings.sensor]],
      ['Detector', settings.method === 'peak' ? 'Peak detector' : 'Rising threshold'],
      ['Threshold', `${settings.threshold} ${unit}`],
      ['Trailing average', `${settings.smoothing} samples`],
      ['Minimum spacing', `${settings.spacingMs} ms`],
      ['Points (F1 × timing factor)', `${score}`],
      ['F1 · precision · recall', `${Math.round(100 * result.f1)}% · ${result.precision === null ? '—' : Math.round(100 * result.precision) + '%'} · ${result.recall === null ? '—' : Math.round(100 * result.recall) + '%'}`],
      ['Hysteresis', settings.method === 'crossing' ? `${settings.hysteresis} ${unit}` : 'Not used'],
      ['Timing bias of matched events', result.biasMs === null ? 'Unavailable' : `${result.biasMs.toFixed(1)} ms`],
      ['Matched / missed / extra', `${result.tp} / ${result.fn} / ${result.fp}`],
      ['Mean absolute timing error of matched events', timingSummary],
      ['Matching window', `±${MISSION_TOLERANCE_MS} ms`],
      ['Missed contact times (s)', result.missed.map((sample) => (sample / gait.sampleRate).toFixed(2)).join(', ') || 'None'],
      ['Extra detection times (s)', result.extra.map((sample) => (sample / gait.sampleRate).toFixed(2)).join(', ') || 'None'],
    ], [plotRef.current?.querySelector('canvas')?.toDataURL('image/png') ?? '']);
  }

  return (
    <section className="studio-panel lab-stack">
      <div className="studio-task-heading">
        <div>
          <h2 ref={headingRef} tabIndex={-1}>{workbench ? 'Build Your Wearable' : MISSION_CASES[kind].name}</h2>
          {!workbench && <p className="studio-case-file">{MISSION_CASES[kind].caseFile}</p>}
          <p>{MISSION_CASES[kind].detail} Tune on practice, then test the same settings at a different speed.</p>
          {!workbench && <details onToggle={(event) => {
            if (event.currentTarget.open) logEvent({ type: 'mission', context: code, item: 'hint' });
          }}>
            <summary>Hint</summary>
            <p>{MISSION_CASES[kind].hint}</p>
          </details>}
        </div>
        {personalBest !== undefined && <p className="studio-best">Personal best <strong>{personalBest} points</strong></p>}
      </div>
      <ol className="studio-sequence" aria-label="Mission stages">
        {(['practice', 'test', 'result'] as const).map((step, index) => (
          <li key={step} aria-current={stage === step ? 'step' : undefined}>
            {index + 1} · {['Tune', 'Test', 'Review'][index]}
          </li>
        ))}
      </ol>
      <div className="studio-control-grid">
        {workbench && <label>Sensor placement
          <select disabled={locked} value={settings.sensor} onChange={(event) => changeSensor(event.target.value as Sensor)}>
            {sensorKeys.map((sensor) => <option key={sensor} value={sensor}>{SENSOR_LABELS[sensor]}</option>)}
          </select>
        </label>}
        {workbench && <label>Detection rule
          <select disabled={locked} value={settings.method} onChange={(event) => update('method', event.target.value as DetectorSettings['method'])}>
            <option value="crossing">Rising threshold</option>
            <option value="peak">Local peaks</option>
          </select>
        </label>}
        <label>Threshold · {settings.threshold.toFixed(settings.sensor === 'pressure' ? 2 : 1)} {unit}
          <input disabled={locked} type="range" min={Math.floor(signalLow / thresholdStep) * thresholdStep}
            max={Math.ceil(signalHigh / thresholdStep) * thresholdStep} step={thresholdStep} value={settings.threshold}
            onChange={(event) => update('threshold', Number(event.target.value))} />
        </label>
        {settings.method === 'crossing' && <label>Hysteresis · {settings.hysteresis.toFixed(settings.sensor === 'pressure' ? 2 : 1)} {unit}
          <input disabled={locked} type="range" min={0} max={Math.max(thresholdStep, .5 * (signalHigh - signalLow))} step={thresholdStep}
            value={settings.hysteresis} onChange={(event) => update('hysteresis', Number(event.target.value))} />
        </label>}
        <label>Trailing average
          <select disabled={locked} value={settings.smoothing} onChange={(event) => update('smoothing', Number(event.target.value))}>
            <option value={1}>Off</option><option value={3}>3 samples</option><option value={5}>5 samples</option><option value={9}>9 samples</option>
          </select>
        </label>
        <label>Minimum spacing · {settings.spacingMs} ms
          <input disabled={locked} type="range" min={0} max={600} step={20} value={settings.spacingMs}
            onChange={(event) => update('spacingMs', Number(event.target.value))} />
        </label>
        <label>Feedback view
          <select value={feedback} disabled={Boolean(enrollment)} onChange={(event) => setFeedback(event.target.value as typeof feedback)}>
            <option value="replay">Annotated replay</option>
            <option value="summary">Score summary</option>
          </select>
        </label>
      </div>
      <p>{phase === 'practice' ? 'Practice' : 'Transfer recording'} · {gait.params.speed.toFixed(2)} m/s · {SENSOR_LABELS[settings.sensor]}</p>
      <div className="studio-waveform" ref={plotRef}>
        <SignalPlot channels={plotChannels} sampleRate={gait.sampleRate} windowSeconds={gait.nSamples / gait.sampleRate}
          height={220} cursorSample={playback.sample} onSeek={playback.seek} showExport={false}
          plotLabel="Detector waveform. Use the playback position slider for keyboard navigation." />
      </div>
      <TrialTimeline sample={playback.sample} last={gait.nSamples - 1} rate={gait.sampleRate}
        playing={playback.playing} onSeek={playback.seek} onPlay={playback.togglePlay} />
      <details className="studio-details">
        <summary>View synchronized gait animation</summary>
        <GaitCanvas gaitData={gait} currentSample={playback.sample} height={210} showPhase={showScore} />
      </details>
      {showScore && (
        <section className="studio-feedback animate-fadeIn" aria-labelledby={feedbackTitle}>
          <h3 id={feedbackTitle}>{phase === 'practice' ? 'Practice feedback' : 'Transfer results'}</h3>
          <div className="studio-stats" role="status">
            <strong>{score} points</strong><span>F1 {Math.round(100 * result.f1)}%</span><span>{result.tp} matched</span><span>{result.fn} missed</span><span>{result.fp} extra</span>
          </div>
          <p>
            Precision {result.precision === null ? '—' : `${Math.round(100 * result.precision)}%`} · recall {result.recall === null ? '—' : `${Math.round(100 * result.recall)}%`} ·
            {' '}mean absolute timing error {timingSummary} · bias {result.biasMs === null ? '—' : `${result.biasMs.toFixed(0)} ms (positive = late)`} ·
            {' '}trailing-average delay {result.filterDelayMs.toFixed(0)} ms · one-to-one matching within ±{MISSION_TOLERANCE_MS} ms.
          </p>
          <p>Points = 100 × F1 × timing factor; the factor falls from 1 to 0.6 as the mean timing error grows to {MISSION_TOLERANCE_MS} ms.</p>
          {showAnnotations && (errors.length > 0
            ? <div className="lab-actions" aria-label="Review detector errors">{errors.map(({ kind, sample }) => (
              <button type="button" className="btn-secondary" key={`${kind}-${sample}`}
                onClick={() => playback.seek(sample)}>{kind} at {(sample / gait.sampleRate).toFixed(2)} s</button>
            ))}</div>
            : <p>Every reference event matched a detection within tolerance.</p>)}
        </section>
      )}
      <div className="lab-actions">
        {stage === 'practice' && <>
          <button type="button" className="btn-primary" onClick={() => {
            setReviewed(true);
            logEvent({ type: 'mission', context: code, item: 'practice', score, correct: score >= 75, detail: JSON.stringify({ ...settings, f1: result.f1, feedback }) });
          }}>Check practice</button>
          <button type="button" className="btn-secondary" disabled={!reviewed} onClick={() => changeStage('test')}>Lock settings and open test</button>
        </>}
        {stage === 'test' && <button type="button" className="btn-primary" onClick={() => {
          changeStage('result');
          logEvent({ type: 'mission', context: code, item: 'transfer', score, correct: score >= 75, detail: JSON.stringify({ ...settings, f1: result.f1, meanAbsoluteMs: result.meanAbsoluteMs, feedback }) });
          onComplete?.(score);
        }}>Submit transfer result</button>}
        {stage === 'result' && <>
          <button type="button" className="btn-secondary" onClick={() => changeStage('practice')}>Try another setup</button>
          <DownloadButton filename={`${code}-report.html`} mimeType="text/html" createFile={makeReport}>Save report with plot</DownloadButton>
        </>}
      </div>
    </section>
  );
}
