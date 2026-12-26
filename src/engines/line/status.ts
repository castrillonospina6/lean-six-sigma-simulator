import type { StationStatus } from './lineSim'

export const STATUS_STYLE: Record<StationStatus, { fill: string; label: string; ink: string }> = {
  working: { fill: '#e3f6e6', label: 'Trabajando', ink: 'var(--good-ink)' },
  idle: { fill: '#f1f3f0', label: 'Ociosa', ink: 'var(--ink-3)' },
  starved: { fill: '#fff4d6', label: 'Sin material', ink: 'var(--warn-ink)' },
  blocked: { fill: '#e5ecfb', label: 'Bloqueada', ink: '#173a8f' },
  down: { fill: '#fde8e8', label: 'En falla', ink: 'var(--bad-ink)' },
}
