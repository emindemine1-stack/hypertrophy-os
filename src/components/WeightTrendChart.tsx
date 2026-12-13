import { useId } from 'react'
import { useLanguage } from '../i18n/LanguageContext'

export interface TrendPoint {
  date: string
  weight_kg: number
  trend_weight: number
}

interface WeightTrendChartProps {
  points: TrendPoint[]
  fallbackWeightKg: number
  weeklyRateKg?: number
}

/**
 * Always-visible EWMA Weight Trend Chart (Signal vs. Noise).
 * Shows daily scale weights as subtle dots and the smoothed EWMA trend line
 * with gradient area fill — even on Day 1 with a clean baseline!
 */
export function WeightTrendChart({
  points,
  fallbackWeightKg,
  weeklyRateKg,
}: WeightTrendChartProps) {
  const { tr, locale } = useLanguage()
  const gradId = useId()

  const slice = points.slice(-21)
  const hasRealPoints = slice.length > 0
  const effectivePoints: TrendPoint[] = hasRealPoints
    ? slice
    : [{ date: 'Start', weight_kg: fallbackWeightKg, trend_weight: fallbackWeightKg }]

  // Duplicate single point horizontally so a crisp baseline trend line is visible on Day 1
  const plotPoints: TrendPoint[] =
    effectivePoints.length === 1
      ? [
          { ...effectivePoints[0], date: `${effectivePoints[0].date}_0` },
          { ...effectivePoints[0], date: `${effectivePoints[0].date}_1` },
        ]
      : effectivePoints

  const svgW = 320
  const svgH = 126
  const padL = 34
  const padR = 10
  const padT = 14
  const padB = 18

  const allVals = plotPoints.flatMap((p) => [p.weight_kg, p.trend_weight])
  const rawMin = Math.min(...allVals)
  const rawMax = Math.max(...allVals)
  const spread = Math.max(1.2, rawMax - rawMin)
  const minV = rawMin - spread * 0.25
  const maxV = rawMax + spread * 0.25
  const midV = (minV + maxV) / 2

  const xOf = (i: number) =>
    padL + (plotPoints.length > 1 ? (i / (plotPoints.length - 1)) * (svgW - padL - padR) : 0)
  const yOf = (v: number) =>
    padT + (1 - (v - minV) / Math.max(0.2, maxV - minV)) * (svgH - padT - padB)

  const trendPath = plotPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.trend_weight).toFixed(1)}`)
    .join(' ')

  const areaPath = `${trendPath} L${xOf(plotPoints.length - 1).toFixed(1)},${(svgH - padB).toFixed(1)} L${xOf(0).toFixed(1)},${(svgH - padB).toFixed(1)} Z`

  const scalePolyline = plotPoints
    .map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.weight_kg).toFixed(1)}`)
    .join(' ')

  const latest = effectivePoints[effectivePoints.length - 1]
  const lastX = xOf(plotPoints.length - 1)
  const lastY = yOf(latest.trend_weight)

  const formatKg = (v: number) =>
    v.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-[#8E8E8E]">
        <span>
          {tr('Gewichtstrend', 'Weight trend')} ({effectivePoints.length}{' '}
          {effectivePoints.length === 1 ? tr('Tag', 'day') : tr('Tage', 'days')})
        </span>
        {typeof weeklyRateKg === 'number' ? (
          <span className="font-tech text-[#CCCCCC]">
            {weeklyRateKg > 0 ? '+' : ''}
            {weeklyRateKg.toLocaleString(locale, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{' '}
            kg/{tr('Wo', 'wk')}
          </span>
        ) : (
          <span>
            — {tr('Trend', 'Trend')} · • {tr('Waage', 'Scale')}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-[126px] overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal reference grid + Y-axis labels */}
        {[maxV, midV, minV].map((val, idx) => {
          const y = yOf(val)
          return (
            <g key={idx}>
              <line
                x1={padL}
                x2={svgW - padR}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="2 4"
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                fill="#6E6E6E"
                fontSize="8.5"
                fontFamily="Space Mono, monospace"
              >
                {formatKg(val)}
              </text>
            </g>
          )
        })}

        {/* Subtle area fill under EWMA trend line */}
        <path d={areaPath} fill={`url(#${gradId})`} />

        {/* Raw daily scale dashed connector (only when >= 2 real points) */}
        {effectivePoints.length >= 2 && (
          <polyline
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
            points={scalePolyline}
          />
        )}

        {/* Crisp white EWMA trend line */}
        <path
          d={trendPath}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Raw daily scale dots */}
        {effectivePoints.length >= 2 ? (
          plotPoints.map((p, i) => (
            <circle
              key={p.date}
              cx={xOf(i)}
              cy={yOf(p.weight_kg)}
              r="2.5"
              fill="rgba(255,255,255,0.52)"
            />
          ))
        ) : (
          <circle cx={lastX} cy={lastY} r="4" fill="#FFFFFF" />
        )}

        {/* Highlighted latest trend point */}
        <circle cx={lastX} cy={lastY} r="3.6" fill="#FFFFFF" stroke="#000000" strokeWidth="1.5" />
      </svg>

      <div className="flex items-center justify-between text-[10px] text-[#7D7D7D]">
        <span>● {tr('Tageswaage (Rohwerte)', 'Daily scale (raw)')}</span>
        <span>— {tr('EWMA-Trendlinie', 'EWMA trend line')}</span>
      </div>
    </div>
  )
}
