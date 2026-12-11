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
import { computeLevel, computeLevelTitle, getDefaultState, parseSavedState, type GameState } from './progress';

export { LEVEL_THRESHOLDS, LEVEL_TITLES } from './progress';
export type { GameState } from './progress';

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

export interface GameActions {
  recordStep: (expId: string, stepId: string, score: number | null, xp: number, final: boolean, badgeId?: string) => void;
  savePrediction: (expId: string, question: string, answer: string, correct: boolean) => void;
  saveSimulationInput: (expId: string, input: GaitInput) => void;
  saveMissionBest: (missionId: string, score: number) => void;
  setSensorPlacement: (sensorId: string, location: string) => void;
  resetProgress: () => void;
  /** Replace progress with an exported file; returns false if the file is not valid progress. */
  importProgress: (json: string) => boolean;
  setOpenAllModules: (open: boolean) => void;
}

export type GameContextValue = GameState & GameActions & { hasLegacyProgress: boolean };

const STORAGE_KEY = 'kinetraxlearn_state_v2';
const LEGACY_STORAGE_KEY = 'kinetraxlearn_state';

function loadState(): GameState {
  try {
    return parseSavedState(localStorage.getItem(STORAGE_KEY)) ?? getDefaultState();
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


  const resetProgress = useCallback((): void => {
    setState(getDefaultState());
  }, []);

  const importProgress = useCallback((json: string): boolean => {
    const imported = parseSavedState(json, true);
    if (!imported) return false;
    setState(imported);
    return true;
  }, []);

  const setOpenAllModules = useCallback((open: boolean): void => {
    setState((previous) => ({ ...previous, openAllModules: open }));
  }, []);

  const contextValue: GameContextValue = {
    ...state,
    hasLegacyProgress,
    recordStep,
    saveMissionBest,
    savePrediction,
    saveSimulationInput,
    setSensorPlacement,
    resetProgress,
    importProgress,
    setOpenAllModules,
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

