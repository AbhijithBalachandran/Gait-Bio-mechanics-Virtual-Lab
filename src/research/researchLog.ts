// src/research/researchLog.ts
//
// Opt-in research mode. Nothing is logged unless a participant has enrolled with a study code and
// consent on this device. The log stays in this browser until the participant exports it as a CSV
// file to hand to the researcher, or withdraws (which deletes it). It is stored separately from
// learning progress and is never sent anywhere by the app.

export type FeedbackArm = 'summary' | 'replay';

export interface Enrollment {
  participant: string;
  arm: FeedbackArm;
  consentVersion: string;
  enrolledAt: string;
}

export interface ResearchEvent {
  /** ISO 8601 time of the event. */
  time: string;
  type: 'enrol' | 'step-attempt' | 'question' | 'mission' | 'activity' | 'assessment' | 'questionnaire' | 'withdraw-export';
  /** Experiment, mission or activity identifier. */
  context: string;
  /** Step, question or item identifier. */
  item?: string;
  score?: number;
  correct?: boolean;
  attempt?: number;
  durationMs?: number;
  /** Compact JSON of extra fields, such as detector settings. */
  detail?: string;
}

export const SCHEMA_VERSION = 1;
export const CONSENT_VERSION = '2026-12-v1';
const ENROLLMENT_KEY = 'kinetraxlearn_research_enrollment_v1';
const LOG_KEY = 'kinetraxlearn_research_log_v1';
const MAX_EVENTS = 20_000;

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const PARTICIPANT_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,19}$/;

/** Random allocation to a feedback arm, using the platform's cryptographic random source when available. */
export function allocateArm(random: () => number = () => {
  const values = new Uint32Array(1);
  globalThis.crypto?.getRandomValues?.(values);
  return values[0] ? values[0] / 2 ** 32 : Math.random();
}): FeedbackArm {
  return random() < 0.5 ? 'summary' : 'replay';
}

export function getEnrollment(): Enrollment | null {
  try {
    const raw = storage()?.getItem(ENROLLMENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Enrollment;
    return PARTICIPANT_PATTERN.test(parsed.participant) && (parsed.arm === 'summary' || parsed.arm === 'replay') ? parsed : null;
  } catch {
    return null;
  }
}

export function enrol(participant: string, consented: boolean, arm: FeedbackArm = allocateArm()): Enrollment {
  const code = participant.trim().toUpperCase();
  if (!PARTICIPANT_PATTERN.test(code)) throw new RangeError('Use the study code you were given: 3–20 letters, digits or hyphens.');
  if (!consented) throw new RangeError('Consent is needed to take part.');
  const enrollment: Enrollment = { participant: code, arm, consentVersion: CONSENT_VERSION, enrolledAt: new Date().toISOString() };
  storage()?.setItem(ENROLLMENT_KEY, JSON.stringify(enrollment));
  logEvent({ type: 'enrol', context: 'research', detail: JSON.stringify({ arm, consentVersion: CONSENT_VERSION }) });
  return enrollment;
}

export function getLog(): ResearchEvent[] {
  try {
    const parsed = JSON.parse(storage()?.getItem(LOG_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Append an event if the participant is enrolled; otherwise do nothing. */
export function logEvent(event: Omit<ResearchEvent, 'time'>): void {
  if (!getEnrollment()) return;
  const log = getLog();
  if (log.length >= MAX_EVENTS) return;
  log.push({ time: new Date().toISOString(), ...event });
  try {
    storage()?.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    // Storage full: stop logging rather than break the lesson.
  }
}

/** Delete the enrollment and every logged event from this device. */
export function withdraw(): void {
  storage()?.removeItem(ENROLLMENT_KEY);
  storage()?.removeItem(LOG_KEY);
}

const COLUMNS = ['schema_version', 'participant_code', 'arm', 'consent_version', 'time', 'type', 'context', 'item',
  'score', 'correct', 'attempt', 'duration_ms', 'detail'] as const;

const csvCell = (value: unknown) => {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The log as CSV (see DATA_DICTIONARY.md). */
export function exportLogCsv(enrollment: Enrollment, events: ResearchEvent[] = getLog()): string {
  const rows = events.map((event) => [
    SCHEMA_VERSION, enrollment.participant, enrollment.arm, enrollment.consentVersion, event.time, event.type, event.context,
    event.item, event.score, event.correct, event.attempt, event.durationMs, event.detail,
  ].map(csvCell).join(','));
  return [COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}
