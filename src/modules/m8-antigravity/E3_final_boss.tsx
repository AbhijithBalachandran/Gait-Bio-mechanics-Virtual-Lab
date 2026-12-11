import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';
import DetectorMission from '../../components/studio/DetectorMission';

export default function E3FinalBoss() {
  const steps: StepConfig[] = [
    { id: 'theory', name: 'The Challenge', xpReward: 50, component: <div className="prose">
      <h2>Wearable gait analysis capstone</h2>
      <p>Choose a sensor, tune a detector on the practice recording, and lock the settings. Earn at least 75 mission points (100 × F1 × timing factor) on the separate transfer recording.</p>
      <p>Compare matched, missed and extra events. Independent synchronized contact measurements would be needed to evaluate performance on real gait data.</p>
    </div> },
    { id: 'lab', name: 'System Architecture', xpReward: 400, minScore: 75,
      render: (score) => <DetectorMission kind="mixed" seed={703} workbench onComplete={score} /> },
    { id: 'summary', name: 'Summary', xpReward: 50, component: <SummaryCard
      experimentTitle="Final Boss — Gait System Architect" keyFormula="Tune on practice data, then evaluate on a separate recording"
      keyConcept="Compare the effects of sensor placement, filtering and detection rules using matched, missed and extra events."
      badgeId="gait-system-architect" moduleId="m8" /> },
  ];
  return <ExperimentShell moduleId="m8" expId="final-boss" steps={steps} />;
}
