// src/components/GaitCanvas.tsx
import React, { useRef, useEffect, useCallback, useState } from 'react';
import { GaitPhase } from '../types/enums';
import type { GaitData } from '../engine/syntheticGait';
import { phaseAt, PHASE_COLORS, PHASE_LABELS } from '../engine/gaitPhysics';

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

interface GaitCanvasProps {
  gaitData?: GaitData | null;
  speed?: number;
  onPhaseChange?: (phase: GaitPhase) => void;
  currentSample?: number;
  showPhase?: boolean;
  width?: number;
  height?: number;
}

interface Joint {
  x: number;
  y: number;
}

/* ═══════════════════════════════════════════════════════
   Forward Kinematics
   ═══════════════════════════════════════════════════════ */

/**
 * Sagittal stick-figure leg from the recorded joint angles (degrees, flexion and dorsiflexion positive).
 * The foot is drawn at its pitch (toes up positive), so it lies flat when the pitch is zero.
 */
function computeJoints(
  hipAngleDeg: number,
  kneeAngleDeg: number,
  footPitchDeg: number,
  hipX: number,
  hipY: number,
  thighLen: number,
  shankLen: number,
  footLen: number
): { knee: Joint; ankle: Joint; toe: Joint; heel: Joint } {
  const hipRad = (hipAngleDeg * Math.PI) / 180;
  const shankRad = hipRad - (kneeAngleDeg * Math.PI) / 180;
  const footRad = (footPitchDeg * Math.PI) / 180;

  const kneeX = hipX + thighLen * Math.sin(hipRad);
  const kneeY = hipY + thighLen * Math.cos(hipRad);
  const ankleX = kneeX + shankLen * Math.sin(shankRad);
  const ankleY = kneeY + shankLen * Math.cos(shankRad);
  // Canvas y points down, so a toes-up pitch moves the toe upward.
  const along = { x: Math.cos(footRad), y: -Math.sin(footRad) };
  const down = { x: Math.sin(footRad), y: Math.cos(footRad) };
  const ankleHeight = footLen * 0.25;
  return {
    knee: { x: kneeX, y: kneeY },
    ankle: { x: ankleX, y: ankleY },
    toe: { x: ankleX + footLen * 0.75 * along.x + ankleHeight * down.x, y: ankleY + footLen * 0.75 * along.y + ankleHeight * down.y },
    heel: { x: ankleX - footLen * 0.25 * along.x + ankleHeight * down.x, y: ankleY - footLen * 0.25 * along.y + ankleHeight * down.y },
  };
}

/* ═══════════════════════════════════════════════════════
   Component
   ═══════════════════════════════════════════════════════ */

