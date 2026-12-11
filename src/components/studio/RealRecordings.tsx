import { useEffect, useMemo, useState } from 'react';
import SignalPlot from '../SignalPlot';
import { symmetryMeasures } from '../../engine/analysis';
import {
  loadDatasetIndex, loadRecording, measureRecording, type DatasetIndex, type MeasuredRecording,
} from '../../engine/realGait';

const ROUNDS = 4;
type Group = 'control' | 'parkinsons';
const GROUP_LABEL: Record<Group, string> = { control: 'Older adult without Parkinson’s', parkinsons: 'Person with Parkinson’s disease' };

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function MeasuresTable({ recording }: { recording: MeasuredRecording }) {
  const m = useMemo(() => measureRecording(recording), [recording]);
  const symmetry = symmetryMeasures(m.stanceLeft, m.stanceRight);
  return (
    <div className="studio-table-scroll" tabIndex={0} aria-label="Measures from this recording">
      <table><tbody>
        <tr><th scope="row">Strides analysed</th><td>{m.strides} ({m.excluded} stride-duration outliers excluded)</td></tr>
        <tr><th scope="row">Mean stride time</th><td>{m.strideTime.toFixed(3)} s · cadence {m.cadence.toFixed(0)} steps/min</td></tr>
        <tr><th scope="row">Stride-time CV</th><td>{m.strideCv.toFixed(1)}%</td></tr>
        <tr><th scope="row">Swing-time CV</th><td>{m.swingTimeCv.toFixed(1)}%</td></tr>
        <tr><th scope="row">Stance time left / right</th><td>{m.stanceLeft.toFixed(3)} / {m.stanceRight.toFixed(3)} s</td></tr>
        <tr><th scope="row">Stance symmetry</th><td>index {symmetry.index.toFixed(1)}% · ratio {symmetry.ratio.toFixed(3)} · log asymmetry {symmetry.logAsymmetry.toFixed(1)}</td></tr>
        <tr><th scope="row">Heel unloading → toe-off</th><td>{(m.heelOffToToeOff * 1000).toFixed(0)} ms (left foot)</td></tr>
      </tbody></table>
    </div>
  );
}

function RecordingPlot({ recording }: { recording: MeasuredRecording }) {
  const samples = 6 * recording.sampleRate;
  return (
    <SignalPlot source="measured" sampleRate={recording.sampleRate} windowSeconds={6} height={200}
      plotLabel={`Measured insole force, ${recording.id}`} channels={[
        { id: 'left', label: 'Left foot total force (N)', data: recording.channels.leftTotal.slice(0, samples), color: '#4f8cff', visible: true },
        { id: 'right', label: 'Right foot total force (N)', data: recording.channels.rightTotal.slice(0, samples), color: '#ffa940', visible: true, dashed: true },
        { id: 'heel', label: 'Left heel sensor (N)', data: recording.channels.leftHeel.slice(0, samples), color: '#52e5a0', visible: true },
        { id: 'toe', label: 'Left forefoot sensor (N)', data: recording.channels.leftToe.slice(0, samples), color: '#b986ff', visible: true, dashed: true },
      ]} />
  );
}

