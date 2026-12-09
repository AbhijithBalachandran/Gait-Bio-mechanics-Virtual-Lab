// src/engine/realGait.ts
//
// Measured insole recordings (PhysioNet "Gait in Parkinson's Disease", see public/data/gaitpdb/ATTRIBUTION.md)
// and the analysis used by the measured-data activities. Contact events come from the measured
// force itself, so they serve as the reference for these recordings.

import { hysteresisCrossings } from './eventDetection';

export interface RecordingSummary {
  id: string;
  group: 'control' | 'parkinsons';
  sex: 'male' | 'female' | 'other';
  age: number;
  height_m: number;
  mass_kg: number;
  speed_m_s: number;
  hoehnYahr: number | null;
}

export interface MeasuredRecording extends RecordingSummary {
  sampleRate: number;
  startTime_s: number;
  source: string;
  units: 'N';
  channels: {
    leftTotal: number[];
    rightTotal: number[];
    leftHeel: number[];
    leftToe: number[];
    rightHeel: number[];
    rightToe: number[];
  };
}

export interface DatasetIndex {
  dataset: string;
  doi: string;
  license: string;
  excerpt: string;
  recordings: RecordingSummary[];
}

const dataUrl = (path: string) => `${import.meta.env?.BASE_URL ?? '/'}data/gaitpdb/${path}`;

export async function loadDatasetIndex(): Promise<DatasetIndex> {
  const response = await fetch(dataUrl('index.json'));
  if (!response.ok) throw new Error('The measured recordings could not be loaded.');
  return response.json();
}

export async function loadRecording(id: string): Promise<MeasuredRecording> {
  if (!/^[A-Za-z]{4}\d{2}$/.test(id)) throw new Error('Unknown recording.');
  const response = await fetch(dataUrl(`${id}.json`));
  if (!response.ok) throw new Error('The recording could not be loaded.');
  return response.json();
}

const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : NaN;
const sd = (values: number[]) => {
  const m = mean(values);
  return values.length > 1 ? Math.sqrt(values.reduce((sum, value) => sum + (value - m) ** 2, 0) / (values.length - 1)) : NaN;
};

/** Contact intervals of one foot from its total force, with hysteresis at 10% and 5% of the 95th-percentile load. */
export function footContacts(total: readonly number[], sampleRate: number) {
  const sorted = [...total].sort((a, b) => a - b);
  const load = sorted[Math.floor(0.95 * (sorted.length - 1))];
  const minSamples = Math.round(0.1 * sampleRate);
  const { rising, falling } = hysteresisCrossings(total, 0.1 * load, 0.05 * load, minSamples);
  // Keep complete stances only: a contact followed by its toe-off.
  const contacts: { ic: number; to: number }[] = [];
  for (const ic of rising) {
    const to = falling.find((sample) => sample > ic);
    if (ic > 0 && to !== undefined) contacts.push({ ic, to });
  }
  return contacts;
}

export interface GaitMeasures {
  strides: number;
  /** Strides excluded as turns or stops (more than 25% away from the median stride time). */
  excluded: number;
  strideTime: number;
  strideCv: number;
  swingTimeCv: number;
  stanceLeft: number;
  stanceRight: number;
  stanceSi: number;
  cadence: number;
  /** Mean delay from heel unloading (heel sensor below threshold) to toe-off, left foot (s). */
  heelOffToToeOff: number;
}

/** Spatiotemporal measures from a measured insole recording. Times in seconds. */
export function measureRecording(recording: Pick<MeasuredRecording, 'sampleRate' | 'channels'>): GaitMeasures {
  const { sampleRate, channels } = recording;
  const left = footContacts(channels.leftTotal, sampleRate);
  const right = footContacts(channels.rightTotal, sampleRate);
  // Straight-line walking only: turns and stops at the ends of the walkway give much longer strides.
  const allStrides = left.slice(1).map((contact, i) => ({
    stride: (contact.ic - left[i].ic) / sampleRate,
    swing: (contact.ic - left[i].to) / sampleRate,
  }));
  const median = [...allStrides.map(({ stride }) => stride)].sort((a, b) => a - b)[Math.floor(allStrides.length / 2)];
  const kept = allStrides.filter(({ stride }) => Math.abs(stride - median) <= 0.25 * median);
  const strideTimes = kept.map(({ stride }) => stride);
  const swingTimes = kept.map(({ swing }) => swing);
  const stance = (contacts: typeof left) => mean(contacts.map(({ ic, to }) => (to - ic) / sampleRate));
  const stanceLeft = stance(left);
  const stanceRight = stance(right);
  const heelPeak = [...channels.leftHeel].sort((a, b) => a - b)[Math.floor(0.95 * (channels.leftHeel.length - 1))];
  const heelOffDelays = left.map(({ ic, to }) => {
    let heelOff = ic;
    for (let i = ic; i < to; i++) if (channels.leftHeel[i] > 0.1 * heelPeak) heelOff = i;
    return (to - heelOff) / sampleRate;
  });
  const strideTime = mean(strideTimes);
  return {
    strides: strideTimes.length,
    excluded: allStrides.length - kept.length,
    strideTime,
    strideCv: 100 * sd(strideTimes) / strideTime,
    swingTimeCv: 100 * sd(swingTimes) / mean(swingTimes),
    stanceLeft,
    stanceRight,
    stanceSi: 100 * Math.abs(stanceLeft - stanceRight) / (0.5 * (stanceLeft + stanceRight)),
    cadence: 120 / strideTime,
    heelOffToToeOff: mean(heelOffDelays),
  };
}
