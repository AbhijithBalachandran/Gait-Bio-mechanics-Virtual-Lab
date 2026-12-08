export default function TrialTimeline({ sample, last, rate, playing, onSeek, onPlay }: {
  sample: number;
  last: number;
  rate: number;
  playing: boolean;
  onSeek: (sample: number) => void;
  onPlay: () => void;
}) {
  return (
    <div className="studio-timeline">
      <label>Playback position
        <input type="range" min={0} max={last} value={sample}
          aria-valuetext={`${(sample / rate).toFixed(2)} seconds`}
          onChange={(event) => onSeek(Number(event.target.value))} />
      </label>
      <output>{(sample / rate).toFixed(2)} / {(last / rate).toFixed(2)} s</output>
      <div className="lab-actions">
        <button type="button" className="btn-primary" onClick={onPlay}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" className="btn-secondary" onClick={() => onSeek(sample - Math.round(rate / 10))}>Back 0.1 s</button>
        <button type="button" className="btn-secondary" onClick={() => onSeek(sample + Math.round(rate / 10))}>Ahead 0.1 s</button>
      </div>
    </div>
  );
}