export default function RealRecordings({ onComplete }: { onComplete?: (score: number) => void }) {
  const [index, setIndex] = useState<DatasetIndex | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'explore' | 'detective'>('explore');
  const [selectedId, setSelectedId] = useState('');
  const [selected, setSelected] = useState<MeasuredRecording | null>(null);
  const [cases, setCases] = useState<MeasuredRecording[]>([]);
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<Group | ''>('');
  const [revealed, setRevealed] = useState(false);
  const [correct, setCorrect] = useState<boolean[]>([]);

  useEffect(() => {
    loadDatasetIndex().then((loaded) => {
      setIndex(loaded);
      setSelectedId(loaded.recordings[0]?.id ?? '');
    }).catch((reason) => setError(reason instanceof Error ? reason.message : 'The recordings could not be loaded.'));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    loadRecording(selectedId).then(setSelected).catch(() => setError('The recording could not be loaded.'));
  }, [selectedId]);

  async function startDetective() {
    if (!index) return;
    const pick = (group: Group) => shuffle(index.recordings.filter((r) => r.group === group)).slice(0, ROUNDS / 2);
    const chosen = shuffle([...pick('control'), ...pick('parkinsons')]);
    try {
      setCases(await Promise.all(chosen.map((r) => loadRecording(r.id))));
      setMode('detective');
      setRound(0);
      setCorrect([]);
      setAnswer('');
      setRevealed(false);
    } catch {
      setError('The recordings could not be loaded.');
    }
  }

  const current = cases[round];

  return (
    <section className="studio-panel lab-stack">
      <h2>Real recordings: Parkinson’s disease and older adults</h2>
      <p>
        These are measured insole recordings from the PhysioNet <em>Gait in Parkinson’s Disease</em> database: 20 s of usual
        walking from 8 older adults and 8 people with Parkinson’s disease, with 8 force sensors under each foot sampled at
        100 Hz. Unlike the simulator, real people vary, insoles are imperfect and the groups overlap. Contact events here are
        detected from the measured force itself.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="lab-actions">
        <button type="button" className={mode === 'explore' ? 'btn-primary' : 'btn-secondary'} onClick={() => setMode('explore')}>Explore</button>
        <button type="button" className={mode === 'detective' ? 'btn-primary' : 'btn-secondary'} onClick={startDetective} disabled={!index}>Hidden-label challenge</button>
      </div>

      {mode === 'explore' && index && <>
        <label>Recording
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {index.recordings.map((r) => <option key={r.id} value={r.id}>
              {r.id} · {r.group === 'parkinsons' ? `Parkinson’s, Hoehn & Yahr ${r.hoehnYahr}` : 'control'} · {r.age} years · {r.speed_m_s.toFixed(2)} m/s
            </option>)}
          </select>
        </label>
        {selected && <><RecordingPlot recording={selected} /><MeasuresTable recording={selected} /></>}
        <p>
          Things to look for: swing-time variability is often raised in Parkinson’s disease; some controls are asymmetric
          because insoles and people are not perfectly symmetric; and the heel unloads a few hundred milliseconds before
          toe-off, so a heel-only sensor cannot time toe-off.
        </p>
      </>}

      {mode === 'detective' && current && <>
        <h3>Case {round + 1} of {cases.length}</h3>
        <p>{current.sex === 'female' ? 'Woman' : current.sex === 'male' ? 'Man' : 'Person'}, {current.age} years, walking at {current.speed_m_s.toFixed(2)} m/s.</p>
        <RecordingPlot recording={current} />
        <MeasuresTable recording={current} />
        <fieldset style={{ border: 'none', padding: 0 }}>
          <legend>Which group is this person from?</legend>
          <div className="lab-actions">
            {(['control', 'parkinsons'] as Group[]).map((group) => (
              <button key={group} type="button" disabled={revealed} aria-pressed={answer === group}
                className={answer === group ? 'btn-primary' : 'btn-secondary'} onClick={() => setAnswer(group)}>{GROUP_LABEL[group]}</button>
            ))}
          </div>
        </fieldset>
        {!revealed && <button type="button" className="btn-primary" disabled={!answer} onClick={() => {
          setRevealed(true);
          setCorrect([...correct, answer === current.group]);
        }}>Reveal</button>}
        {revealed && <p role="status">
          {answer === current.group ? '✅' : '❌'} {current.id}: {GROUP_LABEL[current.group]}
          {current.hoehnYahr !== null ? `, Hoehn & Yahr stage ${current.hoehnYahr}` : ''}. Single recordings overlap between groups, which is why
          diagnosis rests on clinical examination rather than one gait measure.
        </p>}
        {revealed && <button type="button" className="btn-secondary" onClick={() => {
          if (round + 1 < cases.length) {
            setRound(round + 1);
            setAnswer('');
            setRevealed(false);
          } else {
            const score = Math.round(100 * correct.filter(Boolean).length / cases.length);
            onComplete?.(score);
            setMode('explore');
          }
        }}>{round + 1 < cases.length ? 'Next case' : 'Finish'}</button>}
      </>}

      {index && <p style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>
        Data: {index.dataset}, DOI <a href={`https://doi.org/${index.doi}`}>{index.doi}</a>, {index.license}. Derived from Yogev et al. (2005) via PhysioNet
        (Goldberger et al., 2000; Pollard et al., 2026). {index.excerpt}.
      </p>}
    </section>
  );
}
