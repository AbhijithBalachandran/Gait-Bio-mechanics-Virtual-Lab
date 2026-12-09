import { useState } from 'react';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';

function UnloadingDesign({ onComplete }: { onComplete: (score: number) => void }) {
  const [settings, setSettings] = useState([50, 50, 50, 50, 50, 50]);
  const [submitted, setSubmitted] = useState(false);
  const rules = [
    { label: 'First setting at or below 60%', satisfied: settings[0] <= 60 },
    { label: 'Final setting equal to 100%', satisfied: settings[settings.length - 1] === 100 },
    { label: 'No decreases between settings', satisfied: settings.every((value, i) => i === 0 || value >= settings[i - 1]) },
    { label: 'No increase greater than 15 percentage points', satisfied: settings.every((value, i) => i === 0 || value - settings[i - 1] <= 15) },
  ];
  return (
    <div className="lab-stack">
      <h2>Design six simulator settings</h2>
      <p>This is a planning puzzle about the percentage of body weight the legs bear. The rules below are set by the exercise to practise reading and applying constraints; they are not a clinical protocol, and real progressions are set by the clinical team for each person.</p>
      <ul>{rules.map((rule) => <li key={rule.label}>{rule.label}</li>)}</ul>
      {settings.map((value, index) => (
        <label key={index}>Setting {index + 1} · {value}% body weight borne
          <input type="range" min={20} max={100} step={5} value={value} disabled={submitted}
            onChange={(event) => setSettings(settings.map((setting, i) => i === index ? Number(event.target.value) : setting))} />
        </label>
      ))}
      {!submitted && <button type="button" className="btn-primary" onClick={() => {
        setSubmitted(true);
        onComplete(25 * rules.filter((rule) => rule.satisfied).length);
      }}>Check settings</button>}
      {submitted && <ul>{rules.map((rule) => <li key={rule.label}>{rule.satisfied ? 'Met' : 'Needs revision'} · {rule.label}</li>)}</ul>}
    </div>
  );
}

export default function E2AntigravityRehab() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'Unloading Principles', xpReward: 50, component: <div className="prose">
      <h2>External support during walking</h2>
      <p>A body-weight support system applies an upward force. The setting does not determine peak joint load or recovery. Actual rehabilitation decisions depend on the individual, the task, and the clinical plan.</p>
    </div> },
    { id: 'lab', name: 'Setting Design', xpReward: 100, minScore: 75, render: (score) => <UnloadingDesign onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Anti-Gravity Rehabilitation" keyFormula="Percent body weight borne = 100 − percent unloaded"
      keyConcept="Specify whether a number refers to weight borne or weight unloaded. A device setting does not determine peak force or patient recovery."
      badgeId="rehab-designer" moduleId="m8" /> },
  ];
  return <ExperimentShell moduleId="m8" expId="antigravity-rehab" steps={steps} />;
}
