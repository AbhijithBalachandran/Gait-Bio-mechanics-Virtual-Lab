import { useState } from 'react';
import { useGameState } from '../context/GameState';
import { exportProgress, snapshot } from '../context/progress';
import { saveLabFile } from '../engine/labFile';

/** Save, restore, open and reset progress. Everything stays on this device unless the learner shares the file. */
export default function ProgressTools() {
  const game = useGameState();
  const [status, setStatus] = useState('');

  async function save() {
    const state = snapshot(game as unknown as Parameters<typeof snapshot>[0]);
    const saved = await saveLabFile('kinetraxlearn-progress.json', new Blob([exportProgress(state)], { type: 'application/json' }), 'application/json');
    setStatus(saved ? 'Progress file saved.' : 'Save canceled.');
  }

  async function load(file: File | undefined) {
    if (!file) return;
    if (!window.confirm('Replace the progress on this device with the progress in this file?')) return;
    setStatus(game.importProgress(await file.text()) ? 'Progress restored from the file.' : 'That file is not a KinetraxLearn progress file.');
  }

  return (
    <section className="studio-panel lab-stack" aria-labelledby="progress-tools">
      <h3 id="progress-tools">Your progress</h3>
      <p>Progress is stored only in this browser. Save it to a file to move it to another device or to hand it in.</p>
      <div className="lab-actions">
        <button type="button" className="btn-secondary" onClick={save}>Save progress file</button>
        <label className="btn-secondary">Restore from file
          <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(event) => load(event.target.files?.[0])} />
        </label>
        <button type="button" className="btn-secondary" onClick={() => {
          if (window.confirm('Erase all progress on this device? This cannot be undone.')) game.resetProgress();
        }}>Reset progress</button>
      </div>
      <label>
        <input type="checkbox" checked={game.openAllModules} onChange={(event) => game.setOpenAllModules(event.target.checked)} />{' '}
        Open every module without completing the previous one (for postgraduate students and instructors)
      </label>
      <p role="status">{status}</p>
    </section>
  );
}
