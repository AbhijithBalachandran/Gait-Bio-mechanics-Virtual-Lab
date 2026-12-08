// src/context/GameState.tsx
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import type { GaitInput } from '../engine/syntheticGait';

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

export interface GaitDataPoint {
  time: number;
  value: number;
}

export interface GaitData {
  strideLength: number;
  cadence: number;
  velocity: number;
  stancePercent: number;
  swingPercent: number;
  hipAngles: GaitDataPoint[];
  kneeAngles: GaitDataPoint[];
  ankleAngles: GaitDataPoint[];
}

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
  myGaitData: GaitData | null;
}

export interface GameActions {
  recordStep: (expId: string, stepId: string, score: number | null, xp: number, final: boolean, badgeId?: string) => void;
  savePrediction: (expId: string, question: string, answer: string, correct: boolean) => void;
  saveSimulationInput: (expId: string, input: GaitInput) => void;
  saveMissionBest: (missionId: string, score: number) => void;
  setSensorPlacement: (sensorId: string, location: string) => void;
  setGaitData: (data: GaitData) => void;
  resetProgress: () => void;
}

export type GameContextValue = GameState & GameActions & { hasLegacyProgress: boolean };

/* ═══════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════ */

const LEVEL_THRESHOLDS: number[] = [
  0, 500, 1200, 2200, 3500, 5000, 7000, 9500, 12500, 16000,
];

const LEVEL_TITLES: string[] = [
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

const STORAGE_KEY = 'kinetraxlearn_state_v2';
const LEGACY_STORAGE_KEY = 'kinetraxlearn_state';

/* ═══════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════ */

function computeLevel(xp: number): number {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i]) {
      return i + 1;
    }
  }
  return 1;
}

function computeLevelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
}

function getDefaultState(): GameState {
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
    myGaitData: null,
  };
}

function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const defaults = getDefaultState();
    return {
      xp: parsed.xp ?? defaults.xp,
      level: parsed.level ?? defaults.level,
      levelTitle: parsed.levelTitle ?? defaults.levelTitle,
      completedExperiments: parsed.completedExperiments ?? defaults.completedExperiments,
      earnedBadges: parsed.earnedBadges ?? defaults.earnedBadges,
      experimentScores: parsed.experimentScores ?? defaults.experimentScores,
      completedSteps: parsed.completedSteps ?? defaults.completedSteps,
      predictions: parsed.predictions ?? defaults.predictions,
      simulationInputs: parsed.simulationInputs ?? defaults.simulationInputs,
      missionBest: parsed.missionBest ?? defaults.missionBest,
      sensorPlacements: parsed.sensorPlacements ?? defaults.sensorPlacements,
      myGaitData: parsed.myGaitData ?? defaults.myGaitData,
    };
  } catch {
    return getDefaultState();
  }
}

function persistState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable — silently fail
  }
}

/* ═══════════════════════════════════════════════════════
   Context
   ═══════════════════════════════════════════════════════ */

const GameContext = createContext<GameContextValue | null>(null);

interface GameStateProviderProps {
  children: ReactNode;
}

export function GameStateProvider({ children }: GameStateProviderProps): React.JSX.Element {
  const [state, setState] = useState<GameState>(loadState);
  const [hasLegacyProgress] = useState(() => {
    try {
      const old = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) ?? 'null');
      return Boolean(old?.xp > 0 || old?.completedExperiments?.length || Object.keys(old?.experimentScores ?? {}).length);
    } catch {
      return false;
    }
  });

  // Persist whenever state changes
  useEffect(() => {
    persistState(state);
  }, [state]);

  const saveMissionBest = useCallback<GameActions['saveMissionBest']>((missionId, score) => {
    if (!Number.isFinite(score) || score < 0 || score > 100) return;
    setState((previous) => (previous.missionBest[missionId] ?? -1) >= score ? previous : {
      ...previous,
      missionBest: { ...previous.missionBest, [missionId]: score },
    });
  }, []);

  const recordStep = useCallback<GameActions['recordStep']>((expId, stepId, score, xp, final, badgeId) => {
    setState((prev) => {
      const completed = prev.completedSteps[expId] ?? [];
      if (completed.includes(stepId)) return prev;
      const newXP = prev.xp + xp;
      const newLevel = computeLevel(newXP);
      return {
        ...prev,
        xp: newXP,
        level: newLevel,
        levelTitle: computeLevelTitle(newLevel),
        completedSteps: { ...prev.completedSteps, [expId]: [...completed, stepId] },
        experimentScores: score === null ? prev.experimentScores : {
          ...prev.experimentScores,
          [expId]: { ...prev.experimentScores[expId], [stepId]: score },
        },
        completedExperiments: final ? [...new Set([...prev.completedExperiments, expId])] : prev.completedExperiments,
        earnedBadges: final && badgeId ? [...new Set([...prev.earnedBadges, badgeId])] : prev.earnedBadges,
      };
    });
  }, []);

  const savePrediction = useCallback<GameActions['savePrediction']>(
    (expId, question, answer, correct) => {
      setState((prev) => ({
        ...prev,
        predictions: {
          ...prev.predictions,
          [expId]: {
            ...(prev.predictions[expId] ?? {}),
            [question]: { answer, correct },
          },
        },
      }));
    },
    []
  );

  const saveSimulationInput = useCallback<GameActions['saveSimulationInput']>((expId, input) => {
    setState((prev) => ({ ...prev, simulationInputs: { ...prev.simulationInputs, [expId]: input } }));
  }, []);

  const setSensorPlacement = useCallback((sensorId: string, location: string): void => {
    setState((prev) => ({
      ...prev,
      sensorPlacements: {
        ...prev.sensorPlacements,
        [sensorId]: location,
      },
    }));
  }, []);

  const setGaitData = useCallback((data: GaitData): void => {
    setState((prev) => ({ ...prev, myGaitData: data }));
  }, []);

  const resetProgress = useCallback((): void => {
    setState(getDefaultState());
  }, []);

  const contextValue: GameContextValue = {
    ...state,
    hasLegacyProgress,
    recordStep,
    saveMissionBest,
    savePrediction,
    saveSimulationInput,
    setSensorPlacement,
    setGaitData,
    resetProgress,
  };

  return (
    <GameContext.Provider value={contextValue}>
      {children}
    </GameContext.Provider>
  );
}

export function useGameState(): GameContextValue {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGameState must be used within a GameStateProvider');
  }
  return context;
}

export { LEVEL_THRESHOLDS, LEVEL_TITLES };
