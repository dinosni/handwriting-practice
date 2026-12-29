import type { Level } from '../types.ts'

/** 칸 한 변(CSS px). 11인치 태블릿에서 55px이 약 1cm다. */
export const CELL_SIZES = [45, 55, 65, 80, 100]
export const DEFAULT_CELL: Record<Level, number> = { child: 80, teen: 65, general: 55 }

export function cellSize(settings: { level: Level; cell: number | null }): number {
  return settings.cell ?? DEFAULT_CELL[settings.level]
}

export function stepCell(current: number, step: -1 | 1): number {
  const at = CELL_SIZES.indexOf(current)
  return CELL_SIZES[Math.min(CELL_SIZES.length - 1, Math.max(0, at + step))]
}
