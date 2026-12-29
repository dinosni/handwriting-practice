import type { Audience } from '../audience.ts'

/** 칸 한 변(CSS px). 11인치 태블릿에서 55px이 약 1cm다. */
export const CELL_SIZES = [45, 55, 65, 80, 100]
export const DEFAULT_CELL: Record<Audience, number> = { child: 80, elementary: 65, secondary: 55, adult: 55 }

export function cellSize(settings: { audience: Audience; cell: number | null }): number {
  return settings.cell ?? DEFAULT_CELL[settings.audience]
}

export function stepCell(current: number, step: -1 | 1): number {
  const at = CELL_SIZES.indexOf(current)
  return CELL_SIZES[Math.min(CELL_SIZES.length - 1, Math.max(0, at + step))]
}
