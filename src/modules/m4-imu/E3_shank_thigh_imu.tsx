// src/modules/m4-imu/E3_shank_thigh_imu.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLabSimulation } from '../../hooks/useLabSimulation';
import { motion } from 'framer-motion';
import ExperimentShell, { type StepConfig } from '../../components/ExperimentShell';
import ContextStep from '../../steps/ContextStep';
import MaterialsStep from '../../steps/MaterialsStep';
import ProtocolStep from '../../steps/ProtocolStep';
import PracticeStep from '../../steps/PracticeStep';
import ReflectionStep from '../../steps/ReflectionStep';
import SummaryStep from '../../steps/SummaryStep';
import QuizEngine, { type QuizQuestion } from '../../components/QuizEngine';
import SignalPlot, { type SignalChannel } from '../../components/SignalPlot';

/* ═══════════════════════════════════════════════════════
   Experiment 3 — IMU Placement Comparison
   Foot vs Shank vs Thigh AccZ signals shown blind.
   Student drags/assigns labels to match signal patterns.
   ═══════════════════════════════════════════════════════ */

/* ── Generate placement-specific signals ── */

function usePlacementSignals() {
  const simulate = useLabSimulation();
  return useMemo(() => {
    const subject = { height_cm: 170, weight_kg: 70, sex: 'male' as const, age: 25, distance_m: 10, seed: 800 };
    const foot = simulate(subject, { segment: 'foot' });
    const shank = simulate(subject, { segment: 'shank' });
    const thigh = simulate(subject, { segment: 'thigh' });
    return { footAccZ: foot.signals.accZ, shankAccZ: shank.signals.accZ, thighAccZ: thigh.signals.accZ,
      sampleRate: foot.sampleRate, nSamples: foot.nSamples };

  }, [simulate]);
}

/* ── Blind matching results ── */

type PlacementLabel = 'Foot' | 'Shank' | 'Thigh';

const SIGNAL_SLOTS = [
  { id: 'A', truePlacement: 'Foot' as PlacementLabel },    // Signal A = Foot (noisy, sharp)
  { id: 'B', truePlacement: 'Shank' as PlacementLabel },   // Signal B = Shank (medium)
  { id: 'C', truePlacement: 'Thigh' as PlacementLabel },   // Signal C = Thigh (smooth)
];

const PLACEMENT_COLORS: Record<PlacementLabel, string> = {
  Foot: '#4f8cff',
  Shank: '#00d4aa',
  Thigh: '#ffa940',
};

const PLACEMENT_DESCRIPTIONS: Record<PlacementLabel, string> = {
  Foot: 'Sharp impact transients, the largest of the three placements',
  Shank: 'Smoother envelope, shows tibial rotation, reduced noise floor',
  Thigh: 'Smoothest signal, attenuated amplitude, dominated by hip kinematics',
};

