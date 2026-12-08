// src/engine/gaitPhysics.ts

import { GaitPhase } from '../types/enums';

/* ═══════════════════════════════════════════════════════
   Gait phases, contact intervals and signal extremes
   ═══════════════════════════════════════════════════════ */

export const GAIT_PHASES = [
  GaitPhase.HeelStrike, GaitPhase.FootFlat, GaitPhase.MidStance, GaitPhase.HeelOff,
  GaitPhase.ToeOff, GaitPhase.InitialSwing, GaitPhase.MidSwing, GaitPhase.TerminalSwing,
] as const;

// Rancho Los Amigos phase boundaries as percent of the cycle (Perry and Burnfield), with stance ending at 62%.
// Stance phases are scaled to the simulated stance fraction and swing phases to the swing fraction.
const STANCE_STARTS = [0, 2, 12, 31, 50].map((percent) => percent / 62);
const SWING_STARTS = [62, 75, 87].map((percent) => (percent - 62) / 38);

const lastStart = (starts: readonly number[], x: number) => starts.reduce((found, boundary, i) => x >= boundary ? i : found, 0);

export function phaseAt(fraction: number, stance: number): GaitPhase {
  if (fraction < stance) return GAIT_PHASES[lastStart(STANCE_STARTS, fraction / stance)];
  return GAIT_PHASES[5 + lastStart(SWING_STARTS, (fraction - stance) / (1 - stance))];
}

export const PHASE_COLORS: Record<GaitPhase, string> = {
  [GaitPhase.HeelStrike]: '#4f8cff',
  [GaitPhase.FootFlat]: '#00d4aa',
  [GaitPhase.MidStance]: '#52e5a0',
  [GaitPhase.HeelOff]: '#ffa940',
  [GaitPhase.ToeOff]: '#ff5252',
  [GaitPhase.InitialSwing]: '#d784ff',
  [GaitPhase.MidSwing]: '#a855f7',
  [GaitPhase.TerminalSwing]: '#6366f1',
};

export const PHASE_LABELS: Record<GaitPhase, string> = {
  [GaitPhase.HeelStrike]: 'Initial contact',
  [GaitPhase.FootFlat]: 'Loading response',
  [GaitPhase.MidStance]: 'Mid-stance',
  [GaitPhase.HeelOff]: 'Terminal stance',
  [GaitPhase.ToeOff]: 'Pre-swing',
  [GaitPhase.InitialSwing]: 'Initial swing',
  [GaitPhase.MidSwing]: 'Mid-swing',
  [GaitPhase.TerminalSwing]: 'Terminal swing',
};

/** Contiguous runs of contact as sample intervals with exclusive end indices. */
export function contactIntervals(contact: readonly boolean[]): { start: number; end: number }[] {
  const intervals: { start: number; end: number }[] = [];
  let start = -1;
  for (let i = 0; i <= contact.length; i++) {
    if (contact[i] && start < 0) start = i;
    if (!contact[i] && start >= 0) {
      intervals.push({ start, end: i });
      start = -1;
    }
  }
  return intervals;
}

export function extremeIndex(samples: readonly number[], start: number, end: number, mode: 'min' | 'max'): number {
  let best = Math.min(samples.length - 1, Math.max(0, start));
  for (let i = best + 1; i < Math.min(samples.length, end); i++) {
    if (mode === 'min' ? samples[i] < samples[best] : samples[i] > samples[best]) best = i;
  }
  return best;
}
