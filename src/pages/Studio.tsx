import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Link, useSearchParams } from 'react-router-dom';
import { useGameState } from '../context/GameState';
import { logEvent } from '../research/researchLog';
import { formatMissionCode, MISSION_CASES, parseMissionCode, type MissionCase } from '../engine/labMissions';
import DetectorMission from '../components/studio/DetectorMission';
import CompareTrials from '../components/studio/CompareTrials';
import ResearchMode from '../components/studio/ResearchMode';
import TapContact from '../components/studio/TapContact';
import SensorMounting from '../components/studio/SensorMounting';
import FsrBench from '../components/studio/FsrBench';
import SyncLab from '../components/studio/SyncLab';
import SamplingLab from '../components/studio/SamplingLab';
import AgreementLab from '../components/studio/AgreementLab';
import CsvImport from '../components/studio/CsvImport';
import RealRecordings from '../components/studio/RealRecordings';

const ACTIVITIES = [
  { id: 'missions', label: 'Signal Detective' },
  { id: 'tap', label: 'Tap the Contact' },
  { id: 'compare', label: 'Compare Trials' },
  { id: 'workbench', label: 'Wearable Workbench' },
  { id: 'mounting', label: 'Sensor Mounting' },
  { id: 'fsr', label: 'FSR Bench' },
  { id: 'sync', label: 'Two Clocks' },
  { id: 'sampling', label: 'Sampling Rate' },
  { id: 'agreement', label: 'Agreement & Reliability' },
  { id: 'real', label: 'Real Recordings' },
  { id: 'import', label: 'Your Data' },
  { id: 'classroom', label: 'Classroom Challenge' },
  { id: 'research', label: 'Research Mode' },
] as const;
const CASES = Object.keys(MISSION_CASES) as MissionCase[];
const LAB_BESTS: string[] = ['tap', 'mounting', 'fsr', 'sync', 'sampling', 'agreement', 'real'];
const beginnerCode = formatMissionCode('impacts', 71);
const medal = (score: number) => score >= 95 ? 'Gold' : score >= 80 ? 'Silver' : score >= 60 ? 'Bronze' : 'In practice';

function ClassroomChallenge({ requestedCode, openCode }: {
  requestedCode: string | null;
  openCode: (code: string) => void;
}) {
  const selected = requestedCode === null ? null : parseMissionCode(requestedCode);
  const [codeInput, setCodeInput] = useState(requestedCode ?? beginnerCode);
  const [caseKind, setCaseKind] = useState<MissionCase>('impacts');
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const shareLink = selected ? window.location.href : '';
  return (
    <div className="lab-stack">
      <section className="studio-panel lab-stack">
        <h2>Classroom Challenge</h2>
        <p>Send the same code to a class. The code recreates the synthetic recordings and contains no learner information.</p>
        <div className="studio-control-grid">
          <form className="lab-stack" onSubmit={(event) => {
            event.preventDefault();
            const parsed = parseMissionCode(codeInput);
            setError(parsed ? '' : 'Enter a valid challenge code, such as KL1-IMPACTS-0071.');
            if (parsed) openCode(parsed.code);
          }}>
            <label>Challenge code
              <input value={codeInput} onChange={(event) => setCodeInput(event.target.value)}
                maxLength={30} autoCapitalize="characters" spellCheck={false} aria-invalid={Boolean(error)} />
            </label>
            <button type="submit" className="btn-primary">Open challenge</button>
          </form>
          <div className="lab-stack">
            <label>New challenge case
              <select value={caseKind} onChange={(event) => setCaseKind(event.target.value as MissionCase)}>
                {CASES.map((kind) => <option key={kind} value={kind}>{MISSION_CASES[kind].name}</option>)}
              </select>
            </label>
            <button type="button" className="btn-secondary" onClick={() => {
              const seed = crypto.getRandomValues(new Uint16Array(1))[0] % 10000;
              const code = formatMissionCode(caseKind, seed);
              setError('');
              setCodeInput(code);
              setCopyStatus('');
              openCode(code);
            }}>Generate challenge code</button>
          </div>
        </div>
        {(error || (requestedCode && !selected)) && <p role="alert">{error || 'This challenge link contains an invalid code.'}</p>}
        {selected && <>
          <label>Shareable challenge code<input readOnly value={selected.code} onFocus={(event) => event.currentTarget.select()} /></label>
          {Capacitor.getPlatform() === 'web' && /^https?:/.test(shareLink) && (
            <div className="lab-stack">
              <label>Shareable web link<input readOnly value={shareLink} onFocus={(event) => event.currentTarget.select()} /></label>
              <div className="lab-actions">
                <button type="button" className="btn-secondary" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareLink);
                    setCopyStatus('Link copied.');
                  } catch {
                    setCopyStatus('Select the link field and use your device’s Copy command.');
                  }
                }}>Copy web link</button>
                <span role="status">{copyStatus}</span>
              </div>
            </div>
          )}
        </>}
      </section>
      {selected && <DetectorMission key={selected.code} kind={selected.kind} seed={selected.seed} workbench />}
    </div>
  );
}

