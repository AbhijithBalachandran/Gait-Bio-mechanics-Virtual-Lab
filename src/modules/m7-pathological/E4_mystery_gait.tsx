// src/modules/m7-pathological/E4_mystery_gait.tsx
import React, { useState } from 'react';
import ExperimentShell, { StepConfig } from '../../components/ExperimentShell';
import SummaryCard from '../../components/SummaryCard';

/* ═══════════════════════════════════════════════════════
   Theory Check
   ═══════════════════════════════════════════════════════ */
function TheoryStep(): React.JSX.Element {
  return (
    <div className="prose">
      <h2>Interpret the mystery gait cases</h2>
      <p>
        Here you match fictional example patterns using their measurements and the supplied case context.
      </p>
      <h3>Four illustrative pattern labels</h3>
      <ul>
        <li><strong>Normal:</strong> Small asymmetry and regular timing in this example.</li>
        <li><strong>Parkinsonian:</strong> Shorter modeled steps, reduced rotation and more variable timing in this case.</li>
        <li><strong>Hemiplegic (Stroke):</strong> Asymmetry with a history of unilateral weakness in this example.</li>
        <li><strong>Antalgic (Pain):</strong> Shorter stance on the painful side can occur as the person reduces time bearing weight on that side.</li>
      </ul>
      <p>
        Real diagnostic decisions require clinical assessment and context.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Interactive Lab
   ═══════════════════════════════════════════════════════ */
type Pathology = 'normal' | 'parkinson' | 'hemiplegic' | 'antalgic';

const SCENARIOS = [
  {
    trueDiagnosis: 'parkinson' as Pathology,
    context: 'Known Parkinson’s disease in this fictional case.',
    data: { si: '4.2%', cv: '12.5%', amp: 'Low', cadence: '135 steps/min' },
    features: ['Low Amplitude', 'High Stride Variability (CV)', '135 steps/min']
  },
  {
    trueDiagnosis: 'hemiplegic' as Pathology,
    context: 'Known unilateral post-stroke weakness in this fictional case.',
    data: { si: '28.4%', cv: '6.1%', amp: 'Asymmetric', cadence: '80 steps/min' },
    features: ['28.4% stance-time symmetry index', '80 steps/min', 'Unilateral Amplitude loss']
  },
  {
    trueDiagnosis: 'antalgic' as Pathology,
    context: 'Pain reported during right-side loading in this fictional case.',
    data: { si: '22.1%', cv: '4.0%', amp: 'Normal/Guarded', cadence: '95 steps/min' },
    features: ['22.1% stance-time symmetry index', 'Pain during loading in the vignette', '4.0% stride-time CV']
  },
  {
    trueDiagnosis: 'normal' as Pathology,
    context: 'A simulated reference participant with no reported walking symptoms.',
    data: { si: '2.1%', cv: '1.8%', amp: 'Normal', cadence: '105 steps/min' },
    features: ['2.1% stance-time symmetry index', '1.8% stride-time CV', 'Normal Amplitude']
  }
];

function MysteryLab({ onComplete }: { onComplete: (score: number) => void }): React.JSX.Element {
  const [round, setRound] = useState(0);
  const [diagnosis, setDiagnosis] = useState<Pathology | null>(null);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [results, setResults] = useState<boolean[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const scenario = SCENARIOS[round];

  const toggleFeature = (feat: string) => {
    if (submitted) return;
    if (selectedFeatures.includes(feat)) {
      setSelectedFeatures(selectedFeatures.filter(f => f !== feat));
    } else {
      if (selectedFeatures.length < 3) {
        setSelectedFeatures([...selectedFeatures, feat]);
      }
    }
  };

  const handleSubmit = () => {
    const isCorrectTarget = diagnosis === scenario.trueDiagnosis;
    const isCorrectFeatures = scenario.features.every(f => selectedFeatures.includes(f));
    const isCorrect = isCorrectTarget && isCorrectFeatures;

    setResults([...results, isCorrect]);
    setSubmitted(true);
  };

  const handleNext = () => {
    if (round + 1 < SCENARIOS.length) {
      setRound(round + 1);
      setDiagnosis(null);
      setSelectedFeatures([]);
      setSubmitted(false);
    } else {
      const correctCount = results.filter(Boolean).length;
      onComplete(Math.round((correctCount / SCENARIOS.length) * 100));
    }
  };

  // Mixed list of features for the checklist
  const allFeatures = [
    'Low Amplitude', 'High Stride Variability (CV)', '135 steps/min',
    '28.4% stance-time symmetry index', '80 steps/min', 'Unilateral Amplitude loss',
    '22.1% stance-time symmetry index', 'Pain during loading in the vignette', '4.0% stride-time CV',
    '2.1% stance-time symmetry index', '1.8% stride-time CV', 'Normal Amplitude'
  ].sort((a,b) => a.localeCompare(b)); // Simple sort to randomize slightly mentally

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="lab-phone-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Mystery case {round + 1}/4</h2>
        <div className="lab-phone-row" style={{ display: 'flex', gap: '4px' }}>
          {SCENARIOS.map((_, i) => (
            <div key={i} style={{ width: '12px', height: '12px', borderRadius: '50%', background: i < round ? (results[i] ? '#52e5a0' : '#ff5252') : (i === round ? 'var(--accent)' : 'var(--border)') }} />
          ))}
        </div>
      </div>

      {/* Synthetic Sensor Report */}
      <div style={{ background: 'var(--bg2)', padding: '24px', borderRadius: '12px', fontFamily: 'var(--mono)' }}>
        <p>{scenario.context}</p>
        <h3 style={{ textTransform: 'uppercase', fontSize: '0.9rem', color: 'var(--text3)', marginBottom: '16px' }}>Fictional case summary</h3>
        <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '1.25rem' }}>
          <div>Stance-time symmetry index <span style={{ color: 'var(--amber)' }}>{scenario.data.si}</span></div>
          <div>Stride-time CV <span style={{ color: 'var(--amber)' }}>{scenario.data.cv}</span></div>
          <div>Signal Amplitude: <span style={{ color: 'var(--amber)' }}>{scenario.data.amp}</span></div>
          <div>Mean Cadence: <span style={{ color: 'var(--amber)' }}>{scenario.data.cadence}</span></div>
        </div>
      </div>

      <div className="lab-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Diagnosis Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h4>1. Match the illustrated pattern</h4>
          {['normal', 'parkinson', 'hemiplegic', 'antalgic'].map(p => (
            <button 
              key={p} 
              className={diagnosis === p ? 'btn-primary' : 'btn-secondary'}
              onClick={() => !submitted && setDiagnosis(p as Pathology)}
              style={{ textTransform: 'capitalize' }}
            >
              {p} Gait
            </button>
          ))}
        </div>

        {/* Feature Checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h4>2. Select 3 Supporting Features</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {allFeatures.map(f => {
              const isSelected = selectedFeatures.includes(f);
              const isCorrectFeatureForScenario = scenario.features.includes(f);
              
              let bg = isSelected ? '#4f8cff30' : 'var(--bg2)';
              let border = isSelected ? 'var(--accent)' : 'var(--border)';
              
              if (submitted) {
                if (isSelected && isCorrectFeatureForScenario) {
                  bg = '#52e5a030'; border = '#52e5a0';
                } else if (isSelected && !isCorrectFeatureForScenario) {
                  bg = '#ff525230'; border = '#ff5252';
                } else if (!isSelected && isCorrectFeatureForScenario) {
                  bg = 'transparent'; border = '#52e5a0'; // missed it
                }
              }

              return (
                <button
                  type="button"
                  aria-pressed={isSelected}
                  disabled={submitted}
                  key={f}
                  onClick={() => toggleFeature(f)}
                  style={{
                    padding: '6px 10px',
                    fontSize: '0.75rem',
                    borderRadius: '16px',
                    background: bg,
                    color: 'var(--text)',
                    border: `1px solid ${border}`,
                    cursor: submitted ? 'default' : 'pointer'
                  }}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {submitted && (
        <div style={{ padding: '16px', background: (diagnosis === scenario.trueDiagnosis && scenario.features.every(f => selectedFeatures.includes(f))) ? '#52e5a020' : '#ff525220', borderRadius: '8px' }}>
          The example pattern was <strong>{scenario.trueDiagnosis}</strong>.
          <br/>
          Key indicators: {scenario.features.join(', ')}.
        </div>
      )}

      {!submitted ? (
        <button className="btn-primary" onClick={handleSubmit} disabled={!diagnosis || selectedFeatures.length !== 3}>
          Check interpretation
        </button>
      ) : (
        <button className="btn-primary" onClick={handleNext}>
          {round + 1 < SCENARIOS.length ? 'Next case →' : 'Finish Challenge'}
        </button>
      )}

    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════════ */
export default function E4MysteryGait(): React.JSX.Element {

  const steps: StepConfig[] = [
    {
      id: 'theory',
      name: 'Interpreting gait measures',
      xpReward: 50,
      component: <TheoryStep />,
    },
    {
      id: 'interactive',
      name: 'Case files',
      xpReward: 200,
      minScore: 60,
      render: (reportScore) => <MysteryLab onComplete={reportScore} />,
    },
    {
      id: 'summary',
      name: 'Summary',
      xpReward: 50,
      component: (
        <SummaryCard
          experimentTitle="Mystery Gait Patterns"
          keyFormula="Measurements + case history → pattern interpretation"
          keyConcept="Interpret asymmetry, variability, and signal amplitude with the measurement context and clinical history."
          badgeId="clinical-detective"
          moduleId="m7"
        />
      ),
    },
  ];

  return <ExperimentShell moduleId="m7" expId="mystery-gait" steps={steps} />;
}
