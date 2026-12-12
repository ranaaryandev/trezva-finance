import { useState } from 'react';

export interface BarSeriesItem {
  label: string;
  value: number;
  secondaryValue?: number;
  tooltip: string;
}

export function ResponsiveBarChart({
  items,
  ariaLabel,
  primaryColor = 'var(--accent)',
  secondaryColor = 'var(--red)',
  limitValue
}: {
  items: BarSeriesItem[];
  ariaLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
  limitValue?: number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const width = 520;
  const height = 185;
  const padX = 12;
  const padTop = 20;
  const padBottom = 28;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const hasSecondary = items.some((i) => i.secondaryValue !== undefined);
  const maxVal = Math.max(
    1,
    limitValue || 0,
    ...items.map((i) => Math.max(i.value, i.secondaryValue ?? 0))
  );

  const slotW = plotW / Math.max(1, items.length);
  const barW = hasSecondary ? Math.min(18, slotW * 0.34) : Math.min(34, slotW * 0.56);

  return (
    <div>
      {activeIdx !== null && items[activeIdx] ? (
        <div className="badge badge-warn num" style={{ marginBottom: 8 }}>
          {items[activeIdx].tooltip}
        </div>
      ) : null}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <line
          x1={padX}
          x2={width - padX}
          y1={padTop + plotH}
          y2={padTop + plotH}
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="1"
        />

        {limitValue && limitValue > 0 ? (
          <line
            x1={padX}
            x2={width - padX}
            y1={padTop + plotH - (Math.min(limitValue, maxVal) / maxVal) * plotH}
            y2={padTop + plotH - (Math.min(limitValue, maxVal) / maxVal) * plotH}
            stroke="var(--red)"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
        ) : null}

        {items.map((item, idx) => {
          const cx = padX + slotW * idx + slotW / 2;
          const h1 = item.value > 0 ? Math.max(3, (item.value / maxVal) * plotH) : 0;
          const y1 = padTop + plotH - h1;

          const h2 =
            item.secondaryValue !== undefined && item.secondaryValue > 0
              ? Math.max(3, (item.secondaryValue / maxVal) * plotH)
              : 0;
          const y2 = padTop + plotH - h2;

          const overLimit = limitValue && limitValue > 0 && item.value > limitValue;

          return (
            <g
              key={item.label + idx}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(activeIdx === idx ? null : idx)}
            >
              {hasSecondary ? (
                <>
                  <rect
                    x={cx - barW - 2}
                    y={y1}
                    width={barW}
                    height={h1}
                    rx="4"
                    fill={primaryColor}
                  />
                  <rect
                    x={cx + 2}
                    y={y2}
                    width={barW}
                    height={h2}
                    rx="4"
                    fill={secondaryColor}
                  />
                </>
              ) : (
                <rect
                  x={cx - barW / 2}
                  y={y1}
                  width={barW}
                  height={h1}
                  rx="5"
                  fill={overLimit ? 'var(--red)' : primaryColor}
                />
              )}
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fontSize="11"
                fill="var(--text-muted)"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
