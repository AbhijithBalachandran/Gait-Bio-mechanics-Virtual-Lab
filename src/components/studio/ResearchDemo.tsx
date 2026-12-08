import { useState } from 'react';
import { demoStudyRows, exportDemoStudy, type DemoArm, type DemoInput } from '../../engine/studyDemo';
import DownloadButton from './DownloadButton';

export default function ResearchDemo() {
  const [active, setActive] = useState(false);
  const [modality, setModality] = useState<DemoInput>('keyboard');
  const [arm, setArm] = useState<DemoArm>('summary');
  const rows = active ? demoStudyRows(modality, arm) : [];

  return (
    <section className="studio-panel lab-stack">
      <h2>Research Data Demo</h2>
      <p>Preview fictional study records. The demo creates synthetic rows locally. It records no student responses, measurements or identities.</p>
      <div className="studio-control-grid">
        <label>Example input method
          <select value={modality} onChange={(event) => setModality(event.target.value as DemoInput)}>
            <option value="keyboard">Keyboard</option><option value="mouse">Mouse</option><option value="touch">Touch</option>
          </select>
        </label>
        <label>Example feedback condition
          <select value={arm} onChange={(event) => setArm(event.target.value as DemoArm)}>
            <option value="summary">Score summary</option><option value="replay">Annotated replay</option>
          </select>
        </label>
      </div>
      <div className="lab-actions">
        {active
          ? <button type="button" className="btn-secondary" onClick={() => setActive(false)}>Clear demonstration</button>
          : <button type="button" className="btn-primary" onClick={() => setActive(true)}>Generate synthetic example</button>}
        {active && <DownloadButton filename="kinetrax-synthetic-study-demo.csv" mimeType="text/csv"
          createFile={() => exportDemoStudy(modality, arm)}>Save synthetic CSV</DownloadButton>}
      </div>
      {active && (
        <div className="studio-table-scroll" tabIndex={0} aria-label="Synthetic study example">
          <table>
            <caption>Example trials for DEMO-001</caption>
            <thead><tr><th scope="col">Trial</th><th scope="col">Input</th><th scope="col">Time (ms)</th><th scope="col">Correct</th><th scope="col">Status</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.trial_id}><th scope="row">{row.trial_id}</th><td>{row.input_method}</td>
              <td>{row.response_ms ?? '—'}</td><td>{row.correct === null ? '—' : row.correct ? 'Yes' : 'No'}</td><td>{row.status}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <p>A real study would use institution-approved consent, a separate research session, and restricted storage.</p>
    </section>
  );
}
