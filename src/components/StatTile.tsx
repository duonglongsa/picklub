import React from 'react'

export interface StatTileProps {
  label: React.ReactNode
  value: React.ReactNode
  trend?: React.ReactNode
  accent?: boolean
  negative?: boolean
  children?: React.ReactNode
}

export function StatTile({ label, value, trend, accent, negative, children }: StatTileProps) {
  return (
    <div className={`stat-tile${accent ? ' accent' : ''}${negative ? ' negative' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {trend && <div className="stat-trend">{trend}</div>}
      {children}
    </div>
  )
}
