import { useMemo, useState } from 'react';
import SignalPlot from './SignalPlot';
import { detectorRecording, detectPeaks, matchEvents, thresholdCrossings } from '../engine/eventDetection';

function summary(result: ReturnType<typeof matchEvents>, sampleRate: number): string {
  const percent = (value: number | null) => value === null ? '—' : `${Math.round(100 * value)}%`;
  const ms = (value: number | null) => value === null ? '—' : `${(value * 1000 / sampleRate).toFixed(0)} ms`;
  return `precision ${percent(result.precision)} · recall ${percent(result.recall)} · F1 ${percent(result.f1)} · ` +
    `mean absolute error ${ms(result.meanAbsoluteOffset)} · bias ${ms(result.bias)}`;
}

export default function EventDetectionLab({ mode, onComplete }: {
  mode: 'pressure' | 'threshold' | 'peaks';
  onComplete: (score: number) => void;
}) {
  const recording = useMemo(() => detectorRecording(1.2, mode === 'peaks' ? .5 : .3, 503), [mode]);
  const { data } = recording;
  const pressureMode = mode === 'pressure';
  const [threshold, setThreshold] = useState(pressureMode ? .25 : 12);
  const [gap, setGap] = useState(32);
  const [checked, setChecked] = useState(false);
  const signal = pressureMode ? recording.pressure : data.signals.accZ;
  const crossing = thresholdCrossings(signal, threshold);
  // Crossings at the very first sample only reflect where the recording starts, so they are ignored.
  const detections = (mode === 'peaks' ? detectPeaks(signal, threshold, gap) : crossing.rising).filter((sample) => sample > 0);
  const tolerance = Math.round(data.sampleRate * .06);
  const strikes = matchEvents(recording.initialContacts, detections, tolerance);
  const toeOffs = pressureMode ? matchEvents(recording.toeOffs, crossing.falling, tolerance) : null;
  const score = 100 * (toeOffs ? (strikes.f1 + toeOffs.f1) / 2 : strikes.f1);
  const events = new Set(detections.concat(pressureMode ? crossing.falling : []));
  const reference = new Set(recording.initialContacts.concat(pressureMode ? recording.toeOffs : []));
  const channels = [
    { id: 'signal', label: pressureMode ? 'Summed FSR response (relative units)' : 'Vertical accelerometer (m/s²)', data: signal, color: '#4f8cff', visible: true },
    { id: 'threshold', label: 'Threshold', data: signal.map(() => threshold), color: '#ff5252', visible: true },
    { id: 'events', label: 'Detected event samples', data: signal.map((value, i) => events.has(i) ? value : Number.NaN), color: '#ffa940', visible: true, markersOnly: true },
    { id: 'reference', label: 'Simulated reference events', data: signal.map((value, i) => reference.has(i) ? value : Number.NaN), color: '#52e5a0', visible: true, markersOnly: true },
  ];

  return (
    <div className="lab-stack">
      <h2>{mode === 'peaks' ? 'Tune a peak detector' : 'Tune an event threshold'}</h2>
      <p>Compare detected timestamps with the fixed reference events of this simulated recording. Matching is one-to-one within ±60 ms.</p>
      <label>{mode === 'peaks' ? 'Minimum peak height' : 'Threshold'} {threshold.toFixed(2)} {pressureMode ? '(relative units)' : 'm/s²'}
        <input type="range" min={pressureMode ? .05 : 8} max={pressureMode ? 1.1 : 100} step={pressureMode ? .01 : .5}
          value={threshold} disabled={checked} onChange={(event) => setThreshold(Number(event.target.value))} />
      </label>
      {mode === 'peaks' && <label>Minimum peak spacing {gap * 10} ms
        <input type="range" min={1} max={100} value={gap} disabled={checked} onChange={(event) => setGap(Number(event.target.value))} />
      </label>}
      <SignalPlot channels={channels} sampleRate={data.sampleRate} windowSeconds={signal.length / data.sampleRate} />
      <p>Initial contact · {strikes.tp} matched · {strikes.fp} extra · {strikes.fn} missed · {summary(strikes, data.sampleRate)}</p>
      {toeOffs && <p>Toe-off · {toeOffs.tp} matched · {toeOffs.fp} extra · {toeOffs.fn} missed · {summary(toeOffs, data.sampleRate)}</p>}
      <p>Score {Math.round(score)}% (F1{toeOffs ? ', mean of initial contact and toe-off' : ''}) · Positive bias means detections are late.</p>
      {!checked && <button type="button" className="btn-primary" onClick={() => { setChecked(true); onComplete(score); }}>Submit detector settings</button>}
    </div>
  );
}
