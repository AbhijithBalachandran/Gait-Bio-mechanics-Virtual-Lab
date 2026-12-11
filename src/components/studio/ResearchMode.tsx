import { useMemo, useState } from 'react';
import ResearchDemo from './ResearchDemo';
import { saveLabFile } from '../../engine/labFile';
import {
  CONSENT_VERSION, enrol, exportLogCsv, getEnrollment, logEvent, logEvents, studyId, PARTICIPANT_PATTERN, withdraw, type Enrollment,
} from '../../research/researchLog';
import { CONCEPT_TEST, SUS_ITEMS, susScore } from '../../research/instruments';

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type Phase = 'pre' | 'post' | 'delayed';

function ConceptTest({ phase, sessionId, onDone }: { phase: Phase; sessionId: string; onDone: (score: number) => void }) {
  const items = useMemo(() => shuffle(CONCEPT_TEST).map((item) => {
    const order = shuffle(item.options.map((_, i) => i));
    return { ...item, options: order.map((i) => item.options[i]), correctIndex: order.indexOf(item.correctIndex) };
  }), []);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [started] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const item = items[index];
  return (
    <section className="lab-stack" aria-labelledby="concept-test">
      <h3 id="concept-test">{phase === 'pre' ? 'Pre-test' : phase === 'post' ? 'Post-test' : 'Delayed post-test'} · question {index + 1} of {items.length}</h3>
      <p>Answer without notes. You will not see whether each answer is right until the end.</p>
      <fieldset style={{ border: 'none', padding: 0 }}>
        <legend>{item.question}</legend>
        {item.options.map((option, i) => (
          <label key={option} style={{ display: 'block' }}>
            <input type="radio" name={item.id} checked={choice === i} onChange={() => setChoice(i)} /> {option}
          </label>
        ))}
      </fieldset>
      <button type="button" className="btn-primary" disabled={saving || choice === null} onClick={async () => {
        setSaving(true);
        try {
          const isCorrect = choice === item.correctIndex;
          const response = { type: 'assessment' as const, context: `concept-test-${phase}`, sessionId, item: item.id, correct: isCorrect, score: isCorrect ? 1 : 0 };
          const total = correct + (isCorrect ? 1 : 0);
          if (index + 1 < items.length) {
            if (!await logEvent(response)) return;
            setCorrect(total);
            setIndex(index + 1);
            setChoice(null);
          } else {
            const score = Math.round(100 * total / items.length);
            if (!await logEvents([response, { type: 'assessment', sessionId, context: `concept-test-${phase}`, item: 'total', score, durationMs: Date.now() - started }])) return;
            onDone(score);
          }
        } finally { setSaving(false); }
      }}>{index + 1 < items.length ? 'Next' : 'Finish'}</button>
    </section>
  );
}

function SusQuestionnaire({ onDone }: { onDone: (score: number) => void }) {
  const [responses, setResponses] = useState<number[]>(Array(10).fill(0));
  return (
    <section className="lab-stack" aria-labelledby="sus">
      <h3 id="sus">System Usability Scale</h3>
      <p>1 = strongly disagree, 5 = strongly agree.</p>
      {SUS_ITEMS.map((text, i) => (
        <fieldset key={text} style={{ border: 'none', padding: 0 }}>
          <legend>{i + 1}. {text}</legend>
          <div className="lab-actions">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value}><input type="radio" name={`sus-${i}`} checked={responses[i] === value}
                onChange={() => setResponses(responses.map((r, k) => k === i ? value : r))} /> {value}</label>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn-primary" disabled={responses.some((r) => r === 0)} onClick={async () => {
        const score = susScore(responses);
        if (!await logEvent({ type: 'questionnaire', context: 'sus', score, detail: JSON.stringify(responses) })) return;
        onDone(score);
      }}>Submit questionnaire</button>
    </section>
  );
}

