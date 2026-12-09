// src/data/badges.ts

export interface BadgeConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
  criteria: string;
}

export const BADGES: BadgeConfig[] = [
  {
    id: 'gait-watcher',
    name: 'Gait Watcher',
    description: 'Completed the gait cycle experiment and identified all phases.',
    icon: '👁️',
    criteria: 'Complete experiment: The Gait Cycle',
  },
  {
    id: 'phase-detective',
    name: 'Phase Detective',
    description: 'Predicted how stance and swing timing change across walking speeds.',
    icon: '🔍',
    criteria: 'Complete experiment: Stance vs Swing',
  },
  {
    id: 'stride-calculator',
    name: 'Stride Calculator',
    description: 'Completed the spatiotemporal measurement and calculation exercise.',
    icon: '📐',
    criteria: 'Complete experiment: Spatiotemporal Parameters',
  },
  {
    id: 'joint-explorer',
    name: 'Joint Explorer',
    description: 'Located both knee flexion peaks in a recorded stride.',
    icon: '🦵',
    criteria: 'Complete experiment: Knee Joint — The Double Peak',
  },
  {
    id: 'force-analyst',
    name: 'Force Analyst',
    description: 'Completed the ground reaction force landmark exercise.',
    icon: '📈',
    criteria: 'Complete experiment: The Ground Reaction Force Curve',
  },
  {
    id: 'sensor-novice',
    name: 'Sensor Novice',
    description: 'Understood the fundamental principles of IMU sensors.',
    icon: '📡',
    criteria: 'Complete experiment: IMU Principles',
  },
  {
    id: 'fusion-engineer',
    name: 'Fusion Engineer',
    description: 'Successfully fused accelerometer and gyroscope data.',
    icon: '⚙️',
    criteria: 'Complete experiment: Sensor Fusion',
  },
  {
    id: 'signal-cleaner',
    name: 'Signal Cleaner',
    description: 'Applied digital filters to clean raw IMU signals.',
    icon: '🧹',
    criteria: 'Complete experiment: Signal Processing',
  },
  {
    id: 'pressure-detective',
    name: 'Pressure Detective',
    description: 'Ordered the heel-to-toe loading sequence in a simulated stance.',
    icon: '🦶',
    criteria: 'Complete experiment: Heel–Toe Pressure',
  },
  {
    id: 'event-hunter',
    name: 'Event Hunter',
    description: 'Detected gait events using FSR-based threshold logic.',
    icon: '🎯',
    criteria: 'Complete experiment: FSR Event Detection',
  },
  {
    id: 'clinical-detective',
    name: 'Clinical Detective',
    description: 'Classified hidden gait recordings from calculated symmetry, variability and force measures.',
    icon: '🩺',
    criteria: 'Complete experiment: Mystery Gait Patterns',
  },
  {
    id: 'parkinsons-analyst',
    name: 'Parkinson\'s Analyst',
    description: 'Compared measurable features in a simulated Parkinsonian gait example.',
    icon: '🧠',
    criteria: 'Complete experiment: Parkinsonian Gait',
  },
  {
    id: 'rehab-designer',
    name: 'Rehab Designer',
    description: 'Met the constraints of an illustrative body-weight support exercise.',
    icon: '🩺',
    criteria: 'Complete experiment: Anti-Gravity Treadmill',
  },
  {
    id: 'antigravity-pioneer',
    name: 'Anti-Gravity Pioneer',
    description: 'Explored gait biomechanics under altered gravitational conditions.',
    icon: '🚀',
    criteria: 'Complete experiment: Gravity Physics',
  },
  {
    id: 'gait-system-architect',
    name: 'Gait System Architect',
    description: 'Compared event detectors and specified how to validate a wearable analysis.',
    icon: '🏗️',
    criteria: 'Complete experiment: Final Boss: Full System',
  },
  {
    id: 'dual-sensor-master',
    name: 'Dual Sensor Master',
    description: 'Matched insole and inertial signals to the gait features each one captures.',
    icon: '🔗',
    criteria: 'Complete experiment: Combined Sensor Systems',
  },
  {
    id: 'algorithm-judge',
    name: 'Algorithm Judge',
    description: 'Chose the best-suited event detector for walking speed and gait pattern.',
    icon: '⚖️',
    criteria: 'Complete experiment: Algorithm Showdown',
  },
];

export function getBadgeById(id: string): BadgeConfig | undefined {
  return BADGES.find((b) => b.id === id);
}
