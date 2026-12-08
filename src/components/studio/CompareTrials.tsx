import { useMemo, useRef, useState } from 'react';
import { generateGaitData } from '../../engine/syntheticGait';
import { labReport } from '../../engine/labReport';
import { useTrialPlayback } from '../../hooks/useTrialPlayback';
import GaitCanvas from '../GaitCanvas';
import SignalPlot from '../SignalPlot';
import DownloadButton from './DownloadButton';
import TrialTimeline from './TrialTimeline';

const SETTINGS = {
  speed: { label: 'Walking speed', base: 1.2, example: 1.8, min: .6, max: 2.4, step: .1, unit: 'm/s' },
  noise: { label: 'Sensor noise', base: .15, example: .8, min: 0, max: 1, step: .05, unit: 'relative units' },
  support: { label: 'External support', base: 0, example: 40, min: 0, max: 70, step: 5, unit: '% of body weight' },
};
type Variable = keyof typeof SETTINGS;
const SIGNALS = {
  grfVertical: 'Left vertical force (N)',
  accZ: 'Foot AccZ (m/s²)',
  kneeAngle: 'Left knee flexion (°)',
};

const subject = { height_cm: 170, weight_kg: 70, gender: 'other' as const, age: 25, distance_m: 12, seed: 120 };

export default function CompareTrials() {
  const [variable, setVariable] = useState<Variable>('speed');
  const [settingB, setSettingB] = useState(SETTINGS.speed.example);
  const [channel, setChannel] = useState<keyof typeof SIGNALS>('grfVertical');
  const [prediction, setPrediction] = useState('');
  const [checked, setChecked] = useState(false);
  const figureRef = useRef<HTMLDivElement>(null);
  const setting = SETTINGS[variable];
  const trials = useMemo(() => [
    generateGaitData({ ...subject, speed_ms: 1.2, noise: .15 }),
    generateGaitData({ ...subject, speed_ms: variable === 'speed' ? settingB : 1.2, noise: variable === 'noise' ? settingB : .15 }),
  ], [variable, settingB]);
  const rate = trials[0].sampleRate;
  const count = Math.min(400, trials[0].nSamples, trials[1].nSamples);
  const playback = useTrialPlayback(count - 1, rate);
  const signals = useMemo(() => trials.map(({ signals }, i) => signals[channel].slice(0, count).map((value) =>
    channel === 'grfVertical' && variable === 'support' && i === 1 ? value * (1 - settingB / 100) : value,
  )), [channel, count, settingB, trials, variable]);
  const peak = signals.map((points) => Math.max(...points));
  const minimum = Math.min(...signals.flat());
  const maximum = Math.max(...peak);
  const margin = Math.max(.01, (maximum - minimum) * .03);
  const answer = Math.abs(peak[0] - peak[1]) < .05 ? 'About the same' : peak[0] > peak[1] ? 'Trial A' : 'Trial B';

  function resetPrediction() {
    setPrediction('');
    setChecked(false);
    playback.seek(0);
  }

  return (
    <section className="studio-panel lab-stack">
      <h2>Compare Two Trials</h2>
      <p>Change one variable and inspect both trials on the same time and vertical scales.</p>
      <div className="studio-control-grid">
        <label>Change one variable
          <select value={variable} onChange={(event) => {
            const next = event.target.value as Variable;
            setVariable(next);
            setSettingB(SETTINGS[next].example);
            setChannel(next === 'noise' ? 'accZ' : 'grfVertical');
            resetPrediction();
          }}>
            {Object.entries(SETTINGS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </label>
        <label>Trial B · {settingB.toFixed(variable === 'support' ? 0 : 2)} {setting.unit}
          <input type="range" min={setting.min} max={setting.max} step={setting.step} value={settingB}
            onChange={(event) => {
              setSettingB(Number(event.target.value));
              resetPrediction();
            }} />
        </label>
        <label>Signal
          <select value={channel} onChange={(event) => {
            setChannel(event.target.value as keyof typeof SIGNALS);
            resetPrediction();
          }}>
            {Object.entries(SIGNALS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      {variable === 'support' && <p>The model scales the vertical force curve by the fraction of weight borne. Timing, kinematics and accelerometer signals follow the same walking trial.</p>}
      <div className="studio-compare-grid" ref={figureRef}>
        {trials.map((trial, index) => {
          const name = index ? 'Trial B' : 'Trial A';
          return <article className="studio-trial lab-stack" key={name}>
            <h3>{name} · {index ? settingB : setting.base} {setting.unit}</h3>
            <p>{trial.params.cadence.toFixed(1)} steps/min · {trial.params.stanceRatio.toFixed(2)} stance fraction</p>
            <GaitCanvas gaitData={trial} currentSample={playback.sample} height={200} />
            <SignalPlot channels={[{ id: channel, label: SIGNALS[channel], data: signals[index], visible: true, color: index ? '#52e5a0' : '#72aaff' }]}
              sampleRate={rate} windowSeconds={count / rate} height={190} yMin={minimum - margin} yMax={maximum + margin}
              cursorSample={playback.sample} onSeek={playback.seek} showExport={false} plotLabel={`${name} signal plot`} />
          </article>;
        })}
      </div>
      <TrialTimeline sample={playback.sample} last={count - 1} rate={rate} playing={playback.playing}
        onSeek={playback.seek} onPlay={playback.togglePlay} />
      <div className="studio-feedback lab-stack">
        <label>Which trace has the higher maximum in this window?
          <select value={prediction} onChange={(event) => { setPrediction(event.target.value); setChecked(false); }}>
            <option value="">Choose a trial</option>
            {['Trial A', 'Trial B', 'About the same'].map((choice) => <option key={choice}>{choice}</option>)}
          </select>
        </label>
        <div className="lab-actions">
          <button type="button" className="btn-primary" disabled={!prediction} onClick={() => setChecked(true)}>Check comparison</button>
          <DownloadButton filename="kinetrax-trial-comparison.html" mimeType="text/html" createFile={() => labReport(
            'KinetraxLearn trial comparison', 'Synthetic gait trials on a shared time and signal scale.', [
              ['Variable', setting.label],
              ['Trial A', `${setting.base} ${setting.unit}`],
              ['Trial B', `${settingB} ${setting.unit}`],
              ['Signal', SIGNALS[channel]],
              ['Window', `0 to ${((count - 1) / rate).toFixed(2)} s`],
              ['Peak A', peak[0].toFixed(2)],
              ['Peak B', peak[1].toFixed(2)],
            ],
            [...(figureRef.current?.querySelectorAll('.studio-trial canvas[aria-label]') ?? [])]
              .map((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png')),
          )}>Save comparison with plots</DownloadButton>
        </div>
        {checked && <p role="status">{prediction === answer ? 'Correct.' : `The reference answer is ${answer.toLowerCase()}.`}
          {' '}Trial A peaks at {peak[0].toFixed(2)} and Trial B at {peak[1].toFixed(2)} for {SIGNALS[channel]}.</p>}
      </div>
    </section>
  );
}
