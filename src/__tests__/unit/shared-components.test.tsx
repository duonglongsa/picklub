import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { PageHeader } from '../../components/PageHeader'
import { StatTile } from '../../components/StatTile'
import { Sparkline } from '../../components/Sparkline'
import { ScoreSets } from '../../components/ScoreSets'
import { PlayerChip } from '../../components/PlayerChip'
import { TierBadge } from '../../components/TierBadge'
import { Icon } from '../../components/Icon'

describe('PageHeader', () => {
  it('renders title', () => {
    render(<PageHeader title="Dashboard" />)
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('renders subtitle when provided', () => {
    render(<PageHeader title="Dashboard" sub="Welcome back" />)
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
  })

  it('does not render subtitle when not provided', () => {
    const { container } = render(<PageHeader title="Dashboard" />)
    expect(container.querySelector('.sub')).toBeNull()
  })

  it('renders actions when provided', () => {
    render(<PageHeader title="Test" actions={<button>Action</button>} />)
    expect(screen.getByText('Action')).toBeInTheDocument()
  })

  it('does not render actions container when not provided', () => {
    const { container } = render(<PageHeader title="Test" />)
    expect(container.querySelector('.page-actions')).toBeNull()
  })
})

describe('StatTile', () => {
  it('renders label and value', () => {
    render(<StatTile label="ELO" value="1350" />)
    expect(screen.getByText('ELO')).toBeInTheDocument()
    expect(screen.getByText('1350')).toBeInTheDocument()
  })

  it('renders trend when provided', () => {
    render(<StatTile label="ELO" value="1350" trend="+16" />)
    expect(screen.getByText('+16')).toBeInTheDocument()
  })

  it('applies accent class when accent is true', () => {
    const { container } = render(<StatTile label="ELO" value="1350" accent />)
    expect(container.querySelector('.stat-tile.accent')).not.toBeNull()
  })

  it('does not apply accent class by default', () => {
    const { container } = render(<StatTile label="ELO" value="1350" />)
    expect(container.querySelector('.stat-tile.accent')).toBeNull()
  })

  it('renders children', () => {
    render(
      <StatTile label="ELO" value="1350">
        <span>Extra content</span>
      </StatTile>
    )
    expect(screen.getByText('Extra content')).toBeInTheDocument()
  })
})

describe('Sparkline', () => {
  it('returns null for empty points', () => {
    const { container } = render(<Sparkline points={[]} color="green" />)
    expect(container.querySelector('svg')).toBeNull()
  })

  it('renders SVG with valid points', () => {
    const points = [
      { x: 0, y: 10 },
      { x: 1, y: 20 },
      { x: 2, y: 15 },
    ]
    const { container } = render(<Sparkline points={points} color="green" />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.classList.contains('spark')).toBe(true)
  })

  it('renders without fill when fill is false', () => {
    const points = [
      { x: 0, y: 10 },
      { x: 1, y: 20 },
    ]
    const { container } = render(
      <Sparkline points={points} color="green" fill={false} />
    )
    const paths = container.querySelectorAll('path')
    // Only the stroke path, no fill path
    expect(paths.length).toBe(1)
  })

  it('renders with fill by default', () => {
    const points = [
      { x: 0, y: 10 },
      { x: 1, y: 20 },
    ]
    const { container } = render(<Sparkline points={points} color="green" />)
    const paths = container.querySelectorAll('path')
    // Fill path + stroke path
    expect(paths.length).toBe(2)
  })
})

describe('ScoreSets', () => {
  it('renders score sets', () => {
    const sets: [number, number][] = [
      [11, 7],
      [9, 11],
    ]
    const { container } = render(<ScoreSets sets={sets} />)
    expect(screen.getByText('11-7')).toBeInTheDocument()
    expect(screen.getByText('9-11')).toBeInTheDocument()
    const scoreSetEls = container.querySelectorAll('.score-set')
    expect(scoreSetEls.length).toBe(2)
  })

  it('applies win-set class when first score is higher', () => {
    const sets: [number, number][] = [[11, 7]]
    const { container } = render(<ScoreSets sets={sets} />)
    const el = container.querySelector('.score-set')
    expect(el?.classList.contains('win-set')).toBe(true)
  })

  it('applies loss-set class when second score is higher', () => {
    const sets: [number, number][] = [[7, 11]]
    const { container } = render(<ScoreSets sets={sets} />)
    const el = container.querySelector('.score-set')
    expect(el?.classList.contains('loss-set')).toBe(true)
  })
})

describe('PlayerChip', () => {
  it('renders name and avatar text', () => {
    render(<PlayerChip name="Nguyễn Văn A" avatarText="A" />)
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(screen.getByText('A')).toBeInTheDocument()
  })

  it('applies size class to avatar', () => {
    const { container } = render(
      <PlayerChip name="Test" avatarText="T" size="lg" />
    )
    const avatar = container.querySelector('.avatar')
    expect(avatar?.classList.contains('lg')).toBe(true)
  })

  it('defaults to sm size', () => {
    const { container } = render(
      <PlayerChip name="Test" avatarText="T" />
    )
    const avatar = container.querySelector('.avatar')
    expect(avatar?.classList.contains('sm')).toBe(true)
  })
})

describe('TierBadge', () => {
  it('renders Bronze for elo < 1200', () => {
    render(<TierBadge elo={1100} />)
    expect(screen.getByText('Bronze')).toBeInTheDocument()
  })

  it('renders Silver for elo 1200-1399', () => {
    render(<TierBadge elo={1200} />)
    expect(screen.getByText('Silver')).toBeInTheDocument()
  })

  it('renders Gold for elo 1400-1599', () => {
    render(<TierBadge elo={1500} />)
    expect(screen.getByText('Gold')).toBeInTheDocument()
  })

  it('renders Platinum for elo 1600-1799', () => {
    render(<TierBadge elo={1700} />)
    expect(screen.getByText('Platinum')).toBeInTheDocument()
  })

  it('renders Diamond for elo >= 1800', () => {
    render(<TierBadge elo={1900} />)
    expect(screen.getByText('Diamond')).toBeInTheDocument()
  })

  it('applies correct tier class', () => {
    const { container } = render(<TierBadge elo={1500} />)
    const badge = container.querySelector('.tier-badge')
    expect(badge?.classList.contains('tier-gold')).toBe(true)
  })

  it('renders dot element', () => {
    const { container } = render(<TierBadge elo={1200} />)
    expect(container.querySelector('.dot')).not.toBeNull()
  })
})

describe('Icon', () => {
  it('renders an SVG element', () => {
    const { container } = render(<Icon name="home" />)
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('applies custom size', () => {
    const { container } = render(<Icon name="home" size={24} />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('width')).toBe('24')
    expect(svg?.getAttribute('height')).toBe('24')
  })

  it('renders default icon for unknown name', () => {
    const { container } = render(<Icon name={'unknown' as any} />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.querySelector('circle')).not.toBeNull()
  })

  it('renders each known icon without error', () => {
    const names = [
      'home', 'trophy', 'plus-circle', 'history', 'user', 'wallet',
      'chart', 'settings', 'bell', 'logout', 'arrow-up', 'arrow-down',
      'check', 'x', 'menu', 'search', 'filter', 'calendar', 'sun',
      'moon', 'download', 'pin', 'flame', 'racket', 'medal', 'eye',
      'edit', 'trash', 'chevron-right', 'chevron-down', 'sparkle',
    ] as const
    for (const name of names) {
      const { container, unmount } = render(<Icon name={name} />)
      expect(container.querySelector('svg')).not.toBeNull()
      unmount()
    }
  })
})
