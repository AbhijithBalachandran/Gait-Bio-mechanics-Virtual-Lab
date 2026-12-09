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

/**
 * Rebuild a valid state from saved or imported JSON. Unknown or malformed fields fall back to their
 * defaults, so corrupted storage or an edited file can never break the app. Returns null if the
 * text is not a JSON object.
 */
export function parseSavedState(raw: string | null): GameState | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const defaults = getDefaultState();
  const xp = typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0 ? parsed.xp : defaults.xp;
  const objectOr = <T,>(value: unknown, fallback: T): T => isRecord(value) ? value as T : fallback;
  return {
    xp,
    level: computeLevel(xp),
    levelTitle: computeLevelTitle(computeLevel(xp)),
    completedExperiments: stringArray(parsed.completedExperiments) ?? defaults.completedExperiments,
    earnedBadges: stringArray(parsed.earnedBadges) ?? defaults.earnedBadges,
    experimentScores: objectOr(parsed.experimentScores, defaults.experimentScores),
    completedSteps: objectOr(parsed.completedSteps, defaults.completedSteps),
    predictions: objectOr(parsed.predictions, defaults.predictions),
    simulationInputs: objectOr(parsed.simulationInputs, defaults.simulationInputs),
    missionBest: objectOr(parsed.missionBest, defaults.missionBest),
    sensorPlacements: objectOr(parsed.sensorPlacements, defaults.sensorPlacements),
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