export default function Studio() {
  const [params, setParams] = useSearchParams();
  const { missionBest, saveMissionBest } = useGameState();
  const activity = ACTIVITIES.find(({ id }) => id === params.get('activity'))?.id ?? 'missions';
  const [selectedCase, setSelectedCase] = useState<MissionCase>('impacts');
  const classroomCode = params.get('code');
  const caseSeed = 71;
  const currentBest = missionBest[selectedCase];
  const complete = (id: string, score: number) => {
    saveMissionBest(`lab-${id}`, score);
    logEvent({ type: 'activity', context: `lab-${id}`, score });
  };

  return (
    <div className="container studio-page">
      <header className="studio-heading">
        <Link to="/">← Back to the lab</Link>
        <h1>Missions &amp; Workbench</h1>
        <p>Make a prediction, try a setup, and see how it performs on a different gait recording.</p>
      </header>
      <nav aria-label="Lab activities" className="studio-nav">
        {ACTIVITIES.map(({ id, label }) => (
          <Link key={id} aria-current={activity === id ? 'page' : undefined}
            to={id === 'classroom' && classroomCode ? `?activity=${id}&code=${encodeURIComponent(classroomCode)}` : `?activity=${id}`}>
            {label}
          </Link>
        ))}
      </nav>
      {activity === 'missions' && <div className="lab-stack">
        <div className="studio-case-grid" aria-label="Choose a mission">
          {CASES.map((kind) => <button key={kind} type="button" className="studio-case" aria-pressed={kind === selectedCase}
            onClick={() => setSelectedCase(kind)}>
            <strong>{MISSION_CASES[kind].name}</strong>
            <span>{MISSION_CASES[kind].detail}</span>
            <span>{missionBest[kind] === undefined ? 'Start mission' : `${medal(missionBest[kind])} · ${missionBest[kind]} points`}</span>
          </button>)}
        </div>
        <DetectorMission key={selectedCase} kind={selectedCase} seed={caseSeed} workbench={selectedCase === 'mixed'}
          personalBest={currentBest}
          onComplete={(score) => saveMissionBest(selectedCase, score)} />
      </div>}
      {activity === 'compare' && <CompareTrials />}
      {activity === 'workbench' && <DetectorMission kind="mixed" seed={311} workbench />}
      {activity === 'classroom' && <ClassroomChallenge key={classroomCode ?? 'new'} requestedCode={classroomCode}
        openCode={(code) => setParams({ activity: 'classroom', code })} />}
      {activity === 'tap' && <TapContact key="tap" onComplete={(score) => complete('tap', score)} />}
      {activity === 'mounting' && <SensorMounting onComplete={(score) => complete('mounting', score)} />}
      {activity === 'fsr' && <FsrBench onComplete={(score) => complete('fsr', score)} />}
      {activity === 'sync' && <SyncLab onComplete={(score) => complete('sync', score)} />}
      {activity === 'sampling' && <SamplingLab onComplete={(score) => complete('sampling', score)} />}
      {activity === 'agreement' && <AgreementLab onComplete={(score) => complete('agreement', score)} />}
      {activity === 'real' && <RealRecordings onComplete={(score) => complete('real', score)} />}
      {activity === 'import' && <CsvImport />}
      {LAB_BESTS.includes(activity) && missionBest[`lab-${activity}`] !== undefined &&
        <p className="studio-best">Best score on this device: <strong>{missionBest[`lab-${activity}`]}</strong></p>}
      {activity === 'research' && <ResearchMode />}
    </div>
  );
}