function GaitCanvas({
  gaitData,
  onPhaseChange,
  currentSample,
  showPhase = true,
  width = 600,
  height = 320,
}: GaitCanvasProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const sampleRef = useRef<number>(0);
  const lastPhaseRef = useRef<GaitPhase>(GaitPhase.HeelStrike);

  // Respect the system reduced-motion setting: start paused, and let the learner press play.
  const [isPlaying, setIsPlaying] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [currentPhase, setCurrentPhase] = useState<GaitPhase>(GaitPhase.HeelStrike);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
      ctx.clearRect(0, 0, w, h);

      // Background
      ctx.fillStyle = '#0a0e1a';
      ctx.fillRect(0, 0, w, h);

      // Ground line
      const groundY = h - 40;
      ctx.strokeStyle = 'rgba(100, 140, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w, groundY);
      ctx.stroke();

      if (!gaitData) {
        ctx.fillStyle = '#8892b0';
        ctx.font = '14px "Space Grotesk"';
        ctx.textAlign = 'center';
        ctx.fillText('Generate gait data to see animation', w / 2, h / 2);
        return;
      }

      const { signals, sampleRate, nSamples, params } = gaitData;
      const idx = (currentSample ?? Math.floor(sampleRef.current)) % nSamples;
      const phase = signals.phase[idx];
      const gPhase = phaseAt(phase, params.stanceRatio);

      if (gPhase !== lastPhaseRef.current) {
        lastPhaseRef.current = gPhase;
        setCurrentPhase(gPhase);
        onPhaseChange?.(gPhase);
      }

      // Phase background strip
      const phaseColor = showPhase ? PHASE_COLORS[gPhase] : '#4f8cff';
      ctx.fillStyle = phaseColor + '10';
      ctx.fillRect(0, 0, w, h);

      // Phase label
      ctx.fillStyle = phaseColor;
      ctx.font = '600 13px "Space Grotesk"';
      ctx.textAlign = 'left';
      if (showPhase) ctx.fillText(PHASE_LABELS[gPhase], 16, 28);

      // Phase progress bar
      ctx.fillStyle = phaseColor + '30';
      ctx.fillRect(16, 36, 120, 4);
      ctx.fillStyle = phaseColor;
      ctx.fillRect(16, 36, 120 * phase, 4);

      // Get joint angles
      const hip = signals.hipAngle[idx] ?? 5;
      const knee = signals.kneeAngle[idx] ?? 30;
      const ankle = signals.ankleAngle[idx] ?? 0;

      // Body dimensions
      const torsoLen = 80;
      const thighLen = 50;
      const shankLen = 48;
      const footLen = 20;
      const headR = 14;

      const hipX = w / 2;
      // True joint angles. The left foot uses the recorded foot pitch; the right foot uses hip − knee + ankle.
      const leftFoot = signals.footAngle?.[idx] ?? hip - knee + ankle;
      const rightFoot = signals.hipAngleRight[idx] - signals.kneeAngleRight[idx] + signals.ankleAngleRight[idx];
      const relativeLeft = computeJoints(hip, knee, leftFoot, 0, 0, thighLen, shankLen, footLen);
      const relativeRight = computeJoints(signals.hipAngleRight[idx], signals.kneeAngleRight[idx], rightFoot, 0, 0, thighLen, shankLen, footLen);
      const lowest = (leg: typeof relativeLeft) => Math.max(leg.heel.y, leg.toe.y);
      const supporting = [signals.leftContact[idx] ? lowest(relativeLeft) : -Infinity, signals.rightContact[idx] ? lowest(relativeRight) : -Infinity];
      // Place the hip so the supporting foot rests on the ground.
      const hipY = groundY - Math.max(...supporting, Math.min(lowest(relativeLeft), lowest(relativeRight)));

      // Head
      const headY = hipY - torsoLen - headR;
      ctx.beginPath();
      ctx.arc(hipX, headY, headR, 0, Math.PI * 2);
      ctx.strokeStyle = '#8892b0';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Neck + torso
      ctx.beginPath();
      ctx.moveTo(hipX, headY + headR);
      ctx.lineTo(hipX, hipY);
      ctx.strokeStyle = '#8892b0';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Arms (simple swing)
      const armSwing = 15 * Math.sin(hip * Math.PI / 180);
      const shoulderY = hipY - torsoLen + 15;
      // Left arm
      ctx.beginPath();
      ctx.moveTo(hipX - 8, shoulderY);
      ctx.lineTo(hipX - 20 - armSwing, shoulderY + 55);
      ctx.strokeStyle = '#8892b0';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Right arm
      ctx.beginPath();
      ctx.moveTo(hipX + 8, shoulderY);
      ctx.lineTo(hipX + 20 + armSwing, shoulderY + 55);
      ctx.stroke();

      // Left leg
      const leftLeg = computeJoints(hip, knee, leftFoot, hipX - 8, hipY, thighLen, shankLen, footLen);
      drawLeg(ctx, hipX - 8, hipY, leftLeg, phaseColor);

      // Right leg (opposite phase)
      const rightLeg = computeJoints(signals.hipAngleRight[idx], signals.kneeAngleRight[idx], rightFoot, hipX + 8, hipY, thighLen, shankLen, footLen);
      drawLeg(ctx, hipX + 8, hipY, rightLeg, phaseColor);

      // Time / sample info
      ctx.fillStyle = '#4a5568';
      ctx.font = '10px "JetBrains Mono"';
      ctx.textAlign = 'right';
      ctx.fillText(`t=${(idx / sampleRate).toFixed(2)}s  sample=${idx}`, w - 16, h - 12);
    },
    [gaitData, onPhaseChange, currentSample, showPhase]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    let lastFrame: number | null = null;
    const animate = (timestamp: number): void => {
      if (lastFrame !== null && currentSample === undefined && isPlaying && gaitData) {
        sampleRef.current = (sampleRef.current + (timestamp - lastFrame) * gaitData.sampleRate * playbackSpeed / 1000) % gaitData.nSamples;
      }
      lastFrame = timestamp;
      draw(ctx, width, height);
      if (currentSample === undefined) animFrameRef.current = requestAnimationFrame(animate);
    };

    animFrameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [draw, isPlaying, playbackSpeed, currentSample, width, height, gaitData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          maxWidth: width,
          height: 'auto',
          aspectRatio: `${width} / ${height}`,
          borderRadius: '12px',
          border: '1px solid var(--border)',
          background: '#0a0e1a',
        }}
      />

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        {currentSample === undefined && <button
          className="btn-secondary"
          onClick={() => setIsPlaying((p) => !p)}
          style={{ padding: '6px 14px', fontSize: '0.75rem' }}
        >
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>}

        {currentSample === undefined && <button
          className={`btn-secondary ${playbackSpeed === 0.25 ? 'btn-primary' : ''}`}
          onClick={() => setPlaybackSpeed((s) => (s === 0.25 ? 1.0 : 0.25))}
          style={{ padding: '6px 14px', fontSize: '0.75rem' }}
        >
          🐢 {playbackSpeed === 0.25 ? '0.25x' : '1x'}
        </button>}

        {showPhase && <span
          style={{
            marginLeft: 'auto',
            padding: '4px 10px',
            borderRadius: '6px',
            fontSize: '0.6875rem',
            fontWeight: 600,
            background: PHASE_COLORS[currentPhase] + '20',
            color: PHASE_COLORS[currentPhase],
          }}
        >
          {PHASE_LABELS[currentPhase]}
        </span>}
      </div>
    </div>
  );
}

/* ── Draw leg helper ── */
function drawLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  joints: { knee: Joint; ankle: Joint; toe: Joint; heel: Joint },
  color: string
): void {
  const lineColor = '#8892b0';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';

  // Thigh
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(joints.knee.x, joints.knee.y);
  ctx.strokeStyle = lineColor;
  ctx.stroke();

  // Shank
  ctx.beginPath();
  ctx.moveTo(joints.knee.x, joints.knee.y);
  ctx.lineTo(joints.ankle.x, joints.ankle.y);
  ctx.stroke();

  // Foot: ankle to heel to toe
  ctx.beginPath();
  ctx.moveTo(joints.ankle.x, joints.ankle.y);
  ctx.lineTo(joints.heel.x, joints.heel.y);
  ctx.lineTo(joints.toe.x, joints.toe.y);
  ctx.closePath();
  ctx.stroke();

  // Joint circles
  const jointR = 4;
  for (const joint of [{ x: hipX, y: hipY }, joints.knee, joints.ankle, joints.toe]) {
    ctx.beginPath();
    ctx.arc(joint.x, joint.y, jointR, 0, Math.PI * 2);
    ctx.fillStyle = color + '60';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export default GaitCanvas;
