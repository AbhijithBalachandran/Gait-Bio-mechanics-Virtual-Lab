// src/engine/analysis.ts
//
// Measurement-analysis helpers used by the agreement, synchronisation and import activities:
// Bland–Altman agreement, intraclass correlation, SEM and MDC, cross-correlation, clock errors
// and CSV parsing.

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const sampleSd = (values: readonly number[]) => {
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - m) ** 2, 0) / (values.length - 1));
};

/* ═══════════════════════════════════════════════════════
   Agreement and reliability
   ═══════════════════════════════════════════════════════ */

/** Bland–Altman agreement between two methods measuring the same quantity (b − a). */
export function blandAltman(a: readonly number[], b: readonly number[]) {
  if (a.length !== b.length || a.length < 2) throw new RangeError('Bland–Altman needs at least two paired measurements.');
  const differences = a.map((value, i) => b[i] - value);
  const averages = a.map((value, i) => (b[i] + value) / 2);
  const bias = mean(differences);
  const sd = sampleSd(differences);
  return { differences, averages, bias, sd, lower: bias - 1.96 * sd, upper: bias + 1.96 * sd };
}

/**
 * Intraclass correlation for n subjects (rows) measured k times (columns), after Shrout and Fleiss (1979).
 * ICC(2,1): two-way random effects, absolute agreement, single measurement.
 * ICC(3,1): two-way mixed effects, consistency, single measurement.
 */
export function intraclassCorrelation(data: readonly (readonly number[])[]) {
  const n = data.length;
  const k = data[0]?.length ?? 0;
  if (n < 2 || k < 2 || data.some((row) => row.length !== k)) {
    throw new RangeError('ICC needs at least two subjects, each measured the same number of times (at least two).');
  }
  const grand = mean(data.flat());
  const rowMeans = data.map((row) => mean(row));
  const colMeans = Array.from({ length: k }, (_, j) => mean(data.map((row) => row[j])));
  const ssRows = k * rowMeans.reduce((sum, value) => sum + (value - grand) ** 2, 0);
  const ssCols = n * colMeans.reduce((sum, value) => sum + (value - grand) ** 2, 0);
  const ssTotal = data.flat().reduce((sum, value) => sum + (value - grand) ** 2, 0);
  const ssError = ssTotal - ssRows - ssCols;
  const msRows = ssRows / (n - 1);
  const msCols = ssCols / (k - 1);
  const msError = ssError / ((n - 1) * (k - 1));
  const icc21 = (msRows - msError) / (msRows + (k - 1) * msError + k * (msCols - msError) / n);
  const icc31 = (msRows - msError) / (msRows + (k - 1) * msError);
  return { icc21, icc31, msRows, msCols, msError };
}

/** Standard error of measurement from the between-subject SD and a reliability coefficient. */
export function standardErrorOfMeasurement(sd: number, reliability: number): number {
  return sd * Math.sqrt(Math.max(0, 1 - reliability));
}

/** Minimal detectable change at 95% confidence: 1.96 × √2 × SEM. */
export function minimalDetectableChange(sem: number): number {
  return 1.96 * Math.SQRT2 * sem;
}

/** Between-subject SD of subject means, used with ICC to obtain SEM. */
export function betweenSubjectSd(data: readonly (readonly number[])[]): number {
  return sampleSd(data.flat());
}

/* ═══════════════════════════════════════════════════════
   Synchronisation
   ═══════════════════════════════════════════════════════ */

/**
 * Resample a signal as recorded by a sensor whose clock starts `offsetSeconds` late and runs
 * `driftPpm` parts per million fast. Sample i of the returned signal holds the true signal at the
 * time the drifting clock labels i / sampleRate. Linear interpolation; edges are held.
 */
export function applyClockError(signal: readonly number[], sampleRate: number, offsetSeconds: number, driftPpm = 0): number[] {
  return signal.map((_, i) => {
    const trueTime = (i / sampleRate) * (1 + driftPpm * 1e-6) + offsetSeconds;
    const position = Math.max(0, Math.min(signal.length - 1, trueTime * sampleRate));
    const low = Math.floor(position);
    const high = Math.min(signal.length - 1, low + 1);
    return signal[low] + (signal[high] - signal[low]) * (position - low);
  });
}

/** Lag (samples) that best aligns b to a: b shifted by the lag matches a. Positive lag means b is late. */
export function crossCorrelationLag(a: readonly number[], b: readonly number[], maxLag: number): number {
  const ma = mean(a);
  const mb = mean(b);
  let bestLag = 0;
  let best = -Infinity;
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + lag;
      if (j >= 0 && j < b.length) sum += (a[i] - ma) * (b[j] - mb);
    }
    if (sum > best) {
      best = sum;
      bestLag = lag;
    }
  }
  return bestLag;
}

/* ═══════════════════════════════════════════════════════
   CSV import
   ═══════════════════════════════════════════════════════ */

export interface ParsedCsv {
  headers: string[];
  /** One numeric array per column; non-numeric cells become NaN. */
  columns: number[][];
  rowCount: number;
  delimiter: string;
}

/** Parse a delimited numeric table with a header row. Supports comma, semicolon and tab delimiters and quoted headers. */
export function parseCsv(text: string, maxRows = 200_000): ParsedCsv {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length < 2) throw new RangeError('The file needs a header row and at least one data row.');
  const first = lines[0];
  const delimiter = [',', ';', '\t'].reduce((best, candidate) =>
    first.split(candidate).length > first.split(best).length ? candidate : best, ',');
  const split = (line: string) => line.split(delimiter).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1'));
  const headers = split(first);
  if (headers.length < 2) throw new RangeError('The file needs at least two columns, for example time and one signal.');
  if (lines.length - 1 > maxRows) throw new RangeError(`The file has more than ${maxRows.toLocaleString('en')} rows.`);
  const columns = headers.map(() => [] as number[]);
  for (const line of lines.slice(1)) {
    const cells = split(line);
    headers.forEach((_, j) => {
      const cell = cells[j] ?? '';
      columns[j].push(cell === '' ? Number.NaN : Number(delimiter === ';' ? cell.replace(',', '.') : cell));
    });
  }
  return { headers, columns, rowCount: lines.length - 1, delimiter };
}

/** Estimate the sample rate (Hz) from a time column in seconds, using the median sample interval. */
export function sampleRateFromTime(time: readonly number[]): number | null {
  const steps = time.slice(1).map((value, i) => value - time[i]);
  if (!steps.every((step) => Number.isFinite(step) && step > 0) || steps.length < 2) return null;
  const sorted = [...steps].sort((x, y) => x - y);
  return 1 / sorted[Math.floor(sorted.length / 2)];
}

/* ═══════════════════════════════════════════════════════
   Symmetry measures for a left and right value (for example stance or swing time)
   ═══════════════════════════════════════════════════════ */

export function symmetryMeasures(left: number, right: number) {
  return {
    /** |L − R| / mean × 100 (Robinson et al., 1987); 0 = symmetric. */
    index: Math.abs(left - right) / (0.5 * (left + right)) * 100,
    /** Larger ÷ smaller; 1 = symmetric. Independent of which side is larger. */
    ratio: Math.max(left, right) / Math.min(left, right),
    /** 100 × |ln(L / R)|: symmetric for swapped sides and additive across ratios; 0 = symmetric. */
    logAsymmetry: 100 * Math.abs(Math.log(left / right)),
  };
}
