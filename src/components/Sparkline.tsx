import { useId } from 'react'

export interface SparklinePoint {
  x: number
  y: number
}

export interface SparklineProps {
  points: SparklinePoint[]
  color: string
  width?: number
  height?: number
  fill?: boolean
}

export function Sparkline({
  points,
  color,
  width = 200,
  height = 60,
  fill = true,
}: SparklineProps) {
  const gradientId = useId()

  if (!points || points.length === 0) return null

  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys) - 8
  const maxY = Math.max(...ys) + 8

  const sx = (x: number) =>
    ((x - minX) / Math.max(1, maxX - minX)) * width
  const sy = (y: number) =>
    height - ((y - minY) / Math.max(1, maxY - minY)) * height

  const d = points
    .map((p, i) => (i === 0 ? 'M' : 'L') + sx(p.x) + ',' + sy(p.y))
    .join(' ')

  const fillD =
    d +
    ' L' +
    sx(maxX) +
    ',' +
    height +
    ' L' +
    sx(minX) +
    ',' +
    height +
    ' Z'

  return (
    <svg
      className="spark"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Sparkline chart"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.35} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {fill && <path d={fillD} fill={`url(#${gradientId})`} />}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
