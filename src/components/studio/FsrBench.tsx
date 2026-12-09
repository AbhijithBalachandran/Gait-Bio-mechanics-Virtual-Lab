import { useMemo, useState } from 'react';
import { Scatter } from 'react-chartjs-2';
import { Chart as ChartJS, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { adcCounts, DEFAULT_FSR, forceFromVoltage, fsrResistance, fsrVoltage, unloadingForce } from '../../engine/fsrSimulator';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

const CHECK_FORCE = 50;

export default function FsrBench({ onComplete }: { onComplete?: (score: number) => void }) {
  const [peak, setPeak] = useState(120);
  const [hysteresis, setHysteresis] = useState(.1);
  const [force, setForce] = useState(30);
  const curve = useMemo(() => {
    const forces = Array.from({ length: 61 }, (_, i) => peak * i / 60);
    return {
      loading: forces.map((f) => ({ x: f, y: fsrVoltage(f) })),
      unloading: forces.map((f) => ({ x: f, y: fsrVoltage(unloadingForce(f, peak, hysteresis)) })),
    };
  }, [peak, hysteresis]);
  const voltage = fsrVoltage(force);
  const saturation = (DEFAULT_FSR.openResistance / DEFAULT_FSR.minResistance - 1) / DEFAULT_FSR.gainPerNewton;

  const checkVoltage = fsrVoltage(unloadingForce(CHECK_FORCE, peak, hysteresis));
  const trueError = forceFromVoltage(checkVoltage) - CHECK_FORCE;
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState(false);

  return (
    <section className="studio-panel lab-stack">
      <h2>FSR bench: calibration, hysteresis and saturation</h2>
      <p>
        A force-sensitive resistor's resistance falls as force rises. Read through a voltage divider and an ADC, the output is
        non-linear in force, saturates at high load, and reads higher while unloading than while loading (hysteresis).
        A calibration measured on the loading curve therefore overestimates force during unloading, such as the end of stance.
      </p>
      <div className="studio-control-grid">
        <label>Applied force · {force} N
          <input type="range" min={0} max={200} value={force} onChange={(event) => setForce(Number(event.target.value))} />
        </label>
        <label>Peak force of the load cycle · {peak} N
          <input type="range" min={20} max={200} step={10} value={peak} disabled={checked} onChange={(event) => setPeak(Number(event.target.value))} />
        </label>
        <label>Hysteresis · {Math.round(hysteresis * 100)}%
          <input type="range" min={0} max={.2} step={.01} value={hysteresis} disabled={checked} onChange={(event) => setHysteresis(Number(event.target.value))} />
        </label>
      </div>
      <div className="studio-table-scroll" tabIndex={0} aria-label="Measurement chain at the applied force">
        <table><tbody>
          <tr><th scope="row">Force</th><td>{force} N</td></tr>
          <tr><th scope="row">Resistance</th><td>{(fsrResistance(force) / 1000).toFixed(2)} kΩ</td></tr>
          <tr><th scope="row">Divider voltage</th><td>{voltage.toFixed(3)} V</td></tr>
          <tr><th scope="row">10-bit ADC</th><td>{adcCounts(voltage)} counts</td></tr>
          <tr><th scope="row">Saturation</th><td>resistance reaches its minimum above about {saturation.toFixed(0)} N</td></tr>
        </tbody></table>
      </div>
      <div style={{ height: 260 }}>
        <Scatter
          aria-label="Voltage against force while loading and unloading"
          data={{ datasets: [
            { label: 'Loading', data: curve.loading, borderColor: '#4f8cff', backgroundColor: '#4f8cff', showLine: true, pointRadius: 0 },
            { label: 'Unloading', data: curve.unloading, borderColor: '#ffa940', backgroundColor: '#ffa940', showLine: true, pointRadius: 0, borderDash: [6, 4] },
          ] }}
          options={{ maintainAspectRatio: false, animation: false, scales: {
            x: { title: { display: true, text: 'Force (N)' } }, y: { min: 0, max: 5, title: { display: true, text: 'Divider voltage (V)' } },
          } }} />
      </div>
      <h3>Calibration check</h3>
      <p>
        During unloading at {CHECK_FORCE} N the sensor gives {checkVoltage.toFixed(3)} V. Converting that voltage with the loading
        calibration, how many newtons too high is the force estimate? (Hint: the loading curve gives
        F = (R_open / R − 1) / 3 with R = 3.3 kΩ × (5 V / V − 1) and R_open = 500 kΩ.)
      </p>
      <label>Overestimate (N)
        <input type="number" step="any" value={answer} disabled={checked} onChange={(event) => setAnswer(event.target.value)} />
      </label>
      {!checked && <button type="button" className="btn-primary" disabled={!answer.trim() || !Number.isFinite(Number(answer))} onClick={() => {
        setChecked(true);
        const relative = Math.abs(Number(answer) - trueError) / Math.max(1, Math.abs(trueError));
        onComplete?.(Math.round(100 * Math.max(0, 1 - Math.max(0, relative - .05) * 2)));
      }}>Check</button>}
      {checked && <p role="status">
        The loading calibration reads {forceFromVoltage(checkVoltage).toFixed(1)} N, an overestimate of {trueError.toFixed(1)} N
        ({(100 * trueError / CHECK_FORCE).toFixed(0)}%). Calibrating with both branches, or reporting FSRs only as contact or relative load, avoids this error.
      </p>}
    </section>
  );
}