function ShankThighResults({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const { footAccZ, shankAccZ, thighAccZ, sampleRate, nSamples } = usePlacementSignals();
  const [currentSample, setCurrentSample] = useState(0);
  const [assignments, setAssignments] = useState<Record<string, PlacementLabel | null>>({ A: null, B: null, C: null });
  const [selectedLabel, setSelectedLabel] = useState<PlacementLabel | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setCurrentSample((s) => (s + 1) % nSamples), 10);
    return () => clearInterval(t);
  }, [nSamples]);

  const slotSignals: Record<string, number[]> = { A: footAccZ, B: shankAccZ, C: thighAccZ };

  const channels = (data: number[], color: string): SignalChannel[] => [
    { id: 'accZ', label: 'AccZ (m/s²)', data, color, visible: true },
  ];

  const usedLabels = Object.values(assignments).filter(Boolean) as PlacementLabel[];

  const handleSelectLabel = useCallback((label: PlacementLabel) => {
    if (submitted) return;
    setSelectedLabel((prev) => (prev === label ? null : label));
  }, [submitted]);

  const handleAssignSlot = useCallback((slotId: string) => {
    if (submitted || !selectedLabel) return;
    // Unassign label from any other slot first
    setAssignments((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (next[key] === selectedLabel) next[key] = null;
      }
      next[slotId] = selectedLabel;
      return next;
    });
    setSelectedLabel(null);
  }, [submitted, selectedLabel]);

  const handleSubmit = useCallback(() => {
    setSubmitted(true);
    const correct = SIGNAL_SLOTS.filter((s) => assignments[s.id] === s.truePlacement).length;
    onComplete?.(Math.round((correct / SIGNAL_SLOTS.length) * 100));
  }, [assignments, onComplete]);

  const allAssigned = SIGNAL_SLOTS.every((s) => assignments[s.id] !== null);

  const SLOT_COLORS = ['#4f8cff', '#00d4aa', '#ffa940'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ padding: '10px 16px', borderRadius: '8px', fontSize: '0.8125rem', background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.25)', color: 'var(--teal)' }}>
        🧩 <strong>Blind matching challenge:</strong> Click a placement label below, then click on the signal column to assign it. Match all 3 signals to their correct body placement.
      </div>

      {/* Label picker */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        {(['Foot', 'Shank', 'Thigh'] as PlacementLabel[]).map((label) => {
          const isUsed = usedLabels.includes(label);
          const isSelected = selectedLabel === label;
          const color = PLACEMENT_COLORS[label];
          return (
            <button
              key={label}
              onClick={() => handleSelectLabel(label)}
              disabled={submitted || isUsed}
              style={{
                padding: '8px 20px', borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 600,
                cursor: submitted || isUsed ? 'not-allowed' : 'pointer',
                background: isSelected ? color + '30' : isUsed ? 'var(--bg2)' : 'var(--card)',
                border: `2px solid ${isSelected ? color : isUsed ? 'var(--border)' : color + '40'}`,
                color: isUsed ? 'var(--text3)' : color,
                opacity: isUsed ? 0.5 : 1,
                transform: isSelected ? 'scale(1.04)' : 'scale(1)',
                transition: 'all 0.15s',
              }}
            >
              {isSelected ? '→ ' : ''}{label} IMU
            </button>
          );
        })}
        {selectedLabel && (
          <div style={{ padding: '8px 14px', fontSize: '0.75rem', color: 'var(--amber)', alignSelf: 'center' }}>
            ← Click a signal column to assign "{selectedLabel}"
          </div>
        )}
      </div>

      {/* Three signal columns */}
      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {SIGNAL_SLOTS.map((slot, idx) => {
          const assigned = assignments[slot.id];
          const color = SLOT_COLORS[idx];
          const isCorrect = submitted && assigned === slot.truePlacement;
          const isWrong = submitted && assigned !== slot.truePlacement;
          return (
            <div
              key={slot.id}
              onClick={() => handleAssignSlot(slot.id)}
              style={{
                padding: '12px', borderRadius: '10px', background: 'var(--card)',
                border: `2px solid ${isCorrect ? '#00d4aa60' : isWrong ? '#ff525260' : selectedLabel ? color + '60' : 'var(--border)'}`,
                cursor: selectedLabel && !submitted ? 'pointer' : 'default',
                transition: 'border-color 0.2s',
              }}
            >
              <div className="lab-phone-row" style={{ fontSize: '0.625rem', color: 'var(--text3)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Signal {slot.id}</span>
                {assigned && (
                  <span style={{ color: PLACEMENT_COLORS[assigned], fontSize: '0.5625rem', fontWeight: 700 }}>
                    {assigned}
                  </span>
                )}
              </div>

              {assigned ? (
                <div style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '0.5625rem', fontWeight: 700, background: PLACEMENT_COLORS[assigned] + '20', border: `1px solid ${PLACEMENT_COLORS[assigned]}50`, color: PLACEMENT_COLORS[assigned], marginBottom: '8px', textAlign: 'center' }}>
                  {assigned} IMU {submitted && (isCorrect ? '✓' : `✗ (${slot.truePlacement})`)}
                </div>
              ) : (
                <div style={{ padding: '4px', borderRadius: '6px', fontSize: '0.5625rem', color: 'var(--text3)', textAlign: 'center', border: '1px dashed var(--border)', marginBottom: '8px' }}>
                  — unassigned —
                </div>
              )}

              <SignalPlot
                channels={channels(slotSignals[slot.id], color)}
                sampleRate={sampleRate}
                windowSeconds={3}
                currentSample={currentSample}
                height={100}
              />
            </div>
          );
        })}
      </div>

      {/* Hints row */}
      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', fontSize: '0.625rem', color: 'var(--text3)' }}>
        <div>🔍 Look for: sharp impact spikes and high-frequency noise</div>
        <div>🔍 Look for: moderate noise, smoother envelope</div>
        <div>🔍 Look for: smoothest waveform, reduced amplitude</div>
      </div>

      {allAssigned && !submitted && (
        <button className="btn-primary" onClick={handleSubmit} style={{ padding: '10px 24px', alignSelf: 'center' }}>
          Submit Matching ✓
        </button>
      )}

      {submitted && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          style={{ padding: '16px', borderRadius: '12px', background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div style={{ textAlign: 'center', marginBottom: '12px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--mono)', color: SIGNAL_SLOTS.filter((s) => assignments[s.id] === s.truePlacement).length === 3 ? 'var(--teal)' : 'var(--amber)' }}>
              {SIGNAL_SLOTS.filter((s) => assignments[s.id] === s.truePlacement).length}/3
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>Correct placements matched</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {SIGNAL_SLOTS.map((slot) => (
              <div className="lab-phone-row" key={slot.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderRadius: '8px', background: 'var(--bg2)', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text2)' }}>Signal {slot.id}</span>
                <span style={{ color: PLACEMENT_COLORS[slot.truePlacement], fontWeight: 600 }}>Correct: {slot.truePlacement}</span>
                <span style={{ color: assignments[slot.id] === slot.truePlacement ? 'var(--teal)' : 'var(--red)' }}>
                  {assignments[slot.id] === slot.truePlacement ? '✓' : `✗ (you chose: ${assignments[slot.id]})`}
                </span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '12px', padding: '12px', borderRadius: '8px', background: '#ffa94010', border: '1px solid #ffa94030', fontSize: '0.75rem', color: 'var(--text2)', lineHeight: 1.6 }}>
            {(['Foot', 'Shank', 'Thigh'] as PlacementLabel[]).map((p) => (
              <div key={p} style={{ marginBottom: '4px' }}>
                <span style={{ color: PLACEMENT_COLORS[p], fontWeight: 600 }}>{p}: </span>{PLACEMENT_DESCRIPTIONS[p]}
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}

/* ── Practice ── */

function ShankThighPractice(): React.JSX.Element {
  const { footAccZ, shankAccZ, thighAccZ, sampleRate, nSamples } = usePlacementSignals();
  const [currentSample, setCurrentSample] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setCurrentSample((s) => (s + 1) % nSamples), 10);
    return () => clearInterval(t);
  }, [nSamples]);

  const allChannels: SignalChannel[] = [
    { id: 'foot', label: 'Foot AccZ', data: footAccZ, color: '#4f8cff', visible: true },
    { id: 'shank', label: 'Shank AccZ', data: shankAccZ, color: '#00d4aa', visible: true },
    { id: 'thigh', label: 'Thigh AccZ', data: thighAccZ, color: '#ffa940', visible: true },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '0.75rem', background: 'rgba(255,169,64,0.15)', border: '1px solid rgba(255,169,64,0.3)', color: 'var(--amber)' }}>
        ⚡ All 3 placements overlaid — observe noise levels and signal smoothness
      </div>
      <SignalPlot channels={allChannels} sampleRate={sampleRate} windowSeconds={3} currentSample={currentSample} height={200} />
    </div>
  );
}

/* ── Predictions ── */

function ShankThighPredictions({ onComplete }: { onComplete?: (score: number) => void }): React.JSX.Element {
  const questions: QuizQuestion[] = [
    {
      type: 'mc', id: 'stimu-pred-1',
      question: 'Which placement usually records the largest initial-contact transient?',
      options: ['Foot', 'Shank', 'Thigh', 'All equal'],
      correctIndex: 0,
      explanation: 'The impact is largest at the foot and is attenuated as it travels up through the ankle, knee, soft tissue and muscle, so a thigh sensor sees only a small, smoothed transient.',
      hint: 'Think about which body segment has the most direct contact with impact forces.',
    },
    {
      type: 'mc', id: 'stimu-pred-2',
      question: 'Which joint connects the thigh segment to the pelvis?',
      options: ['Knee', 'Hip', 'Ankle', 'Spine'],
      correctIndex: 1,
      explanation: 'The hip connects the thigh to the pelvis. Relative hip angle needs the orientations of both segments.',
      hint: 'The thigh connects to which joint at its proximal end?',
    },
    {
      type: 'mc', id: 'stimu-pred-3',
      question: 'Which sensor is mounted directly on the segment that contacts the ground?',
      options: ['Foot', 'Shank', 'Thigh', 'All same'],
      correctIndex: 0,
      explanation: 'The foot sensor is mounted directly on the segment making contact. Event-detection performance depends on the setup and reference.',
      hint: 'Which placement is closest to the ground contact events?',
    },
  ];
  return (
    <div style={{ maxWidth: '640px' }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px' }}>🔮 Make Your Predictions</h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '20px' }}>Predict how IMU placement location affects signal characteristics.</p>
      <QuizEngine questions={questions} onComplete={(_, totalScore) => onComplete?.(totalScore)} mode="prediction" />
    </div>
  );
}

/* ── Main Experiment ── */

function E3ShankThighIMU(): React.JSX.Element {
  const steps: StepConfig[] = [
    {
      id: 'context', name: 'Context', xpReward: 10,
      component: (
        <ContextStep
          title="IMU Placement Comparison — Foot vs Shank vs Thigh"
          body={`The placement of an IMU on the body dramatically changes the character of the recorded signal. Each segment acts as a mechanical filter, transforming the raw impact energy from the ground into different signal profiles.

The foot IMU sits closest to the ground contact events. It captures sharp, high-frequency transients — the sudden spike of heel impact, the rapid rotation of swing, the quiet flatness of stance. The model applies the largest impact transient at the foot.

The shank and thigh rotate differently through the gait cycle. A shank sensor sees a smaller, smoother impact than the foot, because the ankle and soft tissue absorb part of it, but it tracks tibial rotation well; the shank gyroscope is widely used for event detection. Placement changes which motion and impact features are available.

The thigh sensor sees the smallest impact transient, since the knee, muscle and soft tissue attenuate it further. A thigh sensor estimates thigh motion; relative hip motion also requires the pelvis orientation.`}

        />
      ),
    },
    { id: 'predictions', name: 'Predictions', xpReward: 20, render: (reportScore) => <ShankThighPredictions onComplete={reportScore} /> },
    {
      id: 'materials', name: 'Materials', xpReward: 30,
      render: (reportScore) => (
        <MaterialsStep onComplete={reportScore} requiredPlacements={[
          { sensorId: 'imu-foot', zone: 'LEFT_FOOT' },
          { sensorId: 'imu-shank', zone: 'LEFT_SHANK' },
          { sensorId: 'imu-thigh', zone: 'LEFT_THIGH' },
        ]} />
      ),
    },
    {
      id: 'protocol', name: 'Protocol', xpReward: 20,
      component: (
        <ProtocolStep steps={[
          { id: 'p1', title: 'Three Anonymous Signals', description: 'You will see three AccZ signals labeled Signal A, B, and C. The placement identities are hidden — your job is to match them to Foot, Shank, or Thigh based on signal characteristics.', icon: '🔍' },
          { id: 'p2', title: 'Identify the Noisiest', description: 'Look for the largest impact transient: the foot sensor is closest to the ground contact.', icon: '🦶' },
          { id: 'p3', title: 'Identify the Smoothest', description: 'The thigh sensor has the smallest, most attenuated initial-contact transient.', icon: '🦵' },
          { id: 'p4', title: 'Assign Labels by Clicking', description: 'Click a placement label button (Foot/Shank/Thigh) to select it, then click the signal column to assign it. Once all 3 are assigned, submit your matching.', icon: '🎯' },
        ]} />
      ),
    },
    {
      id: 'results', name: 'Results', xpReward: 100, minScore: 60,
      render: (reportScore) => <ShankThighResults onComplete={reportScore} />,
    },
    {
      id: 'practice', name: 'Practice', xpReward: 50,
      component: (
        <PracticeStep
          simulationComponent={<ShankThighPractice />}
        />
      ),
    },
    {
      id: 'reflection', name: 'Reflection', xpReward: 20,
      component: (
        <ReflectionStep questions={[
          { id: 'r1', predictionKey: 'stimu-pred-1', question: 'Largest impact transient?', actualValue: 'Foot', unit: '', explanation: 'Impact transients are largest at the foot and attenuated by joints and soft tissue on the way up the leg.' },
          { id: 'r2', predictionKey: 'stimu-pred-2', question: 'Which joint connects the thigh to the pelvis?', actualValue: 'Hip', unit: '', explanation: 'Estimating hip joint angle requires the thigh orientation relative to the pelvis.' },
          { id: 'r3', predictionKey: 'stimu-pred-3', question: 'Segment directly making contact?', actualValue: 'Foot', unit: '', explanation: 'The foot sensor rides on the segment that touches the ground, so contact and push-off events show most directly in its signal.' },
        ]} />
      ),
    },
    {
      id: 'summary', name: 'Summary', xpReward: 50,
      component: (
        <SummaryStep
          experimentTitle="IMU Placement Comparison — Foot vs Shank vs Thigh"
          keyFormula="Impact transient size · foot > shank > thigh"
          keyConcept="Sensor placement changes the motion and impact features measured. A joint angle describes relative orientation between two segments."
          moduleId="m4"
          expId="shank-thigh-imu"
          nextExpPath="/experiment/m4/sensor-fusion"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m4" expId="shank-thigh-imu" steps={steps} />;
}

export default E3ShankThighIMU;
