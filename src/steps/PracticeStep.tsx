import type { ReactNode } from 'react';

export default function PracticeStep({ simulationComponent }: {
  simulationComponent: ReactNode;
  timeLimitSeconds?: number;
  minScore?: number;
}) {
  return (
    <div>
      <h2>Practice</h2>
      <p>Explore the simulation before continuing to reflection.</p>
      {simulationComponent}
    </div>
  );
}
