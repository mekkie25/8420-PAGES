import React, { useMemo, useState } from 'react';

export interface DailySeriesRow {
  date: string;
  label: string;
  visits: number;
  uniqueVisitors: number;
  signups: number;
  listings: number;
  bookings: number;
}

interface MultiSeriesTrendChartProps {
  rows: DailySeriesRow[];
}

export const MultiSeriesTrendChart: React.FC<MultiSeriesTrendChartProps> = ({ rows }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    visits: true,
    signups: true,
    listings: true,
    bookings: false,
  });

  const activeRow = hoveredIdx !== null ? rows[hoveredIdx] : rows[rows.length - 1];

  const maxVal = useMemo(() => {
    let m = 4;
    for (const r of rows) {
      if (visibleSeries.visits && r.visits > m) m = r.visits;
      if (visibleSeries.signups && r.signups > m) m = r.signups;
      if (visibleSeries.listings && r.listings > m) m = r.listings;
      if (visibleSeries.bookings && r.bookings > m) m = r.bookings;
    }
    return Math.ceil(m * 1.15);
  }, [rows, visibleSeries]);

  const width = 720;
  const height = 210;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    rows.length <= 1 ? padLeft : padLeft + (idx / (rows.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const buildPath = (getter: (r: DailySeriesRow) => number) =>
    rows
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(getter(r)).toFixed(1)}`)
      .join(' ');

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: padTop + plotH - ratio * plotH,
    label: Math.round(ratio * maxVal),
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'visits', label: 'Site Visits', color: '#1B5E3F' },
              { key: 'signups', label: 'User Signups', color: '#1D4ED8' },
              { key: 'listings', label: 'New Listings', color: '#D97706' },
              { key: 'bookings', label: 'Bookings', color: '#7C3AED' },
            ] as const
          ).map((item) => {
            const on = visibleSeries[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setVisibleSeries((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  on
                    ? 'border-[#181A1B] bg-[#FAF9F6] text-[#181A1B]'
                    : 'border-[#E5E3DC] bg-white text-[#6B7075] opacity-65'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {activeRow && (
          <div className="text-xs font-mono tabular-nums text-[#42464A] flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#181A1B]">{activeRow.date}</span>
            <span>Visits: {activeRow.visits}</span>
            <span>Unique: {activeRow.uniqueVisitors}</span>
            <span>Signups: {activeRow.signups}</span>
            <span>Listings: {activeRow.listings}</span>
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[540px] h-[220px]"
          role="img"
          aria-label="14-day website traffic, signups, and listings chart"
        >
          {gridTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke="#ECEAE3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-[#6B7075] text-[10px] font-mono"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {visibleSeries.visits && (
            <path
              d={buildPath((r) => r.visits)}
              fill="none"
              stroke="#1B5E3F"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {visibleSeries.signups && (
            <path
              d={buildPath((r) => r.signups)}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {visibleSeries.listings && (
            <path
              d={buildPath((r) => r.listings)}
              fill="none"
              stroke="#D97706"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {visibleSeries.bookings && (
            <path
              d={buildPath((r) => r.bookings)}
              fill="none"
              stroke="#7C3AED"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {rows.map((r, i) => {
            const x = getX(i);
            const isHovered = hoveredIdx === i;
            const showLabel = i === 0 || i === rows.length - 1 || i % 3 === 0;
            return (
              <g
                key={r.date}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotH}
                    stroke="#C9C5B9"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                )}
                <rect
                  x={x - plotW / Math.max(1, rows.length * 2)}
                  y={padTop}
                  width={plotW / Math.max(1, rows.length)}
                  height={plotH}
                  fill="transparent"
                />
                {visibleSeries.visits && (
                  <circle
                    cx={x}
                    cy={getY(r.visits)}
                    r={isHovered ? 4.5 : 2.8}
                    fill="#1B5E3F"
                  />
                )}
                {visibleSeries.signups && (
                  <circle
                    cx={x}
                    cy={getY(r.signups)}
                    r={isHovered ? 4.5 : 2.5}
                    fill="#1D4ED8"
                  />
                )}
                {visibleSeries.listings && (
                  <circle
                    cx={x}
                    cy={getY(r.listings)}
                    r={isHovered ? 4.5 : 2.5}
                    fill="#D97706"
                  />
                )}
                {showLabel && (
                  <text
                    x={x}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-[#6B7075] text-[10px] font-mono"
                  >
                    {r.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface CategoryMetricRow {
  category: string;
  providersCount: number;
  requestsCount: number;
  viewsCount: number;
}

export const CategoryDistributionBars: React.FC<{ rows: CategoryMetricRow[] }> = ({ rows }) => {
  const topRows = rows.slice(0, 8);
  const maxViews = Math.max(1, ...topRows.map((r) => r.viewsCount));

  if (topRows.length === 0) {
    return <p className="text-xs text-[#5E6266]">No category activity recorded yet.</p>;
  }

  return (
    <div className="space-y-3">
      {topRows.map((r) => {
        const pct = Math.max(4, Math.round((r.viewsCount / maxViews) * 100));
        return (
          <div key={r.category} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#181A1B] truncate">{r.category}</span>
              <span className="font-mono tabular-nums text-[#5E6266] shrink-0">
                {r.providersCount} biz · {r.requestsCount} req · {r.viewsCount} views
              </span>
            </div>
            <div className="h-2 rounded-sm bg-[#EFECE6] overflow-hidden">
              <div
                className="h-full bg-[#1B5E3F] rounded-sm"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
