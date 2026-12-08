export type DemoInput = 'keyboard' | 'mouse' | 'touch';
export type DemoArm = 'summary' | 'replay';

export function demoStudyRows(input: DemoInput, arm: DemoArm) {
  return Array.from({ length: 6 }, (_, i) => {
    const interrupted = i === 3;
    const timedOut = i === 5;
    return {
      dataset: 'SYNTHETIC_DEMO',
      schema_version: 1,
      participant_code: 'DEMO-001',
      condition: arm,
      trial_id: `cue-${i + 1}`,
      attempt: 1,
      input_method: input,
      response_ms: interrupted || timedOut ? null : 345 - i * 16 + (input === 'touch' ? 30 : 0),
      correct: interrupted || timedOut ? null : i !== 1,
      status: interrupted ? 'interrupted' : timedOut ? 'timeout' : 'answered',
    };
  });
}

export function exportDemoStudy(input: DemoInput, arm: DemoArm): Blob {
  const rows = demoStudyRows(input, arm);
  return new Blob([
    Object.keys(rows[0]).join(',') + '\r\n',
    ...rows.map((row) => Object.values(row).join(',') + '\r\n'),
  ], { type: 'text/csv;charset=utf-8' });
}
