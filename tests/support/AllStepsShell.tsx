// Test double for ExperimentShell: renders every step at once so a render test reaches all step content.
import type { ReactNode } from 'react';

export type StepConfig = {
  id: string;
  name: string;
  xpReward: number;
  minScore?: number;
  component?: ReactNode;
  render?: (reportScore: (score: number) => void) => ReactNode;
};

export default function AllStepsShell({ steps }: { steps: StepConfig[] }) {
  return <div>{steps.map((step) => <section key={step.id} data-step={step.id}>{step.component ?? step.render?.(() => undefined)}</section>)}</div>;
}
