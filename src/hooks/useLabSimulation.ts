import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useGameState } from '../context/GameState';
import { generateGaitData, getGaitParameters, MAX_SAMPLES, SAMPLE_RATE, type GaitInput } from '../engine/syntheticGait';

export function useLabInput(): GaitInput | undefined {
  const { expId } = useParams();
  const { simulationInputs } = useGameState();
  return expId ? simulationInputs[expId] : undefined;
}

export function useLabSimulation() {
  const setup = useLabInput();
  return useCallback((defaults: GaitInput, overrides?: Partial<GaitInput>) => {
    const input = { ...defaults, ...(setup ?? {}), ...overrides };
    if (!setup || !overrides) return generateGaitData(input);

    // A slower comparison can require more time than the recorded setup.
    const cycle = getGaitParameters({ ...input, distance_m: 0.01 });
    const samplesPerStride = Math.round(cycle.cycleTime * SAMPLE_RATE);
    const maxStrides = Math.floor(MAX_SAMPLES / samplesPerStride);
    const maxDistance = (maxStrides - 1e-8) * cycle.strideLength;
    return generateGaitData({ ...input, distance_m: Math.min(input.distance_m, maxDistance) });
  }, [setup]);
}
