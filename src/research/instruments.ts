// src/research/instruments.ts
//
// Concept test used before and after the lab (same items, shuffled order and options), and the
// System Usability Scale (Brooke 1996; "system" replaced by "lab", a common adaptation).
// The concept items are expert-written and have not yet been validated (see docs/research).

export interface ConceptItem {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const CONCEPT_TEST: ConceptItem[] = [
  { id: 'ct-hip-ic', topic: 'Kinematics', question: 'At initial contact in typical walking, the hip is:',
    options: ['About 30° flexed', 'Neutral (0°)', 'About 10° extended', 'Fully extended'], correctIndex: 0,
    explanation: 'The limb has reached forward in terminal swing, so the hip is about 30° flexed when the foot lands.' },
  { id: 'ct-knee-swing', topic: 'Kinematics', question: 'Too little knee flexion during swing is called:',
    options: ['Stiff-knee gait', 'Foot drop', 'Trendelenburg gait', 'Antalgic gait'], correctIndex: 0,
    explanation: 'Reduced swing knee flexion is stiff-knee gait; foot drop is weakness of the ankle dorsiflexors.' },
  { id: 'ct-grf-peak', topic: 'Kinetics', question: 'The first peak of the vertical ground reaction force in walking is mainly caused by:',
    options: ['Stopping the downward motion of the centre of mass during weight acceptance', 'The impact of the heel striking the ground',
      'Push-off by the calf muscles', 'The swing leg accelerating forward'], correctIndex: 0,
    explanation: 'The first peak is weight acceptance; the heel impact is a separate, brief transient at the very start of stance.' },
  { id: 'ct-grf-mean', topic: 'Kinetics', question: 'Over a whole stride of steady level walking, the summed vertical force under both feet averages:',
    options: ['Body weight', 'Half body weight', 'About 1.2 times body weight', 'It depends on walking speed'], correctIndex: 0,
    explanation: 'With no net vertical acceleration over a stride, F_left + F_right − m·g averages to zero.' },
  { id: 'ct-stance', topic: 'Timing', question: 'At comfortable walking speed, stance takes up about what share of the stride?',
    options: ['40%', '50%', '60–62%', '75%'], correctIndex: 2,
    explanation: 'Stance is about 60–62% of the stride, swing about 38–40%.' },
  { id: 'ct-double-support', topic: 'Timing', question: 'Double support:',
    options: ['Occurs twice per stride in walking and is absent in running', 'Occurs once per stride', 'Increases as walking speed rises',
      'Is the same as single-limb support'], correctIndex: 0,
    explanation: 'Both feet are on the ground after each initial contact; running replaces double support with flight.' },
  { id: 'ct-froude', topic: 'Gravity', question: 'Adults usually change from walking to running near which Froude number (v² / g·L)?',
    options: ['0.1', '0.5', '1.0', '2.0'], correctIndex: 1,
    explanation: 'Near Fr ≈ 0.5, about 2 m/s on Earth; the speed is lower in lower gravity.' },
  { id: 'ct-accelerometer', topic: 'Sensors', question: 'A level accelerometer resting on a table reads about:',
    options: ['+9.81 m/s² upward on its vertical axis', '0 m/s²', '−9.81 m/s² downward', 'It depends on the gyroscope'], correctIndex: 0,
    explanation: 'Accelerometers measure specific force, a − g: at rest they read the 1 g support force; in free fall they read zero.' },
  { id: 'ct-gyro', topic: 'Sensors', question: 'A gyroscope measures:',
    options: ['Angular velocity', 'Angle', 'Linear acceleration', 'Force'], correctIndex: 0,
    explanation: 'Gyroscopes measure rotation rate; angle needs integration, which accumulates drift.' },
  { id: 'ct-sampling', topic: 'Sensors', question: 'A sensor samples at 50 Hz. What is the largest possible error in the timing of a detected event caused by sampling alone?',
    options: ['2 ms', '10 ms', '20 ms', '50 ms'], correctIndex: 2,
    explanation: 'An event can fall just after a sample, so it is marked up to one sample interval (1/50 s = 20 ms) late.' },
  { id: 'ct-sync', topic: 'Sensors', question: 'Left and right foot sensors have unsynchronised clocks. A healthy person’s step times look asymmetric. The most likely cause is:',
    options: ['A clock offset between the sensors', 'Hemiparesis', 'Walking too fast', 'Low sampling rate'], correctIndex: 0,
    explanation: 'A clock offset lengthens one step time and shortens the other by the same amount.' },
  { id: 'ct-threshold', topic: 'Detection', question: 'Lowering an event-detection threshold too far mainly causes:',
    options: ['More extra (false-positive) detections', 'More missed events', 'Better timing', 'No change'], correctIndex: 0,
    explanation: 'Noise and other peaks start crossing the threshold, lowering precision.' },
  { id: 'ct-bland-altman', topic: 'Validation', question: 'In a Bland–Altman analysis, the bias is:',
    options: ['The mean difference between the two methods', 'The correlation between the methods', 'The largest difference',
      'The standard deviation of one method'], correctIndex: 0,
    explanation: 'Bias is the mean difference; the limits of agreement are bias ± 1.96 SD of the differences.' },
  { id: 'ct-antalgic', topic: 'Pathology', question: 'In an antalgic gait caused by a painful right knee, you expect:',
    options: ['A shorter stance on the right', 'A longer stance on the right', 'Equal stance on both sides', 'A flight phase'], correctIndex: 0,
    explanation: 'People shorten the time spent loading the painful limb.' },
  { id: 'ct-pd-variability', topic: 'Pathology', question: 'Compared with older adults without the condition, people with Parkinson’s disease often show:',
    options: ['Higher stride-to-stride variability', 'Lower stride-to-stride variability', 'Longer steps', 'No change in timing'], correctIndex: 0,
    explanation: 'Stride- and swing-time variability are often raised, although individuals overlap.' },
];

/** System Usability Scale items (Brooke 1996), with "system" replaced by "lab". */
export const SUS_ITEMS: string[] = [
  'I think that I would like to use this lab frequently.',
  'I found the lab unnecessarily complex.',
  'I thought the lab was easy to use.',
  'I think that I would need the support of a technical person to be able to use this lab.',
  'I found the various functions in this lab were well integrated.',
  'I thought there was too much inconsistency in this lab.',
  'I would imagine that most people would learn to use this lab very quickly.',
  'I found the lab very cumbersome to use.',
  'I felt very confident using the lab.',
  'I needed to learn a lot of things before I could get going with this lab.',
];

/** SUS score 0–100 from ten responses on a 1–5 scale (odd items positive, even items negative). */
export function susScore(responses: readonly number[]): number {
  if (responses.length !== 10 || responses.some((r) => !Number.isInteger(r) || r < 1 || r > 5)) {
    throw new RangeError('SUS needs ten responses from 1 to 5.');
  }
  return 2.5 * responses.reduce((sum, response, i) => sum + (i % 2 === 0 ? response - 1 : 5 - response), 0);
}
