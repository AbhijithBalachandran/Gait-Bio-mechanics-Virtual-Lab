import { useMemo, useState } from 'react';
import SignalPlot from '../SignalPlot';
import { parseCsv, sampleRateFromTime, type ParsedCsv } from '../../engine/analysis';
import { analyseRecording, signalBounds } from '../../engine/importedRecording';

const MAX_BYTES = 20 * 1024 * 1024;

export default function CsvImport() {
  const [file, setFile] = useState<{ name: string; csv: ParsedCsv } | null>(null);
  const [error, setError] = useState('');
  const [timeColumn, setTimeColumn] = useState(-1);
  const [signalColumn, setSignalColumn] = useState(1);
  const [rateInput, setRateInput] = useState('100');
  const [simulated, setSimulated] = useState(false);
  const [method, setMethod] = useState<'crossing' | 'peak'>('crossing');
  const [threshold, setThreshold] = useState('');
  const [spacingMs, setSpacingMs] = useState(400);

  async function load(selected: File | undefined) {
    setError('');
    if (!selected) return;
    if (selected.size > MAX_BYTES) {
      setError('Choose a file smaller than 20 MB.');
      return;
    }
    try {
      const csv = parseCsv(await selected.text());
      const time = csv.headers.findIndex((header) => /^(time|t|time_s|timestamp)(\b|_)/i.test(header));
      setFile({ name: selected.name, csv });
      setTimeColumn(time);
      const firstSignal = csv.headers.findIndex((header, i) => i !== time && header !== 'sample_index');
      setSignalColumn(firstSignal >= 0 ? firstSignal : (time === 0 ? 1 : 0));
      // KinetraxLearn's own exports contain the simulator's cycle_fraction column.
      setSimulated(csv.headers.includes('cycle_fraction'));
      setThreshold('');
    } catch (reason) {
      setFile(null);
      setError(reason instanceof Error ? reason.message : 'The file could not be read.');
    }
  }

  const sampleRate = useMemo(() => {
    if (file && timeColumn >= 0) return sampleRateFromTime(file.csv.columns[timeColumn]);
    const typed = Number(rateInput);
    return Number.isFinite(typed) && typed > 0 ? typed : null;
  }, [file, timeColumn, rateInput]);
  const signal = useMemo(() => file?.csv.columns[signalColumn] ?? [], [file, signalColumn]);
  const time = file?.csv.columns[timeColumn];
  const bounds = useMemo(() => signalBounds(signal), [signal]);
  const level = threshold.trim() === '' ? null : Number(threshold);
  const range = bounds.max - bounds.min;
  const suggested = Number.isFinite(range) ? bounds.min + .6 * range : 0;
  const { events, strides } = useMemo(() =>
    analyseRecording(signal, time, range, sampleRate, level, method, spacingMs),
    [signal, time, range, sampleRate, level, method, spacingMs]);
  const eventSet = useMemo(() => new Set(events), [events]);

  return (
    <section className="studio-panel lab-stack">
      <h2>Analyse your own recording</h2>
      <p>
        Load a CSV file with a header row, for example from a wearable sensor or a KinetraxLearn export. The file is read on this
        device only; nothing is uploaded. Choose a time column (or type the sample rate) and a signal, then detect events and
        compute stride times. Missing readings and timestamp gaps longer than 1.5 nominal sample intervals separate continuous segments. Treat every result as unvalidated until it is checked against a reference measurement.
      </p>
      <label>CSV file
        <input type="file" accept=".csv,.txt,text/csv" onChange={(event) => load(event.target.files?.[0])} />
      </label>
      {error && <p role="alert">{error}</p>}
      {file && <>
        <p>{file.name}: {file.csv.rowCount.toLocaleString('en')} rows, {file.csv.headers.length} columns.</p>
        <div className="studio-control-grid">
          <label>Time column (seconds)
            <select value={timeColumn} onChange={(event) => setTimeColumn(Number(event.target.value))}>
              <option value={-1}>None: use a fixed sample rate</option>
              {file.csv.headers.map((header, i) => <option key={header + i} value={i}>{header}</option>)}
            </select>
          </label>
          {timeColumn < 0 && <label>Sample rate (Hz)
            <input type="number" min={1} step="any" value={rateInput} onChange={(event) => setRateInput(event.target.value)} />
          </label>}
          <label>Signal
            <select value={signalColumn} onChange={(event) => { setSignalColumn(Number(event.target.value)); setThreshold(''); }}>
              {file.csv.headers.map((header, i) => <option key={header + i} value={i}>{header}</option>)}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={simulated} onChange={(event) => setSimulated(event.target.checked)} /> This file contains simulated data
          </label>
        </div>
        {sampleRate ? <>
          <p>Sample rate {sampleRate.toFixed(sampleRate < 10 ? 2 : 0)} Hz · duration {(time ? time[time.length - 1] - time[0] : (signal.length - 1) / sampleRate).toFixed(1)} s · {bounds.missing} missing signal samples</p>
          <SignalPlot sampleRate={sampleRate} windowSeconds={Math.min(10, signal.length / sampleRate)} height={220}
            source={simulated ? 'simulated' : 'measured'} timestamps={time} plotLabel={`Signal: ${file.csv.headers[signalColumn]} from ${file.name}`} channels={[
              { id: 'signal', label: file.csv.headers[signalColumn], data: signal, color: '#4f8cff', visible: true },
              { id: 'events', label: 'Detected events', data: signal.map((value, i) => eventSet.has(i) ? value : Number.NaN), color: '#ffa940', visible: true, markersOnly: true },
            ]} />
          <div className="studio-control-grid">
            <label>Detection rule
              <select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>
                <option value="crossing">Rising threshold with hysteresis</option><option value="peak">Local peaks</option>
              </select>
            </label>
            <label>Threshold (suggested {suggested.toFixed(2)})
              <input type="number" step="any" value={threshold} placeholder={suggested.toFixed(2)} onChange={(event) => setThreshold(event.target.value)} />
            </label>
            <label>Minimum spacing · {spacingMs} ms
              <input type="range" min={100} max={1500} step={50} value={spacingMs} onChange={(event) => setSpacingMs(Number(event.target.value))} />
            </label>
          </div>
          {level !== null && strides && (strides.mean === null
            ? <p>{strides.status}</p>
            : <p role="status">
              {events.length} events · mean interval {(strides.mean * 1000).toFixed(0)} ms
              {strides.cv !== null && ` · CV ${strides.cv.toFixed(1)}%`} · if these are same-foot contacts, cadence ≈ {(120 / strides.mean).toFixed(0)} steps/min.
            </p>)}
        </> : <p role="alert">The time column does not increase steadily. Choose another column or type the sample rate.</p>}
      </>}
    </section>
  );
}
