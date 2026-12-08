// src/steps/SummaryStep.tsx
import React from 'react';
import { motion } from 'framer-motion';
import SummaryCard from '../components/SummaryCard';

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

interface SummaryStepProps {
  experimentTitle: string;
  keyFormula: string;
  keyConcept: string;
  badgeId?: string;
  moduleId: string;
  expId: string;
  nextExpPath?: string;
  onComplete?: (score: number) => void;
}

/* ═══════════════════════════════════════════════════════
   Component — +50 XP, badge award, download PNG
   ═══════════════════════════════════════════════════════ */

function SummaryStep({
  experimentTitle,
  keyFormula,
  keyConcept,
  badgeId,
  moduleId,
  nextExpPath,
}: SummaryStepProps): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ maxWidth: '600px', margin: '0 auto' }}
    >
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', marginBottom: '6px', textAlign: 'center' }}>
        Experiment Summary
      </h2>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginBottom: '24px', textAlign: 'center' }}>
        Review the results and key takeaways.
      </p>

      <SummaryCard
        experimentTitle={experimentTitle}
        keyFormula={keyFormula}
        keyConcept={keyConcept}
        badgeId={badgeId}
        nextExpPath={nextExpPath}
        moduleId={moduleId}
      />

      {/* Key takeaways */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        style={{
          marginTop: '20px',
          padding: '16px 20px',
          borderRadius: '12px',
          background: 'var(--card)',
          border: '1px solid var(--border)',
        }}
      >
        <h4 style={{ fontSize: '0.8125rem', color: 'var(--accent)', marginBottom: '10px' }}>
          📝 Key Takeaways
        </h4>
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            background: 'var(--bg2)',
            fontFamily: 'var(--mono)',
            fontSize: '0.8125rem',
            color: 'var(--accent)',
            marginBottom: '10px',
          }}
        >
          {keyFormula}
        </div>
        <p style={{ fontSize: '0.8125rem', color: 'var(--text2)', lineHeight: 1.7 }}>
          {keyConcept}
        </p>
      </motion.div>
    </motion.div>
  );
}

export default SummaryStep;
