// src/components/ExperimentShell.tsx
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useGameState } from '../context/GameState';
import { MODULES } from '../data/modules';
import { getExperimentById } from '../data/experiments';
import { logEvent } from '../research/researchLog';

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

export type StepConfig = {
  id: string;
  name: string;
  minScore?: number;
  xpReward: number;
} & ({ component: ReactNode; render?: never } | {
  render: (reportScore: (score: number) => void) => ReactNode;
  component?: never;
});

interface ExperimentShellProps {
  moduleId: string;
  expId: string;
  steps: StepConfig[];
}

type StepStatus = 'locked' | 'current' | 'completed';

/** Reading steps earn a small share of their XP; scored steps earn XP in proportion to the score. */
const READING_XP_SHARE = 0.2;

/* ═══════════════════════════════════════════════════════
   Hex Step Indicator
   ═══════════════════════════════════════════════════════ */

interface HexStepProps {
  index: number;
  name: string;
  status: StepStatus;
  onClick: () => void;
}

function HexStep({ index, name, status, onClick }: HexStepProps): React.JSX.Element {
  const reduceMotion = useReducedMotion();
  const colors: Record<StepStatus, { bg: string; border: string; text: string }> = {
    locked: { bg: 'var(--bg2)', border: 'var(--border)', text: 'var(--text3)' },
    current: { bg: 'rgba(79, 140, 255, 0.15)', border: 'var(--accent)', text: 'var(--accent)' },
    completed: { bg: 'rgba(82, 229, 160, 0.15)', border: '#52e5a0', text: '#52e5a0' },
  };

  const c = colors[status];

  return (
    <button
      onClick={onClick}
      disabled={status === 'locked'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '8px 12px',
        background: c.bg,
        border: `1.5px solid ${c.border}`,
        borderRadius: '10px',
        cursor: status === 'locked' ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s',
        position: 'relative',
      }}
    >
      {/* Hex badge */}
      <div
        style={{
          width: '30px',
          height: '30px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '8px',
          fontSize: '0.75rem',
          fontWeight: 700,
          fontFamily: 'var(--mono)',
          background: c.bg,
          border: `1.5px solid ${c.border}`,
          color: c.text,
          flexShrink: 0,
        }}
      >
        {status === 'completed' ? '✓' : status === 'locked' ? '🔒' : index + 1}
      </div>

      <span
        style={{
          fontSize: '0.75rem',
          fontWeight: 500,
          color: c.text,
          textAlign: 'left',
        }}
      >
        {name}
      </span>

      {/* Pulse ring for current */}
      {status === 'current' && !reduceMotion && (
        <motion.div
          animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={{
            position: 'absolute',
            left: '12px',
            width: '30px',
            height: '30px',
            borderRadius: '8px',
            border: '2px solid var(--accent)',
          }}
        />
      )}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════
   Experiment Shell
   ═══════════════════════════════════════════════════════ */

function ExperimentShell({ moduleId, expId, steps }: ExperimentShellProps): React.JSX.Element {
  const navigate = useNavigate();
  const { recordStep, completedSteps, experimentScores } = useGameState();
  const mod = MODULES.find((module) => module.id === moduleId);
  const exp = getExperimentById(expId);

  const done = new Set(completedSteps[expId]);
  const firstPending = steps.findIndex((step) => !done.has(step.id));
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failedScore, setFailedScore] = useState<number | null>(null);
  const allComplete = firstPending < 0;
  const unlockedIndex = allComplete ? steps.length - 1 : firstPending;
  const currentStep = Math.min(selectedStep ?? unlockedIndex, unlockedIndex);
  const step = steps[currentStep];
  const activeAttempt = useRef('');
  const attemptId = `${step?.id}-${attempt}`;
  const attemptStarted = useRef(Date.now());
  useEffect(() => {
    activeAttempt.current = attemptId;
    attemptStarted.current = Date.now();
    return () => { activeAttempt.current = ''; };
  }, [attemptId]);

  if (!mod || !exp || !step) {
    return (
      <div style={{ padding: '48px', textAlign: 'center' }}>
        <h2>Experiment Not Found</h2>
        <Link to="/" className="btn-primary" style={{ marginTop: '16px', display: 'inline-flex', padding: '10px 20px', borderRadius: '8px', color: '#fff', background: 'var(--accent)', textDecoration: 'none' }}>
          ← Back to Lab
        </Link>
      </div>
    );
  }

  const lastStep = currentStep === steps.length - 1;
  const stepDone = done.has(step.id);
  const minScore = step.minScore ?? 0;
  const earnedXP = steps.reduce((total, entry) => {
    if (!done.has(entry.id)) return total;
    const score = experimentScores[expId]?.[entry.id];
    return total + Math.round(entry.xpReward * (score === undefined ? READING_XP_SHARE : score / 100));
  }, 0);

  function selectStep(index: number): void {
    setSelectedStep(index);
    setFailedScore(null);
  }

  function reportScore(score: number): void {
    if (stepDone || activeAttempt.current !== attemptId || !Number.isFinite(score)) return;
    const normalized = Math.max(0, Math.min(100, Math.round(score)));
    // Research mode only: every attempt is logged, including those below the pass mark.
    logEvent({
      type: 'step-attempt', context: expId, item: step.id, score: normalized, correct: normalized >= minScore,
      attempt: attempt + 1, durationMs: Date.now() - attemptStarted.current,
    });
    if (normalized < minScore) {
      setFailedScore(normalized);
      return;
    }
    setSelectedStep(currentStep);
    setFailedScore(null);
    recordStep(expId, step.id, normalized, Math.round(step.xpReward * normalized / 100), lastStep, exp?.badgeId);
  }

  function continueStep(): void {
    if (!stepDone && !step.render) recordStep(expId, step.id, null, Math.round(step.xpReward * READING_XP_SHARE), lastStep, exp?.badgeId);
    if (lastStep) navigate(`/module/${moduleId}`);
    else selectStep(currentStep + 1);
  }

  return (
    <div className="experiment-layout">
      {/* ── Left Sidebar ── */}
      <aside className="experiment-sidebar">
        {/* Module / Experiment header */}
        <Link
          to={`/module/${moduleId}`}
          style={{ fontSize: '0.6875rem', color: 'var(--text3)', textDecoration: 'none', marginBottom: '4px' }}
        >
          ← {mod.title}
        </Link>
        <h4 style={{ fontSize: '0.9375rem', color: 'var(--text)', marginBottom: '12px', lineHeight: 1.3 }}>
          {exp.title}
        </h4>

        {/* Step timeline */}
        <div className="experiment-steps">
          {steps.map((step, i) => (
            <React.Fragment key={step.id}>
              <HexStep
                index={i}
                name={step.name}
                status={done.has(step.id) ? 'completed' : i === unlockedIndex ? 'current' : 'locked'}
                onClick={() => selectStep(i)}
              />
              {/* Connecting line */}
              {i < steps.length - 1 && (
                <div
                  className="experiment-step-connector"
                  style={{
                    width: '2px',
                    height: '12px',
                    marginLeft: '26px',
                    background: done.has(step.id) ? '#52e5a0' : 'var(--border)',
                    transition: 'background 0.3s',
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* XP earned */}
        <div
          style={{
            padding: '12px',
            borderRadius: '10px',
            background: 'var(--card)',
            border: '1px solid var(--border)',
            textAlign: 'center',
            marginTop: 'auto',
          }}
        >
          <div style={{ fontSize: '0.625rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            XP Earned
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, fontFamily: 'var(--mono)', color: 'var(--teal)' }}>
            +{earnedXP}
          </div>
        </div>

        {allComplete && (
          <button
            className="btn-primary"
            onClick={() => navigate(`/module/${moduleId}`)}
            style={{ width: '100%', marginTop: '8px' }}
          >
            ✓ Back to Module
          </button>
        )}
      </aside>

      {/* ── Content Area ── */}
      <section className="experiment-content">
        <p className="sim-banner">
          Signals in this experiment come from the KinetraxLearn teaching model: realistic in shape and timing, but simulated, not
          recorded from people. Measured data are labelled <em>Measured</em>.
        </p>
        <AnimatePresence mode="wait">
          <motion.div
            key={`${step.id}-${attempt}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            {step.render ? step.render(reportScore) : step.component}
            {failedScore !== null && !stepDone && (
              <div style={{ marginTop: '16px' }}>
                <p role="status">Score {failedScore}%. Reach {minScore}% to continue.</p>
                <button type="button" className="btn-secondary" onClick={() => {
                  setFailedScore(null);
                  setAttempt((value) => value + 1);
                }}>Try again</button>
              </div>
            )}
            {(stepDone || !step.render) && (
              <button type="button" className="btn-primary" onClick={continueStep} style={{ marginTop: '24px' }}>
                {lastStep ? (stepDone ? 'Return to module' : 'Finish experiment') : 'Continue →'}
              </button>
            )}
          </motion.div>
        </AnimatePresence>

      </section>
    </div>
  );
}

export default ExperimentShell;
