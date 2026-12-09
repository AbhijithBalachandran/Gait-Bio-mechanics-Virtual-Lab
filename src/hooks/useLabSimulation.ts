import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useGameState } from '../context/GameState';
import { generateGaitData, getGaitParameters, MAX_SAMPLES, walkSpeedLimit, type GaitInput } from '../engine/syntheticGait';

export function useLabInput(): GaitInput | undefined {
  const { expId } = useParams();
  const { simulationInputs } = useGameState();
  return expId ? simulationInputs[expId] : undefined;
}

/**
 * Keep a merged input inside the model's range: speeds stay below this subject's walk–run limit
 * (which depends on leg length and gravity) and the recording fits the sample budget.
 */
export function withinModelRange(input: GaitInput): GaitInput {
  const limit = 0.98 * walkSpeedLimit(input.height_cm, input.gravity);
  const speed = input.speed_ms !== undefined && input.speed_ms > limit ? limit : input.speed_ms;
  const safe = { ...input, speed_ms: speed };
  const cycle = getGaitParameters({ ...safe, distance_m: 0.01 });
  const samplesPerStride = Math.round(cycle.cycleTime * (safe.sampleRate ?? 100));
  // Stride variability can lengthen individual strides, so leave a margin below the sample limit.
  const maxStrides = Math.floor(0.9 * MAX_SAMPLES / samplesPerStride);
  return { ...safe, distance_m: Math.min(safe.distance_m, maxStrides * cycle.strideLength) };
}

export function useLabSimulation() {
  const setup = useLabInput();
  return useCallback((defaults: GaitInput, overrides?: Partial<GaitInput>) =>
    generateGaitData(withinModelRange({ ...defaults, ...(setup ?? {}), ...overrides })), [setup]);
}