export default function ResearchMode() {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(() => getEnrollment());
  const [code, setCode] = useState('');
  const [consented, setConsented] = useState(false);
  const [error, setError] = useState('');
  const [task, setTask] = useState<'none' | Phase | 'sus'>('none');
  const [message, setMessage] = useState('');
  const [sessionId, setSessionId] = useState('');
  async function start(phase: Phase) {
    const id = studyId();
    if (!await logEvent({ type: 'assessment', context: `concept-test-${phase}`, sessionId: id, item: 'started' })) return;
    setSessionId(id);
    setTask(phase);
  }

  return (
    <section className="studio-panel lab-stack">
      <h2>Research mode</h2>
      <p>
        Use this only if your instructor has invited you to a study and given you an information sheet and a study code.
        In research mode the lab records your answers, attempts, scores and timings <strong>on this device only</strong>.
        Nothing is sent anywhere: at the end you save a file and hand it to the researcher. You can withdraw at any time,
        which deletes the record from this device. Your learning progress is unaffected either way.
      </p>
      {!enrollment && <div className="lab-stack">
        <label>Study code
          <input value={code} maxLength={20} autoCapitalize="characters" spellCheck={false}
            onChange={(event) => setCode(event.target.value.toUpperCase())} aria-invalid={Boolean(error)} />
        </label>
        <label>
          <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} />{' '}
          I have read the participant information sheet (version {CONSENT_VERSION}) and agree to take part.
        </label>
        <button type="button" className="btn-primary" disabled={!PARTICIPANT_PATTERN.test(code) || !consented} onClick={async () => {
          try {
            setEnrollment(await enrol(code, consented));
            setError('');
            setMessage('');
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Enrolment failed.');
          }
        }}>Join the study</button>
        {error && <p role="alert">{error}</p>}
      </div>}
      {!enrollment && message && <p role="status">{message}</p>}
      {enrollment && <div className="lab-stack">
        <p role="status">
          Enrolled as <strong>{enrollment.participant}</strong> since {new Date(enrollment.enrolledAt).toLocaleDateString()} ·
          mission feedback view: <strong>{enrollment.arm === 'replay' ? 'annotated replay' : 'score summary'}</strong>.
        </p>
        {task === 'none' && <div className="lab-actions">
          <button type="button" className="btn-secondary" onClick={() => start('pre')}>Take the pre-test</button>
          <button type="button" className="btn-secondary" onClick={() => start('post')}>Take the post-test</button>
          <button type="button" className="btn-secondary" onClick={() => start('delayed')}>Take the delayed post-test</button>
          <button type="button" className="btn-secondary" onClick={() => setTask('sus')}>Usability questionnaire</button>
          <button type="button" className="btn-primary" onClick={async () => {
            try {
              const saved = await saveLabFile(`kinetraxlearn-study-${enrollment.participant}.csv`,
                new Blob([exportLogCsv(enrollment)], { type: 'text/csv' }), 'text/csv');
              setMessage(saved ? 'Study file saved. Hand it to the researcher.' : 'Save canceled.');
            } catch (error) { setMessage(String(error)); }
          }}>Save study file</button>
          <button type="button" className="btn-secondary" onClick={async () => {
            if (!window.confirm('Withdraw from the study and delete everything recorded on this device?')) return;
            try { await withdraw(enrollment); } catch (error) { setMessage(String(error)); return; }
            setCode('');
            setConsented(false);
            setEnrollment(null);
            setMessage('You have withdrawn. The study record on this device has been deleted.');
          }}>Withdraw</button>
        </div>}
        {(task === 'pre' || task === 'post' || task === 'delayed') && <ConceptTest sessionId={sessionId} phase={task} onDone={(score) => {
          setTask('none');
          setMessage(`Test complete: ${score}% correct.`);
        }} />}
        {task === 'sus' && <SusQuestionnaire onDone={(score) => {
          setTask('none');
          setMessage(`Thank you. Usability score ${score.toFixed(1)} of 100.`);
        }} />}
        {message && <p role="status">{message}</p>}
      </div>}
      <details>
        <summary>See what a study file looks like (synthetic example)</summary>
        <ResearchDemo />
      </details>
    </section>
  );
}
