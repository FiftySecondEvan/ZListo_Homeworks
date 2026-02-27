import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import './MetricTimeChart.css';

/**
 * Renders a line chart of a metric vs. time.
 * Props:
 *   data   – [{ date, value, title }]   (already sorted by date)
 *   metric – string  (metric name, e.g. "view_count")
 */
export default function MetricTimeChart({ data, metric }) {
  const [enlarged, setEnlarged] = useState(false);

  if (!data || data.length === 0) return null;

  const fmt = (v) => {
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return v;
  };

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div className="mtc-tooltip">
        <p className="mtc-tooltip-title">{d.title}</p>
        <p>{d.date}</p>
        <p>
          {metric}: <strong>{Number(d.value).toLocaleString()}</strong>
        </p>
      </div>
    );
  };

  const chart = (
    <ResponsiveContainer width="100%" height={enlarged ? 500 : 300}>
      <LineChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
        <XAxis
          dataKey="date"
          tick={{ fill: '#ccc', fontSize: 11 }}
          angle={-35}
          textAnchor="end"
          height={60}
        />
        <YAxis tickFormatter={fmt} tick={{ fill: '#ccc', fontSize: 11 }} />
        <Tooltip content={<CustomTooltip />} />
        <Legend />
        <Line
          type="monotone"
          dataKey="value"
          name={metric}
          stroke="#ff4d6d"
          strokeWidth={2}
          dot={{ r: 4, fill: '#ff4d6d' }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );

  const handleDownload = () => {
    const svg = document.querySelector(enlarged ? '.mtc-modal svg' : '.mtc-container svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${metric}_vs_time.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="mtc-container">
        <div className="mtc-header">
          <span className="mtc-label">📈 {metric} vs. Time</span>
          <div className="mtc-actions">
            <button className="mtc-btn" onClick={() => setEnlarged(true)} title="Enlarge">⛶</button>
            <button className="mtc-btn" onClick={handleDownload} title="Download SVG">⬇</button>
          </div>
        </div>
        {chart}
      </div>

      {enlarged && (
        <div className="mtc-modal-backdrop" onClick={() => setEnlarged(false)}>
          <div className="mtc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mtc-header">
              <span className="mtc-label">📈 {metric} vs. Time</span>
              <div className="mtc-actions">
                <button className="mtc-btn" onClick={handleDownload} title="Download SVG">⬇</button>
                <button className="mtc-btn" onClick={() => setEnlarged(false)} title="Close">✕</button>
              </div>
            </div>
            {chart}
          </div>
        </div>
      )}
    </>
  );
}
