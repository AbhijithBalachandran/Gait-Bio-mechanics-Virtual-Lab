// src/components/SignalPlot.tsx
import React, { useRef, useMemo, useCallback } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
} from 'chart.js';

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);

/* ═══════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════ */

export interface SignalChannel {
  id: string;
  label: string;
  data: number[];
  color: string;
  visible: boolean;
  markersOnly?: boolean;
  /** Draw with a dashed line so the channel can be told apart without colour. */
  dashed?: boolean;
}

interface SignalPlotProps {
  channels: SignalChannel[];
  sampleRate: number;
  timestamps?: readonly number[];
  windowSeconds?: number;
  currentSample?: number;
  showPhaseMarkers?: boolean;
  phaseMarkers?: number[];
  height?: number;
  xAxisTitle?: string;
  yMin?: number;
  yMax?: number;
  cursorSample?: number;
  onSeek?: (sample: number) => void;
  showExport?: boolean;
  plotLabel?: string;
  onToggleChannel?: (channelId: string) => void;
  /** Where the data came from; shown on every plot so simulated and measured data are never confused. */
  source?: 'simulated' | 'measured';
}

/* ═══════════════════════════════════════════════════════
   Component
   ═══════════════════════════════════════════════════════ */

function SignalPlot({
  channels,
  sampleRate,
  timestamps,
  windowSeconds = 3,
  currentSample = 0,
  showPhaseMarkers = false,
  phaseMarkers = [],
  height = 260,
  xAxisTitle = 'Time (s)',
  yMin,
  yMax,
  cursorSample,
  onSeek,
  showExport = true,
  plotLabel = 'Signal plot',
  onToggleChannel,
  source = 'simulated',
}: SignalPlotProps): React.JSX.Element {
  const chartRef = useRef<ChartJS<'line'> | null>(null);

  const windowSamples = Math.max(1, Math.round(windowSeconds * sampleRate));
  const startIdx = Math.max(0, currentSample - windowSamples);
  const endIdx = Math.min(
    channels.length > 0 ? channels[0].data.length : 0,
    startIdx + windowSamples
  );

  // Build chart data
  const chartData = useMemo(() => {
    const labels: string[] = [];
    for (let i = startIdx; i < endIdx; i++) {
      labels.push((i / sampleRate).toFixed(2));
    }

    // Insert a missing point across clock gaps so the line never bridges an unobserved interval.
    function plotData(channel: SignalChannel) {
      if (!timestamps) return channel.data.slice(startIdx, endIdx);
      const points = [];
      for (let i = startIdx; i < endIdx; i++) {
        if (i > startIdx && timestamps[i] - timestamps[i - 1] > 1.5 / sampleRate)
          points.push({ x: (timestamps[i] + timestamps[i - 1]) / 2, y: NaN });
        points.push({ x: timestamps[i], y: channel.data[i] });
      }
      return points;
    }
    const datasets = channels
      .filter((ch) => ch.visible)
      .map((ch) => ({
        label: ch.label,
        data: plotData(ch),
        borderColor: ch.color,
        borderWidth: 1.5,
        borderDash: ch.dashed ? [6, 4] : [],
        showLine: !ch.markersOnly,
        pointRadius: ch.markersOnly ? 4 : cursorSample === undefined
          ? 0
          : (point: { dataIndex: number }) => point.dataIndex + startIdx === cursorSample ? 5 : 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: ch.color,
        fill: false,
        tension: 0.2,
      }));

    return { labels, datasets };
  }, [channels, startIdx, endIdx, sampleRate, timestamps, cursorSample]);

  const chartOptions: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 0 },
      interaction: {
        mode: 'index' as const,
        intersect: false,
      },
      onClick: (event, _elements, chart) => {
        if (!onSeek || event.x === null) return;
        const index = chart.scales.x.getValueForPixel(event.x);
        if (index !== undefined && index >= 0 && index < endIdx - startIdx) onSeek(startIdx + index);
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1a2240',
          titleColor: '#e8eaf0',
          bodyColor: '#8892b0',
          borderColor: 'rgba(100, 140, 255, 0.3)',
          borderWidth: 1,
          cornerRadius: 8,
          padding: 10,
          callbacks: {
            title: (items) => {
              if (items.length > 0) return `t = ${items[0].label}s`;
              return '';
            },
            label: (item) => {
              return `${item.dataset.label}: ${item.parsed.y?.toFixed(3)}`;
            },
          },
        },
      },
      scales: {
        x: {
          type: timestamps ? 'linear' : 'category',
          ticks: {
            color: '#4a5568',
            font: { size: 9, family: "'JetBrains Mono', monospace" },
            maxTicksLimit: 8,
          },
          grid: { color: 'rgba(100, 140, 255, 0.06)' },
          border: { display: false },
          title: { display: true, text: xAxisTitle, color: '#4a5568', font: { size: 10 } },
        },
        y: {
          min: yMin,
          max: yMax,
          ticks: {
            color: '#4a5568',
            font: { size: 9, family: "'JetBrains Mono', monospace" },
            maxTicksLimit: 6,
          },
          grid: { color: 'rgba(100, 140, 255, 0.06)' },
          border: { display: false },
        },
      },
    }),
    [xAxisTitle, yMin, yMax, onSeek, startIdx, endIdx, timestamps]
  );

  // Export PNG
  const handleExport = useCallback((): void => {
    const chart = chartRef.current;
    if (!chart) return;
    const url = chart.toBase64Image();
    const link = document.createElement('a');
    link.download = 'signal_plot.png';
    link.href = url;
    link.click();
  }, []);

  return (
    <div
      style={{
        background: 'var(--card)',
        borderRadius: '12px',
        border: '1px solid var(--border)',
        padding: '16px',
        position: 'relative',
      }}
    >
      <span className={`data-source data-source-${source}`}>{source === 'simulated' ? 'Simulated data' : 'Measured data'}</span>
      {/* Channel toggles */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '12px',
          flexWrap: 'wrap',
        }}
      >
        {channels.map((ch) => {
          const ChannelLabel = onToggleChannel ? 'button' : 'span';
          return <ChannelLabel
            key={ch.id}
            onClick={() => onToggleChannel?.(ch.id)}
            style={{
              padding: '3px 10px',
              borderRadius: '100px',
              fontSize: '0.625rem',
              fontWeight: 600,
              border: `1px solid ${ch.color}${ch.visible ? '' : '40'}`,
              background: ch.visible ? ch.color + '20' : 'transparent',
              color: ch.visible ? ch.color : ch.color + '60',
              cursor: onToggleChannel ? 'pointer' : 'default',
              transition: 'all 0.2s',
            }}
          >
            {ch.visible ? '●' : '○'} {ch.label}
          </ChannelLabel>;
        })}

        {showExport && <button
          onClick={handleExport}
          className="btn-ghost"
          style={{
            marginLeft: 'auto',
            padding: '3px 10px',
            fontSize: '0.625rem',
          }}
        >
          📥 Export PNG
        </button>}
      </div>

      {/* Chart */}
      <div style={{ height, position: 'relative' }}>
        <Line
          ref={chartRef}
          aria-label={plotLabel}
          data={chartData}
          options={chartOptions}
        />
      </div>

      {/* Phase markers */}
      {showPhaseMarkers && phaseMarkers.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: '4px',
            marginTop: '8px',
            fontSize: '0.625rem',
            color: 'var(--text3)',
          }}
        >
          {phaseMarkers
            .filter((m) => m >= startIdx && m < endIdx)
            .map((m, i) => (
              <span key={i} style={{ color: 'var(--accent)' }}>
                HS@{(m / sampleRate).toFixed(2)}s
              </span>
            ))}
        </div>
      )}
    </div>
  );
}

export default SignalPlot;
