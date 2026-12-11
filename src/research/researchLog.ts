// src/research/researchLog.ts
//
// Opt-in research mode. Nothing is logged unless a participant has enrolled with a study code and
// consent on this device. The log stays in this browser until the participant exports it as a CSV
// file to hand to the researcher, or withdraws (which deletes it). It is stored separately from
// learning progress and is never sent anywhere by the app.

export type FeedbackArm = 'summary' | 'replay';

export interface Enrollment {
  id: string;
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
  enrollmentId?: string;
  sessionId?: string;
  score?: number;
  correct?: boolean;
  attempt?: number;
  durationMs?: number;
  /** Compact JSON of extra fields, such as detector settings. */
  detail?: string;
}

export const SCHEMA_VERSION = 2;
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
    return PARTICIPANT_PATTERN.test(parsed.participant) && (parsed.arm === 'summary' || parsed.arm === 'replay') ? { ...parsed, id: parsed.id ?? `legacy:${parsed.participant}:${parsed.enrolledAt}` } : null;
  } catch {
    return null;
  }
}

// A tab keeps the identity it opened with until local enrollment or withdrawal.
let tabEnrollment = getEnrollment();
const logKey = (enrollment: Enrollment) => enrollment.id.startsWith('legacy:') ? LOG_KEY : LOG_KEY + '_' + enrollment.id;

function requireActive(expected: Enrollment) {
  const current = getEnrollment();
  if (!current || current.id !== expected.id || tabEnrollment?.id !== current.id)
    throw new Error('Study enrollment changed. Reload before continuing.');
  return current;
}

// Serialize changes across same-origin tabs when the platform supports Web Locks.
async function changeStudy<T>(operation: () => T): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request('kinetraxlearn-research', async () => operation()) : operation();
}

export function studyId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function createEnrollment(participant: string, consented: boolean, arm: FeedbackArm = allocateArm()): Enrollment {
  const code = participant.trim().toUpperCase();
  if (!PARTICIPANT_PATTERN.test(code)) throw new RangeError('Use the study code you were given: 3–20 letters, digits or hyphens.');
  if (!consented) throw new RangeError('Consent is needed to take part.');
  const db = storage();
  if (!db) throw new Error('Research enrollment requires writable browser storage.');
  if (db.getItem(ENROLLMENT_KEY)) throw new Error('This browser already has an active enrollment.');
  const enrollment = { id: studyId(), participant: code, arm, consentVersion: CONSENT_VERSION, enrolledAt: new Date().toISOString() };
  const event: ResearchEvent = { time: enrollment.enrolledAt, enrollmentId: enrollment.id, type: 'enrol', context: 'research',
    detail: JSON.stringify({ arm, consentVersion: CONSENT_VERSION }) };
  db.setItem(logKey(enrollment), JSON.stringify([event]));
  try {
    db.setItem(ENROLLMENT_KEY, JSON.stringify(enrollment));
  } catch (error) {
    db.removeItem(logKey(enrollment));
    throw error;
  }
  tabEnrollment = enrollment;
  return enrollment;
}

export function enrol(participant: string, consented: boolean, arm: FeedbackArm = allocateArm()) {
  return changeStudy(() => createEnrollment(participant, consented, arm));
}

export function getLog(): ResearchEvent[] {
  if (!tabEnrollment) return [];
  const current = requireActive(tabEnrollment);
  const db = storage();
  const raw = db?.getItem(logKey(current));
  if (!raw) throw new Error('The study log is unavailable.');
  const events: ResearchEvent[] = JSON.parse(raw);
  if (!Array.isArray(events) || !events.every(event => event && (event.enrollmentId === current.id ||
    (current.id.startsWith('legacy:') && !event.enrollmentId)))) throw new Error('Study log identity mismatch.');
  return events;
}

export async function logEvents(events: Omit<ResearchEvent, 'time'>[]): Promise<boolean> {
  const expected = tabEnrollment;
  if (!expected) return false;
  try {
    return await changeStudy(() => {
      const current = requireActive(expected);
      const log = getLog();
      if (log.length + events.length > MAX_EVENTS) throw new Error('Study recording has reached its event limit.');
      const db = storage();
      if (!db) throw new Error('Research storage is unavailable.');
      const time = new Date().toISOString();
      const batch = events.map(event => ({ ...event, time, enrollmentId: current.id }));
      db.setItem(logKey(current), JSON.stringify(log.concat(batch)));
      return true;
    });
  } catch (error) {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('research-recording-error',
      { detail: error instanceof Error ? error.message : 'Study recording failed.' }));
    return false;
  }
}

export const logEvent = (event: Omit<ResearchEvent, 'time'>) => logEvents([event]);

function deleteEnrollment(expected: Enrollment | null): void {
  if (!expected) return;
  const current = requireActive(expected);
  const db = storage();
  if (!db) throw new Error('Research storage is unavailable.');
  db.removeItem(logKey(current));
  db.removeItem(ENROLLMENT_KEY);
  tabEnrollment = null;
}

export function withdraw(expected: Enrollment | null = tabEnrollment) {
  return changeStudy(() => deleteEnrollment(expected));
}

const COLUMNS = ['schema_version', 'participant_code', 'arm', 'consent_version', 'time', 'type', 'context', 'item',
  'score', 'correct', 'attempt', 'duration_ms', 'detail', 'enrollment_id', 'session_id'] as const;

const csvCell = (value: unknown) => {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The log as CSV (see DATA_DICTIONARY.md). */
export function exportLogCsv(expected: Enrollment): string {
  const enrollment = requireActive(expected);
  const rows = getLog().map((event) => [
    event.enrollmentId ? SCHEMA_VERSION : 1, enrollment.participant, enrollment.arm, enrollment.consentVersion, event.time, event.type, event.context,
    event.item, event.score, event.correct, event.attempt, event.durationMs, event.detail, enrollment.id, event.sessionId,
  ].map(csvCell).join(','));
  return [COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}
