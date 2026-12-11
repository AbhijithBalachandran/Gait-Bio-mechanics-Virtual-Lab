// src/context/progress.ts
//
// Progress model, levels and validation of saved or imported progress.
import type { GaitInput } from '../engine/syntheticGait';

export interface GameState {
  xp: number;
  level: number;
  levelTitle: string;
  completedExperiments: string[];
  earnedBadges: string[];
  experimentScores: Record<string, Record<string, number>>;
  completedSteps: Record<string, string[]>;
  predictions: Record<string, Record<string, { answer: string; correct: boolean }>>;
  simulationInputs: Record<string, GaitInput>;
  missionBest: Record<string, number>;
  sensorPlacements: Record<string, string>;
  /** Learner or instructor has opened every module without completing the previous one. */
  openAllModules: boolean;
}

/* ═══════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════ */

// Completing every experiment with full scores earns about 5,600 XP, so the top level is reachable.
export const LEVEL_THRESHOLDS: number[] = [
  0, 300, 700, 1200, 1800, 2500, 3200, 3900, 4600, 5300,
];

export const LEVEL_TITLES: string[] = [
  'Gait Novice',
  'Phase Learner',
  'Stride Analyst',
  'Signal Reader',
  'Sensor Technician',
  'Biomechanist',
  'Detection Expert',
  'Clinical Analyst',
  'Gait Scientist',
  'Biomechanics Master',
];


/* ═══════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════ */

export function computeLevel(xp: number): number {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i]) {
      return i + 1;
    }
  }
  return 1;
}

export function computeLevelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
}

export function getDefaultState(): GameState {
  return {
    xp: 0,
    level: 1,
    levelTitle: LEVEL_TITLES[0],
    completedExperiments: [],
    earnedBadges: [],
    experimentScores: {},
    completedSteps: {},
    predictions: {},
    simulationInputs: {},
    missionBest: {},
    sensorPlacements: {},
    openAllModules: false,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const stringArray = (value: unknown): string[] | null =>
  Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : null;

const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value);
const recordOf = (check: (value: unknown) => boolean) => (value: unknown) =>
  isRecord(value) && Object.entries(value).every(([key, entry]) =>
    !Object.prototype.hasOwnProperty.call(Object.prototype, key) && key !== 'prototype' && check(entry));

function validInput(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const choices: Record<string, string[]> = {
    sex: ['male', 'female', 'other'], gender: ['male', 'female', 'other'],
    segment: ['foot', 'shank', 'thigh'], pathology: ['normal', 'parkinsonian', 'hemiplegic', 'antalgic'],
    severity: ['mild', 'moderate', 'severe'], affectedSide: ['left', 'right'],
    ankleCondition: ['normal', 'restricted-dorsiflexion', 'plantarflexor-weakness', 'foot-drop', 'steppage'],
  };
  return ['height_cm', 'weight_kg', 'distance_m', 'age'].every((key) => finite(value[key])) &&
    Object.entries(value).every(([key, entry]) => {
      if (Object.prototype.hasOwnProperty.call(choices, key)) return choices[key].includes(String(entry)) && typeof entry === 'string';
      if (key === 'sensor') return recordOf(finite)(entry);
      if (key === 'heelImpact') return typeof entry === 'boolean';
      return finite(entry);
    });
}

const validators = {
  experimentScores: recordOf(recordOf(finite)),
  completedSteps: recordOf((entry) => Boolean(stringArray(entry))),
  predictions: recordOf(recordOf((entry) => isRecord(entry) && typeof entry.answer === 'string' && typeof entry.correct === 'boolean')),
  simulationInputs: recordOf(validInput), missionBest: recordOf(finite),
  sensorPlacements: recordOf((entry) => typeof entry === 'string'),
};

export function parseSavedState(raw: string | null, portable = false): GameState | null {
  if (!raw) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!isRecord(parsed)) return null;
  const defaults = getDefaultState();
  const validXp = typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0;
  if (portable) {
    const tagged = 'app' in parsed || 'schema' in parsed;
    if (tagged && (parsed.app !== 'KinetraxLearn' || parsed.schema !== 1)) return null;
    if (!validXp || !stringArray(parsed.completedExperiments)) return null;
    if ((tagged || 'earnedBadges' in parsed) && !stringArray(parsed.earnedBadges)) return null;
    if ('openAllModules' in parsed && typeof parsed.openAllModules !== 'boolean') return null;
  }
  const nested = { ...defaults };
  for (const [key, valid] of Object.entries(validators)) {
    if (valid(parsed[key])) Object.assign(nested, { [key]: parsed[key] });
    else if (portable && (key in parsed || parsed.schema === 1)) return null;
  }
  const xp = validXp ? Number(parsed.xp) : 0;
  return {
    ...nested,
    xp,
    level: computeLevel(xp),
    levelTitle: computeLevelTitle(computeLevel(xp)),
    completedExperiments: stringArray(parsed.completedExperiments) ?? defaults.completedExperiments,
    earnedBadges: stringArray(parsed.earnedBadges) ?? defaults.earnedBadges,
    openAllModules: parsed.openAllModules === true,
  };
}

/** Progress as a portable JSON file (no personal data beyond what the learner entered). */
export function exportProgress(state: GameState): string {
  return JSON.stringify({ app: 'KinetraxLearn', schema: 1, exportedAt: new Date().toISOString(), ...state }, null, 2);
}

/** The saved part of a context value: state without actions. */
export function snapshot(value: GameState & Record<string, unknown>): GameState {
  const defaults = getDefaultState();
  return Object.fromEntries(Object.keys(defaults).map((key) => [key, value[key]])) as unknown as GameState;
}
