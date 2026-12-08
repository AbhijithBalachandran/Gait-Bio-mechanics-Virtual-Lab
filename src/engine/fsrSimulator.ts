// src/engine/fsrSimulator.ts
//
// Force-sensitive resistor (FSR) measurement chain and insole event detection.
// Electrical model: conductance rises roughly in proportion to applied force above a small
// actuation force (Interlink FSR integration guide), read through a voltage divider and an ADC.

export interface FsrCircuit {
  /** Resistance with no load (Ω). */
  openResistance: number;
  /** Lowest resistance at saturation (Ω). */
  minResistance: number;
  /** Conductance gain: resistance = openResistance / (1 + gain · force). */
  gainPerNewton: number;
  /** Fixed divider resistor (Ω); output is measured across it. */
  fixedResistor: number;
  /** Supply voltage (V). */
  supply: number;
  /** ADC resolution (bits). */
  adcBits: number;
}

export const DEFAULT_FSR: FsrCircuit = {
  openResistance: 500_000, minResistance: 200, gainPerNewton: 3, fixedResistor: 3300, supply: 5, adcBits: 10,
};

/** Sensor resistance (Ω) for an applied force (N). */
export function fsrResistance(force: number, circuit: FsrCircuit = DEFAULT_FSR): number {
  return Math.max(circuit.minResistance, circuit.openResistance / (1 + circuit.gainPerNewton * Math.max(0, force)));
}

/** Divider output (V) measured across the fixed resistor. */
export function fsrVoltage(force: number, circuit: FsrCircuit = DEFAULT_FSR): number {
  return circuit.supply * circuit.fixedResistor / (circuit.fixedResistor + fsrResistance(force, circuit));
}

/** ADC counts for a voltage, clipped to the converter range. */
export function adcCounts(voltage: number, circuit: FsrCircuit = DEFAULT_FSR): number {
  const full = 2 ** circuit.adcBits - 1;
  return Math.round(Math.max(0, Math.min(1, voltage / circuit.supply)) * full);
}

/** Force (N) implied by a voltage under the ideal model; Infinity at or above saturation. */
export function forceFromVoltage(voltage: number, circuit: FsrCircuit = DEFAULT_FSR): number {
  if (!Number.isFinite(voltage) || voltage <= 0) return 0;
  if (voltage >= circuit.supply) return Infinity;
  const resistance = circuit.fixedResistor * (circuit.supply / voltage - 1);
  if (resistance <= circuit.minResistance) return Infinity;
  return Math.max(0, (circuit.openResistance / resistance - 1) / circuit.gainPerNewton);
}

/**
 * Force seen by the sensor on the unloading branch of a hysteresis loop.
 * The unloading response stays higher than the loading response, most at mid-range.
 */
export function unloadingForce(force: number, peakForce: number, hysteresis: number): number {
  if (peakForce <= 0) return force;
  const fraction = Math.max(0, Math.min(1, force / peakForce));
  return force + 4 * hysteresis * peakForce * fraction * (1 - fraction);
}

/** Creep: the response to a constant load rises slowly with time under load (s). */
export function creepFactor(secondsUnderLoad: number, creep: number): number {
  return 1 + creep * Math.log1p(Math.max(0, secondsUnderLoad));
}

/* ═══════════════════════════════════════════════════════
   Insole event detection with hysteresis
   ═══════════════════════════════════════════════════════ */

export interface GaitEvent {
  type: 'initial-contact' | 'foot-flat' | 'heel-off' | 'toe-off';
  sampleIndex: number;
  time: number;
  strideNumber: number;
}

export interface InsoleDetector {
  /** A sensor counts as loaded when it rises above this value. */
  on: number;
  /** A loaded sensor counts as unloaded only when it falls below this lower value. */
  off: number;
  /** Shortest stance accepted (s). */
  minStance: number;
}

export const DEFAULT_INSOLE_DETECTOR: InsoleDetector = { on: 0.15, off: 0.08, minStance: 0.2 };

/**
 * One initial contact, foot flat, heel off and toe off per stance, from heel and toe insole signals.
 * Initial contact is the first sensor to load (heel or toe), so forefoot contacts are not missed.
 */
export function detectGaitEvents(
  heel: readonly number[],
  toe: readonly number[],
  detector: InsoleDetector = DEFAULT_INSOLE_DETECTOR,
  sampleRate = 100,
): GaitEvent[] {
  const events: GaitEvent[] = [];
  const n = Math.min(heel.length, toe.length);
  let heelLoaded = false;
  let toeLoaded = false;
  let inStance = false;
  let stanceStart = 0;
  let flatMarked = false;
  let heelOffMarked = false;
  let stride = 0;
  const push = (type: GaitEvent['type'], i: number) =>
    events.push({ type, sampleIndex: i, time: Math.round(i / sampleRate * 1000) / 1000, strideNumber: stride });

  for (let i = 0; i < n; i++) {
    heelLoaded = heelLoaded ? heel[i] > detector.off : heel[i] > detector.on;
    toeLoaded = toeLoaded ? toe[i] > detector.off : toe[i] > detector.on;
    const loaded = heelLoaded || toeLoaded;
    if (!inStance && loaded) {
      inStance = true;
      stanceStart = i;
      flatMarked = false;
      heelOffMarked = false;
      stride++;
      push('initial-contact', i);
    }
    if (!inStance) continue;
    if (!flatMarked && heelLoaded && toeLoaded) {
      flatMarked = true;
      push('foot-flat', i);
    }
    if (flatMarked && !heelOffMarked && !heelLoaded && toeLoaded) {
      heelOffMarked = true;
      push('heel-off', i);
    }
    if (!loaded && (i - stanceStart) / sampleRate >= detector.minStance) {
      inStance = false;
      push('toe-off', i);
    }
  }
  return events;
}
