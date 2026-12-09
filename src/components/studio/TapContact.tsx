import { useEffect, useMemo, useRef, useState } from 'react';
import GaitCanvas from '../GaitCanvas';
import { generateGaitData, type Pathology } from '../../engine/syntheticGait';
import { matchEvents } from '../../engine/eventDetection';
import { useTrialPlayback } from '../../hooks/useTrialPlayback';

const LEVELS: { name: string; speed: number; pathology: Pathology }[] = [
  { name: 'Level 1 · slow walk', speed: .8, pathology: 'normal' },
  { name: 'Level 2 · comfortable walk', speed: 1.3, pathology: 'normal' },
  { name: 'Level 3 · fast walk', speed: 1.8, pathology: 'normal' },
  { name: 'Level 4 · uneven hemiparetic steps', speed: .8, pathology: 'hemiplegic' },
];
const WINDOW_MS = 150;

export default function TapContact({ onComplete }: { onComplete?: (score: number) => void }) {
  const [level, setLevel] = useState(0);
  const spec = LEVELS[level];
  const data = useMemo(() => generateGaitData({
    height_cm: 170, weight_kg: 70, sex: 'other', age: 30, distance_m: 12, speed_ms: spec.speed, pathology: spec.pathology, noise: 0, seed: 900 + level,
  }), [spec, level]);
  const playback = useTrialPlayback(data.nSamples - 1, data.sampleRate);
  const [taps, setTaps] = useState<number[]>([]);
  const sampleRef = useRef(playback.sample);
  sampleRef.current = playback.sample;
  const finished = !playback.playing && playback.sample >= data.nSamples - 1 && taps.length > 0;
  // Contacts after the first second, so the learner has time to find the rhythm.
  const reference = data.events.leftIC.filter((sample) => sample > data.sampleRate);
  const scoredTaps = taps.filter((sample) => sample > data.sampleRate - WINDOW_MS / 10);
  const result = matchEvents(reference, scoredTaps, Math.round(WINDOW_MS * data.sampleRate / 1000));
  const ms = 1000 / data.sampleRate;
  const score = Math.round(100 * result.f1 * (1 - .5 * Math.min(1, (result.meanAbsoluteOffset ?? 0) * ms / WINDOW_MS)));
  const reported = useRef(false);

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onComplete?.(score);
    }
  }, [finished, score, onComplete]);

  function start() {
    setTaps([]);
    reported.current = false;
    playback.seek(0);
    if (!playback.playing) playback.togglePlay();
  }
  function tap() {
    if (playback.playing) setTaps((previous) => [...previous, sampleRef.current]);
  }

  return (
    <section className="studio-panel lab-stack">
      <h2>Tap the initial contact</h2>
      <p>
        Watch the walker and tap each time the <strong>left foot</strong> (the near leg) first touches the ground. Use the
        button, the space bar or a tap on a touch screen. Your score combines how many contacts you hit within ±{WINDOW_MS} ms
        and how close your taps are. A negative bias means you tap early, anticipating the contact; a positive bias means you react late.
      </p>
      <label>Level
        <select value={level} disabled={playback.playing} onChange={(event) => { setLevel(Number(event.target.value)); setTaps([]); }}>
          {LEVELS.map((item, i) => <option key={item.name} value={i}>{item.name}</option>)}
        </select>
      </label>
      <GaitCanvas gaitData={data} currentSample={playback.sample} height={230} showPhase={false} />
      <div className="lab-actions">
        <button type="button" className="btn-secondary" onClick={start} disabled={playback.playing}>{taps.length ? 'Restart' : 'Start'}</button>
        <button type="button" className="btn-primary studio-tap" onClick={tap}
          onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); tap(); } }}
          disabled={!playback.playing} aria-label="Tap when the left foot touches the ground">Contact!</button>
      </div>
      <p role="status">
        {playback.playing ? `Taps: ${taps.length}` : finished
          ? `Hits ${result.tp} of ${reference.length} · extra taps ${result.fp} · mean timing error ${result.meanAbsoluteOffset === null ? '—' : `${(result.meanAbsoluteOffset * ms).toFixed(0)} ms`} · bias ${result.bias === null ? '—' : `${(result.bias * ms).toFixed(0)} ms`} · score ${score}`
          : 'Press Start, then tap along.'}
      </p>
      <p>
        Your eye, hand and the screen add their own delays (often 150–250 ms for a reaction), so good tappers learn the rhythm and
        anticipate. Detection algorithms face the same trade-off between reacting to a feature and predicting the event.
      </p>
    </section>
  );
}
